import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {normalizeUsername} from '../../../src/lib/account-username.js';
import {parseSession} from '../src/session/contract.ts';
import {ApiError} from '../src/api/response.ts';

const original={accessToken:'access',refreshToken:'refresh',expiresAt:2000000000,state:'ONBOARDING',user:{id:'actor',name:'Driver',email:'driver@example.test',role:'PENDING',organizationName:null,businessName:null}};
function screen(request,reload){
 const calls=[],slots=[];let slot=0;
 const element=(type,props)=>({type,props});
 const sources={react:{useRef(value){const at=slot++;return slots[at]??={current:value};},useState(value){const at=slot++;if(!(at in slots))slots[at]=value;return [slots[at],v=>{slots[at]=v;}];}},
  'react/jsx-runtime':{jsx:element,jsxs:element},'../../../../src/lib/account-username.js':{normalizeUsername},
  '../api/response':{ApiError},'../session/provider':{useAccount:()=>({request:async(path,body)=>{calls.push({path,body});return request(body);},reload,signOut:async()=>{}})},
  './ui':Object.fromEntries(['Page','Title','Copy','Field','ErrorText','Button'].map(host=>[host,host]))};
 const code=ts.transpileModule(readFileSync(new URL('../src/components/choose-username.tsx',import.meta.url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};new Function('require','exports',code)(key=>sources[key],exports);
 return {calls,render(){slot=0;const tree=exports.ChooseUsername({actorId:'actor'});return {
  field:tree.props.children.find(x=>x.type==='Field').props,save:tree.props.children.find(x=>x.type==='Button').props,
  error:tree.props.children.find(x=>x.type==='ErrorText').props.message};}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('missing or provisional usernames never imply a chosen identity after parsing a real native session',()=>{
 for(const provisional of [{},{username:null,usernameChosen:false},{username:'provisional-private',usernameChosen:false}]){
  assert.equal(parseSession({...original,user:{...original.user,...provisional}}).user.usernameChosen,false);
 }
 for(const invalid of [{username:null,usernameChosen:true},{username:'ok-name',usernameChosen:'yes'},{username:'with spaces',usernameChosen:true}]){
  assert.throws(()=>parseSession({...original,user:{...original.user,...invalid}}));
 }
 const claimed=parseSession({...original,user:{...original.user,username:'driver-one',usernameChosen:true}});
 assert.equal(claimed.user.username,'driver-one');assert.ok(claimed.user.usernameChosen);
});

test('native claim normalizes one personal username, preserves a draft on duplicate, and a confirmed write retries only the current session read',async()=>{
 let denial=true,confirmed=false,reads=0;
 const h=screen(async body=>{if(denial)throw new ApiError(409,'USERNAME_UNAVAILABLE','That username is unavailable. Choose another.');return body;},async()=>{
  reads++;return {user:{id:'actor',username:confirmed?'driver-one':'',usernameChosen:confirmed}};
 });
 assert.equal(h.render().field.value,'@');assert.equal(h.render().save.disabled,true);
 h.render().field.onChangeText('@admin');assert.equal(h.render().save.disabled,true);
 h.render().field.onChangeText('@Driver-One');h.render().save.onPress();await settle();assert.match(h.render().error,/unavailable/);
 assert.equal(h.render().field.value,'@Driver-One');denial=false;h.render().save.onPress();await settle();
 assert.equal(h.render().field.editable,false);assert.equal(h.render().save.message,'Try again');confirmed=true;
 h.render().save.onPress();await settle();assert.equal(reads,2);assert.deepEqual(h.calls,[
  {path:'/api/mobile/account/username',body:{username:'driver-one'}},{path:'/api/mobile/account/username',body:{username:'driver-one'}}]);
});

test('an existing username claimed on another signed-in device can be recovered by authenticated readback',async()=>{
 let reads=0;const h=screen(async()=>{throw new ApiError(409,'USERNAME_ALREADY_CHOSEN','This account already has a username.');},async()=>{reads++;return {user:{id:'actor',username:'other-device',usernameChosen:true}};});
 h.render().field.onChangeText('@driver-one');h.render().save.onPress();await settle();assert.equal(h.render().error,'');assert.equal(reads,1);assert.equal(h.calls.length,1);
});
