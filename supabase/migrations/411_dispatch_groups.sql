-- FEAT-CON-001. A dispatch group is a private filter, never a grant.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

create table loadgistic_tracking.dispatch_groups(
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.business_workspaces on delete cascade,
 name text not null check(length(name) between 1 and 60 and name=btrim(name) and name!~'[[:cntrl:]]'),
 revision integer not null default 1 check(revision>0)
);
create unique index dispatch_group_names on loadgistic_tracking.dispatch_groups(workspace_id,lower(name));
create table loadgistic_tracking.dispatch_group_members(
 group_id uuid not null references loadgistic_tracking.dispatch_groups on delete cascade,
 vehicle_id uuid not null references public.vehicles on delete cascade,
 connection_id uuid not null references public.account_connections on delete cascade,
 -- Either a connection-bound or legacy workspace grant. Never infer a grant
 -- from a group or silently adopt a replacement sharing decision.
 grant_id uuid not null,
 primary key(group_id,vehicle_id)
);
create index dispatch_group_vehicle on loadgistic_tracking.dispatch_group_members(vehicle_id);
create index dispatch_group_connection on loadgistic_tracking.dispatch_group_members(connection_id);
create index dispatch_group_grant on loadgistic_tracking.dispatch_group_members(grant_id);
alter table loadgistic_tracking.dispatch_groups enable row level security;
alter table loadgistic_tracking.dispatch_group_members enable row level security;
revoke all on loadgistic_tracking.dispatch_groups,loadgistic_tracking.dispatch_group_members from public,anon,authenticated,service_role;

-- Invalidate old list editors too. A later reconnect can never restore a
-- membership by reusing an existing account-connection ID.
create function loadgistic_tracking.detach_dispatch_memberships() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 with removed as (
   delete from loadgistic_tracking.dispatch_group_members m
    where case when tg_table_name='account_connections' then m.connection_id=old.id else m.grant_id=old.id end
    returning group_id
 )
 update loadgistic_tracking.dispatch_groups g set revision=g.revision+1 where g.id in(select group_id from removed);
 return null;
end $$;
create trigger dispatch_group_disconnect after update of status on public.account_connections
 for each row when(old.status='ACCEPTED' and new.status<>'ACCEPTED')
 execute function loadgistic_tracking.detach_dispatch_memberships();
create trigger dispatch_group_account_revoked after update of revoked_at on public.account_capacity_grants
 for each row when(old.revoked_at is null and new.revoked_at is not null)
 execute function loadgistic_tracking.detach_dispatch_memberships();
create trigger dispatch_group_team_revoked after update of revoked_at on public.business_capacity_grants
 for each row when(old.revoked_at is null and new.revoked_at is not null)
 execute function loadgistic_tracking.detach_dispatch_memberships();

-- Membership is usable only while the underlying grant, partner relationship
-- and dispatch terms are independently valid for this exact workspace.
create function loadgistic_tracking.visible_dispatch_members(actor uuid,team uuid,group_key text)
returns table(group_id uuid,vehicle_id uuid) language sql stable set search_path='' as $$
 select m.group_id,m.vehicle_id
 from loadgistic_tracking.dispatch_groups g
 join loadgistic_tracking.dispatch_group_members m on m.group_id=g.id
 join public.vehicles v on v.id=m.vehicle_id and v.active
 where g.workspace_id=team and (group_key is null or g.id::text=group_key)
  and m.grant_id=loadgistic_identity.dispatch_vehicle_grant(team,v.id)
  and m.connection_id=loadgistic_identity.vehicle_partner_connection(team,v.id)
  and loadgistic_tracking.dispatch_available(v.id,team)
  and (not (select loadgistic_identity.hides_examples(actor)) or not public.capacity_example_account(v.organization_id,v.provider_profile_id))
$$;

create function loadgistic_tracking.write_dispatch_group(actor uuid,team uuid,cmd jsonb) returns void
language plpgsql set search_path='' as $$
declare
 op text:=cmd->>'action';title text:=btrim(cmd->>'name');
 current_group loadgistic_tracking.dispatch_groups%rowtype;
 requested uuid[];vehicle uuid;partner uuid;grant_key uuid;
