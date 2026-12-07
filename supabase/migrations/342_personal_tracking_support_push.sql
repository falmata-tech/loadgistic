-- FEAT-NOT/TRK-001. The captured owner can register for their own Support alerts
-- without relying on an unrelated workspace membership or provider role.
begin;
set local lock_timeout='5s';

create function public.native_push_personal_tracking_owner(actor_user_id uuid) returns boolean
language sql stable set search_path=pg_catalog,pg_temp as $$
 select exists(
  select 1 from public.profiles p join public.tracking_sessions s on s.owner_user_id=p.id
  where p.id=actor_user_id and p.active and p.role in ('SHIPPER','RECEIVER')
   and public.tracking229_owner_active(p.id,s)
   and public.tracking229_source_active(s)
 )
$$;
revoke all on function public.native_push_personal_tracking_owner(uuid) from public,anon,authenticated,service_role;

do $personal_tracking_push$
declare routine regprocedure;definition text;
 anchor text:=$old$(p.role in ('DRIVER','TRANSPORTER') or exists($old$;
 replacement text:=$new$(p.role in ('DRIVER','TRANSPORTER') or public.native_push_personal_tracking_owner(p.id) or exists($new$;
begin
 foreach routine in array array[
  'public.native_push_binding_active(uuid)'::regprocedure,
  'public.register_native_push_binding(uuid,text,text,text,uuid,uuid,uuid,text)'::regprocedure
 ] loop
  definition:=pg_get_functiondef(routine);
  if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then
   raise exception 'PERSONAL_TRACKING_PUSH_AUTHORITY_DRIFT';
  end if;
  execute replace(definition,anchor,replacement);
 end loop;
end $personal_tracking_push$;

notify pgrst,'reload schema';
commit;
