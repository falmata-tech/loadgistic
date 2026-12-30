import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createAccountController} from '../src/session/account-controller.ts';
import {ApiError} from '../src/api/response.ts';

// Exercise the real workspace navigator's screen boundary with a tiny JSX
// host. The navigator must retain the exact child, including its route params.
function workspace(account){
 const source=readFileSync(new URL('../src/app/(workspace)/_layout.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const modules={
  'react/jsx-runtime':{jsx:(type,props,key)=>({type,props,key})},
  'expo-router':{Stack:'Stack'},
  '../../components/navigation-shell':{NavigationShell:'NavigationShell'},
  '../../components/workspace-recovery':{WorkspaceRecovery:'WorkspaceRecovery'},
  '../../session/provider':{useAccount:()=>account},
 };
 const area={};
 new Function('require','exports',code)(name=>modules[name],area);
 return area.default().props.children;
}

test('transient restore errors keep the requested workspace until the normal screen can check access',async()=>{
 let tries=0;
 const auth=createAccountController({
  changed(){},now:()=>100000,read:async()=>'saved',write:async()=>{},remove:async()=>{},
  request:async()=>{
   if(!tries++)throw new ApiError(503,'UNAVAILABLE','Temporarily unavailable');
   return {accessToken:'access',refreshToken:'refresh',expiresAt:20000,state:'ACTIVE',
    user:{id:'user-1',role:'DRIVER',name:'Driver',email:'driver@example.test',organizationName:null,businessName:null},
    access:{granted:true,status:'ACTIVE'}};
  }
 });
 await auth.refresh();
 const before=workspace({...auth.snapshot(),reload:auth.refresh});
 const routes=['business-account','business-shipment','fleet','network'].map(name=>({
  route:{name},children:{type:'role-checked-screen',params:{view:'documents'}}
 }));
 for(const route of routes){
  const recovery=before.props.screenLayout(route);
  assert.equal(recovery.type,'WorkspaceRecovery');
  assert.equal(recovery.props.retry,auth.refresh);
 }
 await before.props.screenLayout(routes[0]).props.retry();
 assert.equal(tries,2);
 assert.equal(auth.snapshot().session?.user.role,'DRIVER');
 const after=workspace({...auth.snapshot(),reload:auth.refresh});
 assert.notEqual(before.key,after.key);
 for(const route of routes)assert.equal(after.props.screenLayout(route),route.children);
});

test('explicit sign-in, unavailable storage cleanup, rejected credentials and signed-out users keep their existing guards',()=>{
 const child={type:'existing-guard'};
 for(const [route,state] of [
  ['account',{restoreRetryable:true}],
  ['fleet',{restoreRetryable:true,cleanupRequired:true}],
  ['business-account',{restoreRetryable:false,restoreRequiresSignIn:true}],
  ['business-account',{}],
  ['business-account',{session:{user:{id:'someone-else'}},restoreRetryable:true}],
 ]){
  assert.equal(workspace(state).props.screenLayout({route:{name:route},children:child}),child);
 }
});