begin
 -- Serialize per team, including concurrent creates against the group cap.
 perform 1 from public.business_workspaces w where w.id=team for update;
 perform 1 from public.business_workspace_members m where m.workspace_id=team and m.user_id=actor for share;
 if not found or public.business_workspace_permission(actor,team,'CAPACITY') is not true
    or public.business_workspace_permission(actor,team,'TEAM') is not true then raise exception 'BUSINESS_FORBIDDEN';end if;
 if op not in('CREATE','RENAME','ADD','REMOVE','DELETE') or exists(
  select from jsonb_object_keys(cmd) k where k<>'action'
   and not(op<>'CREATE' and k in('groupId','revision'))
   and not(op in('CREATE','RENAME') and k='name')
   and not(op='CREATE' and k='vehicleIds')
   and not(op in('ADD','REMOVE') and k='vehicleId')
 ) then raise exception 'INVALID_BUSINESS_INPUT';end if;
 if op in('CREATE','RENAME') and (jsonb_typeof(cmd->'name') is distinct from 'string'
   or length(title) not between 1 and 60 or title~'[[:cntrl:]]') then raise exception 'INVALID_BUSINESS_INPUT';end if;
 if op='CREATE' then
  if jsonb_typeof(cmd->'vehicleIds') is distinct from 'array' or jsonb_array_length(cmd->'vehicleIds')>50
    or exists(select from jsonb_array_elements(cmd->'vehicleIds') x where jsonb_typeof(x)<>'string')
   then raise exception 'INVALID_BUSINESS_INPUT';end if;
  requested:=array(select x::uuid from jsonb_array_elements_text(cmd->'vehicleIds') x order by x::uuid);
  if cardinality(requested)<>(select count(distinct id) from unnest(requested) u(id)) then raise exception 'INVALID_BUSINESS_INPUT';end if;
  if (select count(*) from loadgistic_tracking.dispatch_groups where workspace_id=team)>=20 then raise exception 'DISPATCH_GROUP_LIMIT';end if;
  insert into loadgistic_tracking.dispatch_groups(workspace_id,name) values(team,title) returning * into current_group;
 else
  if jsonb_typeof(cmd->'groupId') is distinct from 'string' or jsonb_typeof(cmd->'revision') is distinct from 'number'
    or cmd->>'revision'!~'^[1-9][0-9]{0,9}$' then raise exception 'INVALID_BUSINESS_INPUT';end if;
  if op in('ADD','REMOVE') then
   if jsonb_typeof(cmd->'vehicleId') is distinct from 'string' then raise exception 'INVALID_BUSINESS_INPUT';end if;
   requested:=array[(cmd->>'vehicleId')::uuid];
  end if;
 end if;

 -- Lock the same authorization rows the revocation triggers mutate before
 -- taking a group lock. Check the active grants again after those locks.
 if op in('ADD','CREATE') then
  foreach vehicle in array requested loop
   partner:=loadgistic_identity.vehicle_partner_connection(team,vehicle);
   perform 1 from public.account_connections where id=partner and status='ACCEPTED' for share;
   if not found then raise exception 'DISPATCH_GROUP_CONFLICT';end if;
   grant_key:=loadgistic_identity.dispatch_vehicle_grant(team,vehicle);
   perform 1 from public.account_capacity_grants where id=grant_key and revoked_at is null for share;
   if not found then
    perform 1 from public.business_capacity_grants where id=grant_key and revoked_at is null for share;
    if not found then raise exception 'DISPATCH_GROUP_CONFLICT';end if;
   end if;
  end loop;
 end if;
 if op<>'CREATE' then
  select * into current_group from loadgistic_tracking.dispatch_groups
   where workspace_id=team and id=(cmd->>'groupId')::uuid and revision=(cmd->>'revision')::integer for update;
  if not found then raise exception 'DISPATCH_GROUP_CONFLICT';end if;
  if op='DELETE' then
   delete from loadgistic_tracking.dispatch_groups where id=current_group.id;
  else
   update loadgistic_tracking.dispatch_groups set revision=revision+1,name=case when op='RENAME' then title else name end
    where id=current_group.id;
  end if;
 end if;
 if op in('ADD','CREATE') then
  if op='ADD' and (select count(*) from loadgistic_tracking.dispatch_group_members where group_id=current_group.id)>=50
   then raise exception 'DISPATCH_GROUP_LIMIT';end if;
  foreach vehicle in array requested loop
   partner:=loadgistic_identity.vehicle_partner_connection(team,vehicle);
   grant_key:=loadgistic_identity.dispatch_vehicle_grant(team,vehicle);
   if partner is null or grant_key is null or not loadgistic_tracking.dispatch_available(vehicle,team)
     or not exists(select from public.vehicles v where v.id=vehicle and v.active and (not loadgistic_identity.hides_examples(actor)
       or not public.capacity_example_account(v.organization_id,v.provider_profile_id)))
    then raise exception 'DISPATCH_GROUP_CONFLICT';end if;
   insert into loadgistic_tracking.dispatch_group_members(group_id,vehicle_id,connection_id,grant_id)
    values(current_group.id,vehicle,partner,grant_key);
  end loop;
 elsif op='REMOVE' then
  delete from loadgistic_tracking.dispatch_group_members m where m.group_id=current_group.id and m.vehicle_id=requested[1]
   and exists(select from loadgistic_tracking.visible_dispatch_members(actor,team,current_group.id::text) x where x.vehicle_id=m.vehicle_id);
  if not found then raise exception 'DISPATCH_GROUP_CONFLICT';end if;
 end if;
 insert into public.business_workspace_audit(workspace_id,actor_user_id,action,subject_id)
  values(team,actor,'DISPATCH_GROUP_'||op,current_group.id);
