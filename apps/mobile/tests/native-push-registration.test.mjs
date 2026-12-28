import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const nativeToken=data=>({type:'android',data});
const A=nativeToken('synthetic-native-A'),B=nativeToken('synthetic-native-B'),C=nativeToken('synthetic-native-C');
const expoToken=native=>'ExpoPushToken[synthetic-'+native.data.slice(-1)+'-registration-only]';
const tick=async()=>{for(let i=0;i<65;i++)await Promise.resolve();};
function harness({emission='sync',holdExpo=false,holdRegister=false,enabled=true}={}){
 const parsed=ts.createSourceFile('native-push.ts',readFileSync(new URL('../src/session/native-push.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
 const statements=parsed.statements.filter(n=>!ts.isImportDeclaration(n)&&!(ts.isFunctionDeclaration(n)&&n.name?.text==='notifications'));
 const code=ts.transpileModule(ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,statements)),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const slots=[],pending=[],layouts=[],lifecycle=new Set(),tokenListeners=new Set(),calls=[],revocations=[];
 const identity={installationId:'11111111-1111-4111-8111-111111111111',secret:'a'.repeat(64)};
 const storage=new Map([['loadgistic.native.push.device.v1',JSON.stringify(identity)],['loadgistic.native.push.enabled.v1',enabled?'true':'false']]);
 let index=0,deviceCalls=0,expoCalls=0,resolveExpo,resolveRegister,removeFails=false,permission='granted',last,deviceNative=A,registerFails=false;const timers=new Set();
 const emit=value=>{deviceNative=value;for(const listener of tokenListeners)listener(value);};
 const sdk={AndroidImportance:{HIGH:1},AndroidNotificationVisibility:{PRIVATE:1},setNotificationChannelAsync:async()=>{},getPermissionsAsync:async()=>({status:permission,canAskAgain:false}),
  async getDevicePushTokenAsync(){deviceCalls++;if(deviceCalls>9)throw Error('BOUNDED_RECURSION_STOP');const value=deviceNative;if(emission==='sync')emit(value);else queueMicrotask(()=>emit(value));return value;},
  async getExpoPushTokenAsync(options){const value=options.devicePushToken||await sdk.getDevicePushTokenAsync();expoCalls++;if(holdExpo&&expoCalls===1)return new Promise(resolve=>{resolveExpo=()=>resolve({data:expoToken(value)});});return{data:expoToken(value)};},
  setNotificationHandler(){},getLastNotificationResponse:()=>null,addNotificationResponseReceivedListener:()=>({remove(){}}),addNotificationReceivedListener:()=>({remove(){}}),
  addPushTokenListener(fn){tokenListeners.add(fn);return{remove:()=>tokenListeners.delete(fn)};},getPresentedNotificationsAsync:async()=>[],dismissNotificationAsync:async()=>{},dismissAllNotificationsAsync:async()=>{}};
 const effect=(callback,dependencies,layout=false)=>{const position=index++,previous=slots[position];if(previous&&dependencies.every((v,k)=>Object.is(previous.dependencies[k],v)))return;(layout?layouts:pending).push(()=>{previous?.cleanup?.();slots[position]={dependencies,cleanup:callback()};});};
 const props={useRef:initial=>slots[index++]??(slots[index-1]={current:initial}),useState:initial=>{const p=index++;if(!(p in slots))slots[p]=initial;return[slots[p],next=>{slots[p]=typeof next==='function'?next(slots[p]):next;}];},useCallback:(callback,dependencies)=>{
   const p=index++,previous=slots[p];
   if(!previous||!dependencies.every((dep,k)=>Object.is(previous.dependencies[k],dep)))slots[p]={callback,dependencies};
   return slots[p].callback;
  },useEffect:effect,useLayoutEffect:(callback,dependencies)=>effect(callback,dependencies,true),
  AppState:{currentState:'active',addEventListener(_event,fn){lifecycle.add(fn);return{remove:()=>lifecycle.delete(fn)};}},Platform:{OS:'android'},Constants:{expoConfig:{extra:{eas:{projectId:'a2d7e0a9-2fe4-4188-804e-40d8c3486ac7'}}}},
  Storage:{getItemAsync:async k=>storage.get(k)??null,setItemAsync:async(k,v)=>{storage.set(k,v);},deleteItemAsync:async k=>{storage.delete(k);}},notifications:async()=>sdk,
  apiRequest:async(_path,{body})=>{revocations.push(body.scope);if(removeFails)throw Error('offline');return{ok:true};},ApiError:class extends Error{},router:{navigate(){}},nativePushDestination:()=>null,nativePushRefresh(){},nativePushPresentation:()=>({}),Crypto:{},setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:fn=>{timers.delete(fn);}};
 const exports={};new Function(...Object.keys(props),'exports',code)(...Object.values(props),exports);
 const input={session:{user:{id:'actor-A'},accessToken:'synthetic-session-A'},busy:false,guestReady:true,locale:'en',guest:null,
  async request(_path,body){calls.push({actor:input.session?.user.id,action:body.action,token:body.token});if(registerFails)throw Error('temporary registration failure');if(holdRegister&&calls.length===1)return new Promise(resolve=>{resolveRegister=()=>resolve({ok:true,deliveryEnabled:true});});return{ok:true,deliveryEnabled:true};}};
 return{input,calls,revocations,storage,emit,deviceCalls:()=>deviceCalls,expoCalls:()=>expoCalls,render({deferEffects=false}={}){index=0;last=exports.useNativePush(input);while(layouts.length)layouts.shift()();if(!deferEffects)while(pending.length)pending.shift()();return last;},flushEffects(){while(pending.length)pending.shift()();},resume(){for(const fn of lifecycle)fn('active');},releaseExpo(){assert.ok(resolveExpo);resolveExpo();},releaseRegister(){assert.ok(resolveRegister);resolveRegister();},unmount(){for(const slot of slots)slot?.cleanup?.();},timeoutToken(){for(const fn of [...timers])fn();},setRegisterFails(v){registerFails=v;},setRemoveFails(v){removeFails=v;},setPermission(v){permission=v;},remove:exports.removeNativePushScope};
}
for(const emission of ['sync','async'])test('SDK '+emission+' token emission does not recursively register or revoke',async()=>{
 const f=harness({emission});f.render();await tick();
 assert.equal(f.deviceCalls(),1);assert.equal(f.expoCalls(),1);assert.equal(f.calls.length,1);assert.deepEqual(f.revocations,['GUEST']);assert.equal(f.render().status,'ON');f.unmount();
});
test('duplicate device-token events do nothing; a genuine rotation registers its supplied token once',async()=>{
 const f=harness();f.render();await tick();for(let i=0;i<4;i++)f.emit(A);await tick();assert.equal(f.calls.length,1);assert.equal(f.deviceCalls(),1);
 f.emit(B);await tick();assert.deepEqual(f.calls.map(x=>x.token),[expoToken(A),expoToken(B)]);assert.equal(f.deviceCalls(),1);assert.equal(f.expoCalls(),2);assert.deepEqual(f.revocations,['GUEST']);f.unmount();
});
test('an offline pending removal cannot hide a saved opt-in or prevent turning it off',async()=>{
 const f=harness();
 try{
  f.setRemoveFails(true);await f.remove('MEMBER');f.render();await tick();
  const phone=f.render();assert.equal(phone.status,'UNAVAILABLE');assert.equal(phone.optedIn,true);assert.equal(f.calls.length,0);
  await phone.toggle();await tick();
  assert.equal(f.render().optedIn,false);assert.equal(f.storage.get('loadgistic.native.push.enabled.v1'),'false');
  assert.ok(JSON.parse(f.storage.get('loadgistic.native.push.revocations.v1')).includes('ALL'));
  f.setRemoveFails(false);f.resume();await tick();assert.equal(f.calls.length,0);assert.equal(f.render().status,'OFF');
  assert.equal(f.storage.has('loadgistic.native.push.revocations.v1'),false);
 }finally{f.unmount();}
});
test('newest real rotation coalesces while token conversion is pending without registering the superseded token',async()=>{
 const f=harness({holdExpo:true});f.render();await tick();f.emit(B);f.emit(C);f.emit(C);await tick();f.releaseExpo();await tick();
 assert.deepEqual(f.calls.map(x=>x.token),[expoToken(C)]);assert.equal(f.deviceCalls(),1);assert.equal(f.expoCalls(),2);assert.deepEqual(f.revocations,['GUEST']);f.unmount();
});
test('a rotation during backend registration is serialized and ends on the newest token',async()=>{
 const f=harness({holdRegister:true});f.render();await tick();f.emit(B);f.emit(C);assert.equal(f.calls.length,1);f.releaseRegister();await tick();
 assert.deepEqual(f.calls.map(x=>x.token),[expoToken(A),expoToken(C)]);assert.equal(f.deviceCalls(),1);assert.deepEqual(f.revocations,['GUEST']);f.unmount();
});
test('account change fences the old pending result and binds only the current actor',async()=>{
 const f=harness({holdExpo:true});f.render();await tick();f.input.session={user:{id:'actor-B'},accessToken:'synthetic-session-B'};f.render();await tick();f.releaseExpo();await tick();
 assert.deepEqual(f.calls.map(x=>x.actor),['actor-B']);assert.equal(f.revocations.filter(x=>x==='MEMBER').length,1);assert.equal(f.revocations.filter(x=>x==='GUEST').length,1);f.unmount();
});
test('logout and unmount during token conversion cannot register the old actor',async()=>{
 for(const unmount of [false,true]){const f=harness({holdExpo:true});f.render();await tick();if(unmount)f.unmount();else{f.input.session=null;f.render();await tick();}f.releaseExpo();await tick();assert.equal(f.calls.length,0);if(!unmount)assert.ok(f.revocations.includes('MEMBER'));f.unmount();}
});
test('foreground renewal stays bounded and avoids repeating absent GUEST removal',async()=>{
 const f=harness();f.render();await tick();f.resume();await tick();assert.equal(f.calls.length,2);assert.equal(f.revocations.filter(x=>x==='GUEST').length,1);assert.equal(f.expoCalls(),1);f.unmount();
});
test('pending revocation survives an outage and must clear before any new registration',async()=>{
 const f=harness();f.setRemoveFails(true);await f.remove('MEMBER');assert.equal(f.storage.get('loadgistic.native.push.revocations.v1'),'["MEMBER"]');f.render();await tick();assert.equal(f.calls.length,0);assert.equal(f.storage.get('loadgistic.native.push.revocations.v1'),'["MEMBER"]');f.setRemoveFails(false);f.resume();await tick();assert.equal(f.calls.length,1);assert.deepEqual(JSON.parse(f.storage.get('loadgistic.native.push.revocations.v1')||'[]'),[]);f.unmount();
});
test('disabled preference and denied OS permission cannot register a rotated token',async()=>{
 for(const permission of ['off','denied']){const f=harness({enabled:permission!=='off'});if(permission==='denied')f.setPermission('denied');f.render();await tick();f.emit(B);await tick();assert.equal(f.calls.length,0);f.unmount();}
});

test('a timed-out conversion cannot overwrite a newer rotation cache when it resolves late',async()=>{
 const f=harness({holdExpo:true});f.render();await tick();f.timeoutToken();await tick();assert.equal(f.calls.length,0);assert.equal(f.render().status,'UNAVAILABLE');
 f.emit(B);await tick();assert.deepEqual(f.calls.map(x=>x.token),[expoToken(B)]);f.releaseExpo();await tick();f.resume();await tick();
 assert.equal(f.expoCalls(),2);assert.deepEqual(f.calls.map(x=>x.token),[expoToken(B),expoToken(B)]);f.unmount();
});

test('an actor switch during a backend flight waits for that flight then registers the current actor',async()=>{
 const f=harness({holdRegister:true});f.render();await tick();f.input.session={user:{id:'actor-B'},accessToken:'synthetic-session-B'};f.render();await tick();assert.equal(f.calls.length,1);f.releaseRegister();await tick();
 assert.deepEqual(f.calls.map(x=>x.actor),['actor-A','actor-B']);assert.equal(f.revocations.filter(x=>x==='MEMBER').length,1);assert.equal(f.render().status,'ON');f.unmount();
});
test('logout during a backend flight revokes MEMBER and cannot schedule another registration',async()=>{
 const f=harness({holdRegister:true});f.render();await tick();f.input.session=null;f.render();await tick();f.releaseRegister();await tick();
 assert.equal(f.calls.length,1);assert.ok(f.revocations.includes('MEMBER'));assert.equal(f.render().status,'OFF');f.unmount();
});
test('failed REGISTER stays unavailable without automatic retries and a normal resume can recover',async()=>{
 const f=harness();f.setRegisterFails(true);f.render();await tick();f.emit(A);await tick();assert.equal(f.calls.length,1);assert.equal(f.render().status,'UNAVAILABLE');
 f.setRegisterFails(false);f.resume();await tick();assert.equal(f.calls.length,2);assert.equal(f.render().status,'ON');assert.equal(f.expoCalls(),1);assert.deepEqual(f.revocations,['GUEST']);f.unmount();
});

test('a committed actor change fences token work before passive registration effects run',async()=>{
 const f=harness({holdExpo:true});f.render();await tick();f.input.session={user:{id:'actor-B'},accessToken:'synthetic-session-B'};f.render({deferEffects:true});f.releaseExpo();await tick();
 assert.equal(f.calls.length,0);f.flushEffects();await tick();assert.deepEqual(f.calls.map(x=>x.actor),['actor-B']);f.unmount();
});
