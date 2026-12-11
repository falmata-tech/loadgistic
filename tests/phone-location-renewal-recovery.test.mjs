import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const sha=value=>createHash('sha256').update(value).digest('hex');
const migration=read('supabase/migrations/345_phone_location_history_recovery.sql');
const rollback=read('supabase/rollbacks/345_phone_location_history_recovery.sql');
const fragment=(text,name)=>text.match(new RegExp(name+' text:=\\$'+name.replace('_text','')+'\\$([\\s\\S]*?)\\$'+name.replace('_text','')+'\\$;'))?.[1];

test('345 changes only the reviewed registration predicate and its inverse restores exact body',()=>{
 const source=read('supabase/migrations/157_phone_location_installations.sql');
 const registration=source.slice(source.indexOf('create function public.register_phone_location_installation('));
 const body=registration.slice(registration.indexOf('as $$')+5,registration.indexOf('end $$;')+4);
 const before=fragment(migration,'before_text'),after=fragment(migration,'after_text');
 assert.ok(before&&after);assert.equal(body.split(before).length,2);
 assert.equal(sha(body),'e7581a4a43c13027a6e2166ffdf38fddedad38ab808ccd772f0eb35c032d9f47');
 assert.equal(sha(body.replace(before,after)),'975ddedbc55cd06016ca6715a2f9eed66eb988620f0acd505dd42d9fb82923f6');
 assert.equal(fragment(rollback,'before_text'),after);assert.equal(fragment(rollback,'after_text'),before);
 for(const text of[migration,rollback]){
  assert.match(text,/execute replace\(definition,before_text,after_text\)/);
  assert.match(text,/after_metadata is distinct from before_metadata/);
  assert.match(text,/'owner',p\.proowner,'acl',p\.proacl,'config',p\.proconfig/);
  assert.doesNotMatch(text.replace(/^--.*$/gm,''),/\b(?:grant|revoke|drop|alter table|create table|create index|delete from|insert into|update public\.)\b/i);
 }
});

test('345 defines strictly newer complete-tuple history and the SQL suite covers ordinary recovery and denials',()=>{
 const after=fragment(migration,'after_text');
 for(const marker of['newer.installation_id=b.installation_id','newer.actor_user_id=b.actor_user_id','newer.vehicle_id=b.vehicle_id','newer.created_at>b.created_at'])assert.ok(after.includes(marker),marker);
 assert.doesNotMatch(after,/created_at\s*>=|order by|\.id\s*>/i);
 const sql=read('tests/sql/phone-location-renewal-recovery.sql');
 for(const marker of['PHONE345_RELEASED_SAME_PHONE_RECOVERY_MISSING','PHONE345_LOGOUT_RECOVERY_OR_EXACT_LEASE_FENCE_FAILED','PHONE345_GENUINELY_SUPERSEDED_PHONE_RECLAIMED','PHONE345_EQUAL_TIMESTAMP_TIE_OPENED_FENCE','PHONE345_OTHER_INSTALLATION_HISTORY_BYPASSED','PHONE345_OTHER_ACTOR_HISTORY_BYPASSED','PHONE345_OTHER_VEHICLE_HISTORY_BYPASSED','PHONE345_WRONG_SECRET_RECOVERED','PHONE345_FOREIGN_AUTH_SESSION_RECOVERED','PHONE345_FOREIGN_ASSIGNMENT_RECOVERED','PHONE345_RECOVERY_REWROTE_HISTORY_OR_REACTIVATED_OLD_LEASE'])assert.ok(sql.includes(marker),marker);
 assert.ok(sql.trimEnd().endsWith('rollback;'));
});
