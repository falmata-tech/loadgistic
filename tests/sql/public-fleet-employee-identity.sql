-- Normal roles and ordinary publication/activation writes. All records roll back.
begin;
create function pg_temp.check294(ok boolean,label text) returns void language plpgsql as $$begin if ok is not true then raise exception 'PUBLIC_OWNER_CHECK:%',label;end if;end$$;
do $test$
declare employee uuid:=gen_random_uuid(); manager uuid:=gen_random_uuid(); admin_user uuid:=gen_random_uuid();
 company uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid(); own_truck uuid:=gen_random_uuid();
 fleet_handle text:='fleet-'||left(company::text,8); personal_name text:='driver-'||left(employee::text,8);
 provider_handle text:='independent-'||left(provider::text,8); candidate uuid:=gen_random_uuid(); invitation uuid; denied boolean:=false;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
 select id,id||'@example.test',now(),'{}'::jsonb from unnest(array[employee,manager,admin_user,candidate]) x(id);
 update public.profiles set role='ADMIN',active=true where id=admin_user;
 update public.profiles set role='TRANSPORTER',active=true where id=manager;
 insert into public.organizations(id,name,handle,type,public_visibility) values(company,'Published independent test fleet',fleet_handle,'TRANSPORT_COMPANY','PUBLIC');
 insert into public.organization_members(user_id,organization_id,membership_role) values(manager,company,'OWNER');
 insert into public.company_pages(organization_id,published,directory_listed) values(company,true,true);
 perform public.accept_content_policy(manager,'2026-10-09');
 perform public.claim_user_username(employee,personal_name);
 perform public.fleet_register_driver(manager,employee,jsonb_build_object('name','Assigned driver','phone','+251900000293','email',employee||'@example.test'));
 perform pg_temp.check294(not exists(select from public.provider_profiles where user_id=employee),'fleet registration created a personal provider');
 perform pg_temp.check294(not exists(select from public.account_public_handles where handle=personal_name) and public.resolve_public_provider_handle(personal_name) is null and not exists(select from public.transporter_directory_page('',personal_name)),'private employee became discoverable');
 perform pg_temp.check294(public.resolve_public_provider_handle(fleet_handle)->>'id'=company::text,'actual published fleet inaccessible');
 -- Simulate a contradictory preexisting personal page record on an employed user.
 insert into public.provider_profiles(id,user_id,business_name,handle,public_visibility) values(provider,employee,'Separate transport business',provider_handle,'PUBLIC');
 insert into public.company_pages(provider_profile_id,published,directory_listed) values(provider,true,true);
 perform pg_temp.check294(public.resolve_public_provider_handle(provider_handle) is null and public.public_provider_page_details(null,provider) is null and not exists(select from public.transporter_directory_page('',provider_handle)),'unsubstantiated employee page accessible');
 insert into public.vehicles(id,provider_profile_id,label,category,make,model,cargo_configuration,plate,use_basis,active)
 values(own_truck,provider,'Independent vehicle','Cargo van','Synthetic','Cargo van','Cargo van','OWN-'||left(own_truck::text,8),'OWNED',true);
 perform pg_temp.check294(public.resolve_public_provider_handle(provider_handle)->>'id'=provider::text and public.public_provider_page_details(null,provider) is not null,'independent owner also employed by a separate fleet');
 perform pg_temp.check294(public.resolve_public_provider_handle(personal_name) is null,'private employee alias published by independent business');
 perform public.managed_admin_record_command(admin_user,'USER',employee,'{"action":"SET_ACTIVE","active":false}'::jsonb);
 perform pg_temp.check294(public.resolve_public_provider_handle(provider_handle) is null and public.public_provider_page_details(null,provider) is null,'suspended account remains published');
 perform public.managed_admin_record_command(admin_user,'USER',employee,'{"action":"SET_ACTIVE","active":true}'::jsonb);
 perform pg_temp.check294(public.resolve_public_provider_handle(provider_handle) is not null,'re-activated independent publisher remains unavailable');
 update public.company_pages set published=false where provider_profile_id=provider;
 perform pg_temp.check294(public.resolve_public_provider_handle(provider_handle) is null and public.public_provider_page_details(null,provider) is null,'independent opt-out ignored');
 -- Independently-owned, already active providers cannot be silently converted by
 -- accepting a fleet invitation.
 update public.profiles set active=true,role='DRIVER' where id=candidate;
 insert into public.provider_profiles(user_id,business_name,handle) values(candidate,'Existing independent','existing-'||left(candidate::text,8));
 invitation:=public.fleet_invite_driver(manager,jsonb_build_object('name','Synthetic invitee','phone','+251900000294','email',candidate||'@example.test'));
 begin perform public.fleet_accept_invitation(candidate,invitation);exception when others then if sqlerrm in('DRIVER_ACCOUNT_CONFLICT','INVITATION_NOT_AVAILABLE') then denied:=true;else raise;end if;end;
 perform pg_temp.check294(denied and not exists(select from public.drivers where user_id=candidate and organization_id=company),'active independent converted into fleet-only');
end $test$;
rollback;
