-- FEAT-CON-001 / FEAT-ENT-001. Private device reviewers can explore the
-- same published directory as a signed-out visitor. A hidden or disabled
-- review identity must never be treated as an ordinary business viewer.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

do $review$
declare
 page_definition text:=pg_get_functiondef('public.logistics_directory_page(text,text,text,boolean,uuid,boolean,text[],text[],text,text,text)'::regprocedure);
 page_entry constant text:=' return query
 with candidates as materialized (';
 page_guard constant text:=$guard$
 if public.business_review_identity(viewer_id) then
  if hide_examples or loadgistic_identity.directory_audience(viewer_id) is distinct from 'ALL'
      or public.native_review_account_allowed(viewer_id) is not true then return;end if;
  -- All callers, including earlier phone clients, now take the guest
  -- projection before matching or pagination. No member-only basic cards.
  viewer_id:=null;
  include_basic:=false;
 end if;
$guard$;
 action_definition text:=pg_get_functiondef('public.logistics_directory_connection(uuid,text,boolean)'::regprocedure);
 action_entry constant text:=' select * into actor from public.directory_actor_account(actor_user_id);';
 action_guard constant text:=$guard$
 if public.business_review_identity(actor_user_id) then raise exception 'LOGISTICS_PROFILE_FORBIDDEN';end if;
$guard$;
begin
 -- Change only the reviewer guard. Preserve existing overloads, references,
 -- ownership, grants, publication checks and all ordinary member behavior.
 if cardinality(string_to_array(page_definition,page_entry)) is distinct from 2
   or cardinality(string_to_array(action_definition,action_entry)) is distinct from 2
   or strpos(page_definition,'public.business_review_identity(')>0
   or strpos(action_definition,'public.business_review_identity(')>0 then
   raise exception 'UNEXPECTED_LOGISTICS_REVIEW_SCOPE';
 end if;
 execute replace(page_definition,page_entry,page_guard||page_entry);
 execute replace(action_definition,action_entry,action_guard||action_entry);
end $review$;

notify pgrst,'reload schema';
commit;
