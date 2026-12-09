import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';
import {supportTrackingContextInput,supportTrackingPreview} from '../src/lib/support/tracking-context.ts';
const source = readFileSync('src/lib/mobile/support-contract.ts', 'utf8').replace("import { z } from 'zod';", '').replace("import {supportTrackingContextInput,supportTrackingPreview} from '../support/tracking-context';",'').replaceAll('export ', '');
const { startSupport, supportCommand, supportQuery, supportCursor, supportSummary, supportThread } = new Function('z','supportTrackingContextInput','supportTrackingPreview', ts.transpile(source) + ';return {startSupport,supportCommand,supportQuery,supportCursor,supportSummary,supportThread};')(z,supportTrackingContextInput,supportTrackingPreview);
test('member support accepts only bounded topics/messages and explicit closure', () => {
 assert.equal(startSupport.safeParse({category:'CAPACITY',body:' Help with my truck '}).data.body,'Help with my truck');
 assert.deepEqual(startSupport.parse({category:'PAYMENT',body:'Help with my account'}),{category:'OTHER',body:'Help with my account'});
 for(const input of [{category:'STAFF',body:'Help'},{category:'ACCOUNT',body:' '},{category:'ACCOUNT',body:'a'.repeat(2001)},{category:'ACCOUNT',body:'Help',actorId:'another'}]) assert.equal(startSupport.safeParse(input).success,false);
 assert.equal(supportCommand.safeParse({action:'END',confirm:true}).success,true);
 for(const input of [{action:'END',confirm:false},{action:'END'},{action:'CLAIM'},{action:'SEND',body:'Reply',assignedAgent:'forged'}]) assert.equal(supportCommand.safeParse(input).success,false);
 assert.equal(supportQuery.safeParse({page:'-1'}).success,false); assert.equal(supportQuery.safeParse({view:'ASSIGNED'}).success,false); assert.equal(supportCursor.safeParse({before:'invalid'}).success,false);
});
test('member transcript projection excludes staff/private identifiers and requires ownership', () => {
 const raw={id:'chat',customer_user_id:'member',assigned_agent_user_id:'staff-secret',assigned_agent_name:'Help team',status:'OPEN',events:[{private:'secret'}],messages:[{id:'message',sequence:1,sender_user_id:'member',body:'My request',file_path:'secret',attachment_id:'file',attachment_name:'receipt.pdf',created_at:'now'},{id:'reply',sequence:2,sender_user_id:'staff-secret',body:'We can help'}],has_older:true,next_before:'cursor'};
 const value=supportThread(raw,'member'); assert.equal(value.messages[0].mine,true); assert.equal(value.messages[1].mine,false); assert.equal(value.nextBefore,'cursor'); assert.deepEqual(value.messages[0].attachment,{id:'file',name:'receipt.pdf'});
 assert.equal(JSON.stringify(value).includes('secret'),false); assert.equal('customer_user_id' in supportSummary(raw),false); assert.throws(()=>supportThread(raw,'outsider'),/NOT_FOUND/);
});

test('missing or malformed transcript sequence fails closed instead of inventing Seen order',()=>{
 for(const sequence of [undefined,null,0,-1,1.5,'invalid'])assert.throws(()=>supportThread({customer_user_id:'member',messages:[{sequence}]},'member'),/CHAT_READ_UNAVAILABLE/);
});

test('shipment support attaches one UUID and shows the closed outcome only to the owning member',()=>{
 const trackingSession='e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd';
 const input={category:'LOAD_TRACKING',body:'Help with this shipment.'};
 assert.equal(startSupport.parse({...input,trackingContext:{trackingSession}}).trackingContext.trackingSession,trackingSession);
 assert.equal(startSupport.safeParse({...input,trackingContext:{trackingSession,trackingShipment:trackingSession}}).success,false);
 assert.equal(supportQuery.safeParse({trackingShipment:'not-an-id'}).success,false);
 const trackingContext={reference:'LGT-SYNTHETIC',status:'CREATED'},closeResult={endedBy:'TEAM',endedAt:'2026-12-04T19:00:00.000Z',resolution:'The provider is confirming timing.'};
 const closed={customer_user_id:'member',status:'CLOSED',trackingContext,closeResult};
 assert.deepEqual(supportThread(closed,'member').trackingContext,trackingContext);
 assert.deepEqual(supportThread(closed,'member').closeResult,closeResult);
 assert.equal(supportThread({...closed,trackingContext:{...trackingContext,operationsShipmentId:trackingSession}},'member').trackingContext,null);
 assert.equal(supportThread({...closed,status:'OPEN'},'member').closeResult,null);
 assert.throws(()=>supportThread(closed,'outsider'),/NOT_FOUND/);
});

test('interruption context is tied to a session and survives separately from message text',()=>{
 const trackingSession='e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd',trackingCase='8af4822b-0b33-4a05-b352-eadd34e921db';
 const input={category:'LOAD_TRACKING',body:'Please check reporting.',trackingContext:{trackingSession,trackingCase}};
 assert.deepEqual(startSupport.parse(input),input);
 assert.equal(supportQuery.safeParse({trackingSession,trackingCase}).success,true);
 for(const context of [{trackingCase},{trackingShipment:trackingSession,trackingCase},{trackingSession,trackingCase:'bad'}]){
  assert.equal(startSupport.safeParse({...input,trackingContext:context}).success,false);
  assert.equal(supportQuery.safeParse(context).success,false);
 }
 const context={reference:'LGT-SYNTHETIC',status:'IN_TRANSIT',trackingCase};
 assert.deepEqual(supportThread({customer_user_id:'member',status:'OPEN',trackingContext:context},'member').trackingContext,context);
});
