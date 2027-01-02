import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import reviews from '../resources/fixtures/provider-authority.json' with {type:'json'};
import {localExampleUuid} from '../scripts/example-network-fixtures.mjs';
import {
  authorityFixtureStoragePath,prepareLocalFixtureAuthorityRefresh,prepareProviderAuthorityFixtures
} from '../scripts/fixture-provider-authority.mjs';

const key='veh-public-fleet-02-3';
const id=value=>value?localExampleUuid(value):null;
const quote=value=>"'"+value.replaceAll("'","''")+"'";
const url='http://127.0.0.1:55321';

function localFixture(){
  const plan=prepareProviderAuthorityFixtures(market,reviews,{reviewEveryVehicle:true});
  const files=new Map();
  const client={
    supabaseUrl:url,
    auth:{admin:{getUserById:async user=>({data:{user:{id:user,app_metadata:{fixture_source:'loadgistic'},
      user_metadata:{fixture_key:'user-admin'}}}})}},
    from(table){
      assert.ok(['vehicles','profiles','provider_profiles'].includes(table));
      return {select(){return this;},eq(){return this;},neq(){return this;},update(){return this;},data:[],
        maybeSingle:()=>({data:{id:id('user-admin'),role:'ADMIN',active:true}}),
        in:()=>({data:plan.tables.vehicles.map(v=>({id:id(v.id),
          organization_id:id(v.organization_id),provider_profile_id:id(v.provider_profile_id)}))})};
    },
    storage:{from(bucket){
      assert.equal(bucket,'verification');
      return {
        download:path=>files.has(path)?{data:new Blob([files.get(path)])}:{error:'missing'},
        upload(path,bytes,options){
          assert.equal(options.upsert,false);
          assert.equal(files.has(path),false);
          files.set(path,bytes);
          return {};
        }
      };
    }}
  };
  const prepare=matches=>prepareLocalFixtureAuthorityRefresh(client,url,plan,id,query=>{
    assert.match(query,/a\.revoked_at is null and a\.expires_on is null/);
    assert.match(query,/a\.vehicle_identity_digest=public\.provider_vehicle_authority_identity/);
    assert.match(query,/other\.subject_type='PROVIDER_PROFILE'/);
    assert.match(query,/other\.id<>r\.id/);
    assert.doesNotMatch(query,/veh-public-owner|loadgistic-production-pilot/);
    return JSON.stringify(matches);
  },quote);
  return {files,prepare,client};
}

test('the local catalog prepares private evidence once per changed vehicle identity',async()=>{
  const {files,prepare}=localFixture();
  const identity='a'.repeat(64);
  const first=await prepare({[id(key)]:identity});
  const request=id('catalogue-authority-'+key+'-'+identity);
  const path=authorityFixtureStoragePath(request,id(key));
  assert.match(files.get(path).toString(),/FICTIONAL LOCAL TEST EVIDENCE[\s\S]*Bajaj Boxer/);
  assert.ok(first.includes(request));
  assert.notEqual(request,id('taxonomy-authority-'+key));
  assert.match(first,/for update of v,a,r[\s\S]*insert into public\.verification_requests[\s\S]*public\.confirm_provider_vehicle_authority/);
  assert.doesNotMatch(first,/update public\.|delete from|on conflict|insert into public\.provider_vehicle_authority_reviews/);
  assert.equal(await prepare({[id(key)]:identity}),first);
  assert.equal(files.size,1);
  assert.notEqual(await prepare({[id(key)]:'b'.repeat(64)}),first);
  assert.equal(files.size,2);
  files.set(path,Buffer.from('unexpected file'));
  await assert.rejects(prepare({[id(key)]:identity}),/FILE_VERIFY_FAILED/);
});

test('unmatched and personal vehicles are skipped, and the local binding fails closed',async()=>{
  const {files,prepare,client}=localFixture();
  assert.equal(await prepare({}),'');
  assert.equal(await prepare({[id('veh-public-owner-09')]:'b'.repeat(64)}),'');
  await assert.rejects(prepare({[id(key)]:'invalid'}),/IDENTITY_MISMATCH/);
  client.supabaseUrl='https://host.invalid';
  await assert.rejects(prepare({[id(key)]:'a'.repeat(64)}),/REMOTE_FIXTURE_IMPORT_REFUSED/);
  assert.equal(files.size,0);
});

test('the refresh commits new reviews after the catalogue in the same local transaction',()=>{
  const runner=readFileSync(new URL('../scripts/refresh-example-network-local.mjs',import.meta.url),'utf8');
  assert.match(runner,/repairQuery\+localExampleFreightSql\(literal\)\+authoritySql\+settings/);
  assert.equal(runner.match(/prepareLocalFixtureAuthorityRefresh\(/g)?.length,1);
});
