-- FEAT-CON-001. All fixtures and invitation effects are rolled back.
begin;
create function pg_temp.invite_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%',label;end if;end $$;
create function pg_temp.invite_denied(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement;exception when others then if sqlerrm=expected then return;end if;raise;end;
 raise exception 'EXPECTED_INVITE_DENIAL:%',expected;
end $$;
create function pg_temp.invite_create(digest text,email text) returns jsonb language sql as $$
 select jsonb_build_object('action','CREATE','tokenDigest',digest,'recipientDigest',encode(sha256(convert_to(email,'UTF8')),'hex'),'recipientHint','m•••@example.invalid');
$$;
do $test$
declare hauler uuid:=gen_random_uuid(); fleet uuid:=gen_random_uuid(); buyer uuid:=gen_random_uuid(); colleague uuid:=gen_random_uuid(); driver uuid:=gen_random_uuid();
 carrier uuid:=gen_random_uuid(); organization uuid:=gen_random_uuid(); workspace uuid:=gen_random_uuid(); other_workspace uuid:=gen_random_uuid();
 provider_email text:='hauler-'||hauler||'@example.invalid'; buyer_email text:='buyer-'||buyer||'@example.invalid';
 a text:=repeat('a',64); b text:=repeat('b',64); c text:=repeat('c',64); d text:=repeat('d',64); e text:=repeat('e',64); result jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 (hauler,provider_email,now(),'{}'),(buyer,buyer_email,now(),'{}'),(colleague,'colleague-'||colleague||'@example.invalid',now(),'{}'),
 (fleet,'fleet-'||fleet||'@example.invalid',now(),'{}'),(driver,'driver-'||driver||'@example.invalid',now(),'{}');
 update public.profiles set role='DRIVER',active=true where id in(hauler,driver);
 update public.profiles set role='TRANSPORTER',active=true where id=fleet;
 update public.profiles set role='SHIPPER',active=true where id in(buyer,colleague);
 insert into public.provider_profiles(id,user_id,business_name,handle) values(carrier,hauler,'Example hauler','invite-hauler-'||substr(carrier::text,1,8));
 insert into public.company_pages(provider_profile_id,published,account_name) values(carrier,true,'Example hauler');
 insert into public.organizations(id,name,handle,type) values(organization,'Example fleet','invite-fleet-'||substr(organization::text,1,8),'TRANSPORT_COMPANY');
 insert into public.organization_members(user_id,organization_id,membership_role) values(fleet,organization,'OWNER'),(driver,organization,'DRIVER');
 insert into public.business_workspaces(id,name,handle,kind) values(workspace,'Example buyer','invite-buyer-'||substr(workspace::text,1,8),'SHIPPER'),
 (other_workspace,'Second workspace','invite-other-'||substr(other_workspace::text,1,8),'SHIPPER');
 insert into public.business_workspace_members(workspace_id,user_id,role,can_view_capacity) values
 (workspace,buyer,'OWNER',true),(workspace,colleague,'STAFF',true),(other_workspace,buyer,'OWNER',true);
 -- Eligible fixture: current owner ID, business license and address evidence.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=buyer;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(buyer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');

 -- Eligible fixture: current owner ID, business license and address evidence.
 update public.profiles set first_name=coalesce(nullif(btrim(first_name),''),'Synthetic') where id=buyer;
 perform public.review_managed_verification((select p.id from public.profiles p where p.role='ADMIN' and p.active order by p.id limit 1),
  public.submit_managed_verification(buyer,jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',other_workspace,
   'verification_type',doc.kind,'document_name','Synthetic '||doc.kind,'storage_path','supabase://verification/verification/eligible-'||other_workspace||'-'||doc.kind||'.pdf',
   'original_name','synthetic.pdf','mime_type','application/pdf','expires_on',current_date+30)),
  'APPROVED','Synthetic current owner and business evidence for an eligible test fixture.')
 from unnest(array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']) doc(kind)
 where not exists(select 1 from jsonb_array_elements(public.business_document_badges(other_workspace)) badge where badge->>'type'=doc.kind and badge->>'verified'='true');


 perform pg_temp.invite_denied(format('select public.manage_partner_invite(%L,null,null,%L)',driver,pg_temp.invite_create(a,buyer_email)),'PARTNER_INVITE_ACCOUNT_REQUIRED');
 perform pg_temp.invite_denied(format('select public.manage_partner_invite(%L,%L,1,%L)',colleague,workspace,pg_temp.invite_create(a,provider_email)),'PARTNER_INVITE_ACCOUNT_REQUIRED');
 result:=public.manage_partner_invite(buyer,workspace,1,pg_temp.invite_create(a,provider_email));
 perform pg_temp.invite_assert(result->>'status'='PENDING' and public.preview_partner_invite(a)->>'audience'='PROVIDER','INVITE_CREATION');
 perform pg_temp.invite_assert(not(public.preview_partner_invite(a)?'recipientHint') and not(public.preview_partner_invite(a)?'senderName'),'INVITE_PUBLIC_PREVIEW_MINIMAL');
 perform pg_temp.invite_denied(format('select public.claim_partner_invite(%L,null,null,%L,true)',driver,a),'PARTNER_INVITE_RECIPIENT');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=hauler;
 perform pg_temp.invite_denied(format('select public.claim_partner_invite(%L,null,null,%L,false)',hauler,a),'PARTNER_INVITE_ACCOUNT_REQUIRED');
 perform pg_temp.invite_denied(format('select public.claim_partner_invite(%L,null,null,%L,true)',hauler,a),'PARTNER_INVITE_ACCOUNT_REQUIRED');
 update auth.users set raw_app_meta_data='{}' where id=hauler;
 perform pg_temp.invite_assert(public.claim_partner_invite(hauler,null,null,a,false)->>'senderName'='Example buyer','VERIFIED_PREVIEW');
 perform pg_temp.invite_assert(not exists(select from public.account_connections where requester_id=workspace),'PREVIEW_CLAIMED_INVITE');
 perform pg_temp.invite_assert(public.claim_partner_invite(hauler,null,null,a,true)->>'status'='ACCEPTED','BUSINESS_INVITE_ACCEPTED');
 perform pg_temp.invite_denied(format('select public.claim_partner_invite(%L,null,null,%L,true)',hauler,a),'PARTNER_INVITE_UNAVAILABLE');

 perform public.manage_partner_invite(hauler,null,null,pg_temp.invite_create(b,buyer_email));
 perform pg_temp.invite_denied(format('select public.claim_partner_invite(%L,%L,1,%L,true)',colleague,other_workspace,b),'PARTNER_INVITE_RECIPIENT');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=hauler;
 perform pg_temp.invite_denied(format('select public.claim_partner_invite(%L,%L,1,%L,true)',buyer,other_workspace,b),'PARTNER_INVITE_UNAVAILABLE');
 update auth.users set raw_app_meta_data='{}' where id=hauler;
 perform pg_temp.invite_assert(public.claim_partner_invite(buyer,other_workspace,1,b,true)->>'status'='PENDING','PROVIDER_INVITE_REQUESTED');
 update auth.users set raw_app_meta_data='{"fixture_source":"loadgistic"}' where id=hauler;
 perform pg_temp.invite_denied(format('select public.decide_account_connection(%L,%L,%L)',hauler,
  (select id from public.account_connections where requester_id=other_workspace and recipient_id=carrier and status='PENDING'),'ACCEPT'),'DIRECTORY_FORBIDDEN');
 update auth.users set raw_app_meta_data='{}' where id=hauler;
 perform pg_temp.invite_assert(exists(select from public.account_connections where requester_id=other_workspace and recipient_id=carrier and status='PENDING')
  and exists(select from public.account_connections where requester_id=workspace and recipient_id=carrier and status='ACCEPTED'),'CLAIM_WORKSPACE_SCOPE');
 perform pg_temp.invite_assert(not exists(select from public.account_capacity_grants g join public.account_connections x on x.id=g.connection_id where x.recipient_id=carrier),'INVITE_CREATED_CAPACITY_GRANT');

 perform public.manage_partner_invite(hauler,null,null,pg_temp.invite_create(c,buyer_email));
 result:=public.manage_partner_invite(hauler,null,null,pg_temp.invite_create(d,buyer_email));
 perform pg_temp.invite_denied(format('select public.preview_partner_invite(%L)',c),'PARTNER_INVITE_UNAVAILABLE');
 perform pg_temp.invite_assert(public.manage_partner_invite(hauler,null,null,jsonb_build_object('action','REVOKE','id',result->>'id'))->>'status'='REVOKED','REVOKE_INVITE');
 perform pg_temp.invite_denied(format('select public.preview_partner_invite(%L)',d),'PARTNER_INVITE_UNAVAILABLE');
 perform public.manage_partner_invite(hauler,null,null,pg_temp.invite_create(e,buyer_email));
 update loadgistic_identity.partner_invites set expires_at=clock_timestamp()-interval '1 minute' where token_digest=e;
 perform pg_temp.invite_denied(format('select public.claim_partner_invite(%L,%L,1,%L,true)',buyer,workspace,e),'PARTNER_INVITE_UNAVAILABLE');
 perform pg_temp.invite_assert(not has_function_privilege('anon','public.preview_partner_invite(text)','EXECUTE')
  and not has_function_privilege('authenticated','public.claim_partner_invite(uuid,uuid,bigint,text,boolean)','EXECUTE')
  and not has_function_privilege('authenticated','loadgistic_identity.partner_same_scope(text,uuid,text,uuid)','EXECUTE')
  and not has_table_privilege('service_role','loadgistic_identity.partner_invites','SELECT'),'INVITE_SERVICE_PRIVILEGES');
 raise notice 'PASS: verified recipient, both invitation directions, explicit claim, scoped workspaces, no grants, revocation, replay, expiry and privileges';
end $test$;
rollback;
