import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchEligibility,staffGrantInput,staffCanDispatch} from '../src/api/dispatch-permission.ts';
const workspaceId='16000000-0000-4000-8000-000000000001',userId='16000000-0000-4000-8000-000000000002';
const workspace={id:workspaceId,kind:'BROKER',membershipRole:'STAFF',permissions:{capacity:true,tracking:true,team:false}};
const access={ok:true,data:{canDispatch:true,members:[]}};
test('team management permits assignment while staff require explicit scoped access',()=>{
 assert.equal(dispatchEligibility({...workspace,permissions:{team:true,tracking:true}}),'manager');
 assert.equal(dispatchEligibility(workspace),'staff');
 assert.equal(dispatchEligibility({...workspace,permissions:{capacity:true}}),'none');
 assert.equal(dispatchEligibility({...workspace,permissions:{tracking:true}}),'none');
 assert.equal(dispatchEligibility(null),'none');
 assert.equal(staffCanDispatch(access),true);
 for(const response of [undefined,{...access,ok:false},{ok:true,data:{canDispatch:true}},{ok:true,data:{canDispatch:false,members:[]}}])assert.equal(staffCanDispatch(response),false);
});
test('staff delegation compares membership revision and previous permission and allows revocation after lapse',()=>{
 const member={userId,revision:4,active:true,role:'STAFF',tracking:true,capacity:true};
 const manager={id:workspaceId,permissions:{team:true,tracking:true,capacity:true}};
 const row={userId,revision:4,enabled:false};
 assert.deepEqual(staffGrantInput(manager,member,row),{workspaceId,userId,revision:4,enabled:true,expectedEnabled:false});
 for(const patch of [{userId:workspaceId},{revision:3},{active:false},{role:'ADMIN'},{tracking:false},{capacity:false},{erased:true}]){
  assert.equal(staffGrantInput(manager,{...member,...patch},row),null);
 }
 assert.equal(staffGrantInput(workspace,member,row),null);
 const lapsed={...manager,permissions:{team:true,tracking:false,capacity:false}};
 assert.equal(staffGrantInput(lapsed,member,row),null);
 assert.deepEqual(staffGrantInput(lapsed,member,{...row,enabled:true}),{workspaceId,userId,revision:4,enabled:false,expectedEnabled:true});
});
