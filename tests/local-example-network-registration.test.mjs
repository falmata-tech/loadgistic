import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localLogisticsDirectory} from '../scripts/example-logistics-directory.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const sql=read('../scripts/example-network-local-operations.sql');
const workspaces=sql.split('do $operations$')[0];
const runner=read('../scripts/refresh-example-network-local.mjs');
const authority=read('../scripts/fixture-provider-authority.mjs');

test('local logistics conversion stays behind the loopback and exact confirmed fixture/owner guards',()=>{
 assert.match(runner,/assertLocalAuthorityFixtureTarget\(process\.env\.NEXT_PUBLIC_SUPABASE_URL\)/);
 assert.match(authority,/\['localhost','127\.0\.0\.1','\[::1\]'\]/);
 assert.match(authority,/endpoint\.port!=='55321'/);
 assert.match(workspaces,/email='network-'\|\|k\|\|'@loadgistic\.local'[\s\S]*?email_confirmed_at is not null[\s\S]*?raw_app_meta_data->>'fixture_source'='loadgistic' and raw_app_meta_data->>'local_example_role'=k/);
 const guard=workspaces.indexOf("raise exception 'LOCAL_EXAMPLE_WORKSPACE_MISMATCH %'");
 const change=workspaces.indexOf("update public.business_workspaces set kind='BROKER'");
 assert.ok(guard>0&&change>guard);
 assert.match(workspaces,/w\.id=workspace and w\.handle=fixture_handle and w\.active/);
 assert.match(workspaces,/m\.user_id=actor and m\.active and m\.role='OWNER'/);
 assert.match(workspaces,/m\.active and m\.user_id<>actor/);
 assert.match(workspaces,/where id=workspace and handle='example-network-enterprise' and kind='SHIPPER'/);
 assert.match(workspaces,/if not found then raise exception 'LOCAL_EXAMPLE_LOGISTICS_SCOPE_CHANGED'/);
 // No broad data retirement: this local seed changes one workspace's kind,
 // leaves its name/handle/ID intact, and never rewrites relationships/history.
 assert.equal(workspaces.match(/update public\.business_workspaces\b/g)?.length,1);
 assert.doesNotMatch(workspaces,/\b(?:delete from|truncate|drop table)\b/i);
 assert.doesNotMatch(workspaces,/\bupdate (?:public\.)?(?:business_workspace_members|account_capacity_grants|tracking_sessions|provider_shipments)\b/i);
});

