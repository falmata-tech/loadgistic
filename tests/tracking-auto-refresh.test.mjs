import test from 'node:test';
import assert from 'node:assert/strict';
import {canManageTrackingRequest,trackingRefreshAllowed,trackingRefreshDelay,trackingSessionIsActive,trackingSessionRefreshDelay,trackingShipmentActiveStatus} from '../src/lib/tracking-refresh-policy.js';
import {trackingRefreshState} from '../src/lib/tracking-refresh-revision.js';
import {newestTrackingSession,trackingManagerStatusMessage,trackingSessionStatusMessage} from '../src/lib/tracking-sessions/status.ts';

test('a vehicle request can only describe the matching pending session at its current or newer revision',()=>{
 const pending={id:'load',state:'PENDING_PROVIDER',revision:4};
 const sent={sessionId:'load',revision:5,status:'REQUESTED'};
 assert.equal(trackingManagerStatusMessage(pending,sent),'Request sent');
 assert.equal(trackingManagerStatusMessage({...pending,id:'other'},sent),'Pending');
 assert.equal(trackingManagerStatusMessage({...pending,revision:6},sent),'Pending');
 assert.equal(trackingManagerStatusMessage({...pending,requestExpired:true},sent),'This tracking request has expired.');
 assert.equal(trackingManagerStatusMessage({...pending,state:'CANCELLED'},sent),'Tracking cancelled');
 assert.equal(trackingManagerStatusMessage({...pending,state:'CONNECTED',tracking:{status:'LOADING'}},sent),'Loading');
});

test('automatic Tracking reads run only for a visible active shipment before absolute expiry',()=>{
 const input={active:true,visible:true,expiresAt:300000,now:60000};
 assert.equal(trackingRefreshAllowed(input),true);
 for(const change of [{active:false},{visible:false},{now:300000},{now:300001},{expiresAt:NaN}])
  assert.equal(trackingRefreshAllowed({...input,...change}),false);
 assert.deepEqual([0,1,2,9].map(trackingRefreshDelay),[60000,120000,240000,240000]);
 assert.equal(trackingShipmentActiveStatus('ISSUE'),true);
 assert.equal(trackingShipmentActiveStatus('COMPLETED'),false);
 assert.equal(trackingShipmentActiveStatus('UNKNOWN'),false);
});

test('per-load readbacks are visible, bounded and cannot regress a completed list entry',()=>{
 const pending={id:'session',workspaceId:'broker',state:'PENDING_PROVIDER',revision:1,tracking:null};
 const loading={...pending,state:'CONNECTED',revision:2,tracking:{status:'LOADING',updatedAt:'2026-12-05T20:00:00Z'}};
 const unload={...loading,tracking:{status:'UNLOADING',updatedAt:'2026-12-05T20:30:00Z'}};
 const done={...unload,revision:3,tracking:{status:'COMPLETED',updatedAt:'2026-12-05T20:31:00Z'}};
 assert.deepEqual([0,1,2,3].map(trackingSessionRefreshDelay),[20000,40000,80000,80000]);
 assert.equal(trackingSessionIsActive(pending),true);
 assert.equal(trackingSessionIsActive({...pending,requestExpired:true}),false);
 assert.equal(trackingSessionIsActive(done),false);
 assert.equal(trackingSessionStatusMessage(pending),'Waiting for the transporter to connect.');
 assert.equal(trackingSessionStatusMessage(unload),'Unloading');
 assert.equal(trackingSessionStatusMessage(done),'Completed');
 assert.equal(newestTrackingSession(unload,loading),unload);
 assert.equal(newestTrackingSession(done,pending),done);
 const differentWorkspace={...pending,workspaceId:'other'};
 assert.equal(newestTrackingSession(done,differentWorkspace),differentWorkspace);
});

test('pending request authority is separate from customer links and respects expiry',()=>{
 const pending={state:'PENDING_PROVIDER',capabilities:{canIssueLink:false,canManageRequest:true}};
 assert.equal(canManageTrackingRequest(pending),true);
 assert.equal(canManageTrackingRequest({...pending,requestExpired:true}),false);
 assert.equal(canManageTrackingRequest({...pending,state:'CONNECTED'}),false);
 assert.equal(canManageTrackingRequest({...pending,capabilities:{canIssueLink:true,canManageRequest:false}}),false);
 assert.equal(canManageTrackingRequest({...pending,capabilities:{canIssueLink:true}}),true);
});

test('poll response exposes only an opaque revision and active state for the authorized projection',()=>{
 const base={id:'synthetic',operational_status:'IN_TRANSIT',events:[],tracking_selected_location:{latitude:9,longitude:39},recipient_email:'private@example.test'};
 const first=trackingRefreshState(base);
 assert.equal(first.revision,trackingRefreshState(structuredClone(base)).revision);
 assert.deepEqual(Object.keys(first),['revision','active']);
 assert.equal(first.active,true);
 assert.doesNotMatch(JSON.stringify(first),/private@example|latitude|longitude/);
 assert.notEqual(first.revision,trackingRefreshState({...base,tracking_selected_location:{latitude:9,longitude:40}}).revision);
 assert.notEqual(first.revision,trackingRefreshState({...base,events:[{status:'UNLOADING'}]}).revision);
 assert.equal(trackingRefreshState({...base,operational_status:'COMPLETED'}).active,false);
});
