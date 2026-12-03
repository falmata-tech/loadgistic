// Operates on one reviewable packet. The SQL receipt and private uploads are qualified separately.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {validateProductionPilotTarget} from './production-pilot-policy.mjs';
import {assertLocalAuthorityFixtureTarget} from './fixture-provider-authority.mjs';

const [action,folder,expectedSha,confirmation,...extra]=process.argv.slice(2);
if(!['stage','verify','remove'].includes(action)||!folder||!/^([a-f0-9]{64})$/.test(expectedSha||'')||extra.length)throw Error('Expected stage|verify|remove PACKET_DIRECTORY MANIFEST_SHA256 TARGET_CONFIRMATION');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifestBytes=await readFile(join(folder,'manifest.json'));
if(sha(manifestBytes)!==expectedSha)throw Error('RATING_PACKET_HASH_CHANGED');
const m=JSON.parse(manifestBytes);
const release='sample-shipment-history-v1',actor='4c7e8a8b-b915-4c88-880b-56d5046d091f',email='shipment-demo-owner@shipment-owner.invalid';
if(m.release!==release||m.actor.id!==actor||m.actor.email!==email||m.actor.app_metadata.example_release!==release
 ||m.actor.app_metadata.fixture_source!=='loadgistic-demo-shipment-ratings-v1'||m.proofBucket!=='shipment-proof'||m.proofPrefix!==release)throw Error('RATING_PACKET_AUTHORITY_CHANGED');
const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL;
if(m.target==='hosted')validateProductionPilotTarget({url:endpoint,projectRef:process.env.SUPABASE_PROJECT_REF,confirmation});
else if(m.target==='local'&&confirmation==='local')assertLocalAuthorityFixtureTarget(endpoint);
else throw Error('RATING_PACKET_TARGET_INVALID');
const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!secret)throw Error('SERVER_CREDENTIAL_REQUIRED');
const client=createClient(endpoint,secret,{auth:{persistSession:false,autoRefreshToken:false}});
const checked=result=>{if(result.error)throw Error('RATING_PROVIDER_OPERATION_FAILED '+(result.error.code||result.error.status||''));return result.data;};
const getActor=async()=>{
 const found=await client.auth.admin.getUserById(actor);
 if(found.error?.status===404||found.error?.code==='user_not_found')return null;
 const user=checked(found).user;
 if(user.id!==actor||user.email!==email||!user.email_confirmed_at||user.last_sign_in_at||user.phone||user.deleted_at||user.app_metadata?.fixture_source!==m.actor.app_metadata.fixture_source||user.app_metadata?.example_release!==release)throw Error('RATING_ACTOR_IDENTITY_CHANGED');
 return user;
};
const bucket=checked(await client.storage.getBucket(m.proofBucket));
if(bucket.public!==false)throw Error('RATING_PRIVATE_BUCKET_REQUIRED');
const storage=client.storage.from(m.proofBucket),files=[];
for(const phase of ['loading','unloading']){
 const file=phase+'.jpg',bytes=await readFile(join(folder,file)),path=release+'/'+file;
 if(sha(bytes)!==m.proofs[phase]?.sha256||bytes.length!==m.proofs[phase]?.bytes||sha(bytes)!==m.files[file])throw Error('RATING_LOCAL_PROOF_CHANGED');
 const listed=checked(await storage.list(release,{limit:4,search:file}));
 const record=listed.find(item=>item.name===file);
 if(record&&sha(Buffer.from(await checked(await storage.download(path)).arrayBuffer()))!==sha(bytes))throw Error('RATING_STORED_PROOF_CHANGED');
 files.push({path,bytes,found:Boolean(record)});
}
const user=await getActor();
if(action==='verify'){
 if(!user||files.some(file=>!file.found))throw Error('RATING_STAGE_INCOMPLETE');
}else if(action==='stage'){
 if(!user)checked(await client.auth.admin.createUser({id:actor,email,email_confirm:true,app_metadata:{fixture_source:'loadgistic-demo-shipment-ratings-v1',example_release:release},user_metadata:{full_name:'Sample shipment operations'}}));
 await getActor();
 for(const file of files){
  if(!file.found)checked(await storage.upload(file.path,file.bytes,{contentType:'image/jpeg',upsert:false}));
  if(sha(Buffer.from(await checked(await storage.download(file.path)).arrayBuffer()))!==sha(file.bytes))throw Error('RATING_UPLOAD_NOT_CONFIRMED');
 }
}else{
 const audits=checked(await client.from('audit_logs').select('id').eq('actor_user_id',actor).limit(1));
 const context=user?checked(await client.rpc('business_workspace_context',{actor_user_id:actor})):null;
 const memberships=context?.workspaces||[];
 const profiles=checked(await client.from('profiles').select('id,active').eq('id',actor));
 const events=checked(await client.from('provider_shipment_events').select('id').in('proof_storage_path',files.map(f=>'supabase://shipment-proof/'+f.path)).limit(1));
 if(audits.length||memberships.length||events.length||profiles.some(p=>p.active))throw Error('RESTORE_DOMAIN_ROWS_BEFORE_REMOVING_ASSETS');
 for(const file of files)if(file.found)checked(await storage.remove([file.path]));
 if(user)checked(await client.auth.admin.deleteUser(actor));
 if(await getActor())throw Error('RATING_AUTH_REMOVAL_NOT_CONFIRMED');
 const remaining=checked(await storage.list(release,{limit:4}));
 if(remaining.some(object=>['loading.jpg','unloading.jpg'].includes(object.name)))throw Error('RATING_STORAGE_REMOVAL_NOT_CONFIRMED');
}
console.log('Bounded example-history assets '+action+' verified for '+m.target+'.');
