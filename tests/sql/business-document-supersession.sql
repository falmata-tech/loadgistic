-- FEAT-VER-001. Existing login, submission, review and opt-in commands
-- with fictional identities and file references. Nothing commits.
begin;
set local statement_timeout='30s';
set local search_path=public,extensions,pg_temp;
create function pg_temp.require379(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label;end if;end $$;

do $case$
declare
 owner_id uuid:=gen_random_uuid(); reviewer_id uuid:=gen_random_uuid(); actor uuid;
 city_ref text; workspace uuid; token text:='sup379-'||left(replace(gen_random_uuid()::text,'-',''),12);
 kind text; proof jsonb; old_id uuid; new_id uuid; record_id uuid; stage text; target_kind text;
 decision text; rev bigint; original jsonb; summary jsonb; history jsonb; role_name text;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.require379(not has_function_privilege(role_name,
   'loadgistic_identity.latest_business_request(uuid,public.verification_type,text)','EXECUTE')
   and not has_function_privilege(role_name,
   'loadgistic_identity.approved_business_request(uuid,public.verification_type)','EXECUTE'),
   'INTERNAL_FUNCTION_EXPOSED');
 end loop;
 foreach actor in array array[owner_id,reviewer_id] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
   values(actor,'qa-doc-supersession-'||actor||'@example.invalid',now(),now(),'{}','{}');
 end loop;
 update profiles set role='SHIPPER',active=true,first_name='Synthetic',last_name='Owner' where id=owner_id;
 update profiles set role='ADMIN',active=true where id=reviewer_id;
 perform accept_content_policy(owner_id,'2026-10-09');
 select id into strict city_ref from place_catalog where normalized_name='addis ababa'
  and latitude is not null and longitude is not null order by id limit 1;

 -- Exercise all three evidence types, including the older approval bug
 -- with either an unresolved or a rejected replacement licence.
 for stage,target_kind in select * from (values
  ('pending','BUSINESS_LICENSE'),('rejected','BUSINESS_LICENSE'),
  ('identity','IDENTITY'),('address','BUSINESS_ADDRESS')) cases loop
  workspace:=(logistics_workspace_create(owner_id,jsonb_build_object('name','Synthetic freight team '||stage,
   'handle',token||'-'||stage,'kind','LOGISTICS_PROVIDER','cityPlaceRef',city_ref))->>'id')::uuid;
  foreach kind in array array['IDENTITY','BUSINESS_ADDRESS','BUSINESS_LICENSE'] loop
   record_id:=submit_managed_verification(owner_id,jsonb_build_object(
    'subject_type','BUSINESS_WORKSPACE','subject_id',workspace,'verification_type',kind,
    'document_name',token||'-'||kind,
    'storage_path','supabase://verification/verification/synthetic-'||workspace||'-'||kind||'.pdf',
    'original_name','audit.pdf','mime_type','application/pdf','expires_on',current_date+30));
   if kind=target_kind then
    old_id:=record_id;
    perform review_managed_verification(reviewer_id,old_id,'MORE_INFO','Replace the synthetic evidence.');
   else
    perform review_managed_verification(reviewer_id,record_id,'APPROVED','Fictional evidence reviewed.');
   end if;
  end loop;

  -- The clock can repeat while a replacement waits for a lock.
  if stage='address' then
   update verification_requests set submitted_at=clock_timestamp()+interval '1 second' where id=old_id;
  end if;
  select to_jsonb(r) into strict original from verification_requests r where r.id=old_id;
  proof:=jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',target_kind,'document_name',token||'-replacement',
   'storage_path','supabase://verification/verification/replacement-'||workspace||'.pdf',
   'original_name','replacement.pdf','mime_type','application/pdf','expires_on',current_date+30);
  new_id:=submit_managed_verification(owner_id,proof);
  perform pg_temp.require379(old_id<>new_id and
   (select submitted_at>(original->>'submitted_at')::timestamptz from verification_requests where id=new_id),
   'REPLACEMENT_ORDER');
  if stage='rejected' then
   perform review_managed_verification(reviewer_id,new_id,'REJECTED','Fictional replacement denied.');
  end if;
  perform pg_temp.require379(exists(select 1 from managed_verification_review_page(reviewer_id,'ALL',token,0,50) v
   where v.payload->>'id'=old_id::text and v.payload->>'superseded'='true' and not v.payload?'identity_digest')
   and exists(select 1 from managed_verification_review_page(reviewer_id,'ALL',token,0,50) v
   where v.payload->>'id'=new_id::text and not v.payload?'superseded'),'QUEUE_REPLACEMENT_CONTEXT');
  foreach decision in array array['APPROVED','REJECTED','MORE_INFO'] loop
   begin
    perform review_managed_verification(reviewer_id,old_id,decision,'Old review opened before replacement.');
    raise exception 'OLDER_REQUEST_REVIEWED_%',stage;
   exception when others then if sqlerrm<>'VERIFICATION_SUBJECT_CHANGED' then raise;end if;end;
  end loop;
  perform pg_temp.require379((select to_jsonb(r)=original from verification_requests r where r.id=old_id),
   'ORIGINAL_SUBMISSION_CHANGED');
  perform pg_temp.require379(not business_network_active(workspace)
   and not business_workspace_permission(owner_id,workspace,'CAPACITY'),'STALE_APPROVAL_GRANTED_CAPACITY');

  -- Simulate a legacy installation that already approved the older file.
  -- Neither historical receipt nor original review date may grant access.
  update verification_requests set status='APPROVED',reviewed_at=clock_timestamp() where id=old_id;
  summary:=business_verification_documents(owner_id,workspace,old_id);
  history:=business_verification_documents(owner_id,workspace,null,1);
  perform pg_temp.require379(not business_network_active(workspace)
   and not business_workspace_permission(owner_id,workspace,'CAPACITY')
   and (select count(*)=2 from jsonb_array_elements(summary->'documents') d where d->>'verified'='true')
   and jsonb_array_length(summary#>'{subjects,0,approved_documents}')=2
   and jsonb_array_length(business_verification_center(owner_id,workspace)#>'{subjects,0,approved_documents}')=2
   and exists(select 1 from jsonb_array_elements(summary->'requests') r where r->>'id'=old_id::text)
   and exists(select 1 from jsonb_array_elements(history->'requests') r where r->>'id'=old_id::text)
   and exists(select 1 from jsonb_array_elements(history->'requests') r where r->>'id'=new_id::text),
   'HISTORICAL_APPROVAL_RESTORED_OR_HISTORY_LOST');
  if target_kind='BUSINESS_LICENSE' then
   perform pg_temp.require379(not business_network_licence_current(workspace),'STALE_LICENCE_PUBLIC_SIGNAL');
  end if;
  select version into rev from business_workspaces where id=workspace;
  begin
   perform save_logistics_public_profile(owner_id,workspace,rev,true,'Synthetic profile','Coverage',null);
   raise exception 'STALE_PUBLICATION';
  exception when others then if sqlerrm<>'LOGISTICS_PROFILE_INELIGIBLE' then raise;end if;end;
  if stage='rejected' then
   new_id:=submit_managed_verification(owner_id,proof||jsonb_build_object('document_name',token||'-corrected',
    'storage_path','supabase://verification/verification/corrected-'||workspace||'.pdf'));
  end if;
  begin
   perform submit_managed_verification(owner_id,proof);
   raise exception 'DUPLICATE_PENDING';
  exception when others then if sqlerrm<>'VERIFICATION_ALREADY_SUBMITTED' then raise;end if;end;
  perform review_managed_verification(reviewer_id,new_id,'APPROVED','Current evidence approved in rollback test.');
  perform pg_temp.require379(business_network_active(workspace) and business_network_licence_current(workspace)
   and business_workspace_permission(owner_id,workspace,'CAPACITY')
   and (select count(*)=3 from jsonb_array_elements(business_document_badges(workspace)) d where d->>'verified'='true'),
   'CURRENT_APPROVAL_NOT_GRANTED');
  perform save_logistics_public_profile(owner_id,workspace,rev,true,'Synthetic profile','Coverage',null);
  perform pg_temp.require379(exists(select from logistics_directory_page('','',token||'-'||stage,false,owner_id))
   and not exists(select from logistics_directory_page('','',token||'-'||stage,false,null)),
   'PUBLISHED_AUDIENCE_CHANGED');
  update verification_requests set expires_on=current_date-1 where id=new_id;
  perform pg_temp.require379(not business_network_active(workspace)
   and not exists(select from logistics_directory_page('','',token||'-'||stage,false,owner_id)),
   'EXPIRED_REPLACEMENT_REVIVED_OLD_APPROVAL');
 end loop;
 raise notice 'PASS379. Newer submissions govern reviews, activation, discovery and badges. Historical evidence is preserved.';
end $case$;
rollback;
