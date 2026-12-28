import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSession } from '../src/session/contract.ts';
const session = { accessToken: 'test-access', refreshToken: 'test-refresh', expiresAt: 2000000000, state: 'ACTIVE', user: { id: 'driver-id', name: 'Test Driver', email: 'test@loadgistic.local', role: 'DRIVER', organizationName: null, businessName: 'Test transport', operatingModel: 'OWNER_OPERATOR' }, access: { granted: true, status: 'TRIAL' } };
test('native session requires a complete valid identity and authorization projection', () => {
 for (const change of [{ expiresAt: NaN }, { accessToken: '' }, { access: {} }, { state: 'UNKNOWN' }, { user: { ...session.user, email: undefined } }, { user: { ...session.user, role: 'ADMIN' } }, { user: { ...session.user, role: 'SUPPORT' } }]) assert.throws(() => parseSession({ ...session, ...change }));
});
test('session projection discards unexpected fields and does not promote onboarding access', () => {
 const parsed = parseSession({ ...session, privateStorageKey: 'never-copy', user: { ...session.user, staffPermissions: ['ALL'] } });
 assert.deepEqual(parsed,{...session,user:{...session.user,username:'',usernameChosen:false,hideExamples:false}});
 assert.equal(parseSession({ ...session, state: 'ONBOARDING' }).access, null);
 assert.equal(parseSession({...session,user:{...session.user,hideExamples:true}}).user.hideExamples,true);
 assert.throws(()=>parseSession({...session,user:{...session.user,hideExamples:'true'}}));
});
test('mobile preserves the selected workspace scope, including legacy sessions with unknown scope',()=>{
 const workspace={id:'workspace',name:'Team',handle:'test-team',kind:'BROKER',city:null,version:1,
  actorId:session.user.id,actorRole:'CUSTOMER',membershipRole:'OWNER',membershipRevision:1,
  permissions:{capacity:true,tracking:true,owner:true,team:true}};
 const read=(example,selection=example)=>{
  const scoped=example===undefined?workspace:{...workspace,example};
  return parseSession({...session,user:{...session.user,role:'CUSTOMER',platformRole:'DRIVER',businessWorkspaceEligible:true,
   providerWorkspaceAvailable:false,businessInvitations:[],businessWorkspaces:[scoped],selectedBusinessWorkspace:{...scoped,example:selection}}});
 };
 for(const value of [true,false,undefined])assert.equal(read(value).user.selectedBusinessWorkspace.example,value);
 for(const invalid of ['true',null,1])assert.throws(()=>read(invalid));
 assert.throws(()=>read(true,false));
});
