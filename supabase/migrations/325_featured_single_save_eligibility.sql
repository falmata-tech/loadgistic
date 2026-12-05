-- FEAT-FTR-001. Check eligibility close to the write without a duplicate global scan.
begin;
set local lock_timeout='3s';

do $migration$
declare
 definition text:=pg_get_functiondef('public.save_managed_featured_provider_day(uuid,jsonb)'::regprocedure);
 initial_scan text:=$scan$  -- The SQL eligibility function is SECURITY DEFINER and authoritative. Its
  -- complete result is reused only inside this one locked save transaction.
  select coalesce(jsonb_agg(to_jsonb(link) order by link.provider_key,link.vehicle_id),'[]'::jsonb)
    into eligible_accounts from public.featured_eligible_account_links() link;
$scan$;
 lookup text:=$lookup$    select link.provider_key into account_value
      from jsonb_to_recordset(eligible_accounts) as link(
        provider_key text,provider_organization_id uuid,provider_profile_id uuid)
      where link.provider_organization_id=vehicle_record.organization_id
        or link.provider_profile_id=vehicle_record.provider_profile_id;$lookup$;
 final_check text:='select provider_key from public.featured_eligible_account_links()';
begin
 if (length(definition)-length(replace(definition,initial_scan,'')))/length(initial_scan)<>1
  or (length(definition)-length(replace(definition,lookup,'')))/length(lookup)<>1
  or (length(definition)-length(replace(definition,final_check,'')))/length(final_check)<>1 then
  raise exception 'FEATURED_SAVE_ELIGIBILITY_DRIFT';
 end if;
 definition:=replace(replace(definition,initial_scan,''),'vehicle_record public.vehicles%rowtype;eligible_accounts jsonb;',
  'vehicle_record public.vehicles%rowtype;');
 definition:=replace(definition,lookup,$replacement$    account_value:=case when vehicle_record.organization_id is not null
      then 'organization:'||vehicle_record.organization_id::text
      else 'profile:'||vehicle_record.provider_profile_id::text end;$replacement$);
 definition:=replace(definition,'  -- Refresh account eligibility immediately before the writer. Vehicle policy
  -- and assignment checks above, plus the retained slot-writer checks below,
  -- still apply to each selected vehicle; a revoked account never publishes
  -- merely because it was eligible at the start of this command.',
  '  -- Check current account eligibility immediately before the writer. The
  -- selected vehicle must also pass policy and assignment checks.');
 execute definition;
end $migration$;

commit;
