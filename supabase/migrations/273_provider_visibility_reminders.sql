-- FEAT-CAP-001: actionable reminders follow live publication authority and explicit sharing.
begin;
set local lock_timeout='5s';

-- Assignment creates a safe Off Duty placeholder before the driver has made a report.
-- Only the assignment command marks it. Previously stored Off Duty choices stay silent.
alter table public.capacities add column assignment_reset boolean not null default false;
do $patch$
declare definition text:=pg_get_functiondef('public.update_fleet_driver_access(uuid,jsonb)'::regprocedure);
 anchor text:=$old$visibility,updated_by,updated_at,expires_at)
  values(changed_truck.organization_id$old$;
 tail text:=$old$coalesce(previous_visibility,'PRIVATE'::capacity_visibility),actor_user_id,stamp,stamp);$old$;
begin
 if strpos(definition,anchor)=0 or strpos(definition,tail)=0 then raise exception 'CAPACITY_ASSIGNMENT_RESET_DRIFT';end if;
 execute replace(replace(definition,anchor,replace(anchor,'expires_at)','expires_at,assignment_reset)')),
  tail,replace(tail,'stamp,stamp);','stamp,stamp,true);'));
end $patch$;

create table public.provider_reminder_preferences (
 actor_id uuid primary key references public.profiles(id) on delete cascade,
 email_enabled boolean not null default false,
 last_active_at timestamptz not null default now(),
 last_sent_at timestamptz,
 delivery_id uuid, lease_id uuid, retry_at timestamptz, attempts integer not null default 0
);
alter table public.provider_reminder_preferences enable row level security;
revoke all on public.provider_reminder_preferences from public,anon,authenticated,service_role;
create index provider_reminder_email_due on public.provider_reminder_preferences(last_active_at,actor_id) where email_enabled;

