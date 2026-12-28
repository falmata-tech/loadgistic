import test from 'node:test';import assert from 'node:assert/strict';
import {deliverPendingShipmentEmails} from '../src/lib/email-delivery.js';
import {providerTrackingRecipientDigest} from '../src/lib/security.js';
const shipment='00000000-0000-4000-8000-000000000001';
const delivery=(id,kind='TRACKING_ACCESS')=>({id,shipment_id:shipment,delivery_kind:kind,recipient_email:`${id}@example.test`,party_role:'RECEIVER',code:'LGX-SYNTHETIC',provider_name:'Synthetic provider',origin:'Origin',destination:'Destination',cargo_summary:'Synthetic cargo',events:[]});
test('a queued invitation rechecks current recipient access before external send; a revoked recipient receives no cargo summary',async()=>{
 const calls=[],sent=[],recorded=[];const result=await deliverPendingShipmentEmails(5,{
  deliveryStatus:()=>({configured:true,provider:'test'}),listDeliveries:async()=>[delivery('revoked'),delivery('active')],
  readTracking:async(id,digest)=>{calls.push({id,digest});return digest===providerTrackingRecipientDigest('active@example.test')?{id}:null;},
  send:async(message,key)=>{sent.push({message,key});},recordAttempt:async(id,result)=>recorded.push({id,result}),
 });
 assert.deepEqual(calls,[{id:shipment,digest:providerTrackingRecipientDigest('revoked@example.test')},{id:shipment,digest:providerTrackingRecipientDigest('active@example.test')}]);assert.equal(sent.length,1);assert.equal(sent[0].message.to,'active@example.test');assert.deepEqual(recorded,[{id:'revoked',result:{sent:false,error:'TRACKING_ACCESS_REVOKED'}},{id:'active',result:{sent:true}}]);assert.equal(result.sent,1);
});
test('a failed authorization recheck fails closed, while established completion-email behavior is preserved',async()=>{
 const sent=[],recorded=[];const result=await deliverPendingShipmentEmails(5,{
  deliveryStatus:()=>({configured:true,provider:'test'}),listDeliveries:async()=>[delivery('unconfirmed'),delivery('completed','COMPLETION')],
  readTracking:async()=>{throw Error('TRANSIENT_LOOKUP_FAILURE');},send:async(message)=>sent.push(message),recordAttempt:async(id,result)=>recorded.push({id,result}),
 });
 assert.equal(sent.length,1);assert.equal(sent[0].to,'completed@example.test');assert.equal(sent[0].subject,'Your Loadgistic delivery record');assert.equal(recorded[0].result.sent,false);assert.equal(result.sent,1);
});

test('registered-owner completion delivery builds the account URL without anonymous Tracking or review credentials',async()=>{
 const original=process.env.APP_URL;process.env.APP_URL='https://loadgistic.com';
 try{
  const sent=[],records=[];let listedLimit;
  const result=await deliverPendingShipmentEmails(5,{deliveryStatus:()=>({configured:true,provider:'test'}),listDeliveries:async limit=>{listedLimit=limit;return[delivery('completed','COMPLETION')];},
   readTracking:async()=>{throw Error('COMPLETION_MUST_NOT_USE_GUEST_GRANT');},send:async message=>sent.push(message),recordAttempt:async(...args)=>records.push(args)});
  assert.equal(listedLimit,5);assert.equal(result.sent,1);assert.equal(sent.length,1);const message=sent[0];
  assert.deepEqual(message.account,{url:'https://loadgistic.com/login?from=tracking'});
  for(const key of['tracking','review','access'])assert.equal(Object.hasOwn(message,key),false);
  assert.match(message.text,/Sign in to your Loadgistic account/);assert.doesNotMatch(message.text,/verify this email|six-digit|no new code|LG-RV-/i);
  assert.equal(new URL(message.text.trim().split('\n').at(-1)).href,'https://loadgistic.com/login?from=tracking');
  const hrefs=[...message.html.matchAll(/<a href="([^"]+)"/g)].map(match=>match[1]);assert.deepEqual(hrefs,['https://loadgistic.com/login?from=tracking']);
  assert.match(message.html,/<span lang="en">Open your shipments<\/span>/);
  assert.deepEqual(records,[['completed',{sent:true}]]);
 }finally{if(original===undefined)delete process.env.APP_URL;else process.env.APP_URL=original;}
});

test('a lost email status write never records the opposite result or strands other leased recipients',async()=>{
 for(const failSend of [false,true]){
  const records=[],sent=[];
  await assert.rejects(deliverPendingShipmentEmails(2,{
   deliveryStatus:()=>({configured:true,provider:'test'}),
   listDeliveries:async()=>[delivery('first','COMPLETION'),delivery('second','COMPLETION')],
   send:async message=>{sent.push(message.to);if(failSend&&sent.length===1)throw Error('EMAIL_TIMEOUT');},
   recordAttempt:async(id,result)=>{records.push([id,result]);if(id==='first')throw Error('private database response');}
  }),{message:'SHIPMENT_EMAIL_RECORD_FAILED'});
  assert.deepEqual(sent,['first@example.test','second@example.test']);
  assert.deepEqual(records,[
    ['first',failSend?{sent:false,error:'EMAIL_TIMEOUT'}:{sent:true}],['second',{sent:true}]
  ]);
 }
});
