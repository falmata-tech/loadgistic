-- FEAT-TRK-001 / NR-99. A member may manage more than one logistics team.
-- Reject stale workspace selections inside the existing issuance lock.
-- Preserve direct fleet requests and older clients that omit workspaceId.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
set local search_path=pg_catalog,public,pg_temp;

do $upgrade$
declare
 target regprocedure:='public.issue_tracking_session_link(uuid,uuid,text,text,jsonb)'::regprocedure;
 definition text:=pg_get_functiondef(target);
 old_keys text:=$a$k not in('expiresInDays','allowLocation')$a$;
 new_keys text:=$b$k not in('expiresInDays','allowLocation','workspaceId')$b$;
 anchor text:=$a$days:=coalesce((command->>'expiresInDays')::integer,7);$a$;
 check_team text:=$b$if command?'workspaceId' and (
  jsonb_typeof(command->'workspaceId') is distinct from 'string'
  or lower(command->>'workspaceId') is distinct from s.workspace_id::text
 ) then raise exception 'TRACKING_SESSION_CHANGED';end if;
 $b$;
begin
 if strpos(definition,new_keys)>0 and strpos(definition,check_team||anchor)>0 then return;end if;
 if length(definition)-length(replace(definition,old_keys,''))<>length(old_keys)
  or length(definition)-length(replace(definition,anchor,''))<>length(anchor)
  or strpos(definition,'where id=target_session_id for update;')=0
 then raise exception 'TRACKING_ISSUANCE_SOURCE_CHANGED';end if;
 execute replace(replace(definition,old_keys,new_keys),anchor,check_team||anchor);
end $upgrade$;

notify pgrst,'reload schema';
commit;
