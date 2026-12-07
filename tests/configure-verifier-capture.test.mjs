import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// Never import an operational verifier: select its pure orchestration helper
// and bind only in-memory protocol ports. No Auth, DB, Storage or network I/O.
const source=readFileSync(process.env.LOADGISTIC_VERIFY_CAPTURE_SOURCE||'scripts/verify-supabase-provider-tracking.mjs','utf8');
const parsed=ts.createSourceFile('verifier.mjs',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
const helper=parsed.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='verifyCapturedHandover');
assert.ok(helper,'The fresh-stack verifier must exercise the capture-bound handover writer');
const helperSource=ts.createPrinter().printNode(ts.EmitHint.Unspecified,helper,parsed);
const expectCodeSource=ts.createPrinter().printNode(ts.EmitHint.Unspecified,parsed.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='expectCode'),parsed);

function runtime(options={}){
 const driver={id:'00000000-0000-4000-8000-000000000001'},created={id:'00000000-0000-4000-8000-000000000002'},calls=[],captures=[];
 let sequence=0,status='TO_PICKUP',events=[],active=null,accepted=0;
 const tracking={
  async getProviderShipment(actor,id){assert.strictEqual(actor,driver);assert.equal(id,created.id);return{operational_status:status,events:[...events]};},
  async beginTrackingProofCapture(actor,id,target){assert.equal(actor,driver.id);assert.equal(id,created.id);const captureId=options.malformed?'invalid':`00000000-0000-4000-8000-${String(++sequence).padStart(12,'0')}`;active={captureId,target};captures.push(active);return{captureId};},
  async updateProviderShipmentStatus(actor,id,target,note,proof=null,location=null,captureId=null){
   assert.strictEqual(actor,driver);assert.equal(id,created.id);assert.equal(location,null);calls.push({target,note,proof,captureId});
   if(!captureId)throw Error('TRACKING_PROOF_CAPTURE_REQUIRED');
   if(!active||captureId!==active.captureId){if(options.allowReplay)return{status:target,proof_capture_verification:'CAMERA_ONLY'};throw Error('TRACKING_PROOF_CAPTURE_EXPIRED');}
   assert.equal(target,active.target);
   if(!proof&&!options.allowMissingProof)throw Error('TRACKING_HANDOVER_PROOF_REQUIRED');
   status=target;events.push({status});active=null;accepted++;
   return{status:target,...(!options.omitCaptureVerification?{proof_capture_verification:'CAMERA_ONLY'}:{})};
  }
 };
 const verify=new Function('tracking','driver','created','assert',expectCodeSource+'\n'+helperSource+'\nreturn verifyCapturedHandover;')(tracking,driver,created,assert);
 return{verify,calls,captures,accepted:()=>accepted,nextTransit(){status='IN_TRANSIT';}};
}
const proof=status=>({path:`supabase://shipment-proof/exact-synthetic/${status}.jpg`,originalName:`${status}.jpg`,mimeType:'image/jpeg'});

test('fresh-stack handovers request separate challenges, preserve no-capture/no-file denials and reject consumed captures',async()=>{
 const app=runtime();await app.verify('LOADING','Loading',proof('loading'));app.nextTransit();await app.verify('UNLOADING','Unloading',proof('unloading'));
 assert.deepEqual(app.captures.map(row=>row.target),['LOADING','UNLOADING']);assert.notEqual(app.captures[0].captureId,app.captures[1].captureId);assert.equal(app.accepted(),2);assert.equal(app.calls.length,10);
 for(let index=0;index<2;index++){const calls=app.calls.slice(index*5,index*5+5);assert.equal(calls[0].captureId,null);assert.equal(calls[0].proof,null);assert.equal(calls[1].captureId,null);assert.ok(calls[1].proof);assert.equal(calls[2].proof,null);assert.equal(calls[2].captureId,app.captures[index].captureId);assert.equal(calls[3].proof, calls[1].proof);assert.equal(calls[3].captureId,app.captures[index].captureId);assert.equal(calls[4].captureId,app.captures[index].captureId);}
});
test('malformed capture acknowledgement stops before any accepted milestone',async()=>{
 const app=runtime({malformed:true});await assert.rejects(()=>app.verify('LOADING','Loading',proof('loading')),assert.AssertionError);assert.equal(app.accepted(),0);assert.equal(app.calls.length,2);
});
test('the verifier does not accept a milestone without the authoritative camera verification marker',async()=>{
 const app=runtime({omitCaptureVerification:true});await assert.rejects(()=>app.verify('LOADING','Loading',proof('loading')),assert.AssertionError);assert.equal(app.accepted(),1);
});
for(const options of [{allowMissingProof:true},{allowReplay:true}])test('the verifier fails if an intended security denial is lost: '+Object.keys(options)[0],async()=>{
 const app=runtime(options);await assert.rejects(()=>app.verify('LOADING','Loading',proof('loading')),/SUPABASE_TRACKING_VERIFY_EXPECTED_DENIAL/);
});
