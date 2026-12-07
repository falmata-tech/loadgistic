import test from 'node:test';
import assert from 'node:assert/strict';
import {addTransporterToNetworkHref,dispatchDirectoryVehicleHref,nativeNetworkDestination,withNetworkReturn} from '../src/navigation/network-return.ts';
import {networkVehicleIntent,networkPartnersIntent} from '../../../src/lib/network-return-intent.js';
const workspace='7c2cc023-fec4-418b-a594-9537ccffc34f';
const actor={state:'ACTIVE',user:{id:'broker',role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:{id:workspace,permissions:{capacity:true}}}};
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
 assert.equal(nativeNetworkDestination(actor,partners),'/network?partners=find&partnerQuery=Fleet+Two');
 assert.equal(nativeNetworkDestination({state:'ACTIVE',user:{role:'DRIVER'}},partners),'/network?q=Fleet+Two');
 assert.equal(checkCarried(nativeNetworkDestination({state:'ACTIVE',user:{role:'SHIPPER'}},partners),partners).pathname,'/workspaces');
});

test('provider and vehicle buttons carry their exact real task, while examples use the generic entry',()=>{
 const name='test-fleet',number='LG-VEH-F0103';
 const manager={...actor,user:{...actor.user,selectedBusinessWorkspace:{id:workspace,permissions:{capacity:true,team:true}}}};
 assert.equal(checkCarried(addTransporterToNetworkHref(null,name),networkPartnersIntent('private','find','@'+name)).pathname,'/account');
 assert.equal(checkCarried(dispatchDirectoryVehicleHref(null,name,number),vehicle).pathname,'/account');
 assert.equal(addTransporterToNetworkHref(manager,name),`/network?partners=find&workspace=${workspace}&partnerQuery=%40test-fleet`);
 assert.equal(dispatchDirectoryVehicleHref(manager,name,number),'/transporter?handle=test-fleet&vehicle=LG-VEH-F0103&origin=directory');
 for(const readOnly of [actor,{state:'ACTIVE',user:{role:'TRANSPORTER'}},{...manager,state:'ONBOARDING'}]){
  assert.equal(addTransporterToNetworkHref(readOnly,name),'');
  assert.equal(dispatchDirectoryVehicleHref(readOnly,name,number),'');
 }
 for(const action of [addTransporterToNetworkHref(null,name,true),dispatchDirectoryVehicleHref(null,name,number,true)])assert.equal(action,'/account?from=capacity');
 for(const action of [addTransporterToNetworkHref(manager,name,true),dispatchDirectoryVehicleHref(manager,name,number,true)])assert.equal(action,'/?view=private');
 assert.equal(dispatchDirectoryVehicleHref(null,name,'malformed'),'');
});
