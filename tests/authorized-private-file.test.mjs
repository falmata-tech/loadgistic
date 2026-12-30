import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import {readAuthorizedPrivateFile} from '../src/lib/authorized-private-file.js';
import {privateFilePayload} from '../src/lib/mobile/file-contract.js';
import {dateOnly} from '../src/lib/date-calendar.js';

const identity={file_path:'supabase://verification/current',mime_type:'image/jpeg',original_name:'Evidence.jpg'};
const bytes=Buffer.from('owned private evidence');
test('private files are read once and released only after the same authorized reference is checked again',async()=>{
  const calls=[];
  const file=await readAuthorizedPrivateFile(async()=>{calls.push('authorize');return identity;},{read:async(path,options)=>{calls.push(['read',path,options]);return bytes;},readOptions:{timeoutMs:30_000}});
  assert.deepEqual(calls,['authorize',['read',identity.file_path,{timeoutMs:30_000}],'authorize']);
  assert.deepEqual(file,{bytes,mimeType:identity.mime_type,originalName:identity.original_name});
});
test('revocation or replacement during Storage returns no previous private bytes',async()=>{
  for(const current of [null,{...identity,file_path:'supabase://verification/replacement'},{...identity,mime_type:'application/pdf'},{...identity,original_name:'New evidence.jpg'}]){
    let row=identity,reads=0,checks=0;
    const result=await readAuthorizedPrivateFile(async()=>{checks++;return row;},{read:async()=>{reads++;row=current;return bytes;}});
    assert.equal(result,null);assert.equal(reads,1);assert.equal(checks,2);
  }
  const mutable={...identity};
  assert.equal(await readAuthorizedPrivateFile(async()=>mutable,{read:async()=>{mutable.file_path='supabase://verification/replaced';return bytes;}}),null);
});
test('missing files do not fetch Storage; lost permissions do not fall back to cached authorization',async()=>{
  assert.equal(await readAuthorizedPrivateFile(async()=>null,{read:async()=>assert.fail('denied before Storage')}),null);
  let checks=0;
  await assert.rejects(readAuthorizedPrivateFile(async()=>{if(checks++)throw Error('revoked');return identity;},{read:async()=>bytes}),/revoked/);
});

