-- Carry the stored transporter model through existing authorized reads.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030353);

do $migration$
declare patch record; definition text;
begin
 for patch in select * from (values
  ('public.transporter_directory_page(text,text)'::regprocedure,$from$'company',a.organization_id is not null,'trucks',trucks.items$from$,$to$'company',a.organization_id is not null,
  'operatingModel',public.transporter_operating_model(a.organization_id,a.provider_profile_id),'trucks',trucks.items$to$),
  ('public.public_provider_page_details(uuid,uuid)'::regprocedure,$from$'public_name',identity->>'account_name','cover_video_id',cover$from$,$to$'public_name',identity->>'account_name','cover_video_id',cover,
    'operating_model',public.transporter_operating_model(requested_organization_id,requested_provider_profile_id)$to$),
  ('public.capacity_search_metadata(jsonb)'::regprocedure,$from$'account_name',identity->>'account_name','manager_name',identity->>'manager_name'$from$,$to$'account_name',identity->>'account_name','manager_name',identity->>'manager_name',
  'kind',case public.transporter_operating_model(nullif(item->>'provider_organization_id','')::uuid,nullif(item->>'provider_profile_id','')::uuid)
    when 'FLEET_TRANSPORTER' then 'COMPANY' when 'OWNER_OPERATOR' then 'OWNER_OPERATOR' else 'SELF_MANAGED_DRIVER' end$to$),
  ('public.featured_provider_candidates_scoped(text[],text[])'::regprocedure,$from$case when candidate.provider_organization_id is not null then 'FLEET_TRANSPORTER'
      when coalesce(evidence.has_ownership,false) then 'OWNER_OPERATOR'
      else 'SELF_MANAGED_DRIVER' end as provider_kind$from$,$to$public.transporter_operating_model(candidate.provider_organization_id,candidate.provider_profile_id) as provider_kind$to$),
  ('public.managed_admin_operation_record(uuid,text,uuid,text)'::regprocedure,$from$case when application.application_type='OWNER_OPERATOR' then 'OWNER_OPERATOR' else 'SELF_MANAGED_DRIVER' end$from$,$to$public.transporter_operating_model(null,provider.id)$to$),
  ('public.managed_admin_operations_page(uuid,text,text,integer,integer)'::regprocedure,$from$'PROVIDER_PROFILE',provider.business_name,'SELF_MANAGED_DRIVER',provider.city$from$,$to$'PROVIDER_PROFILE',provider.business_name,public.transporter_operating_model(null,provider.id),provider.city$to$),
  ('loadgistic_identity.partner_discovery_summary(text,uuid)'::regprocedure,$from$if provider.full_profile then return public.directory_account_summary(target_kind,target_id);end if;
 return jsonb_build_object('kind',target_kind,'id',target_id,'name',provider.name,'handle',provider.handle,'managerName',null,'city',provider.city);$from$,$to$if provider.full_profile then
  return public.directory_account_summary(target_kind,target_id)||jsonb_build_object('operatingModel',
   public.transporter_operating_model(case when target_kind='ORGANIZATION' then target_id end,case when target_kind='PROVIDER_PROFILE' then target_id end));
 end if;
 return jsonb_build_object('kind',target_kind,'id',target_id,'name',provider.name,'handle',provider.handle,'managerName',null,'city',provider.city,
  'operatingModel',public.transporter_operating_model(case when target_kind='ORGANIZATION' then target_id end,case when target_kind='PROVIDER_PROFILE' then target_id end));$to$)
 ) as changes(routine,old_source,new_source) loop
  definition:=pg_get_functiondef(patch.routine);
  if strpos(definition,patch.old_source)=0
   or strpos(substr(definition,strpos(definition,patch.old_source)+length(patch.old_source)),patch.old_source)>0
  then raise exception 'TRANSPORTER_MODEL_PROJECTION_CHANGED: %',patch.routine;end if;
  execute replace(definition,patch.old_source,patch.new_source);
 end loop;
end $migration$;
notify pgrst,'reload schema';
commit;
