-- FEAT-CON-001. Keep the previous context contract intact for rolling releases.
-- Apply 368's owner-based classification to the same memberships returned by
-- the existing context. No new lookup by caller-supplied workspace ID.
begin;
set local lock_timeout='3s';
create function public.partner_workspace_context(actor_user_id uuid)
returns jsonb language sql stable security definer
set search_path=pg_catalog,pg_temp as $$
 with existing as materialized (select public.business_workspace_context(actor_user_id) as ctx)
 select jsonb_set(ctx,'{workspaces}',coalesce((
   select jsonb_agg(w.item || jsonb_build_object('example',
     loadgistic_identity.is_example_subject('BUSINESS',(w.item->>'id')::uuid)
   ) order by w.ord)
   from jsonb_array_elements(ctx->'workspaces') with ordinality w(item,ord)
 ),'[]'::jsonb)) from existing
$$;
revoke all on function public.partner_workspace_context(uuid) from public,anon,authenticated;
grant execute on function public.partner_workspace_context(uuid) to service_role;
notify pgrst, 'reload schema';
commit;
