-- FEAT-MKT-001. Preserve the live grants, offset, ranking and filters of the
-- installed search. Older servers strictly validate the result object.
begin;
set local lock_timeout='3s';
do $scope$
declare
 source text:=pg_get_functiondef('public.business_capacity_search(uuid,uuid,text,integer)'::regprocedure);
 step record;
begin
 for step in select * from (values
  ($old$FUNCTION public.business_capacity_search($old$,$new$FUNCTION public.business_capacity_search_v2($new$),
  ($old$meta->'owner_documents' as documents from facts$old$,
   $new$meta->'owner_documents' as documents,
   public.capacity_example_account((payload->>'provider_organization_id')::uuid,
     (payload->>'provider_profile_id')::uuid) is true as example_account from facts$new$),
  ($old$count(*) as matching_trucks,$old$,
   $new$bool_and(example_account) as example,count(*) as matching_trucks,$new$)
 ) as patch(old_text,new_text)
 loop
  if array_length(string_to_array(source,step.old_text),1) is distinct from 2 then
   raise exception 'UNEXPECTED_BUSINESS_CAPACITY_SEARCH';
  end if;
  source:=replace(source,step.old_text,step.new_text);
 end loop;
 execute source;
end $scope$;
revoke all on function public.business_capacity_search_v2(uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.business_capacity_search_v2(uuid,uuid,text,integer) to service_role;
notify pgrst,'reload schema';
commit;
