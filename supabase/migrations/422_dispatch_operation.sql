-- FEAT-CON-001 / FEAT-TRK-001. The operation describes a team's intended use
-- for a group. It is neither a vehicle restriction nor permission to dispatch.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

alter table loadgistic_tracking.dispatch_groups add column operation text not null default 'GENERAL'
 check(operation in('GENERAL','FULL','SHARED','TERMINAL','LOCAL'));

-- Retain the existing revision checks, workspace locks and share validation.
-- Older clients can still rename a group without resetting its operation.
do $commands$
declare edit record;definition text:=pg_get_functiondef('loadgistic_tracking.write_dispatch_group(uuid,uuid,jsonb)'::regprocedure);
begin
 for edit in select * from (values
  ($old$if op not in('CREATE','RENAME','ADD','REMOVE','DELETE') or exists($old$,
   $new$if cmd?'operation' and (jsonb_typeof(cmd->'operation') is distinct from 'string'
    or cmd->>'operation' not in('GENERAL','FULL','SHARED','TERMINAL','LOCAL'))
   then raise exception 'INVALID_BUSINESS_INPUT';end if;
 if op not in('CREATE','RENAME','ADD','REMOVE','DELETE') or exists($new$),
  ($old$and not(op in('CREATE','RENAME') and k='name')$old$,
   $new$and not(op in('CREATE','RENAME') and k in('name','operation'))$new$),
  ('insert into loadgistic_tracking.dispatch_groups(workspace_id,name) values(team,title)',
   $new$insert into loadgistic_tracking.dispatch_groups(workspace_id,name,operation)
   values(team,title,coalesce(cmd->>'operation','GENERAL'))$new$),
  ('set revision=revision+1,name=case',
   $new$set revision=revision+1,operation=coalesce(cmd->>'operation',operation),name=case$new$)
 ) e(prior,replacement) loop
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior) then
   raise exception 'DISPATCH_OPERATION_COMMAND_CHANGED: %',edit.prior;
  end if;
  definition:=replace(definition,edit.prior,edit.replacement);
 end loop;
 execute definition;
end $commands$;

-- The response opt-in is independent of editing. Never pass this flag to
-- the mutation, expand the old response, or coerce a string into a boolean.
do $projection$
declare
 definition text:=pg_get_functiondef('public.business_dispatch_groups(uuid,uuid,jsonb)'::regprocedure);
 edit record;
begin
 for edit in select * from (values
  ('page_index integer:=1;','include_operation boolean:=false;page_index integer:=1;'),
  ($old$if command->>'action'='LIST' then$old$,
   $new$if command?'withOperation' then
  if jsonb_typeof(command->'withOperation') is distinct from 'boolean' then raise exception 'INVALID_BUSINESS_INPUT';end if;
  include_operation:=(command->>'withOperation')::boolean;
  command:=command-'withOperation';
 end if;
 if command->>'action'='LIST' then$new$),
  ($old$order by lower(g.name),g.id) from loadgistic_tracking.dispatch_groups g$old$,
   $new$||case when include_operation then jsonb_build_object('operation',g.operation) else '{}'::jsonb end
    order by lower(g.name),g.id) from loadgistic_tracking.dispatch_groups g$new$)
 ) e(prior,replacement) loop
  if length(definition)-length(replace(definition,edit.prior,''))<>length(edit.prior) then
   raise exception 'DISPATCH_OPERATION_PROJECTION_CHANGED: %',edit.prior;
  end if;
  definition:=replace(definition,edit.prior,edit.replacement);
 end loop;
 execute definition;
end $projection$;

-- 421 has already authorized this exact team, vehicle, driver and current
-- sharing decision. Include only memberships bound to the same relationship.
-- Do not read every vehicle in the group or return a private name or roster.
do $work$
declare
 definition text:=pg_get_functiondef('public.dispatch_vehicle_work_page(uuid,uuid,uuid,integer)'::regprocedure);
 anchor text:=$old$'activeCount',t.active_count,$old$;
begin
 if length(definition)-length(replace(definition,anchor,''))<>length(anchor)
 then raise exception 'DISPATCH_OPERATION_WORK_CHANGED';end if;
 execute replace(definition,anchor,anchor||$new$
   'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'operation',g.operation) order by g.id)
    from (select team_group.id,team_group.operation
      from loadgistic_tracking.dispatch_group_members m
      join loadgistic_tracking.dispatch_groups team_group on team_group.id=m.group_id
      where team_group.workspace_id=target_workspace_id and m.vehicle_id=target_vehicle_id
        and m.grant_id=share_key and m.connection_id=partner
      order by team_group.id limit 20) g),'[]'::jsonb),$new$);
end $work$;

notify pgrst,'reload schema';
commit;