function load(path,ports){
  const exports={};
  const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('require','exports',code)(name=>{if(name in ports)return ports[name];throw Error('UNEXPECTED_IMPORT:'+name);},exports);
  return exports;
}
class MobileError extends Error{constructor(status,code,message){super(message);this.status=status;this.code=code;}}
test('directory photos recheck the session, publication and exact upload before releasing bytes',async()=>{
 for(const [path,source,operation] of [
  ['providers/[handle]/image','public-provider','getPublicProviderProfileImage'],
  ['driver-portraits/[id]','driver-portrait-storage','getPublicDriverPortraitFile']
 ]){
  for(const scenario of ['member','demo','withdrawn','replaced','expired','switched','unlisted']){
   const guest=scenario==='demo';
   let viewer=guest?null:'member',file=scenario==='unlisted'?null:identity,reads=0;
   const lookups=[];
   const {directoryImage}=load('src/lib/directory-image.ts',{
    './business-workspaces/http':{businessFailure:()=>Response.json({}, {status:401})},
    './directory-viewer':{directoryViewer:async()=>viewer},
    './authorized-private-file.js':{readAuthorizedPrivateFile:(authorize,options)=>readAuthorizedPrivateFile(authorize,{
     ...options,read:async()=>{
      reads++;
      if(scenario==='withdrawn')file=null;
      if(scenario==='replaced')file={...identity,file_path:'replacement'};
      if(scenario==='expired')viewer=null;
      if(scenario==='switched')viewer='other';
      return bytes;
     }
    })}
   });
   const {GET}=load('src/app/api/public/'+path+'/route.ts',{
    '@/lib/directory-image':{directoryImage},
    ['@/lib/'+source+'.js']:{[operation]:async(id,actor)=>{lookups.push([id,actor]);return file;}}
   });
   const response=await GET(new Request('http://127.0.0.1/api/public/'+source),{params:Promise.resolve({id:'photo',handle:'photo'})});
   const allowed=guest||scenario==='member';
   assert.equal(response.status,allowed?200:404,scenario);
   assert.match(response.headers.get('Cache-Control'),/no-store/);
   assert.equal(reads,scenario==='unlisted'?0:1);
   const authorized=['unlisted','expired','switched'].includes(scenario)?1:2;
   assert.deepEqual(lookups,Array(authorized).fill(['photo',guest?null:'member']));
   assert.equal((await response.text()).includes(bytes.toString()),allowed);
  }
 }
});
test('native verification validates real calendar expiry before authorization, Storage and submission',async()=>{
  let expiry='',writes=0,centers=0;
  const id='00000000-0000-4000-8000-000000000001';
  const {POST}=load('src/app/api/mobile/verification/route.ts',{
    zod:{z},'@/lib/date-calendar.js':{dateOnly},
    '@/lib/mobile/server':{mobileActor:async()=>({id}),mobileJson:Response.json,mobileFailure:e=>Response.json({error:{code:e.code}},{status:e.status||503}),MobileError},
    '@/lib/mobile/file-server':{mobileUpload:async()=>({command:{subjectId:id,subjectType:'VEHICLE',verificationType:'VEHICLE_AUTHORIZATION',documentName:'Permission',relatedVehicleId:id,expiresOn:expiry},file:{}}),fileFailure:e=>{throw e;}},
    '@/lib/mobile/file-contract.js':{projectVerificationCenter:()=>({subjects:[{id,kind:'VEHICLE',allowedTypes:['VEHICLE_AUTHORIZATION'],vehicles:[]}]})},
    '@/lib/verification.js':{getVerificationCenter:async()=>{centers++;return {};},submitVerification:async()=>{writes++;}}
  });
  for(const invalid of ['2027-02-29','2027-02-30','2027-13-01','2027-00-02']){
    expiry=invalid;assert.equal((await POST(new Request('http://127.0.0.1/api/mobile/verification',{method:'POST'}))).status,400);
  }
  assert.equal(writes,0);assert.equal(centers,0);
  expiry='2028-02-29';assert.equal((await POST(new Request('http://127.0.0.1/api/mobile/verification',{method:'POST'}))).status,200);assert.equal(writes,1);
});
test('web and native document/retained receipt handlers refuse in-flight revocation and still return authorized bytes',async()=>{
  for(const path of ['src/app/api/files/verification/[id]/route.ts','src/app/api/files/payment-proof/[id]/route.ts','src/app/api/mobile/verification/[id]/route.ts','src/app/api/mobile/billing/[id]/route.ts']){
    for(const revoke of [false,true]){
      let current=identity,checks=0,reads=0;const actor={id:'own-actor'};
      const authorize=async(user,id)=>{assert.equal(user,actor);assert.equal(id,'00000000-0000-4000-8000-000000000001');checks++;return current;};
      const GET=load(path,{
        'next/server.js':{NextResponse:Response},'@/lib/auth':{getCurrentUser:async()=>actor},
        '@/lib/verification.js':{getVerificationFile:authorize},'@/lib/billing.js':{getPaymentProofFile:authorize},
        '@/lib/private-storage.js':{privateDocumentHeaders:mime=>({'Content-Type':mime,'Cache-Control':'private, no-store'})},
        '@/lib/authorized-private-file.js':{readAuthorizedPrivateFile:authorize=>readAuthorizedPrivateFile(authorize,{read:async()=>{reads++;if(revoke)current=null;return bytes;}})},
        zod:{z},'@/lib/mobile/server':{mobileActor:async()=>actor,mobileJson:Response.json,mobileFailure:e=>Response.json({error:{code:e.code}},{status:e.status||503}),MobileError},
        '@/lib/mobile/file-contract.js':{privateFilePayload},'@/lib/mobile/file-server':{fileFailure:e=>{throw new MobileError(404,'NOT_FOUND',e.message);}}
      }).GET;
      const response=await GET(new Request('http://127.0.0.1/file'),{params:Promise.resolve({id:'00000000-0000-4000-8000-000000000001'})});
      assert.equal(response.status,revoke?404:200,path);
      assert.equal(checks,2);assert.equal(reads,1);
      if(revoke)assert.doesNotMatch(await response.text(),/owned private evidence|supabase:/);
      else if(path.includes('/mobile/'))assert.equal(Buffer.from((await response.json()).base64,'base64').toString(),bytes.toString());
      else assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
    }
  }
});
test('Support and owner-image adapters repeat their original actor scope after Storage',async()=>{
  const actorId='00000000-0000-4000-8000-000000000001',conversationId='00000000-0000-4000-8000-000000000002',attachmentId='00000000-0000-4000-8000-000000000003';
  for(const kind of ['member','historical','profile'])for(const revoked of [false,true]){
    let fetched=false;const calls=[];
    const client={rpc:async(name,args)=>{
      calls.push([name,args]);assert.equal(args.actor_user_id,actorId);
      if(name==='provider_profile_workspace')return {data:fetched&&revoked?null:{id:'own-page',profile_image_is_custom:true},error:null};
      assert.equal(args.target_conversation_id||args.conversation_id,conversationId);assert.equal(args.attachment_id,attachmentId);
      return {data:fetched&&revoked?null:{...identity,storage_path:identity.file_path},error:null};
    },from:table=>{assert.equal(table,'company_pages');return {select:()=>({eq:(key,id)=>{assert.equal(key,'id');assert.equal(id,'own-page');return {maybeSingle:async()=>({data:{profile_image_path:identity.file_path,profile_image_mime:identity.mime_type},error:null})};}})};}};
    const storage={readPrivateUpload:async path=>{assert.equal(path,identity.file_path);fetched=true;return bytes;}};
    const ports={
      './support-policy.js':{},'node:path':{},zod:{z},'./upload-policy.js':{},'./supabase-adapter.js':{createSupabaseAdminClient:()=>client},'./private-storage.js':storage,'./authorized-private-file.js':{readAuthorizedPrivateFile},
      '../support-policy.js':{},'../private-storage.js':storage,'../supabase-adapter.js':{createSupabaseAdminClient:()=>client},'./team-authorization.js':{},'../support-history.js':{},'../pagination.js':{},'../private-upload-commit.js':{},'../authorized-private-file.js':{readAuthorizedPrivateFile},'../provider-cover-video.js':{},'../provider-public-identity.js':{}
    };
    const actor={id:actorId};
    const operation=kind==='member'?()=>load('src/lib/support-attachments.js',ports).readSupportAttachment(actor,conversationId,attachmentId):kind==='historical'?()=>load('src/lib/support/supabase.js',ports).readGuestSupportAttachment(actor,conversationId,attachmentId):()=>load('src/lib/provider-profile/supabase.js',ports).readSupabaseOwnProviderProfileImage(actor);
    if(revoked&&kind!=='profile')await assert.rejects(operation(),/NOT_FOUND/);
    else {const result=await operation();assert.equal(result?.bytes,revoked?undefined:bytes);}
    assert.equal(calls.length,2,'authorization must be repeated for the same scoped actor');
  }
});
