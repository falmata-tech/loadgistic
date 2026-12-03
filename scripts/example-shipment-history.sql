-- Executed inside one bounded transaction compiled for a single existing example vehicle.
-- The Auth account and the two proof objects have separate, exact identifiers.
create or replace function pg_temp.rating_history_state(actor uuid,workspace uuid) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
 with sessions as materialized(select t.* from public.tracking_sessions t where t.workspace_id=workspace or t.created_by=actor),
 shipments as materialized(select p.* from public.provider_shipments p where p.id in(select shipment_id from sessions)),
 reviews as materialized(select r.* from public.provider_reviews r where r.shipment_id in(select id from shipments)),
 rows(kind,k,value) as(
 select 'workspace',w.id::text,to_jsonb(w) from public.business_workspaces w where w.id=workspace
 union all select 'member',m.user_id::text,to_jsonb(m) from public.business_workspace_members m where m.workspace_id=workspace or m.user_id=actor
 union all select 'selection',s.actor_user_id::text,to_jsonb(s) from public.business_workspace_selections s where s.workspace_id=workspace or s.actor_user_id=actor
 union all select 'handle',h.handle,to_jsonb(h) from public.account_public_handles h where h.subject_kind='BUSINESS' and h.subject_id=workspace
 union all select 'policy',p.user_id::text,to_jsonb(p) from public.user_policy_acceptances p where p.user_id=actor
 union all select 'workspaceAudit',a.id::text,to_jsonb(a) from public.business_workspace_audit a where a.workspace_id=workspace or a.actor_user_id=actor
 union all select 'session',s.id::text,to_jsonb(s) from sessions s
 union all select 'shipment',s.id::text,to_jsonb(s) from shipments s
 union all select 'review',r.id::text,to_jsonb(r) from reviews r
 union all select 'event',e.id::text,to_jsonb(e) from public.provider_shipment_events e where e.shipment_id in(select id from shipments)
 union all select 'partyGrant',g.id::text,to_jsonb(g) from public.shipment_party_grants g where g.shipment_id in(select id from shipments)
 union all select 'audit',a.id::text,to_jsonb(a) from public.audit_logs a where a.action<>'EXAMPLE_SHIPMENT_HISTORY_RELEASE'
 and (a.actor_user_id=actor or a.entity_id in(select id from sessions union select id from shipments union select id from reviews))
 )
 select coalesce(jsonb_object_agg(kind,items),'{}') from (
 select kind,jsonb_object_agg(k,encode(sha256(convert_to(value::text,'UTF8')),'hex')) items from rows group by kind) g
$$;
create or replace function pg_temp.rating_history_check(actor uuid,workspace uuid,vehicle uuid,provider uuid,driver uuid)
returns void language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare counts jsonb;actual jsonb;expected jsonb;
begin
 actual:=pg_temp.rating_history_state(actor,workspace);
 select jsonb_object_agg(entry.key,(select count(*) from jsonb_object_keys(entry.value))) into counts from jsonb_each(actual) entry;
 expected:='{"workspace":1,"member":1,"selection":1,"handle":1,"policy":1,"workspaceAudit":11,"session":10,"shipment":10,"review":10,"event":60,"partyGrant":10,"audit":91}';
 if counts is distinct from expected then raise exception 'EXAMPLE_HISTORY_ROW_DRIFT %',counts;end if;
 if (select count(*) from public.tracking_sessions t join public.provider_shipments p on p.id=t.shipment_id join public.provider_reviews r on r.shipment_id=p.id
     where t.workspace_id=workspace and t.created_by=actor and t.owner_user_id=actor and t.provider_connected_by=driver and t.origin_kind='BROKER_REQUEST'
     and t.state='CONNECTED' and not t.provider_location_consent and p.tracking_mode='STATUS_ONLY' and p.provider_profile_id=provider and p.provider_organization_id is null
     and p.assigned_vehicle_id=vehicle and p.assigned_driver_user_id=driver and p.operational_status='COMPLETED' and p.handover_approved_at is not null
     and r.status='PUBLISHED' and r.note is null)<>10 then raise exception 'EXAMPLE_HISTORY_OUTCOME_CHANGED';end if;
 if exists(select 1 from public.email_deliveries e join public.tracking_sessions t on t.shipment_id=e.shipment_id where t.workspace_id=workspace)
    or exists(select 1 from public.native_push_outbox e join public.tracking_sessions t on t.shipment_id=e.source_id where t.workspace_id=workspace)
    or exists(select 1 from public.tracking_session_links l join public.tracking_sessions t on t.id=l.session_id where t.workspace_id=workspace)
    or exists(select 1 from public.capacity_review_tasks t where t.vehicle_id=vehicle)
 then raise exception 'EXAMPLE_HISTORY_HAS_EXTERNAL_OR_LIVE_WORK';end if;
 if public.public_provider_review_summary(null,provider) is distinct from '{"review_count":10,"average_rating":4.4}'::jsonb then raise exception 'EXAMPLE_HISTORY_RATING_CHANGED';end if;
