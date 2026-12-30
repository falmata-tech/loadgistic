import test from 'node:test';
import assert from 'node:assert/strict';
import {offerNeedsConfirmation,capacityMatchMessages} from '../src/lib/capacity-offer-decision.js';
import {savedLaneFilters,savedLaneMapParams} from '../src/lib/broker-saved-lanes.js';
import {nextCapacitySetup} from '../src/lib/capacity-setup.js';
import {nativePushDestination,nativePushMessage} from '../src/lib/native-push-policy.js';
import {partialLoadOwnerMessage,partialLoadOwnerSummary} from '../src/lib/partial-load-owners.js';
import {safeNotificationPath} from '../src/lib/browser-alert-delivery.js';

test('a newly edited offer with a week-old space estimate needs confirmation',()=>{
 const now=Date.parse('2026-12-01T15:00:00Z');
 assert.equal(offerNeedsConfirmation('PARTIAL','2026-12-01T14:00:00Z','2026-11-24T14:00:00Z',now),true);
 assert.equal(offerNeedsConfirmation('PARTIAL','2026-12-01T14:00:00Z','2026-12-01T14:00:00Z',now),false);
 assert.deepEqual(capacityMatchMessages(['Current route','Planned route','Preferred area','Planned route','untrusted']),
  ['Matched by Current route','Matched by Planned route','Matched by Preferred area']);
});

test('saved lane reopens a route without retaining a spot date, GPS position, or truck ID',()=>{
 assert.deepEqual(savedLaneFilters({origin:'One',destination:'Two',provider:'partner-1',
  departAfter:'2026-12-01T10:00:00Z',nearLat:'9.03',truck:'any'}),
 {origin:'One',destination:'Two',provider:'partner-1'});
 assert.throws(()=>savedLaneFilters({provider:'https://elsewhere.example'}),/INVALID_BUSINESS_INPUT/);
});

test('a saved Dispatch search keeps the preferred shape and selected network providers',()=>{
 assert.deepEqual(savedLaneFilters({routeScope:'PREFERRED',geometry:'RADIUS',currentAreaPlaceRef:'builtin:adama',currentAreaRadiusKm:'25',providers:'fleet-b,Fleet-a,fleet-a'}),{
  routeScope:'PREFERRED',geometry:'RADIUS',currentAreaPlaceRef:'builtin:adama',currentAreaRadiusKm:'25',providers:'fleet-a,fleet-b'
 });
 assert.deepEqual(savedLaneFilters({routeScope:'CURRENT',providers:'only-fleet'}),{routeScope:'CURRENT',providers:'only-fleet'});
 assert.throws(()=>savedLaneFilters({routeScope:'PREFERRED',geometry:'RADIUS',originPlaceRef:'builtin:adama'}),/INVALID_BUSINESS_INPUT/);
 assert.throws(()=>savedLaneFilters({providers:'fleet-a,https://elsewhere.example'}),/INVALID_BUSINESS_INPUT/);
});

test('saved lanes retain reusable criteria and drop the default distances of an unselected location',()=>{
 const applied={minAvailablePercent:'25',status:'partial,empty',truckCityPlaceRef:'builtin:adama',truckLocationRadiusKm:'10',
  originRadiusKm:'50',destinationRadiusKm:'50',directionMode:'DIRECT',stopOption:'multi_drop',locationSource:'mobile',
  ownerDocs:'BUSINESS_LICENSE,IDENTITY',freshness:'FRESH',photoMaxAgeHours:'24',nearLat:'9.03',vehicle:'LG-VEH-1001'};
 const expected={minAvailablePercent:'25',status:'EMPTY,PARTIAL',truckCityPlaceRef:'builtin:adama',truckLocationRadiusKm:'10',
  stopOption:'MULTI_DROP',locationSource:'MOBILE',ownerDocs:'BUSINESS_LICENSE,IDENTITY',freshness:'FRESH',photoPresent:'true',photoMaxAgeHours:'24'};
 assert.deepEqual(savedLaneFilters(applied),expected);
 assert.deepEqual(savedLaneMapParams(applied,'workspace-id'),{...expected,view:'private',workspace:'workspace-id'});
 assert.deepEqual(savedLaneFilters({routeScope:'CURRENT',originRadiusKm:'50',directionMode:'EITHER'}),{routeScope:'CURRENT'});
 assert.deepEqual(savedLaneFilters({departAfter:'2026-12-01T10:00:00Z',nearLat:'9.03',directionMode:'EITHER'}),{});
 assert.throws(()=>savedLaneFilters({status:'EMPTY',nearLat:'9.03'},{strict:true}),/INVALID_BUSINESS_INPUT/);
 assert.throws(()=>savedLaneFilters({status:[],minAvailablePercent:'25'},{strict:true}),/INVALID_BUSINESS_INPUT/);
 assert.throws(()=>savedLaneFilters({ownerDocs:'ADMIN_ONLY'}),/INVALID_BUSINESS_INPUT/);
 assert.throws(()=>savedLaneFilters({photoMaxAgeHours:'5'}),/INVALID_BUSINESS_INPUT/);
});

