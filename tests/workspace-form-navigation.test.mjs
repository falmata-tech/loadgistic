import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceFormReturnPath as target,verificationWorkspaceLocation,verificationWorkspacePath} from '../src/lib/workspace-form-navigation.js';
test('contextual forms retain only known account and fleet destinations',()=>{
 for(const path of ['/app/more#business','/app/more#documents','/app/more?tab=profile#business','/app/more?tab=documents#documents','/app/company-page#documents','/app/fleet','/app/fleet/abcdef12-1234-1234-1234-abcdef123456'])assert.equal(target(path),path);
 assert.equal(target('/app/fleet?driverPage=2&redirect=https://evil.test#driver-access'),'/app/fleet?driverPage=2#driver-access');
 for(const path of ['//evil.test/app/fleet','https://evil.test','/app/admin','/app/more?redirect=evil','/app/more?tab=documents&redirect=evil#documents','/app/more?tab=security#documents','/app/more#unknown','/app/\\evil','/app/fleet\n','',null])assert.equal(target(path),'/app/verification');
 assert.equal(target('/unknown','/app/company-page'),'/app/company-page');
});

test('verification tasks preserve only their own bounded local navigation context',()=>{
 const vehicle='abcdef12-1234-1234-1234-abcdef123456';
 assert.deepEqual(verificationWorkspaceLocation({truck:vehicle}),{view:'submit',truck:vehicle,subjectPage:undefined,requestPage:undefined});
 const submit=verificationWorkspacePath({view:'submit',truck:vehicle,subjectPage:'2',requestPage:'3'});
 assert.equal(submit,`/app/verification?view=submit&truck=${vehicle}&subjectPage=2&requestPage=3`);
 assert.equal(target(submit+'&success=spoofed&redirect=https://example.test'),submit);
 assert.equal(target('/app/verification?view=history&truck=invalid&subjectPage=0&requestPage=2'),'/app/verification?view=history&requestPage=2');
 assert.equal(target('/app/verification?view=submit#unknown'),'/app/verification');
});
