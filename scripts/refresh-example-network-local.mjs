import {localExampleFreightSql,localExampleGenerationSql} from './example-network-generation-local.mjs';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';
import {assertLocalAuthorityFixtureTarget,prepareProviderAuthorityFixtures,prepareLocalFixtureAuthorityRefresh} from './fixture-provider-authority.mjs';
import {prepareCargoSpacePhoto} from '../src/lib/cargo-space-photo/image.js';
import {localLogisticsDirectory} from './example-logistics-directory.mjs';
import {localExampleUuid,exampleNetworkManifest,bindExampleNetwork} from './example-network-fixtures.mjs';

const args=process.argv.slice(2);
const apply=args.includes('--apply-local');
const anchor=process.env.LOADGISTIC_EXAMPLE_AS_OF||new Date().toISOString();
const generationKey=process.env.LOADGISTIC_EXAMPLE_GENERATION||'local-'+anchor.replace(/[^A-Za-z0-9]/g,'');
const day=args.find(v=>/^--day=/.test(v))?.slice(6)??anchor.slice(0,10);
if(args.some(v=>v!=='--apply-local'&&!/^--day=\d{4}-\d{2}-\d{2}$/.test(v))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day)throw Error('Invalid local refresh arguments');
const endpoint=assertLocalAuthorityFixtureTarget(process.env.NEXT_PUBLIC_SUPABASE_URL);
const client=createClient(endpoint,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
const manifest=exampleNetworkManifest();
const literal=value=>"'"+String(value).replaceAll("'","''")+"'";
const database=sql=>{
  // Finish the final SQL line and quit explicitly: Docker's stdin relay can
  // otherwise leave psql waiting for EOF after the transaction's last read.
  const result=spawnSync('docker',['exec','-i','supabase_db_loadgistic-local','psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],{input:sql+'\n\\q\n',encoding:'utf8',maxBuffer:4_000_000,timeout:180_000});
  if(result.error||result.status!==0)throw Error(result.error?.message||result.stderr);
  return result.stdout.trim();
};
const sqlFile=async name=>readFile(new URL(name,import.meta.url),'utf8');
const trustedUsers=JSON.parse(database("select jsonb_object_agg(raw_user_meta_data->>'fixture_key',id) from auth.users where raw_app_meta_data->>'fixture_source'='loadgistic' and raw_user_meta_data->>'fixture_key' is not null and deleted_at is null;"));
const repairs=bindExampleNetwork(manifest.repairs,localExampleUuid);
const operations=bindExampleNetwork(manifest.operations,key=>key.startsWith('user-')?trustedUsers[key]:localExampleUuid(key)).map(e=>({...e,approved_scope_vehicles:e.scopeVehicles.map(localExampleUuid)}));
const settings=(key,value)=>'set local loadgistic.example_'+key+'='+literal(JSON.stringify(value))+';\n';
const begin="begin;set local search_path=public,extensions,pg_temp;set local lock_timeout='5s';set local statement_timeout='150s';set local idle_in_transaction_session_timeout='30s';select pg_advisory_xact_lock(hashtextextended('loadgistic-local-network-fixtures',0));\n";
const repairSql=await sqlFile('./example-network-repair.sql');
const repairQuery=begin+settings('repairs',repairs)+repairSql;
database(repairQuery+'\nrollback;');

let authoritySql='';
if(apply&&Number(database("select max(version::int) from supabase_migrations.schema_migrations;"))>=353){
  const fixture=JSON.parse(await readFile(new URL('../resources/fixtures/managed-market.json',import.meta.url),'utf8'));
  const reviews=JSON.parse(await readFile(new URL('../resources/fixtures/provider-authority.json',import.meta.url),'utf8'));
  const plan=prepareProviderAuthorityFixtures(fixture,reviews,{reviewEveryVehicle:true});
  const mapFixtureId=key=>{
    if(!key)return null;
    if(key.startsWith('user-')){
      if(!trustedUsers[key])throw Error('LOCAL_AUTHORITY_FIXTURE_OWNER_MISSING');
      return trustedUsers[key];
    }
    return localExampleUuid(key);
  };
  authoritySql=await prepareLocalFixtureAuthorityRefresh(client,endpoint,plan,mapFixtureId,database,literal);
}

// Older local schemas keep the original two workspace fixtures. Add directory
// entries only once the audience-scoped projection and owner workflow exist.
const directoryReady=database("select to_regprocedure('public.logistics_directory_page(text,text,text,boolean,uuid)') is not null;")==='t';
const directory=directoryReady?localLogisticsDirectory():{};
const teamReady=database("select to_regprocedure('public.tracking_dispatch_access(uuid,uuid,jsonb)') is not null;")==='t';
const team=teamReady?{'broker-manager':'Hanna Tesfaye','broker-dispatcher':'Solomon Ali'}:{};
const roles=['broker','enterprise',...Object.keys(directory),...Object.keys(team)];
const users=JSON.parse(database(`
  select coalesce(jsonb_object_agg(r.key,coalesce(
    u.raw_app_meta_data->>'fixture_source'='loadgistic'
    and u.raw_app_meta_data->>'local_example_role'=r.key
    and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now()),false)),'{}')
  from jsonb_array_elements_text(${literal(JSON.stringify(roles))}::jsonb) r(key)
  join auth.users u on u.email='network-'||r.key||'@loadgistic.local';
`));
if(Object.values(users).includes(false))throw Error('Existing local account is outside fixture scope');
const missing=roles.filter(role=>!users[role]);
if(apply)for(const role of missing){
  const profile=directory[role];
  const email='network-'+role+'@loadgistic.local';
  const response=await client.auth.admin.createUser({
    email,email_confirm:true,
    ...(profile||team[role]?{}:{password:process.env.SUPABASE_FIXTURE_PASSWORD||'Loadgistic123!'}),
    app_metadata:{fixture_source:'loadgistic',local_example_role:role},
    user_metadata:{full_name:profile?.owner||team[role]||'Network '+role}
  });
  if(response.error)throw response.error;
}
const assets={};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const store=async(key,bucket,path,bytes)=>{
  const stored=client.storage.from(bucket);
  if(apply){
    const current=await stored.download(path);
    if(current.error){
      const written=await stored.upload(path,bytes,{contentType:'image/jpeg',upsert:false});
      if(written.error)throw written.error;
    }
    const verify=await stored.download(path);
    if(verify.error||digest(Buffer.from(await verify.data.arrayBuffer()))!==digest(bytes))throw Error('Fixture object differs: '+key);
  }
  assets[key]={reference:'supabase://'+bucket+'/'+path,size:bytes.length};
};
for(const [key,title,description] of [
  ['licence','Example brokerage licence','Reviewed demonstration workspace'],
  ['enterprise-licence','Example enterprise business licence','Reviewed fictional enterprise workspace'],
  ['owner-id','Example owner identification','Fictional identity evidence for the local account owner'],
  ['business-location','Example business location','Fictional business location evidence for local demonstration'],
  ['loading','Example loading receipt','Palletized freight loaded at pickup'],
  ['unloading','Example unloading receipt','Palletized freight received at delivery']
]){
  const svg='<svg width="720" height="400" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#f2f5f8"/><g fill="#152f44" font-family="sans-serif"><text x="35" y="90" font-size="22">LOADGISTIC LOCAL WORKFLOW FIXTURE</text><text x="35" y="180" font-size="37">'+title+'</text><text x="35" y="240" font-size="21">'+description+'</text><text x="35" y="330" font-size="17">Fictional evidence for a local demonstration.</text></g></svg>';
  const verification=['licence','enterprise-licence','owner-id','business-location'].includes(key);
  await store(key,verification?'verification':'shipment-proof',(verification?'verification/':'')+'example-network/v1/'+key+'.jpg',await sharp(Buffer.from(svg)).jpeg().toBuffer());
}
const photo=await prepareCargoSpacePhoto(new File([await readFile(new URL('../public/marketing/example-cargo-space.jpg',import.meta.url))],'example.jpg',{type:'image/jpeg'}));
const photoBytes=Buffer.from(await photo.arrayBuffer());
for(const v of operations.filter(vehicle=>vehicle.currentPhoto)){
  const key=v.vehicle+'/0';
  await store(key,'capacity-photo','capacity/2026-12-01/'+localExampleUuid('network-photo-v1/'+key)+'.jpg',photoBytes);
}
if(!apply&&missing.length){
  console.log('Route-repair rollback passed for '+repairs.length+' authored reports. '+operations.length+' vehicle scenarios ready. --apply-local also provisions '+missing.length+' missing local-only workspace identities and private example files.');
}else{
  const sql=repairQuery+localExampleFreightSql(literal)+authoritySql+settings('operations',operations)+settings('assets',assets)+settings('logistics_directory',directory)+'set local loadgistic.example_day='+literal(day)+';\n'+await sqlFile('./example-network-trip.sql')+await sqlFile('./example-network-corridors.sql')+await sqlFile('./example-network-local-operations.sql')+await sqlFile('./example-network-generation.sql')+localExampleGenerationSql({anchor,releaseId:generationKey,quote:literal})+await sqlFile('./example-network-local-check.sql');
  const result=database(sql+"\nselect jsonb_build_object('businesses',(select jsonb_object_agg(kind,workspace) from example_workspaces),'directoryProfiles',(select count(*) from example_logistics_directory),'routes',(select count(*) from public.vehicle_trip_plans p join public.driver_vehicle_assignments a on a.id=p.assignment_id where a.vehicle_id in (select (value->'ids'->>'vehicle')::uuid from jsonb_array_elements(current_setting('loadgistic.example_operations')::jsonb))));\n"+(apply?'commit;':'rollback;'));
  if(apply)database(begin+settings('operations',operations)+await sqlFile('./example-network-corridors.sql')+await sqlFile('./example-network-local-guards.sql')+'rollback;');
  console.log((apply?'Committed':'Rolled back')+' local example generation '+generationKey+' for all managed vehicles: '+result);
}
