-- FEAT-CON-001. Search the same office city, coverage and introduction
-- displayed on a published listing. An @ prefix still means username only.
-- Numeric lookups must never match fragments of numbers in free text.
-- Replace only the viewer-scoped overload, preserving its service-only ACL.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

CREATE OR REPLACE FUNCTION public.logistics_directory_page(search_text text, after_handle text, only_handle text, hide_examples boolean, viewer_id uuid)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare query text:=lower(search_text);
 escaped_query text:=replace(replace(replace(query,'\','\\'),'%','\%'),'_','\_');
 digits text:=case when query ~ '^\+?[0-9 ().-]+$' then regexp_replace(query,'[^0-9]','','g') end;
 handle_query text:=ltrim(escaped_query,'@');
 service_pattern text:=loadgistic_identity.logistics_service_pattern(query);
begin
 if query is null or char_length(query)>100 or query~'[[:cntrl:]]' or after_handle is null or only_handle is null
  or (after_handle<>'' and after_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$')
  or (only_handle<>'' and (only_handle !~ '^[a-z0-9][a-z0-9_-]{2,59}$' or query<>'' or after_handle<>''))
  or hide_examples is null then raise exception 'LOGISTICS_PROFILE_INVALID_INPUT';end if;
 return query
 select jsonb_build_object('handle',w.handle,'name',w.name,'city',concat_ws(', ',p.name,p.country_name),
  'bio',w.public_profile_bio,'coverage',w.public_profile_coverage,'phone',case when flags.example then null else w.public_profile_phone end,'example',flags.example)
 from public.business_workspaces w
 join public.place_catalog p on p.id=w.city_place_ref and p.place_type in('city','town')
 cross join lateral (select loadgistic_identity.is_example_subject('BUSINESS',w.id) as example) flags
 where w.public_profile_published and w.active and w.kind='BROKER' and not w.review_workspace
  and w.handle collate "C">after_handle and (only_handle='' or w.handle=only_handle)
  and (query='' or (handle_query<>'' and w.handle collate "C" like handle_query||'%')
   or (query not like '@%' and (
     lower(w.name) like '%'||escaped_query||'%'
     or (digits is null and (
       strpos(lower(p.name),query)>0
       or strpos(lower(w.public_profile_coverage),query)>0
       or strpos(lower(w.public_profile_bio),query)>0
     ))
   ))
   or (service_pattern is not null and (lower(w.name) ~ service_pattern
     or lower(w.public_profile_bio) ~ service_pattern))
   or (not flags.example and length(digits) between 7 and 15 and w.public_profile_phone='+'||digits))
  and public.business_network_active(w.id) and
   case (select loadgistic_identity.directory_audience(viewer_id))
    when 'ALL' then (not hide_examples or not flags.example)
    when 'REAL' then not flags.example
    when 'DEMO' then flags.example
    else false end
 order by w.handle collate "C" limit 13;
end $function$;

commit;
