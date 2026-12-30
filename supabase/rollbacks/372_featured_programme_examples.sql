-- FEAT-FTR-001. Revert the server reader first.
begin;
set local lock_timeout='3s';
drop function public.featured_programme_candidates(text[],text[]);
notify pgrst,'reload schema';
commit;