test('349 creation and retained-workspace conversion use the new licence namespace before normal review',()=>{
 assert.match(workspaces,/if k='enterprise' and logistics_registration then\s+workspace:=\(public\.logistics_workspace_create\(actor,[\s\S]*?'kind','LOGISTICS_PROVIDER','handle',fixture_handle/);
 assert.match(workspaces,/w\.kind='SHIPPER'\)[\s\S]*?and not exists\(select 1 from loadgistic_identity\.logistics_provider_registrations/);
 const marker=workspaces.indexOf('insert into loadgistic_identity.logistics_provider_registrations(workspace_id) values(workspace)');
 const review=workspaces.indexOf("foreach document_type in array array['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']");
 assert.ok(marker>0&&review>marker);
 assert.match(workspaces,/w\.id=workspace and w\.kind='BROKER' and w\.handle='example-network-enterprise'/);
 assert.match(workspaces,/else case when k='broker' or logistics_registration then 'licence' else 'enterprise-licence' end end/);
 assert.match(workspaces,/public\.submit_managed_verification\(actor/);
 assert.match(workspaces,/public\.review_managed_verification\(reviewer,verification,'APPROVED'/);
 assert.match(workspaces,/public\.business_network_active\(workspace\)/);
 // The old fixture labels remain stable lookup keys for saved private tasks.
 assert.match(workspaces,/foreach k in array array\['broker','enterprise'\]/);
 assert.match(sql,/select \* into strict viewer from example_workspaces where kind=e->>'viewer'/);
 assert.match(sql,/where workspace_id=viewer\.workspace and broker_reference in/);
 assert.match(sql,/if session_id is null then/);
});

test('pre-349 schemas retain the old creator only when both additive capabilities are absent',()=>{
 assert.match(workspaces,/logistics_registration boolean:=to_regprocedure\('public\.logistics_workspace_create\(uuid,jsonb\)'\) is not null/);
 assert.match(workspaces,/if logistics_registration is distinct from \(to_regclass\('loadgistic_identity\.logistics_provider_registrations'\) is not null\)/);
 assert.match(workspaces,/raise exception 'LOCAL_EXAMPLE_LOGISTICS_SCHEMA_INCOMPLETE'/);
 assert.match(workspaces,/else\s+-- Keep the local seed runnable on 345–348,[\s\S]*?public\.business_workspace_create\(actor,[\s\S]*?'kind',case k when 'broker' then 'BROKER' else 'SHIPPER' end/);
});

test('guest logistics teams cover the three services with distinct local sign-ins and findable names',()=>{
 const roles=localLogisticsDirectory();
 const entries=Object.values(roles);
 assert.ok(entries.length>=12,'include enough businesses to exercise pagination alongside the two existing accounts');
 for(const [service,term] of [['brokerage','brokerage'],['forwarding','forwarders'],['3pl','third-party logistics']]){
  const matches=entries.filter(row=>row.service===service);
  assert.ok(matches.length>=3);
  assert.ok(matches.every(row=>row.name.toLowerCase().includes(term)));
 }
 for(const [key,row] of Object.entries(roles)){
  assert.equal(key,'directory-'+row.handle);
  assert.match(row.city,/^builtin:/);
  assert.ok(row.bio.length>50&&row.coverage.length>10);
  assert.doesNotMatch([row.name,row.handle,row.bio,row.coverage].join(' '),/@|\+\d|\b(?:example|demo|practice)\b/i);
 }
 const first=entries[0];
 for(const changed of [{phone:'+12025550100'},{owner:'outside@example.org'},{city:'unverified'},{handle:'test@example.org'},{bio:'x'.repeat(281)}]){
  assert.throws(()=>localLogisticsDirectory([{...first,...changed}]));
 }
 for(const key of ['name','handle','owner']){
  assert.throws(()=>localLogisticsDirectory([first,{...entries[1],[key]:first[key]}]),/DUPLICATE_LOGISTICS_FIXTURE/);
 }
});

test('directory-only fixtures stay out of authored shipments, grants and hosted provisioning',()=>{
 assert.match(runner,/public\.logistics_directory_page\(text,text,text,boolean,uuid\)/);
 assert.match(runner,/if\(apply\)for\(const role of missing\)/);
 assert.match(workspaces,/public\.logistics_workspace_create\(actor,jsonb_build_object\('name',listing->>'name'/);
 assert.match(workspaces,/loadgistic_identity\.is_example_subject\('BUSINESS',workspace\)/);
 assert.match(workspaces,/if listing is null then\s+insert into example_workspaces/);
 assert.match(workspaces,/not exists\(select 1 from public\.business_workspace_audit[\s\S]*?PUBLIC_LOGISTICS_PROFILE_CHANGED/);
 assert.match(workspaces,/public\.logistics_directory_page\('','',fixture_handle,false,null\)/);
 assert.doesNotMatch(read('../scripts/prepare-hosted-example-network.mjs'),/example-logistics-directory|network-directory-/);
});

test('local delivery run creates only the trusted broker’s two new accepted shipments once',()=>{
 const run=sql.split('do $delivery_run$')[1];
 assert.match(run,/to_regprocedure\('public\.tracking_manifests\(uuid,jsonb,jsonb\)'\) is null then return/);
 assert.match(run,/x\.kind='broker' and loadgistic_identity\.is_example_subject\('BUSINESS',x\.workspace\)/);
 assert.match(run,/v\.platform_number='LG-VEH-F0102'[\s\S]*public\.capacity_active_driver_id\(v\.id\)=assigned_driver/);
 assert.match(run,/z\.workspace_id=office\.workspace and z\.actor_id=office\.actor and z\.request_id=any\(request_ids\)/);
 assert.match(run,/if previous=2 then return;end if;[\s\S]*LOCAL_RUN_SCOPE_CHANGED[\s\S]*public\.create_tracking_session/);
 assert.match(run,/public\.manage_tracking_request[\s\S]*public\.accept_tracking_request\(assigned_driver[\s\S]*public\.tracking_manifests\(office\.actor/);
 assert.match(run,/public\.tracking_manifests\(assigned_driver,[\s\S]*LOCAL_RUN_PRIVATE_PROJECTION/);
 assert.doesNotMatch(run,/\b(?:update|delete|truncate|insert|grant)\b|grant_account_capacity_access|issue_tracking_session_link|tracking_dispatch_access|QA405/i);
 assert.doesNotMatch(read('../scripts/prepare-hosted-example-network.mjs'),/delivery_run|KR-4821|BL-4822/);
});