exception when unique_violation then raise exception 'DISPATCH_GROUP_CONFLICT';
 when invalid_text_representation or numeric_value_out_of_range then raise exception 'INVALID_BUSINESS_INPUT';
end $$;

create function public.business_dispatch_groups(actor_user_id uuid,target_workspace_id uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 page_index integer:=1;term text:='';result jsonb;
begin
 if public.business_workspace_permission(actor_user_id,target_workspace_id,'CAPACITY') is not true
 then raise exception 'BUSINESS_FORBIDDEN';end if;
 if jsonb_typeof(command) is distinct from 'object' or jsonb_typeof(command->'action') is distinct from 'string'
 then raise exception 'INVALID_BUSINESS_INPUT';end if;
 if command->>'action'='LIST' then
  if exists(select from jsonb_object_keys(command) k where k not in('action','q','page'))
   or (command?'q' and (jsonb_typeof(command->'q')<>'string' or length(command->>'q')>100 or command->>'q'~'[[:cntrl:]]'))
   or (command?'page' and (jsonb_typeof(command->'page')<>'number' or command->>'page'!~'^[1-9][0-9]{0,3}$'))
  then raise exception 'INVALID_BUSINESS_INPUT';end if;
  page_index:=coalesce((command->>'page')::integer,1);
  term:=lower(btrim(coalesce(command->>'q','')));
 else
  perform loadgistic_tracking.write_dispatch_group(actor_user_id,target_workspace_id,command);
 end if;
 with shares as (
  select g.vehicle_id from public.account_capacity_grants g where g.recipient_kind='BUSINESS'
   and g.recipient_id=target_workspace_id and g.revoked_at is null
  union
  select g.vehicle_id from public.business_capacity_grants g where g.workspace_id=target_workspace_id and g.revoked_at is null
 ), eligible as materialized (
  select v.id,coalesce(v.platform_number,'') number,coalesce(nullif(btrim(concat_ws(' ',v.make,v.model)),''),v.label,'') label,
   coalesce(o.name,p.business_name,public.public_person_first_name(p.user_id),'') transporter
  from shares s join public.vehicles v on v.id=s.vehicle_id and v.active
  left join public.organizations o on o.id=v.organization_id
  left join public.provider_profiles p on p.id=v.provider_profile_id
  where loadgistic_identity.dispatch_vehicle_grant(target_workspace_id,v.id) is not null
   and loadgistic_tracking.dispatch_available(v.id,target_workspace_id)
   and (not (select loadgistic_identity.hides_examples(actor_user_id))
     or not public.capacity_example_account(v.organization_id,v.provider_profile_id))
 ), page as materialized (
  select id from eligible where term='' or strpos(lower(concat_ws(' ',number,label,transporter)),term)>0
   order by number,id offset (page_index-1)*50 limit 51
 ), visible as materialized (
  select m.group_id,m.vehicle_id from loadgistic_tracking.dispatch_group_members m
   join loadgistic_tracking.dispatch_groups g on g.id=m.group_id and g.workspace_id=target_workspace_id
   join eligible e on e.id=m.vehicle_id
   where m.grant_id=loadgistic_identity.dispatch_vehicle_grant(target_workspace_id,m.vehicle_id)
    and m.connection_id=loadgistic_identity.vehicle_partner_connection(target_workspace_id,m.vehicle_id)
 )
 select jsonb_build_object('workspaceId',target_workspace_id,'canManage',public.business_workspace_permission(actor_user_id,target_workspace_id,'TEAM'),
  'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'revision',g.revision,
      'vehicleIds',coalesce((select jsonb_agg(m.vehicle_id order by m.vehicle_id) from visible m where m.group_id=g.id),'[]'))
    order by lower(g.name),g.id) from loadgistic_tracking.dispatch_groups g where g.workspace_id=target_workspace_id),'[]'),
  'vehicles',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'label',e.label,'vehicleNumber',e.number,'transporterName',e.transporter)
    order by e.number,e.id) from eligible e where e.id in(select id from page limit 50) or e.id in(select vehicle_id from visible)),'[]'),
  'hasMore',(select count(*)>50 from page)) into result;
 return result;
