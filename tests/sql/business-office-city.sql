-- FEAT-ENT-001. Keep office city fixtures local to this transaction.
begin;
do $$
declare
 owner_id uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); workspace_id uuid; summary jsonb;
 city_a text:='office-city-test-'||gen_random_uuid(); city_b text:=city_a||'-other'; suburb text:=city_a||'-suburb';
 base_command jsonb; current_version bigint;
begin
 insert into auth.users(id,email,email_confirmed_at,last_sign_in_at,raw_user_meta_data)
 values(owner_id,owner_id||'@example.test',now(),now(),'{}'),(outsider,outsider||'@example.test',now(),now(),'{}');
 update public.profiles set role='SHIPPER',active=true,first_name='Office' where id in(owner_id,outsider);
 insert into public.place_catalog(id,name,normalized_name,place_type,latitude,longitude,source,parent_name)
 values(city_a,'Office fixture town','office fixture town','town',9,38,'TEST','Fixture district'),
 (city_b,'Office fixture town','office fixture town','town',11,39,'TEST','Other district'),
 (suburb,'Office fixture district','office fixture district','suburb',9,38,'TEST','Fixture district');

 summary:=public.business_workspace_create(owner_id,jsonb_build_object('name','Office source test','handle','office-city-'||substr(owner_id::text,1,16),'kind','SHIPPER','cityPlaceRef',city_a));
 workspace_id:=(summary->>'id')::uuid;
 if summary->>'cityPlaceRef' is distinct from city_a or summary->>'city' is distinct from 'Office fixture town, Fixture district, Ethiopia' then
  raise exception 'OFFICE_CITY_CREATE_READBACK';
 end if;
 if public.business_workspace_summary(outsider,workspace_id) is not null then raise exception 'OFFICE_CITY_TENANCY';end if;
 base_command:=jsonb_build_object('action','UPDATE_DETAILS','expectedVersion',1,'name','Changed name');
 begin
  perform public.business_workspace_command(outsider,workspace_id,base_command||jsonb_build_object('cityPlaceRef',city_b));
  raise exception 'OFFICE_CITY_FOREIGN_WRITE';
 exception when raise_exception then if sqlerrm<>'BUSINESS_FORBIDDEN' then raise;end if;end;
 foreach summary in array array[jsonb_build_object('city','Office fixture town'),jsonb_build_object('cityPlaceRef',suburb),jsonb_build_object('cityPlaceRef',city_a||'-missing')] loop
  begin
   perform public.business_workspace_command(owner_id,workspace_id,base_command||summary);
   raise exception 'OFFICE_CITY_INVALID_WRITE';
  exception when raise_exception then if sqlerrm<>'BUSINESS_CITY_REQUIRED' then raise;end if;end;
 end loop;
 begin
  perform public.business_workspace_command(owner_id,workspace_id,base_command||jsonb_build_object('cityPlaceRef',''));
  raise exception 'OFFICE_CITY_EMPTY_KEY_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'INVALID_BUSINESS_INPUT' then raise;end if;end;
 perform public.business_workspace_command(owner_id,workspace_id,base_command||jsonb_build_object('cityPlaceRef',city_b));
 summary:=public.business_workspace_directory(owner_id,workspace_id)->'workspace';
 if summary->>'cityPlaceRef' is distinct from city_b or summary->>'city' is distinct from 'Office fixture town, Other district, Ethiopia' then
  raise exception 'OFFICE_CITY_UPDATE_READBACK';
 end if;
 begin
  perform public.business_workspace_command(owner_id,workspace_id,base_command||jsonb_build_object('cityPlaceRef',null));
  raise exception 'OFFICE_CITY_STALE_CLEAR';
 exception when raise_exception then if sqlerrm<>'BUSINESS_REVISION_CONFLICT' then raise;end if;end;
 current_version:=(summary->>'version')::bigint;
 perform public.business_workspace_command(owner_id,workspace_id,base_command||jsonb_build_object('cityPlaceRef',null,'expectedVersion',current_version));
 if exists(select 1 from public.business_workspaces where id=workspace_id and (city is not null or city_place_ref is not null)) then raise exception 'OFFICE_CITY_CLEAR';end if;

 -- Existing office labels remain saved during both forms of name-only edit.
 update public.business_workspaces set city='Retained legacy office label' where id=workspace_id;
 current_version:=(select version from public.business_workspaces where id=workspace_id);
 perform public.business_workspace_command(owner_id,workspace_id,base_command||jsonb_build_object('expectedVersion',current_version));
 perform public.business_workspace_command(owner_id,workspace_id,base_command||jsonb_build_object('expectedVersion',current_version+1,'city','Retained legacy office label'));
 summary:=public.business_workspace_summary(owner_id,workspace_id);
 if summary->>'city' is distinct from 'Retained legacy office label' or summary->>'cityPlaceRef' is not null then raise exception 'OFFICE_CITY_LEGACY_CHANGED';end if;
end $$;
rollback;