end$$;

-- Every foreign key into a release row must still lead exclusively to another row in the same receipt.
create or replace function pg_temp.rating_history_check_dependents(receipt jsonb) returns void
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare relation record;join_keys text;parent_guard text;child_guard text;unexpected boolean;
  entities constant jsonb:='{"business_workspaces":["workspace","id"],"business_workspace_members":["member","user_id"],"business_workspace_selections":["selection","actor_user_id"],"account_public_handles":["handle","handle"],"user_policy_acceptances":["policy","user_id"],"business_workspace_audit":["workspaceAudit","id"],"tracking_sessions":["session","id"],"provider_shipments":["shipment","id"],"provider_reviews":["review","id"],"provider_shipment_events":["event","id"],"shipment_party_grants":["partyGrant","id"],"audit_logs":["audit","id"]}';
begin
 for relation in select con.oid,con.conkey,con.confkey,child.oid as child_id,parent.oid as parent_id,child.relname as child,ns.nspname as child_schema,parent.relname as parent
  from pg_constraint con join pg_class child on child.oid=con.conrelid join pg_namespace ns on ns.oid=child.relnamespace
  join pg_class parent on parent.oid=con.confrelid join pg_namespace ps on ps.oid=parent.relnamespace
  where con.contype='f' and ps.nspname='public' and entities?parent.relname loop
  select string_agg(format('c.%I=p.%I',child_col.attname,parent_col.attname),' and ' order by k.ord) into join_keys
   from unnest(relation.conkey,relation.confkey) with ordinality k(child_att,parent_att,ord)
   join pg_attribute child_col on child_col.attrelid=relation.child_id and child_col.attnum=k.child_att
   join pg_attribute parent_col on parent_col.attrelid=relation.parent_id and parent_col.attnum=k.parent_att;
  parent_guard:=format('($1->%L) ? p.%I::text',entities->relation.parent->>0,entities->relation.parent->>1);
  child_guard:=case when relation.child_schema='public' and entities?relation.child
   then format('not (($1->%L) ? c.%I::text)',entities->relation.child->>0,entities->relation.child->>1) else 'true' end;
  execute format('select exists(select 1 from %I.%I c join public.%I p on %s where %s and %s)',relation.child_schema,relation.child,relation.parent,join_keys,parent_guard,child_guard)
   into unexpected using receipt;
  if unexpected then raise exception 'EXAMPLE_HISTORY_NEW_DEPENDENCY %.%',relation.child_schema,relation.child;end if;
 end loop;
end$$;
do $history$
declare
 cfg jsonb:=current_setting('loadgistic.rating_history')::jsonb;
 mode text:=cfg->>'mode';op text:=cfg->>'release';
 actor uuid:=(cfg->>'actor')::uuid;driver uuid:=(cfg->>'driver')::uuid;vehicle uuid:=(cfg->>'vehicle')::uuid;
 provider uuid:=(cfg->>'profile')::uuid;assignment uuid:=(cfg->>'assignment')::uuid;
 receipt public.audit_logs;workspace uuid;owner public.profiles;shipment uuid;session_id uuid;tracking jsonb;
 ids jsonb;expected_after jsonb;i integer;proof_key text;scope text;check_state jsonb;generated_reminder jsonb;
