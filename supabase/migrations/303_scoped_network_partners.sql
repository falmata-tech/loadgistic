begin;
set local lock_timeout='3s';

-- Partner operations from the map carry its workspace and membership revision.
-- A change in another tab's selected workspace must never redirect a command.
create function loadgistic_identity.partner_actor(
 actor_user_id uuid, requested_workspace_id uuid, required_membership_revision bigint,
 allow_legacy_selection boolean
) returns table(subject_kind text,subject_id uuid,can_manage boolean)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare member_revision bigint; legacy record;
begin
 if requested_workspace_id is null and required_membership_revision is null then
  select * into legacy from public.directory_actor_account(actor_user_id);
  if not found then return; end if;
  if legacy.subject_kind='BUSINESS' and not allow_legacy_selection then
   raise exception 'DIRECTORY_WORKSPACE_REQUIRED';
  end if;
  return query select legacy.subject_kind,legacy.subject_id,legacy.can_manage;
  return;
 end if;
 if requested_workspace_id is null or required_membership_revision is null or required_membership_revision<1 then
  raise exception 'DIRECTORY_INVALID_INPUT';
 end if;
 if not public.business_workspace_permission(actor_user_id,requested_workspace_id,'ACCESS') then
  raise exception 'DIRECTORY_FORBIDDEN';
 end if;
 select m.revision into member_revision from public.business_workspace_members m
 where m.workspace_id=requested_workspace_id and m.user_id=actor_user_id and m.active;
 if member_revision is distinct from required_membership_revision then raise exception 'DIRECTORY_REVISION_CONFLICT'; end if;
 return query select 'BUSINESS'::text,requested_workspace_id,public.business_workspace_permission(actor_user_id,requested_workspace_id,'TEAM');
end $$;
revoke all on function loadgistic_identity.partner_actor(uuid,uuid,bigint,boolean) from public,anon,authenticated,service_role;

-- Keep a single implementation of each operation. Its existing eligibility,
-- privacy, pair locking, audit and decision rules use the explicitly bound actor.
-- Old SQL signatures remain available to trusted internal callers.
do $migration$
declare operation text; p pg_proc; original text; anchor text:='public.directory_actor_account(actor_user_id)';
 scoped_args text:='actor_user_id uuid, requested_workspace_id uuid, required_membership_revision bigint';
 internal_args text; old_args text; result_type text; remaining text; scoped_remaining text; volatility text;
 args_type text; scoped_type text; inner_type text; wrapper_name text;
begin
 foreach operation in array array['account_directory_page','account_directory_statuses','account_directory_network_sizes',
   'account_connection_list','request_account_connection','decide_account_connection'] loop
  select * into strict p from pg_proc where pronamespace='public'::regnamespace and proname=operation;
  original:=pg_get_functiondef(p.oid);
  if (length(original)-length(replace(original,anchor,'')))/length(anchor)<>1 then
   raise exception 'Unexpected actor resolution in partner operation %',operation;
  end if;
  old_args:=pg_get_function_arguments(p.oid);
  internal_args:=replace(old_args,'actor_user_id uuid',scoped_args||', allow_legacy_selection boolean');
  result_type:=pg_get_function_result(p.oid);
  args_type:=oidvectortypes(p.proargtypes);
  scoped_type:=regexp_replace(args_type,'^uuid','uuid, uuid, bigint');
  inner_type:=regexp_replace(args_type,'^uuid','uuid, uuid, bigint, boolean');
  wrapper_name:='workspace_'||operation;
  original:=replace(original,'FUNCTION public.'||operation||'('||old_args||')',
    'FUNCTION loadgistic_identity.'||operation||'('||internal_args||')');
  if position('FUNCTION loadgistic_identity.'||operation||'(' in original)=0 then raise exception 'Unexpected signature for %',operation; end if;
  if operation in ('request_account_connection','decide_account_connection') then
   original:=replace(original,' select * into actor from '||anchor,
    ' if requested_workspace_id is not null then
       perform 1 from public.business_workspace_members m
        where m.workspace_id=requested_workspace_id and m.user_id=actor_user_id and m.active for share;
      end if;
      select * into actor from '||anchor);
  end if;
  execute replace(original,anchor,'loadgistic_identity.partner_actor(actor_user_id,requested_workspace_id,required_membership_revision,allow_legacy_selection)');
  execute format('revoke all on function loadgistic_identity.%I(%s) from public,anon,authenticated,service_role',operation,inner_type);

  select coalesce(string_agg(', $'||n, '' order by n),''),coalesce(string_agg(', $'||(n+2), '' order by n),'')
   into remaining,scoped_remaining from generate_series(2,p.pronargs) n;
  volatility:=case p.provolatile when 's' then 'stable' else 'volatile' end;
  execute format('create or replace function public.%I(%s) returns %s language sql %s security definer set search_path=pg_catalog,pg_temp as %L',
   operation,old_args,result_type,volatility,format('select * from loadgistic_identity.%I($1,null,null,true%s)',operation,remaining));
  execute format('create function public.%I(%s) returns %s language sql %s security definer set search_path=pg_catalog,pg_temp as %L',
   wrapper_name,replace(old_args,'actor_user_id uuid',scoped_args),result_type,volatility,
   format('select * from loadgistic_identity.%I($1,$2,$3,%L%s)',operation,operation not in ('request_account_connection','decide_account_connection'),scoped_remaining));
  execute format('revoke all on function public.%I(%s) from public,anon,authenticated',wrapper_name,scoped_type);
  execute format('grant execute on function public.%I(%s) to service_role',wrapper_name,scoped_type);
 end loop;
end $migration$;
commit;
