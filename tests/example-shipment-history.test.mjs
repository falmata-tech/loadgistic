import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pilotUuid} from '../scripts/production-pilot-policy.mjs';
import {compileRatingPacket,ratingBinding} from '../scripts/prepare-example-shipment-history.mjs';

const driverKey='user-public-owner-03',key='veh-public-owner-03';
const row={key,vehicle_id:pilotUuid(key),organization_id:null,profile_id:pilotUuid('profile'),driver_id:pilotUuid(driverKey),
 owner_id:pilotUuid(driverKey),assignment_id:pilotUuid('assignment'),active:true,publication_status:'LIVE',driver_key:driverKey,owner_key:driverKey};

test('sample reviews bind one operator example and its actual active single-vehicle assignment',()=>{
 assert.equal(ratingBinding([row],'hosted').vehicle,row.vehicle_id);
 for(const change of [{active:false},{publication_status:'ARCHIVED'},{organization_id:row.profile_id},{owner_key:'unrelated'},
  {driver_key:'unrelated'},{driver_id:pilotUuid('other')},{profile_id:row.vehicle_id},{vehicle_id:pilotUuid('other')}])
  assert.throws(()=>ratingBinding([{...row,...change}],'hosted'),/BINDING_CHANGED/);
 for(const rows of [[],[row,row]])assert.throws(()=>ratingBinding(rows,'local'),/BINDING_CHANGED/);
});

test('offline shipment packet locks each private asset and SQL operation to a new immutable manifest',async()=>{
 const root=await mkdtemp(join(tmpdir(),'loadgistic-sample-history-'));
 try{
  const directory=join(root,'packet'),options={inventory:[row],target:'hosted',directory};
  const first=await compileRatingPacket(options);
  assert.equal(first.shipments.length,10);
  assert.equal(first.shipments.reduce((sum,entry)=>sum+entry.rating,0)/10,4.4);
  assert.equal(first.actor.email.split('@')[1],'shipment-owner.invalid');
  assert.deepEqual(Object.keys(first.files).sort(),['apply.sql','loading.jpg','restore.sql','unloading.jpg','verify.sql']);
  for(const [name,sha256] of Object.entries(first.files)){
   const bytes=await readFile(join(directory,name));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,name);
  }
  // Fresh rehearsal packets use the retained business creator contract; historical
  // SHIPPER workspaces remain readable but can no longer be provisioned by signup.
  const applySql=await readFile(join(directory,'apply.sql'),'utf8');
  assert.match(applySql,/business_workspace_create\(actor,'\{"name":"Sample Distribution Team","handle":"sample-distribution-team","kind":"BROKER"\}'/);
  assert.doesNotMatch(applySql,/"kind":"(?:SHIPPER|RECEIVER)"/);
  const same=await compileRatingPacket({...options,directory:join(root,'copy')});
  assert.deepEqual(first,same);
  await assert.rejects(compileRatingPacket(options),{code:'EEXIST'});
 }finally{await rm(root,{recursive:true,force:true});}
});