begin
 if mode not in('apply','verify','restore') or op<>'sample-shipment-history-v1' then raise exception 'EXAMPLE_HISTORY_OPERATION_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended('loadgistic-'||op,0));
 perform 1 from public.vehicles v join public.provider_profiles p on p.id=v.provider_profile_id and p.user_id=driver
 join public.driver_vehicle_assignments a on a.id=assignment and a.vehicle_id=v.id and a.driver_user_id=driver and a.active
 join auth.users u on u.id=driver and u.deleted_at is null join public.profiles d on d.id=driver and d.active
 where v.id=vehicle and v.provider_profile_id=provider and v.organization_id is null and v.platform_number='LG-VEH-O03' and v.active and v.publication_status='LIVE'
 and p.handle='dawit-mekonnen-transport' and u.raw_app_meta_data->>'fixture_source'=cfg->>'source' and u.raw_user_meta_data->>'fixture_key'='user-public-owner-03'
 and public.capacity_example_account(null,provider) and not public.business_vehicle_review_scope(vehicle) and not public.native_review_account_allowed(driver)
 for update of v,p,a,u,d;
 if not found then raise exception 'EXAMPLE_HISTORY_PROVIDER_BINDING_CHANGED';end if;
 perform 1 from auth.users u where u.id=actor and u.email='shipment-demo-owner@shipment-owner.invalid' and u.deleted_at is null and u.email_confirmed_at is not null
 and u.raw_app_meta_data->>'fixture_source'='loadgistic-demo-shipment-ratings-v1' and u.raw_app_meta_data->>'example_release'=op and not public.business_review_identity(actor)
 and u.last_sign_in_at is null for update;
 if not found or actor=driver then raise exception 'EXAMPLE_HISTORY_OWNER_BINDING_CHANGED';end if;
 select * into strict owner from public.profiles p where p.id=actor for update;
 if exists(select 1 from auth.sessions s where s.user_id=actor) or exists(select 1 from public.native_push_bindings b where b.actor_user_id in(actor,driver) and b.expires_at>now())
 then raise exception 'EXAMPLE_HISTORY_ACCOUNT_IN_USE';end if;
 foreach proof_key in array array['loading','unloading'] loop
   if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='shipment-proof'
    and o.name=op||'/'||proof_key||'.jpg' and o.metadata->>'mimetype'='image/jpeg' and o.metadata->>'size'=cfg#>>array['proofs',proof_key,'bytes']) then raise exception 'EXAMPLE_HISTORY_PRIVATE_PROOF_REQUIRED';end if;
 end loop;
 select * into receipt from public.audit_logs a where a.action='EXAMPLE_SHIPMENT_HISTORY_RELEASE' and a.entity_id=actor for update;
 if found then
   workspace:=(receipt.details->>'workspace')::uuid;
   if receipt.details->>'release' is distinct from op or receipt.details->>'vehicle' is distinct from vehicle::text or receipt.details->'proofs' is distinct from cfg->'proofs'
     or receipt.details->>'profile' is distinct from encode(sha256(convert_to(to_jsonb(owner)::text,'UTF8')),'hex') then raise exception 'EXAMPLE_HISTORY_RELEASE_CHANGED';end if;
   perform pg_temp.rating_history_check(actor,workspace,vehicle,provider,driver);
   expected_after:=receipt.details->'rows';
   if pg_temp.rating_history_state(actor,workspace) is distinct from expected_after then raise exception 'EXAMPLE_HISTORY_RECEIPT_CHANGED';end if;
   if mode<>'restore' then return;end if;
   if exists(select 1 from public.business_workspace_invitations where workspace_id=workspace) or exists(select 1 from public.tracking_session_links l where l.session_id in(select key::uuid from jsonb_object_keys(expected_after->'session') key))
      or exists(select 1 from public.account_connections where requester_id=workspace or recipient_id=workspace)
      or exists(select 1 from public.account_capacity_grants where recipient_id=workspace)
      or exists(select 1 from public.content_reports c where c.review_id in(select key::uuid from jsonb_object_keys(expected_after->'review') key))
      or exists(select 1 from public.provider_tracking_appeals a where a.shipment_id in(select key::uuid from jsonb_object_keys(expected_after->'shipment') key))
   then raise exception 'EXAMPLE_HISTORY_HAS_NEW_DEPENDENCIES';end if;
   perform pg_temp.rating_history_check_dependents(expected_after);
   -- The manifest contains only fresh rows from this enterprise and its ten agreements.
   delete from public.audit_logs where id in(select key::uuid from jsonb_object_keys(expected_after->'audit') key);
   delete from public.business_workspace_audit where id in(select key::uuid from jsonb_object_keys(expected_after->'workspaceAudit') key);
   delete from public.provider_reviews where id in(select key::uuid from jsonb_object_keys(expected_after->'review') key);
   delete from public.provider_shipment_events where id in(select key::uuid from jsonb_object_keys(expected_after->'event') key);
   delete from public.shipment_party_grants where id in(select key::uuid from jsonb_object_keys(expected_after->'partyGrant') key);
   delete from public.tracking_sessions where id in(select key::uuid from jsonb_object_keys(expected_after->'session') key);
   delete from public.provider_shipments where id in(select key::uuid from jsonb_object_keys(expected_after->'shipment') key);
   delete from public.business_workspace_selections where actor_user_id=actor and workspace_id=workspace;
   delete from public.business_workspace_members where user_id=actor and workspace_id=workspace;
   delete from public.account_public_handles where subject_kind='BUSINESS' and subject_id=workspace;
   delete from public.business_workspaces where id=workspace;
   delete from public.user_policy_acceptances where user_id=actor;
   delete from public.audit_logs where id=receipt.id;
   -- The pre-provisioned identity returns to its original pristine onboarding state.
   update public.profiles set role=(receipt.details->>'initialRole')::public.user_role,active=false where id=actor;
   if pg_temp.rating_history_state(actor,workspace)<>'{}' then raise exception 'EXAMPLE_HISTORY_INVERSE_INCOMPLETE';end if;
   return;
 end if;
 if mode<>'apply' then raise exception 'EXAMPLE_HISTORY_HAS_NO_RECEIPT';end if;
 if owner.active or exists(select 1 from public.business_workspaces w where w.handle='sample-distribution-team')
   or pg_temp.rating_history_state(actor,null)<>'{}' or exists(select 1 from public.capacity_review_tasks where vehicle_id=vehicle)
   or exists(select 1 from public.provider_reviews r where r.provider_profile_id=provider)
   or exists(select 1 from public.provider_shipments s where s.assigned_vehicle_id=vehicle and s.operational_status not in('CANCELLED','COMPLETED'))
 then raise exception 'EXAMPLE_HISTORY_SCOPE_NOT_PRISTINE';end if;
 workspace:=(public.business_workspace_create(actor,'{"name":"Sample Distribution Team","handle":"sample-distribution-team","kind":"SHIPPER"}')->>'id')::uuid;
 perform public.accept_content_policy(actor,'2026-10-09');
 for i in 1..10 loop
   tracking:=public.create_tracking_session(actor,jsonb_build_object('workspaceId',workspace,
    'route',jsonb_build_array(jsonb_build_object('placeRef','builtin:addis ababa'),jsonb_build_object('placeRef','builtin:adama')),
    'deliveryDate',current_date,'brokerReference','Sample distribution shipment '||i,'cargoDescription',(cfg->'shipments'->(i-1))->>'cargo'));
   session_id:=(tracking->>'id')::uuid;
   tracking:=public.manage_tracking_request(actor,session_id,jsonb_build_object('action','SELECT','vehicleId',vehicle,'driverId',driver,'revision',tracking->'revision'));
   tracking:=public.accept_tracking_request(driver,session_id,(tracking->>'revision')::bigint,'{"trackingMode":"STATUS_ONLY"}');
   shipment:=(tracking->>'shipmentId')::uuid;
   perform public.update_provider_tracking_status(driver,shipment,'{"next_status":"TO_PICKUP"}');
   perform public.update_provider_tracking_status(driver,shipment,jsonb_build_object('next_status','LOADING','proof',jsonb_build_object('path','supabase://shipment-proof/'||op||'/loading.jpg','original_name','Sample loading confirmation.jpg','mime_type','image/jpeg')));
   perform public.update_provider_tracking_status(driver,shipment,'{"next_status":"IN_TRANSIT"}');
   perform public.update_provider_tracking_status(driver,shipment,jsonb_build_object('next_status','UNLOADING','proof',jsonb_build_object('path','supabase://shipment-proof/'||op||'/unloading.jpg','original_name','Sample delivery confirmation.jpg','mime_type','image/jpeg')));
   perform public.approve_tracking_session_handover(actor,session_id);
   perform public.review_tracking_session_provider(actor,session_id,jsonb_build_object('rating',(cfg->'shipments'->(i-1))->'rating','termsAccepted',true));
 end loop;
 -- A genuine loading reminder belongs to this rehearsal alone and must not reach a provider inbox.
 delete from public.capacity_review_tasks task using public.tracking_sessions t where task.vehicle_id=vehicle and task.recorded_by=driver and task.shipment_id=t.shipment_id and t.workspace_id=workspace and t.created_by=actor returning to_jsonb(task) into generated_reminder;
 perform pg_temp.rating_history_check(actor,workspace,vehicle,provider,driver);
 check_state:=pg_temp.rating_history_state(actor,workspace);
 insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details)
 select actor,'EXAMPLE_SHIPMENT_HISTORY_RELEASE','shipment_history',actor,jsonb_build_object('release',op,'vehicle',vehicle,'workspace',workspace,
  'proofs',cfg->'proofs','suppressedReminder',generated_reminder,'rows',check_state,'initialRole',owner.role,'profile',encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex')) from public.profiles p where p.id=actor;
end $history$;
