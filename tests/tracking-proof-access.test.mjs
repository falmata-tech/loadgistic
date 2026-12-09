import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('proof migration adds only its scoped getter and safe recipient projection',()=>{
  const sql=read('supabase/migrations/083_tracking_proof_access.sql');
  assert.deepEqual([...sql.matchAll(/create or replace function public\.(\w+)/g)].map(match=>match[1]),['provider_tracking_proof_file','provider_guest_tracking_for_recipient']);
  assert.match(sql,/event\.id=target_event_id and event\.shipment_id=target_shipment_id/);
  assert.match(sql,/managed_actor_has_permission\(actor_user_id,'OPERATIONS'\)/);
  assert.match(sql,/provider_tracking_actor_owns_shipment/);
  assert.match(sql,/party\.revoked_at is null/);
  assert.match(sql,/guest_expires_at>now\(\)/);
  assert.match(sql,/revoke all[^;]+from public,anon,authenticated/);
  assert.doesNotMatch(sql,/grant execute[^;]+to (anon|authenticated)/);
});

test('proof UI uses record-scoped links and file route authorizes before and after Storage',()=>{
  const endpoint=read('src/app/api/provider-shipments/[id]/proofs/[eventId]/route.ts');
  assert.match(endpoint,/getProviderTrackingGrant\(id\)/);
  assert.match(endpoint,/readProviderTrackingProof\(user,id,eventId,grant\?\.recipientDigest\|\|null\)/);
  assert.match(endpoint,/privateDocumentHeaders/);
  const adapter=read('src/lib/provider-tracking/supabase.js');
  const getter=adapter.slice(adapter.indexOf('export async function readSupabaseProviderTrackingProof'),adapter.indexOf('export async function addSupabaseProviderTrackingRecipient'));
  assert.ok(getter.indexOf("rpc('provider_tracking_proof_file'")<getter.indexOf('readPrivateUpload'));
  for(const path of ['src/app/app/provider-shipments/[id]/page.tsx','src/app/admin/operations/[view]/[id]/page.tsx'])assert.match(read(path),/event.has_proof\?<TrackingProofLink/);
  const accountEndpoint=read('src/app/api/tracking/sessions/[sessionId]/proof/[eventId]/route.ts');
  assert.match(accountEndpoint,/trackingSessionHttp\(request,'PROOF',await context.params\)/);
  const http=read('src/lib/tracking-sessions/http.ts');
  assert.ok(http.indexOf('const actor=await businessActorIdentity(request)')<http.indexOf("if(operation==='PROOF')"));
  assert.ok(http.indexOf('service.proof(actor.id,sessionId!')<http.indexOf('readPrivateUpload(file.storage_path)'));
  assert.match(read('src/components/tracking-session-manager.tsx'),/capabilities.canReadProof/);
  assert.doesNotMatch(read('src/components/tracking-session-guest.tsx'),/TrackingProofLink|hasProof|has_proof/);
  assert.doesNotMatch(read('src/app/track/[id]/page.tsx'),/TrackingProofLink|event.has_proof/);
  assert.match(read('src/lib/auth.ts'),/getProviderTrackingGrant\([^)]*\)[^{]*\{\s*return null;/);
  assert.doesNotMatch(read('src/components/tracking-proof-link.tsx'),/storage_path|supabase:\/\//);
});

test('shared provider proof reader withholds a file after reassignment or replacement during Storage',async()=>{
 const source=read('src/lib/provider-tracking/supabase.js');
 const definition=source.slice(source.indexOf('export async function readSupabaseProviderTrackingProof'),source.indexOf('export async function addSupabaseProviderTrackingRecipient'));
 const saved={storage_path:'supabase://shipment-proof/test.png',mime_type:'image/png',original_name:'test.png'};
 const args={actor_user_id:'assigned-provider',target_shipment_id:'shipment',target_event_id:'event',requested_recipient_digest:null};
 for(const current of [saved,null,{...saved,storage_path:'supabase://shipment-proof/replaced.png'}]){
  let checked=0;
  const calls=[],bytes=Buffer.from('Fixture private proof');
  const readProof=new Function('createSupabaseAdminClient','readPrivateUpload','trackingError',
   definition.replace('export async function','async function')+'\nreturn readSupabaseProviderTrackingProof;')(
   ()=>({rpc:async(name,input)=>{calls.push([name,input]);return {data:checked++===0?saved:current,error:null};}}),
   async path=>{calls.push(['storage',path]);return bytes;},
   error=>new Error(error)
  );
  const result=await readProof({id:'assigned-provider'},'shipment','event');
  assert.deepEqual(calls,[['provider_tracking_proof_file',args],['storage',saved.storage_path],['provider_tracking_proof_file',args]]);
  assert.deepEqual(result,current===saved?{bytes,mimeType:'image/png',originalName:'test.png'}:null);
 }
});
