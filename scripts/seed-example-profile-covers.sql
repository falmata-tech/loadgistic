-- FEAT-SIM-001 / NR-83. Owner-operated, exact review for missing example covers.
-- Supply video_id and apply=false to preview. Apply takes the reviewed digest.
\set ON_ERROR_STOP on
begin;
set local search_path=pg_catalog,public,pg_temp;
set local timezone='UTC';
set local lock_timeout='5s';
set local statement_timeout='20s';
select set_config('loadgistic.example_cover_id', :'video_id',true) as cover_id \gset

do $validate$
begin
 if current_setting('loadgistic.example_cover_id') !~ '^[A-Za-z0-9_-]{11}$' then
  raise exception 'EXAMPLE_COVER_ID_INVALID';
 end if;
end $validate$;

\if :apply
lock table public.organization_members,public.provider_profiles,public.profiles in share mode nowait;
lock table public.company_pages in share row exclusive mode nowait;
\endif

create temp table example_cover_plan on commit drop as
select page.id,page.organization_id,page.provider_profile_id,to_jsonb(page) as before_state
from public.company_pages page
where page.published and page.cover_video_id is null
 and (page.organization_id is null)<>(page.provider_profile_id is null)
 and (public.capacity_owner_documents(
   case when page.organization_id is null then '{}'::uuid[] else array[page.organization_id] end,
   case when page.provider_profile_id is null then '{}'::uuid[] else array[page.provider_profile_id] end
 )->0->>'account_is_demo')='true';

create temp table example_cover_review on commit drop as
select encode(sha256(convert_to(jsonb_build_array(current_setting('loadgistic.example_cover_id'),
  coalesce(jsonb_agg(jsonb_build_array(id,organization_id,provider_profile_id) order by id),'[]'::jsonb))::text,'UTF8')),'hex') as digest,count(*) as profiles
from example_cover_plan plan;
select digest,profiles from example_cover_review;

\if :apply
select set_config('loadgistic.example_cover_digest', :'expected_digest',true) as cover_digest \gset
select count(*) as locked_owners from(
 select identity.id from auth.users identity where identity.id in(
  select member.user_id from public.organization_members member join example_cover_plan plan using(organization_id)
  where member.membership_role='OWNER'
  union
  select provider.user_id from public.provider_profiles provider
  join example_cover_plan plan on plan.provider_profile_id=provider.id
 ) for share of identity nowait
) owners \gset
do $apply$
declare cover text:=current_setting('loadgistic.example_cover_id');
begin
 if not exists(select 1 from example_cover_review where profiles>0
   and digest=current_setting('loadgistic.example_cover_digest')) then
  raise exception 'EXAMPLE_COVER_SCOPE_CHANGED';
 end if;
 if exists(select 1 from example_cover_plan plan
  where (public.capacity_owner_documents(
   case when plan.organization_id is null then '{}'::uuid[] else array[plan.organization_id] end,
   case when plan.provider_profile_id is null then '{}'::uuid[] else array[plan.provider_profile_id] end
  )->0->>'account_is_demo') is distinct from 'true') then
  raise exception 'EXAMPLE_COVER_OWNER_CHANGED';
 end if;
 update public.company_pages page set cover_video_id=cover
 from example_cover_plan plan where page.id=plan.id and page.cover_video_id is null;
 if exists(select 1 from example_cover_plan plan join public.company_pages page using(id)
  where page.cover_video_id is distinct from cover
   or to_jsonb(page)-'cover_video_id' is distinct from plan.before_state-'cover_video_id') then
  raise exception 'EXAMPLE_COVER_READBACK_FAILED';
 end if;
end $apply$;
select count(*) as updated_example_profiles from example_cover_plan;
commit;
\else
rollback;
\endif