test('saved lanes use the Dispatch radius limits on save and reopen',()=>{
 for(const [place,key] of [['origin','originRadiusKm'],['destination','destinationRadiusKm'],
   ['currentArea','currentAreaRadiusKm'],['truckCity','truckLocationRadiusKm']]){
  const selected={[`${place}PlaceRef`]:'builtin:adama'};
  for(const km of ['5','300']){
   const lane={...selected,[key]:km};
   assert.deepEqual(savedLaneFilters(lane,{strict:true}),lane);
   assert.equal(savedLaneMapParams(lane,'workspace-id')[key],km);
  }
  for(const km of ['0','1','2','3','4','301','5.1','10km']){
   const lane={...selected,[key]:km};
   assert.throws(()=>savedLaneFilters(lane,{strict:true}),/INVALID_BUSINESS_INPUT/);
   assert.throws(()=>savedLaneMapParams(lane,'workspace-id'),/INVALID_BUSINESS_INPUT/);
  }
 }
});

test('the first Phone report names the person who can send it',()=>{
 const setup={assigned:true,source:'MOBILE',hasOffer:false,reported:false};
 assert.equal(nextCapacitySetup({...setup,ownsVehicle:true,drives:true,canPublish:true}),'Share your vehicle’s location from your phone');
 assert.equal(nextCapacitySetup({...setup,ownsVehicle:true,drives:false,canPublish:true}),'Waiting for the assigned driver’s first Phone report');
 assert.equal(nextCapacitySetup({...setup,source:'GPS',ownsVehicle:true,canPublish:true}),'Waiting for the first GPS report');
});

test('a Capacity alert opens only the named vehicle and contains generic copy',()=>{
 const sourceId='523ee911-a4c3-41ae-8ac6-75a84c805f4b',id='891c7ab2-31a2-4298-8c23-7474808011ae';
 const payload=nativePushMessage({id,kind:'CAPACITY',event:'REVIEW',sourceId,token:'ExpoPushToken[synthetic-capacity-test]'});
 assert.equal(payload.body,'Review available space after loading');
 assert.deepEqual(nativePushDestination(payload.data),{pathname:'/manage-capacity',params:{vehicleId:sourceId}});
 assert.equal(nativePushDestination({...payload.data,event:'APPROVED'}),null);
 assert.equal(safeNotificationPath('/manage-capacity?vehicleId='+sourceId),'/manage-capacity?vehicleId='+sourceId);
 assert.equal(safeNotificationPath('/manage-capacity?vehicleId='+sourceId+'&next=https://outside.example'),null);
});

test('example truck artwork cannot override a real private load-owner assessment',()=>{
 for(const state of ['VERIFIED','UNVERIFIED','UNCONFIRMED']){
  assert.equal(partialLoadOwnerMessage(state,true),partialLoadOwnerMessage(state,false));
  assert.equal(partialLoadOwnerSummary(state,true),partialLoadOwnerSummary(state,false));
 }
 assert.equal(partialLoadOwnerMessage(null,true),partialLoadOwnerMessage('UNCONFIRMED'));
 assert.equal(partialLoadOwnerMessage(null,false),'');
 assert.equal(partialLoadOwnerSummary(null,true),'Other loads not verified in Tracking');
 assert.equal(partialLoadOwnerSummary(null,false),'');
 assert.equal(partialLoadOwnerSummary('VERIFIED'),'Other loads · business licenses verified');
 assert.equal(partialLoadOwnerSummary('UNVERIFIED'),'Other loads include unverified owners');
});
