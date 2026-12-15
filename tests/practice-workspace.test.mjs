import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirmPracticePreference,practiceDeparture,practiceSections} from '../src/lib/practice-workspace.js';

test('a lost practice preference acknowledgement is read back once without a repeated write',async()=>{
 let desired=false,writes=0,reads=0;
 const write=async()=>{writes++;desired=true;throw Error('REQUEST_TIMEOUT');};
 const read=async()=>{reads++;return {hidden:desired};};
 assert.equal(await confirmPracticePreference(true,write,read),true);
 assert.deepEqual([writes,reads],[1,1]);
 await assert.rejects(confirmPracticePreference(false,async()=>{writes++;throw Error('Offline');},read),/unconfirmed/);
 assert.deepEqual([writes,reads],[2,2]);
 const denied=Object.assign(Error('Forbidden'),{status:403});
 await assert.rejects(confirmPracticePreference(false,async()=>{throw denied;},read),error=>error===denied);
 assert.equal(reads,2);
});

test('practice shows the relevant record set and schedules tomorrow in local operating time',()=>{
 const title=profile=>practiceSections(profile).map(section=>section.title);
 assert.deepEqual(title({role:'SUPPORT'}),[]);
 assert.deepEqual(title({role:'RECEIVER'}),['Tracking']);
 assert.deepEqual(title({role:'CUSTOMER',workspaceKind:'RECEIVER'}),['Tracking']);
 assert.deepEqual(title({role:'DRIVER'}),['My capacity','Tracking']);
 assert.deepEqual(title({role:'DRIVER',drives:false}),['Tracking']);
 assert.deepEqual(title({role:'TRANSPORTER',fleet:false,drives:false}),['Tracking']);
 assert.deepEqual(title({role:'TRANSPORTER',fleet:true}),['Manage vehicles','Tracking']);
 assert.deepEqual(title({role:'CUSTOMER',workspaceKind:'BROKER'}),['Manage partners','Dispatch Vehicles','Tracking','Saved lanes']);
 assert.deepEqual(title({role:'CUSTOMER',workspaceKind:'SHIPPER'}),['Manage partners','Dispatch Vehicles','Tracking']);
 assert.equal(practiceSections({role:'DRIVER',fleet:true,operatingModel:'OWNER_OPERATOR'})[0].records.length,1);
 assert.equal(practiceSections({role:'TRANSPORTER',fleet:true,operatingModel:'FLEET_TRANSPORTER'})[0].records.length,2);
 assert.equal(practiceDeparture(Date.parse('2026-12-31T21:00:00Z')),'2027-01-02T06:00:00.000Z');
});
