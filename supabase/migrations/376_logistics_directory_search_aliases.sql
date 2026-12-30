-- FEAT-CON-001 / FEAT-MKT-001. Expand only exact service terms against
-- eligible business names. Keep existing viewer scope, literal handles,
-- business-phone protections, result shape and pagination.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

-- No user input is interpolated into patterns. Resolve once per request.
create function loadgistic_identity.logistics_service_pattern(term text)
returns text language sql immutable strict security invoker set search_path=pg_catalog,pg_temp as $$
 select case
  when cleaned in ('3pl','3 pl','third party logistics') then '\m(3pl|third[ -]+party[ -]+logistics)\M'
  when cleaned in ('forwarder','forwarders','forwarding','freight forwarder','freight forwarders','freight forwarding') then '\m(forwarders?|forwarding)\M'
  when cleaned in ('broker','brokers','brokerage','brokerages','freight broker','freight brokers','freight brokerage','freight brokerages') then '\m(brokers?|brokerages?)\M'
 end
 from (select regexp_replace(lower(btrim(term)),'[[:space:]-]+',' ','g') as cleaned) normalized
$$;
revoke all on function loadgistic_identity.logistics_service_pattern(text) from public,anon,authenticated,service_role;

do $scope$
declare
 source text;
 original text;
 updated text;
begin
 select pg_get_functiondef('public.logistics_directory_page(text,text,text,boolean,uuid)'::regprocedure) into strict source;
 original:=$old$handle_query text:=ltrim(escaped_query,'@');$old$;
 updated:=$new$handle_query text:=ltrim(escaped_query,'@');
 service_pattern text:=loadgistic_identity.logistics_service_pattern(query);$new$;
 if strpos(source,original)=0 then raise exception 'LOGISTICS_SEARCH_UNEXPECTED_DEFINITION';end if;
 source:=replace(source,original,updated);
 original:=$old$   or (query not like '@%' and lower(w.name) like '%'||escaped_query||'%')$old$;
 updated:=$new$   or (query not like '@%' and lower(w.name) like '%'||escaped_query||'%')
   or (service_pattern is not null and lower(w.name) ~ service_pattern)$new$;
 if strpos(source,original)=0 then raise exception 'LOGISTICS_SEARCH_UNEXPECTED_DEFINITION';end if;
 source:=replace(source,original,updated);
 execute source;
 select pg_get_functiondef('public.provider_business_directory_v2(uuid,text,integer,integer)'::regprocedure) into strict source;
 original:=$old$hide_examples boolean;$old$;
 updated:=$new$hide_examples boolean;
 service_pattern text:=loadgistic_identity.logistics_service_pattern(query);$new$;
 if strpos(source,original)=0 then raise exception 'LOGISTICS_SEARCH_UNEXPECTED_DEFINITION';end if;
 source:=replace(source,original,updated);
 original:=$old$  from visible v where query='' or not exists($old$;
 updated:=$new$  from visible v where query='' or (service_pattern is not null and lower(v.name) ~ service_pattern) or not exists($new$;
 if strpos(source,original)=0 then raise exception 'LOGISTICS_SEARCH_UNEXPECTED_DEFINITION';end if;
 source:=replace(source,original,updated);
 execute source;
end $scope$;
commit;
