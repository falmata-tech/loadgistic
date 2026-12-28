-- Run on an initialized local Loadgistic seed. No committed changes.
begin;
do $test$
declare
 actor uuid := (select id from auth.users where email='transporter@loadgistic.local');
 broker uuid := (select id from auth.users where email='network-broker@loadgistic.local');
 workspace uuid := (select id from public.business_workspaces where handle='example-network-broker');
 proc regprocedure;
 ref text;
 old_result jsonb;
 new_result jsonb;
begin
 foreach proc in array array[
   'public.logistics_directory_page(text,text,text,boolean,uuid)'::regprocedure,
   'public.provider_business_directory_v2(uuid,text,integer,integer)'::regprocedure,
   'public.provider_business_directory(uuid,text,integer,integer)'::regprocedure,
   'public.business_capacity_search_v2(uuid,uuid,text,integer)'::regprocedure
 ] loop
  if has_function_privilege('anon',proc,'execute') or has_function_privilege('authenticated',proc,'execute')
   or not has_function_privilege('service_role',proc,'execute') then raise exception 'DIRECTORY_SCOPE_CHANGED';end if;
 end loop;
 if actor is null or broker is null or workspace is null then raise exception 'NEED_LOCAL_NETWORK_FIXTURES';end if;
 delete from loadgistic_identity.hidden_example_preferences where user_id in (actor,broker);
 select d.payload->>'handle' into ref from public.provider_business_directory_v2(actor,'',0,30) d
  where d.payload->'example'='true'::jsonb limit 1;
 if ref is null then raise exception 'DIRECTORY_FIXTURE_MISSING';end if;
 if not exists(select 1 from public.provider_business_directory(actor,ref,0,12) d
  where d.payload->>'handle'=ref and not d.payload?'example') then raise exception 'LEGACY_PAYLOAD_CHANGED';end if;
 if has_function_privilege('anon','loadgistic_identity.logistics_service_pattern(text)','execute')
   or has_function_privilege('authenticated','loadgistic_identity.logistics_service_pattern(text)','execute')
   or has_function_privilege('service_role','loadgistic_identity.logistics_service_pattern(text)','execute')
 then raise exception 'LOGISTICS_SERVICE_HELPER_EXPOSED';end if;
 -- Expand exact service words only, without treating handles or wildcard
 -- characters as service queries. The authoritative name and contact remain intact.
 if not exists(select from public.logistics_directory_page('3PL','','',false,null) r
     where r->>'handle'='tana-3pl' and r->'phone'='null'::jsonb and r->'example'='true'::jsonb)
   or not exists(select from public.logistics_directory_page('freight forwarding','','',false,actor) r where r->>'handle'='biftu-forwarding')
   or not exists(select from public.logistics_directory_page('brokers','','',false,actor) r where r->>'handle'='abay-grain')
   or exists(select from public.logistics_directory_page('@3PL','','',false,actor) r where r->>'handle'='tana-3pl')
   or exists(select from public.logistics_directory_page('3PL%','','',false,actor) r where r->>'handle'='tana-3pl')
   or exists(select from public.logistics_directory_page('3PL','tana-3pl','',false,null) r where r->>'handle'='tana-3pl')
   or not exists(select from public.provider_business_directory_v2(actor,'third party logistics',0,30) d
     where d.payload->>'handle'='tana-3pl' and d.payload->'example'='true'::jsonb)
 then raise exception 'LOGISTICS_DIRECTORY_ALIAS_SCOPE_CHANGED';end if;
 old_result:=public.business_capacity_search(broker,workspace,'',1);
 new_result:=public.business_capacity_search_v2(broker,workspace,'',1);
 if jsonb_array_length(new_result->'items')=0 or exists(select 1 from jsonb_array_elements(new_result->'items') r where r->'example' is distinct from 'true'::jsonb)
    or old_result is distinct from jsonb_set(new_result,'{items}',(select jsonb_agg(r-'example' order by n) from jsonb_array_elements(new_result->'items') with ordinality t(r,n)))
 then raise exception 'DISPATCH_SEARCH_PROJECTION_CHANGED';end if;
 insert into loadgistic_identity.hidden_example_preferences(user_id) values(actor),(broker);
 if exists(select 1 from public.provider_business_directory_v2(actor,ref,0,30) d where d.payload->'example'='true'::jsonb)
  or exists(select from public.logistics_directory_page('3pl','','',false,actor) r where r->'example'='true'::jsonb)
  or exists(select from public.provider_business_directory_v2(actor,'freight forwarding',0,30) d where d.payload->'example'='true'::jsonb)
  or exists(select 1 from public.provider_business_directory(actor,ref,0,30) d where d.payload->>'handle'=ref)
  or exists(select 1 from jsonb_array_elements(public.business_capacity_search_v2(broker,workspace,'',1)->'items') r where r->'example'='true'::jsonb)
 then raise exception 'HIDDEN_EXAMPLE_LISTED';end if;
end $test$;
rollback;
