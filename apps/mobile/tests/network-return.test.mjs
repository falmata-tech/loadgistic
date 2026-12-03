import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeNetworkDestination,withNetworkReturn} from '../src/navigation/network-return.ts';
import {networkVehicleIntent,networkPartnersIntent} from '../../../src/lib/network-return-intent.js';
const actor={state:'ACTIVE',user:{id:'broker',role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:{id:'workspace',permissions:{capacity:true}}}};
const vehicle=networkVehicleIntent('test-fleet','LG-VEH-F0103','');
const partners=networkPartnersIntent('private','find','Fleet Two');
function checkCarried(path,target){
 const url=new URL(path,'https://loadgistic.com');
 assert.equal(url.searchParams.getAll('continue').length,1);assert.equal(url.searchParams.get('continue'),target);return url;
}
test('native network return binds a bounded destination, never session credentials or arbitrary URL input',()=>{
 for(const invalid of ['https://elsewhere.example','//foreign.test','/@test?vehicle=LG-VEH-F0103&token=secret','/?view=private&partners=find&partnerQuery=a&partnerQuery=b',null,[]]){
  assert.equal(withNetworkReturn('/account?from=capacity',invalid),'/account?from=capacity');
  assert.equal(nativeNetworkDestination(actor,invalid),'');
 }
 for(const target of [partners,vehicle]){
  const login=checkCarried(withNetworkReturn('/account?from=capacity',target),target);
  assert.equal(login.pathname,'/account');assert.equal(login.searchParams.get('from'),'capacity');
  for(const state of ['ONBOARDING','JOIN_FLEET']){
   const setup=checkCarried(nativeNetworkDestination({...actor,state},target),target);
   assert.equal(setup.pathname,'/workspaces');assert.equal(setup.searchParams.get('start'),'business');
  }
 }
 assert.equal(nativeNetworkDestination(actor,vehicle),'/transporter?handle=test-fleet&vehicle=LG-VEH-F0103');
 assert.equal(nativeNetworkDestination(actor,partners),'/?view=private&partners=find&partnerQuery=Fleet+Two');
 assert.equal(nativeNetworkDestination({state:'ACTIVE',user:{role:'DRIVER'}},partners),'/network?q=Fleet+Two');
 assert.equal(checkCarried(nativeNetworkDestination({state:'ACTIVE',user:{role:'SHIPPER'}},partners),partners).pathname,'/workspaces');
});
