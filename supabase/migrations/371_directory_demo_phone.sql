-- FEAT-MKT-001. A phone that cannot be displayed should not match a lookup.
begin;
set local lock_timeout='3s';
do $scope$
declare definition text; original text;
begin
 select pg_get_functiondef('public.logistics_directory_page(text,text,text,boolean,uuid)'::regprocedure) into strict definition;
 original:=definition;
 definition:=replace(definition,$old$'phone',w.public_profile_phone,'example'$old$,$new$'phone',case when flags.example then null else w.public_profile_phone end,'example'$new$);
 if definition=original then raise exception 'LOGISTICS_DIRECTORY_UNEXPECTED_DEFINITION';end if;
 original:=definition;
 definition:=replace(definition,$old$(length(digits) between 7 and 15 and w.public_profile_phone$old$,$new$(not flags.example and length(digits) between 7 and 15 and w.public_profile_phone$new$);
 if definition=original then raise exception 'LOGISTICS_DIRECTORY_UNEXPECTED_DEFINITION';end if;
 execute definition;
end $scope$;
commit;
