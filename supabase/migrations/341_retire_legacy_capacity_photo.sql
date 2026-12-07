-- FEAT-CSP-001. Capacity reports cannot attach a new photo outside the current-trip capture flow.
begin;
set local lock_timeout='5s';

do $capture_only$
declare
 definition text:=pg_get_functiondef('public.publish_provider_capacity(uuid,jsonb)'::regprocedure);
 anchor text:=' -- This command authorizes the publisher and locks the same vehicle as Loading.';
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then
  raise exception 'CAPACITY_REPORT_PHOTO_GUARD_DRIFT';
 end if;
 execute replace(definition,anchor,$guard$ if nullif(btrim(command->>'photo_storage_path'),'') is not null then
  raise exception 'CARGO_PHOTO_CAPTURE_REQUIRED';
 end if;
$guard$||anchor);
end $capture_only$;

notify pgrst,'reload schema';
commit;