create function public.provider_visibility_issues(actor uuid)
returns table(id uuid,kind text,due_at timestamptz,truck text) language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
 with actor_scope as materialized (
  select * from public.provider_capacity_actor_scope(actor) where workspace_access
 ), scoped_vehicles as (
  select v.id from actor_scope s join public.vehicles v on v.organization_id=s.organization_id
   where s.can_manage_capacity and exists(select 1 from public.organization_members m
    where m.organization_id=s.organization_id and m.user_id=actor and m.membership_role='OWNER')
  union select v.id from actor_scope s join public.vehicles v on v.provider_profile_id=s.provider_profile_id where s.can_manage_capacity
  union select a.vehicle_id from actor_scope s join public.driver_vehicle_assignments a on a.driver_user_id=actor and a.active where s.can_manage_capacity
 ), shared as (
  select v.id, v.platform_number, sharing.started_at as shared_at, public.provider_capacity_pair_started_at(v.id) as paired_at,c.assignment_reset,c.updated_at,c.market_status,c.status,c.availability_geometry,c.current_route_points_json,
    c.available_percent_reported_at,c.journey_end_at,review.requested_at as review_due
  from scoped_vehicles eligible join public.vehicles v on v.id=eligible.id
  left join lateral(select c.* from public.capacities c where c.vehicle_id=v.id order by c.updated_at desc,c.id desc limit 1)c on true
  cross join lateral(select min(grants.created_at) started_at from (
   select g.created_at from public.business_capacity_grants g join public.business_workspaces w on w.id=g.workspace_id
    where g.vehicle_id=v.id and g.revoked_at is null and public.business_network_active(w.id)
     and w.review_workspace=public.business_vehicle_review_scope(v.id)
   union all select g.created_at from public.account_capacity_grants g where g.vehicle_id=v.id and g.revoked_at is null
     and g.recipient_kind='BUSINESS' and public.business_network_active(g.recipient_id) and public.account_capacity_grant_valid(g.id)
  ) grants) sharing
  left join public.capacity_review_tasks review on review.vehicle_id=v.id
   and exists(select 1 from public.provider_shipments shipment where shipment.id=review.shipment_id and shipment.assigned_vehicle_id=v.id)
  where v.active and v.publication_status='LIVE'
   and sharing.started_at is not null and public.provider_capacity_pair_started_at(v.id) is not null
   and public.capacity_review_recipient(actor,v.id,case when review.vehicle_id is null then public.capacity_active_driver_id(v.id) else review.recorded_by end)
   and public.capacity_sharing_mode(v.id) in ('PRIVATE','BOTH')
   and public.provider_scope_can_publish(v.organization_id,v.provider_profile_id)
 ), capacity as (
  select s.*,case when review_due is not null then 'LOADING_REVIEW'
   when assignment_reset or updated_at is null or updated_at<paired_at then 'MISSING_REPORT'
   when not public.usable_planned_route(availability_geometry,current_route_points_json) then 'MISSING_PLAN'
   when journey_end_at<=now() then 'ENDED_PLAN'
   when coalesce(market_status,status::text)='PARTIAL' and (available_percent_reported_at is null or available_percent_reported_at<=now()-interval '12 hours')
   then 'STALE_SPACE' end issue
  from shared s where assignment_reset or updated_at is null or coalesce(market_status,status::text) in('EMPTY','PARTIAL','FULL')
 ), directory as (
  select c.id,c.updated_at from actor_scope s join public.company_pages c
   on (s.organization_id=c.organization_id or s.provider_profile_id=c.provider_profile_id)
  left join public.organizations o on o.id=c.organization_id
  left join public.provider_profiles p on p.id=c.provider_profile_id
  where (p.user_id=actor or exists(select 1 from public.organization_members m
    where m.organization_id=c.organization_id and m.user_id=actor and m.membership_role='OWNER'))
   and c.published and c.directory_listed and coalesce(o.public_visibility,p.public_visibility)='PUBLIC'
   and not coalesce(o.content_hidden,p.content_hidden,true) and not coalesce(o.review_workspace,p.review_workspace,true)
   and (o.id is null or o.type='TRANSPORT_COMPANY') and public.provider_scope_can_publish(c.organization_id,c.provider_profile_id)
   and (coalesce(o.city_lat,p.city_lat) is null or coalesce(o.city_lng,p.city_lng) is null)
   -- A single truck can already have a pin from its published preferred corridor.
   and not exists(select 1 from public.transporter_directory_page('',coalesce(o.handle,p.handle)) as d
    where jsonb_array_length(d->'trucks')=1 and jsonb_array_length(d#>'{trucks,0,routes}')>0)
 )
 select v.id,v.issue,greatest(v.shared_at,case v.issue when 'MISSING_REPORT' then v.paired_at when 'LOADING_REVIEW' then v.review_due when 'STALE_SPACE' then coalesce(v.available_percent_reported_at+interval '12 hours',v.updated_at)
  when 'ENDED_PLAN' then v.journey_end_at else v.updated_at end),v.platform_number::text from capacity v where issue is not null
 union all select d.id,'DIRECTORY_BASE',d.updated_at,null::text from directory d
$$;

create function public.provider_visibility_snapshot(actor uuid,present boolean default false,email_choice boolean default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare enabled boolean;
begin
 if not exists(select 1 from public.provider_capacity_actor_scope(actor) where workspace_access) then
  if email_choice is not null then raise exception 'FORBIDDEN';end if;
  return jsonb_build_object('items','[]'::jsonb);
 end if;
 if email_choice is not null then
  insert into public.provider_reminder_preferences(actor_id,email_enabled) values(actor,email_choice)
  on conflict(actor_id) do update set email_enabled=excluded.email_enabled,last_active_at=now(),lease_id=null,retry_at=null,delivery_id=null,attempts=0;
 elsif present then
  -- The foreground inbox need only touch storage for subscribed users, at most hourly.
  update public.provider_reminder_preferences set last_active_at=now(),lease_id=null,retry_at=null,delivery_id=null,attempts=0
   where actor_id=actor and email_enabled and last_active_at<now()-interval '1 hour';
 end if;
 select email_enabled into enabled from public.provider_reminder_preferences where actor_id=actor;
 return jsonb_build_object('reminderEmail',coalesce(enabled,false),'items',(
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',r.id,'approvalKind',r.kind,'approvedAt',r.due_at,'unread',true,'truck',r.truck))
   order by r.due_at,r.id),'[]'::jsonb) from(select * from public.provider_visibility_issues(actor) where kind<>'LOADING_REVIEW' order by due_at,id limit 12)r));
end $$;

-- Re-evaluate the real recipient and current state before every delivery. One message per absence.
create function public.provider_reminder_email_recipient(actor uuid) returns text language sql stable security definer
set search_path=pg_catalog,public,auth,pg_temp as $$
 select u.email from public.provider_reminder_preferences r join public.profiles p on p.id=r.actor_id and p.active
 join auth.users u on u.id=p.id and u.deleted_at is null and u.email_confirmed_at is not null
 where r.actor_id=actor and r.email_enabled and u.email is not null and u.email<>'' and (u.banned_until is null or u.banned_until<=now())
  and coalesce(u.raw_app_meta_data->>'fixture_source','')='' and not coalesce(u.raw_app_meta_data?'loadgistic_review',false) and lower(split_part(u.email,'@',2)) !~ '(^|\.)(example\.(com|org|net)|test|invalid|localhost|local|example)$'
  and greatest(r.last_active_at,u.last_sign_in_at)<=now()-interval '7 days'
  and not exists(select 1 from auth.sessions session where session.user_id=actor
   and greatest(session.refreshed_at,session.created_at)>now()-interval '7 days')
  and (r.last_sent_at is null or r.last_sent_at<r.last_active_at and r.last_sent_at<=now()-interval '30 days')
  and exists(select 1 from public.provider_visibility_issues(actor) i where i.kind<>'DIRECTORY_BASE' and i.due_at<=now()-interval '1 day')
$$;

create function public.claim_provider_reminder_emails(batch_size integer)
returns table(actor_id uuid,delivery_id uuid,lease_id uuid) language sql volatile security definer
set search_path=pg_catalog,public,pg_temp as $$
 with due as (
  select r.actor_id from public.provider_reminder_preferences r where r.email_enabled
   and r.last_active_at<=now()-interval '7 days' and (r.last_sent_at is null or r.last_sent_at<r.last_active_at and r.last_sent_at<=now()-interval '30 days')
   and r.attempts<3 and (r.retry_at is null or r.retry_at<=now())
   and public.provider_reminder_email_recipient(r.actor_id) is not null
  order by r.last_active_at,r.actor_id limit greatest(1,least(coalesce(batch_size,10),25)) for update of r skip locked
 ) update public.provider_reminder_preferences r set delivery_id=coalesce(r.delivery_id,gen_random_uuid()),lease_id=gen_random_uuid(),
  retry_at=now()+interval '1 hour',attempts=r.attempts+1 from due where r.actor_id=due.actor_id returning r.actor_id,r.delivery_id,r.lease_id
$$;

create function public.read_provider_reminder_recipient(actor uuid,lease uuid) returns text language sql stable security definer
set search_path=pg_catalog,public,pg_temp as $$
 select public.provider_reminder_email_recipient(r.actor_id) from public.provider_reminder_preferences r where r.actor_id=actor and r.lease_id=lease and r.retry_at>now()
$$;
create function public.finish_provider_reminder_email(actor uuid,lease uuid,sent boolean) returns boolean language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
begin
 update public.provider_reminder_preferences set lease_id=null,retry_at=case when not sent then now()+interval '1 hour' end,
  last_sent_at=case when sent then now() else last_sent_at end where actor_id=actor and lease_id=lease;
 return found;
end $$;
revoke all on function public.provider_visibility_issues(uuid),public.provider_visibility_snapshot(uuid,boolean,boolean),
 public.provider_reminder_email_recipient(uuid),public.claim_provider_reminder_emails(integer),
 public.read_provider_reminder_recipient(uuid,uuid),public.finish_provider_reminder_email(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.provider_visibility_snapshot(uuid,boolean,boolean),public.claim_provider_reminder_emails(integer),
 public.read_provider_reminder_recipient(uuid,uuid),public.finish_provider_reminder_email(uuid,uuid,boolean) to service_role;
notify pgrst,'reload schema';
commit;
