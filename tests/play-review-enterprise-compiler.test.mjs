import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const id='34400000-0000-4000-8000-000000000001';
const receipt=()=>({rows:[{members:[{user_id:id,role:'OWNER'}],trucks:[{vehicle_id:id},{vehicle_id:'34400000-0000-4000-8000-000000000002'}],verification:{reviewerId:id,documents:[
 ['IDENTITY','owner-id.jpg'],['BUSINESS_LICENSE','enterprise-licence.jpg'],['BUSINESS_ADDRESS','business-location.jpg']
].map(([type,file])=>({type,storagePath:'supabase://verification/verification/example-network/v1/'+file,objectId:id,updatedAt:'2026-12-06T12:30:00.123456+00:00',size:1024,mimeType:'image/jpeg'}))}}]});
function compile(value,mode='--rehearse'){
 const directory=mkdtempSync(join(tmpdir(),'loadgistic-play-manifest-'));
 try{
  const path=join(directory,'receipt.json');writeFileSync(path,JSON.stringify(value),{mode:0o600});
  return spawnSync(process.execPath,['scripts/compile-play-review-enterprise.mjs',path,mode],{encoding:'utf8'});
 }finally{rmSync(directory,{recursive:true,force:true});}
}
test('offline Play compiler requires explicit reviewer and all three exact managed object bindings',()=>{
 for(const mode of ['--rehearse','--apply']){
  const result=compile(receipt(),mode);assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/begin isolation level serializable;/);
  assert.match(result.stdout,/prepare_play_enterprise\('[^\n]+reviewerId/);
  assert.match(result.stdout,/storage\.objects/);
  assert.match(result.stdout,/v\.stops not between 2 and 5/);
  assert.doesNotMatch(result.stdout,/elsif v\.organization_id is null or v\.availability_geometry/);
  assert.ok(result.stdout.trim().endsWith(mode==='--apply'?'commit;':'rollback;'));
 }
});
test('missing, duplicated, foreign, absent or malformed document manifests produce no SQL',()=>{
 for(const mutate of [
  row=>{delete row.verification;},row=>{delete row.verification.reviewerId;},row=>{row.verification.reviewerId='not-an-id';},
  row=>{row.verification.documents.pop();},row=>{row.verification.documents[1]=row.verification.documents[0];},
  row=>{row.verification.documents[0].storagePath='supabase://verification/verification/customer-private.jpg';},
  row=>{row.verification.documents[0].objectId=null;},row=>{row.verification.documents[0].size=0;},
  row=>{row.verification.documents[0].size=1.5;},row=>{row.verification.documents[0].mimeType='application/pdf';},
  row=>{row.verification.documents[0].updatedAt='2027-02-30T12:00:00Z';},
  row=>{row.verification.documents[0].ownerId=id;}
 ]){
  const value=receipt();mutate(value.rows[0]);const result=compile(value);
  assert.notEqual(result.status,0);assert.equal(result.stdout,'');
 }
});
