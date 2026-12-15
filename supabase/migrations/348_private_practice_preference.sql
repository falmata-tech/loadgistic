-- FEAT-IAM-001. A practice preference cannot create or label a real record.
begin;
set local lock_timeout='3s';

create table if not exists loadgistic_identity.hidden_practice_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table loadgistic_identity.hidden_practice_preferences enable row level security;
revoke all on loadgistic_identity.hidden_practice_preferences from public,anon,authenticated,service_role;

create function public.own_practice_preference(actor_user_id uuid, next_hidden boolean default null) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if not exists (
  select 1 from public.profiles p join auth.users u on u.id=p.id
  where p.id=actor_user_id and p.active and p.role in ('SHIPPER','RECEIVER','TRANSPORTER','DRIVER')
   and u.email_confirmed_at is not null and u.deleted_at is null
 ) then raise exception 'BUSINESS_FORBIDDEN'; end if;

 if next_hidden is true then
  insert into loadgistic_identity.hidden_practice_preferences(user_id) values(actor_user_id) on conflict do nothing;
 elsif next_hidden is false then
  delete from loadgistic_identity.hidden_practice_preferences where user_id=actor_user_id;
 end if;
 return exists(select 1 from loadgistic_identity.hidden_practice_preferences where user_id=actor_user_id);
end $$;
revoke all on function public.own_practice_preference(uuid,boolean) from public,anon,authenticated;
grant execute on function public.own_practice_preference(uuid,boolean) to service_role;
commit;
