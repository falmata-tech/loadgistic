-- FEAT-VER-001. Read one page of the signed-in provider's submitted requests.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(8030360);

create index verification_requests_owner_history_idx
 on public.verification_requests(submitted_by,submitted_at desc,id);

create function public.managed_verification_history_page(
 actor_user_id uuid,requested_offset integer default 0,requested_limit integer default 10
) returns table(payload jsonb,total_count bigint)
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $$
declare scope record;
begin
 if not exists(select 1 from public.profiles p where p.id=actor_user_id and p.active and p.role in ('TRANSPORTER','DRIVER'))
 then raise exception 'FORBIDDEN';end if;
 select * into scope from public.provider_capacity_actor_scope(actor_user_id);
 if not found then raise exception 'FORBIDDEN';end if;
 if not scope.workspace_access then raise exception 'SUBSCRIPTION_ACCESS_REQUIRED';end if;

 return query
 select jsonb_build_object('id',request.id,'document_name',request.document_name,
  'verification_type',request.verification_type,'status',request.status,'review_note',request.review_note,
  'submitted_at',request.submitted_at,'expires_on',request.expires_on),totals.total
 from (
  select r.id,r.document_name,r.verification_type,r.status,r.review_note,r.submitted_at,r.expires_on
  from public.verification_requests r where r.submitted_by=actor_user_id
  order by r.submitted_at desc,r.id
  offset greatest(0,coalesce(requested_offset,0)) limit greatest(1,least(50,coalesce(requested_limit,10)))
 ) request
 cross join (select count(*) total from public.verification_requests r where r.submitted_by=actor_user_id) totals
 order by request.submitted_at desc,request.id;
end $$;

revoke all on function public.managed_verification_history_page(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.managed_verification_history_page(uuid,integer,integer) to service_role;
notify pgrst,'reload schema';
commit;
