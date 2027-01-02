-- FEAT-TRK-001. A request belongs to one continuous driver assignment.
-- Assignment rows are reused on return, including same-transaction swaps.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Keep original assignment IDs for uninterrupted incumbents. Rotate on
-- reactivation even if the same person resumes driving the same vehicle.
alter table public.driver_vehicle_assignments add column dispatch_period uuid;
alter table public.tracking_sessions add column requested_driver_period uuid;

create function loadgistic_tracking.rotate_dispatch_period() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' or (new.active and (not old.active
     or new.driver_user_id is distinct from old.driver_user_id
     or new.vehicle_id is distinct from old.vehicle_id)) then
  new.dispatch_period:=gen_random_uuid();
 else
  new.dispatch_period:=old.dispatch_period;
 end if;
 return new;
end $$;
revoke all on function loadgistic_tracking.rotate_dispatch_period() from public,anon,authenticated,service_role;
create trigger rotate_dispatch_period before insert or update of active,driver_user_id,vehicle_id,dispatch_period
 on public.driver_vehicle_assignments for each row execute function loadgistic_tracking.rotate_dispatch_period();

-- Only carry an invitation forward where the current assignment predates
-- the entire request. Otherwise the office must select the vehicle again.
update public.tracking_sessions s set requested_driver_period=coalesce(a.dispatch_period,a.id)
 from public.driver_vehicle_assignments a
 where s.state='PENDING_PROVIDER' and s.request_resolution is null
 and a.vehicle_id=s.requested_vehicle_id and a.driver_user_id=s.requested_driver_id
 and a.active and a.assigned_at<=s.created_at;

create or replace function loadgistic_identity.dispatch_request_current(s public.tracking_sessions)
returns boolean language sql stable set search_path=pg_catalog,pg_temp as $$
 select coalesce(s.requested_connection_id=loadgistic_identity.vehicle_partner_connection(s.workspace_id,s.requested_vehicle_id)
  and s.requested_grant_id=loadgistic_identity.dispatch_vehicle_grant(s.workspace_id,s.requested_vehicle_id)
  and s.requested_driver_id=public.capacity_active_driver_id(s.requested_vehicle_id)
  and exists(select from public.driver_vehicle_assignments a
    where a.vehicle_id=s.requested_vehicle_id and a.driver_user_id=s.requested_driver_id and a.active
     and coalesce(a.dispatch_period,a.id)=s.requested_driver_period)
  and exists(select from public.profiles p where p.id=s.requested_driver_id and p.active),false)
$$;

-- Bind on selection only. An acceptance reuses the original period. The
-- existing connection, vehicle and assignment locks stay in the same order.
do $bind$
declare d text:=pg_get_functiondef('loadgistic_identity.bind_dispatch_request()'::regprocedure);
 work text:=pg_get_functiondef('public.dispatch_vehicle_work_page(uuid,uuid,uuid,integer)'::regprocedure);
 edit record;
begin
 for edit in select * from (values
  ('new.requested_connection_id:=null;', 'new.requested_driver_period:=null;new.requested_connection_id:=null;'),
  ('perform 1 from public.driver_vehicle_assignments a where a.vehicle_id=new.requested_vehicle_id and a.active for share;',
   $replacement$if new.state='PENDING_PROVIDER' then
  select coalesce(a.dispatch_period,a.id) into new.requested_driver_period
  from public.driver_vehicle_assignments a where a.vehicle_id=new.requested_vehicle_id
    and a.driver_user_id=new.requested_driver_id and a.active for share;
 else
  perform 1 from public.driver_vehicle_assignments a where a.vehicle_id=new.requested_vehicle_id and a.active for share;
  new.requested_driver_period:=old.requested_driver_period;
 end if;$replacement$)
 ) x(old_text,new_text) loop
  if length(d)-length(replace(d,edit.old_text,''))<>length(edit.old_text) then raise exception 'DISPATCH_BINDING_CHANGED';end if;
  d:=replace(d,edit.old_text,edit.new_text);
 end loop;
 execute d;
 if strpos(work,'s.requested_driver_id=current_driver)')=0 then raise exception 'DISPATCH_WORK_CHANGED';end if;
 execute replace(work,'s.requested_driver_id=current_driver)',
 's.requested_driver_id=current_driver and exists(select from public.driver_vehicle_assignments a
   where a.vehicle_id=target_vehicle_id and a.active and a.driver_user_id=current_driver
    and coalesce(a.dispatch_period,a.id)=s.requested_driver_period))');
end $bind$;
notify pgrst,'reload schema';
commit;
