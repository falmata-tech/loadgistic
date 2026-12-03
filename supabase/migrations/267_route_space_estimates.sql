-- FEAT-CAP-001. Space is a revisable transporter estimate. A current report
-- belongs to an explicit route; a planned route has its own reservation estimate.
begin;
set local lock_timeout='5s';
alter table public.capacities add column route_instance_id uuid;
alter table public.capacities drop constraint capacity_market_status_check,
 add constraint capacity_market_status_check check(market_status in('EMPTY','PARTIAL','FULL','OFF_DUTY'));
alter table public.capacities drop constraint capacity_percentage_check,
 add constraint capacity_percentage_check check(
 (coalesce(market_status,status::text)='EMPTY' and available_percent=100) or
 (coalesce(market_status,status::text)='PARTIAL' and available_percent between 1 and 99) or
 (coalesce(market_status,status::text) in('BUSY','OFF_DUTY','FULL') and available_percent=0));
create function public.assign_current_route_instance() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare prior public.capacities%rowtype;
begin
 if new.availability_geometry='ROUTE' and jsonb_array_length(coalesce(new.current_route_points_json,'[]'))>=2 and coalesce(new.market_status,new.status::text)<>'OFF_DUTY' then
  select * into prior from public.capacities where vehicle_id=new.vehicle_id order by updated_at desc,id desc limit 1;
  if prior.updated_at>=public.provider_capacity_pair_started_at(new.vehicle_id) and prior.current_route_points_json=new.current_route_points_json then new.route_instance_id:=prior.route_instance_id;end if;
  new.route_instance_id:=coalesce(new.route_instance_id,gen_random_uuid());
 end if;return new;
end $$;
create trigger assign_current_route_instance before insert on public.capacities for each row execute function public.assign_current_route_instance();
update public.capacities c set route_instance_id=gen_random_uuid() from
 (select distinct on(vehicle_id) id from public.capacities order by vehicle_id,updated_at desc,id desc) latest
 where c.id=latest.id and c.availability_geometry='ROUTE' and jsonb_array_length(coalesce(c.current_route_points_json,'[]'))>=2 and coalesce(c.market_status,c.status::text)<>'OFF_DUTY';
update public.vehicle_trip_plans p set legs=(select coalesce(jsonb_agg(x.value||jsonb_build_object('route_id',gen_random_uuid(),'reserved',null,'space_updated_at',null) order by x.n),'[]')
 from jsonb_array_elements(p.legs) with ordinality x(value,n)) where p.legs<>'[]'::jsonb;
do $patch$
declare def text; proc regprocedure; old text; a integer; b integer;
begin
 def:=pg_get_functiondef('public.publish_provider_capacity_pre_radius163(uuid,jsonb)'::regprocedure);
 if strpos(def,'status_value::public.capacity_status')=0 then raise exception 'FULL_PUBLISH_DRIFT';end if;
 def:=replace(def,'status_value not in (''EMPTY'',''PARTIAL'',''OFF_DUTY'')','status_value not in (''EMPTY'',''PARTIAL'',''FULL'',''OFF_DUTY'')');
 execute replace(def,'status_value::public.capacity_status','(case when status_value=''FULL'' then ''BUSY'' else status_value end)::public.capacity_status');
 def:=pg_get_functiondef('public.capacity_filter_values(text,text)'::regprocedure);
 execute replace(def,'array[''EMPTY'',''PARTIAL'']','array[''EMPTY'',''PARTIAL'',''FULL'']');
 def:=pg_get_functiondef('public.capacity_reported_available_percent(text,integer,timestamptz,uuid,uuid)'::regprocedure);
 execute replace(def,'when capacity_status=''EMPTY'' then 100','when capacity_status=''FULL'' then 0 when capacity_status=''EMPTY'' then 100');
 def:=pg_get_functiondef('public.publish_provider_capacity(uuid,jsonb)'::regprocedure);
 a:=strpos(def,' elsif exists(select 1 from jsonb_array_elements(public.vehicle_visible_trip_legs');b:=strpos(substring(def from a),' end if;');
 if a=0 or b=0 then raise exception 'ESTIMATED_TIMES_DRIFT';end if;
 execute overlay(def placing '' from a for b-1);
 def:=pg_get_functiondef('public.vehicle_trip_workspace(uuid,uuid,jsonb)'::regprocedure);
 def:=replace(def,'leg jsonb; points jsonb;','leg jsonb; prior_leg jsonb; route_id uuid; reserved integer; points jsonb;');
 a:=strpos(def,'   if starts is not null and ('); b:=strpos(def,'   result:=result||');
 if a=0 or b<=a then raise exception 'ESTIMATED_ROUTES_DRIFT';end if;
 def:=overlay(def placing $body$   prior_leg:=null;route_id:=nullif(leg->>'route_id','')::uuid;
   if route_id is not null then
    select value into prior_leg from jsonb_array_elements(plan.legs) where value->>'route_id'=route_id::text;
    if prior_leg is null or exists(select 1 from jsonb_array_elements(result) used where used->>'route_id'=route_id::text) then raise exception 'TRIP_PLAN_CHANGED';end if;
    if prior_leg->'route_points'<>points then route_id:=null;end if;
   end if;
   reserved:=case when leg?'reserved' then (leg->>'reserved')::integer else (prior_leg->>'reserved')::integer end;
   if reserved is not null and reserved not between 0 and 100 then raise exception 'INVALID_TRIP_SPACE';end if;
   route_id:=coalesce(route_id,gen_random_uuid());
$body$ from a for b-a);
 def:=replace(def,'''starts'',starts,''ends'',ends,''inquiries'',leg->''inquiries''','''route_id'',route_id,''reserved'',reserved,''space_updated_at'',case when reserved is null then null when prior_leg->>''route_id''=route_id::text and (prior_leg->>''reserved'')::integer=reserved and coalesce((leg->>''confirm_estimate'')::boolean,false)=false then (prior_leg->>''space_updated_at'')::timestamptz else clock_timestamp() end,''starts'',starts,''ends'',ends,''inquiries'',leg->''inquiries''');
 execute replace(def,'''primary'',coalesce(main.current_route_points_json,''[]'')','''current_id'',main.route_instance_id,''primary'',coalesce(main.current_route_points_json,''[]'')');
 def:=pg_get_functiondef('public.vehicle_visible_trip_legs(uuid)'::regprocedure);
 execute replace(def,'and (x.leg->>''ends'' is null or (x.leg->>''ends'')::timestamptz>=now())','');
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in('business_capacity_rows','account_capacity_rows','provider_capacity_workspace') loop
  def:=pg_get_functiondef(proc);old:='''current_route_points'',capacity.current_route_points_json';
  if strpos(def,old)=0 then raise exception 'CURRENT_ROUTE_PROJECTION_DRIFT %',proc;end if;
  def:=replace(def,old,'''current_route_id'',capacity.route_instance_id,'||old);
  def:=replace(def,'in (''EMPTY'',''PARTIAL'')','in (''EMPTY'',''PARTIAL'',''FULL'')');
  execute def;
 end loop;
end $patch$;
revoke all on function public.assign_current_route_instance() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