end $$;

revoke all on function loadgistic_tracking.detach_dispatch_memberships(),
 loadgistic_tracking.visible_dispatch_members(uuid,uuid,text),loadgistic_tracking.write_dispatch_group(uuid,uuid,jsonb),
 public.business_dispatch_groups(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.business_dispatch_groups(uuid,uuid,jsonb) to service_role;

-- Scope before latest-report ranking, card projection, sorting and pagination.
-- Existing partner, example, map, route and cargo-space constraints still apply.
do $migration$
declare
 capacity text:=pg_get_functiondef('public.business_capacity_rows(uuid,uuid,timestamptz,uuid,integer,jsonb)'::regprocedure);
 lanes text:=pg_get_functiondef('public.broker_lane_command(uuid,uuid,jsonb)'::regprocedure);
 anchor text:=') shares group by vehicle_id';
 allowed text:=$key$'providers','routeScope','geometry'$key$;
 validation text:='or octet_length(lane_filters::text)>4096';
begin
 if (length(capacity)-length(replace(capacity,anchor,'')))<>length(anchor)
  or (length(lanes)-length(replace(lanes,allowed,'')))<>length(allowed)
  or (length(lanes)-length(replace(lanes,validation,'')))<>length(validation)
 then raise exception 'DISPATCH_GROUP_FILTER_CONTRACT_CHANGED';end if;
 execute replace(capacity,anchor,$new$) shares
  where not (query ? 'dispatch_group') or shares.vehicle_id in(
    select m.vehicle_id from loadgistic_tracking.visible_dispatch_members(actor_user_id,target_workspace_id,
      coalesce(query->>'dispatch_group','')) m
  )
  group by vehicle_id$new$);
 execute replace(replace(lanes,allowed,allowed||$key$,'dispatchGroup'$key$),validation,validation||$new$
        or (lane_filters?'dispatchGroup' and not exists(
         select from loadgistic_tracking.dispatch_groups dg where dg.workspace_id=target_workspace_id
          and dg.id::text=lane_filters->>'dispatchGroup'))$new$);
end $migration$;
notify pgrst,'reload schema';
commit;
