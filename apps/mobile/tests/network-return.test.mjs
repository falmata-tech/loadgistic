import test from 'node:test';
import assert from 'node:assert/strict';
import {addTransporterToNetworkHref,nativeNetworkDestination,withNetworkReturn} from '../src/navigation/network-return.ts';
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

test('discovery isolates example and real partnerships and drops a guest demo handle at sign-in',()=>{
 const name='test-fleet',manager={...actor,user:{...actor.user,selectedBusinessWorkspace:{id:workspace,example:false,permissions:{capacity:true,team:true}}}};
 assert.equal(checkCarried(addTransporterToNetworkHref(null,name),networkPartnersIntent('private','find','@'+name)).pathname,'/account');
 const request=`/network?partners=find&workspace=${workspace}&partnerQuery=%40test-fleet`;
 for(const source of [true,false,undefined]){
  const managerSession={...manager,user:{...manager.user,selectedBusinessWorkspace:{...manager.user.selectedBusinessWorkspace,example:source}}};
  for(const target of [true,false,undefined]){
   const expected=typeof source==='boolean'&&source===target?request:'';
   assert.equal(addTransporterToNetworkHref(managerSession,name,target),expected);
   assert.equal(addTransporterToNetworkHref({...managerSession,user:{...managerSession.user,hideExamples:true}},name,target),target?'':expected);
  }
 }
 const receiver={...manager,user:{...manager.user,selectedBusinessWorkspace:{...manager.user.selectedBusinessWorkspace,kind:'RECEIVER'}}};
 for(const readOnly of [actor,receiver,{state:'ACTIVE',user:{role:'TRANSPORTER'}},{...manager,state:'ONBOARDING'}]){
  assert.equal(addTransporterToNetworkHref(readOnly,name,false),'');
 }
 const discover=networkPartnersIntent('private','find','');
 assert.equal(checkCarried(addTransporterToNetworkHref(null,name,true),discover).pathname,'/account');
 assert.equal(addTransporterToNetworkHref(null,null),addTransporterToNetworkHref(null,name,true));
 assert.equal(nativeNetworkDestination(manager,discover),'/network?partners=find');
 assert.equal(addTransporterToNetworkHref(manager,name,true),'');
 for(const bad of ['','@test-fleet','test-fleet&vehicle=test','never a username','https://other.test']){
  assert.equal(addTransporterToNetworkHref(null,bad),'');
  assert.equal(addTransporterToNetworkHref(manager,bad,false),'');
 }
});
