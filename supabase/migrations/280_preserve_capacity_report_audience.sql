-- Reporting space (including starting a planned route) must preserve the vehicle's
-- configured audiences. Only an explicit sharing operation changes those audiences.
begin;
do $patch$
declare def text; fallback text:=$old$  elsif vehicle.id is not null and public.capacity_sharing_mode(vehicle.id)<>'EXCLUSIVE' then
    perform public.set_provider_capacity_sharing(actor_user_id,vehicle.id,
     case when visibility_value='OPEN' then case when exists(select 1 from public.capacity_access_grants g where g.vehicle_id=vehicle.id
      and g.revoked_at is null and (g.expires_at is null or g.expires_at>now())) then 'BOTH' else 'PUBLIC' end else 'PRIVATE' end);
$old$;
begin
 def:=pg_get_functiondef('public.publish_provider_capacity_pre_radius163(uuid,jsonb)'::regprocedure);
 if strpos(def,fallback)=0 or strpos(def,'visibility_value:=case when public.capacity_sharing_mode(vehicle.id)')=0
   then raise exception 'CAPACITY_REPORT_AUDIENCE_DRIFT';end if;
 execute replace(def,fallback,'');
end $patch$;
notify pgrst,'reload schema';
commit;
