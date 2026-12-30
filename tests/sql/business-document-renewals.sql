-- FEAT-VER-001. Existing login, submission, review and opt-in commands
-- with fictional identities and file references. Nothing commits.
begin;
set local statement_timeout='30s';
set local search_path=public,extensions,pg_temp;
create function pg_temp.require385(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label;end if;end $$;

do $case$
declare
 owner_id uuid:=gen_random_uuid(); reviewer_id uuid:=gen_random_uuid(); actor uuid;
 city_ref text; workspace uuid; token text:='sup385-'||left(replace(gen_random_uuid()::text,'-',''),12);
 kind text; proof jsonb; old_id uuid; new_id uuid; record_id uuid; stage text; target_kind text;
 decision text; rev bigint; original jsonb; summary jsonb; history jsonb; role_name text;
begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  perform pg_temp.require385(not has_function_privilege(role_name,
   'loadgistic_identity.latest_business_request(uuid,public.verification_type,text)','EXECUTE')
   and not has_function_privilege(role_name,
   'loadgistic_identity.approved_business_request(uuid,public.verification_type)','EXECUTE'),
   'INTERNAL_FUNCTION_EXPOSED');
 end loop;
 foreach actor in array array[owner_id,reviewer_id] loop
  insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_app_meta_data,raw_user_meta_data)
   values(actor,'qa-doc-renewal-'||actor||'@example.invalid',now(),now(),'{}','{}');
 end loop;
 update profiles set role='SHIPPER',active=true,first_name='Synthetic',last_name='Owner' where id=owner_id;
 update profiles set role='ADMIN',active=true where id=reviewer_id;
 perform accept_content_policy(owner_id,'2026-10-09');
 select id into strict city_ref from place_catalog where normalized_name='addis ababa'
  and latitude is not null and longitude is not null order by id limit 1;

 workspace:=(logistics_workspace_create(owner_id,jsonb_build_object('name','Synthetic renewal',
  'handle',token,'kind','LOGISTICS_PROVIDER','cityPlaceRef',city_ref))->>'id')::uuid;
 foreach kind in array array['IDENTITY','BUSINESS_ADDRESS','BUSINESS_LICENSE'] loop
  record_id:=submit_managed_verification(owner_id,jsonb_build_object(
   'subject_type','BUSINESS_WORKSPACE','subject_id',workspace,'verification_type',kind,
   'document_name',token||'-'||kind,
   'storage_path','supabase://verification/verification/synthetic-'||workspace||'-'||kind||'.pdf',
   'original_name','audit.pdf','mime_type','application/pdf','expires_on',current_date+10));
  perform review_managed_verification(reviewer_id,record_id,'APPROVED','Synthetic evidence reviewed.');
 end loop;
 perform pg_temp.require385(business_network_active(workspace),'ORIGINAL_ACTIVATION');
 -- A submitter can represent multiple workspaces. Review must bind the
 -- filing to the right business and remain restricted to Trust staff.
 begin
  perform managed_verification_review_page(owner_id,'ALL','@'||token,0,1);
  raise exception 'OWNER_ACCESSED_REVIEW_QUEUE';
 exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 perform pg_temp.require385(
  not has_function_privilege('authenticated','public.managed_verification_review_page(uuid,text,text,integer,integer)','EXECUTE')
  and not has_function_privilege('anon','public.managed_verification_review_page(uuid,text,text,integer,integer)','EXECUTE')
  and has_function_privilege('service_role','public.managed_verification_review_page(uuid,text,text,integer,integer)','EXECUTE')
  and (select count(*)=1 and max(v.total_count)=3 from managed_verification_review_page(reviewer_id,'ALL','@'||token,0,1) v)
  and (select count(*)=3 and bool_and(v.payload @> jsonb_build_object(
       'business_name','Synthetic renewal','business_handle',token,'subject_id',workspace)
    and case when v.payload->>'verification_type'='BUSINESS_LICENSE' then v.payload @> '{"logistics_registration":true}'
             else not v.payload?'logistics_registration' end
    and not (v.payload ?| array['identity_digest','storage_path','renewal_of']))
    from managed_verification_review_page(reviewer_id,'APPROVED','@'||token,0,50) v)
  and exists(select from managed_verification_review_page(reviewer_id,'ALL','Synthetic renewal',0,50) v
    where v.payload->>'subject_id'=workspace::text),
  'TRUST_QUEUE_BUSINESS_CONTEXT');
 foreach kind in array array['IDENTITY','BUSINESS_ADDRESS','BUSINESS_LICENSE'] loop
  old_id:=loadgistic_identity.approved_business_request(workspace,kind::public.verification_type);
  select to_jsonb(r) into strict original from verification_requests r where id=old_id;
  proof:=jsonb_build_object('subject_type','BUSINESS_WORKSPACE','subject_id',workspace,
    'verification_type',kind,'document_name',token||'-renewal',
    'storage_path','supabase://verification/verification/renewal-'||workspace||'-'||kind||'.pdf',
    'original_name','renewed.pdf','mime_type','application/pdf','expires_on',current_date+365);
  begin
   perform submit_managed_verification(owner_id,proof);raise exception 'DUPLICATE_FALLTHROUGH';
  exception when others then if sqlerrm<>'VERIFICATION_ALREADY_SUBMITTED' then raise;end if;end;
  proof:=proof||jsonb_build_object('renewing_expires_on',current_date+10);
  begin
   perform submit_managed_verification(reviewer_id,proof);raise exception 'NONOWNER_SUBMISSION';
  exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
  foreach summary in array array[
    jsonb_build_object('renewing_expires_on',current_date+5),
    jsonb_build_object('expires_on',current_date+10),
    jsonb_build_object('expires_on',current_date+1),
    jsonb_build_object('expires_on',null)] loop
   begin
    perform submit_managed_verification(owner_id,proof||summary);raise exception 'INVALID_RENEWAL';
   exception when others then if sqlerrm<>'VERIFICATION_RENEWAL_CHANGED' then raise;end if;end;
  end loop;
  foreach decision in array array['MORE_INFO','REJECTED','APPROVED'] loop
   new_id:=submit_managed_verification(owner_id,proof||jsonb_build_object('storage_path',
     'supabase://verification/verification/'||gen_random_uuid()||'.pdf'));
   perform pg_temp.require385(
    (select renewal_of=old_id from business_verification_contexts where request_id=new_id)
    and business_network_active(workspace)
    and business_workspace_permission(owner_id,workspace,'CAPACITY')
    and loadgistic_identity.approved_business_request(workspace,kind::public.verification_type)=old_id
    and exists(select from managed_verification_review_page(reviewer_id,'ALL',token,0,50) v
     where v.payload->>'id'=new_id::text and v.payload->>'renewing_expires_on'=(current_date+10)::text
      and not (v.payload ?| array['identity_digest','renewal_of','superseded']))
    and exists(select from managed_verification_review_page(reviewer_id,'ALL',token,0,50) v
     where v.payload->>'id'=old_id::text and not v.payload?'superseded'),
    'RENEWAL_UNDER_REVIEW');
   summary:=business_verification_documents(owner_id,workspace);
   perform pg_temp.require385(
    exists(select from jsonb_array_elements(summary->'documents') v where v->>'type'=kind
      and v->>'verified'='true' and v->>'expiresOn'=(current_date+10)::text)
    and exists(select from jsonb_array_elements(summary->'requests') r
     where r->>'id'=new_id::text and r->>'status'='PENDING')
    and not summary::text like '%renewal_of%','OWNER_STATUS');
   begin
    perform submit_managed_verification(owner_id,proof);raise exception 'SECOND_PENDING';
   exception when others then if sqlerrm<>'VERIFICATION_ALREADY_SUBMITTED' then raise;end if;end;
   begin
    perform review_managed_verification(reviewer_id,old_id,'REJECTED','Stale approval');
    raise exception 'STALE_REVIEW';
   exception when others then if sqlerrm<>'VERIFICATION_SUBJECT_CHANGED' then raise;end if;end;
   if kind='IDENTITY' then
    update profiles set first_name='Updated' where id=owner_id;
    perform pg_temp.require385(not business_network_active(workspace),'CURRENT_IDENTITY_CHANGED');
    update profiles set first_name='Synthetic' where id=owner_id;
   end if;
   -- Simulate the expiry boundary while the renewal is still pending.
   update verification_requests set expires_on=current_date-1 where id=old_id;
   perform pg_temp.require385(not business_network_active(workspace),'PENDING_EXTENDED_APPROVAL');
   update verification_requests set expires_on=current_date+10 where id=old_id;
   perform review_managed_verification(reviewer_id,new_id,decision,'Synthetic renewal review.');
   perform pg_temp.require385(business_network_active(workspace)
     and loadgistic_identity.approved_business_request(workspace,kind::public.verification_type)
       =case when decision='APPROVED' then new_id else old_id end
     and (select to_jsonb(r)=original from verification_requests r where r.id=old_id),'APPROVAL_LOST');
  end loop;
  -- A later approval must not revive the predecessor even if shortened.
  update verification_requests set expires_on=current_date-1 where id=new_id;
  perform pg_temp.require385(not business_network_active(workspace),'SUPERSEDED_APPROVAL_REVIVED');
  update verification_requests set expires_on=current_date+365 where id=new_id;
 end loop;
 raise notice 'PASS385. Explicit renewals preserve only the linked approval until replacement or expiry.';
end $case$;
rollback;
