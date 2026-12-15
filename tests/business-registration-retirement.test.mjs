import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const migration=readFileSync(new URL('../supabase/migrations/350_retire_standalone_business_registration.sql',import.meta.url),'utf8');
const inverse=readFileSync(new URL('../supabase/rollbacks/350_retire_standalone_business_registration.sql',import.meta.url),'utf8');
const hash=value=>createHash('sha256').update(value).digest('hex');
const extracts=source=>({before:source.match(/before_text text:=\$before\$([\s\S]*?)\$before\$/)?.[1],after:source.match(/after_text text:=\$after\$([\s\S]*?)\$after\$/)?.[1]});

test('350 limits the exact reversible create-body patch and bounds the first advisory wait',()=>{
 const forward=extracts(migration),backward=extracts(inverse);
 assert.ok(forward.before);assert.ok(forward.after);
 assert.equal(forward.before,backward.after);assert.equal(forward.after,backward.before);
 assert.equal(forward.after.replace(" -- Registration retirement does not change existing workspace or recipient identities.\n if kind_value in('SHIPPER','RECEIVER') then raise exception 'LOGISTICS_PROVIDER_SIGNUP_ONLY';end if;\n",''),forward.before);
 for(const source of [migration,inverse]){
  assert.ok(source.indexOf("set local lock_timeout='5s';")<source.indexOf('select pg_advisory_xact_lock(8030350);'));
  assert.ok(source.indexOf("set local statement_timeout='30s';")<source.indexOf('select pg_advisory_xact_lock(8030350);'));
  assert.match(source,/routine regprocedure:='public\.business_workspace_create\(uuid,jsonb\)'::regprocedure/);
  assert.match(source,/to_jsonb\(p\)-'prosrc'/);
  assert.match(source,/SOURCE_DRIFT/);assert.match(source,/POSTCONDITION_FAILED/);
  assert.doesNotMatch(source,/\b(?:insert into|delete from|alter table|drop|grant|revoke)\b/i);
 }
 // Hashes bind the existing full function body; inverse requires the exact
 // new source and restores the exact original, not a wrapper or new role.
 const before='4c0c2ddd1e4d46790439ee735084abcc13afd9bda6b37f82d8c4e8426e475fe9',after='eec56146d7e32fa1c362ef942de66e79ee8eaaa9c3f7676f288c7766813dca7b';
 assert.ok(migration.indexOf(before)<migration.indexOf(after));assert.ok(inverse.indexOf(after)<inverse.indexOf(before));
 assert.notEqual(hash(migration),hash(inverse));
});
