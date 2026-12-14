-- Restore the pre-practice client before rolling back. Retain saved user choices
-- so reapplying this release does not show practice to people who hid it.
begin;
set local lock_timeout='3s';
drop function public.own_practice_preference(uuid,boolean);
commit;
