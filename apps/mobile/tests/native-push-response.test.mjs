import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {nativePushDestination} from '../../../src/lib/native-push-destination.js';

const vehicle='a1b2c3d4-1234-4321-abcd-123456789abc';
const payload={app:'loadgistic',eventId:'e5df8dc7-76cc-4c33-a5b4-bb09b221ddbd',kind:'CAPACITY',sourceId:vehicle,event:'REVIEW'};

function harness(){
 const parsed=ts.createSourceFile('native-push.ts',readFileSync(new URL('../src/session/native-push.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
 const statements=parsed.statements.filter(node=>!ts.isImportDeclaration(node)&&!(ts.isFunctionDeclaration(node)&&node.name?.text==='notifications'));
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,statements));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const slots=[],effects=[],lifecycle=new Set(),routes=[],requests=[],dismissed=[];
 let index=0,lastResponse=null,resolveRead,opened=0,cleared=0;
 const sdk={
  setNotificationHandler(){},
  getLastNotificationResponse:()=>lastResponse,
  clearLastNotificationResponseAsync:async()=>{lastResponse=null;cleared++;},
  addNotificationResponseReceivedListener:()=>({remove(){}}),
  addNotificationReceivedListener:()=>({remove(){}}),
  addPushTokenListener:()=>({remove(){}}),
  getPresentedNotificationsAsync:async()=>['CAPACITY','HANDOVER','SUPPORT','BROKERAGE'].map(kind=>({request:{identifier:kind,content:{data:{kind}}}})),
  dismissNotificationAsync:async id=>{dismissed.push(id);},
 };
 const effect=(callback,dependencies)=>{
  const position=index++,previous=slots[position];
  if(previous&&dependencies.every((value,key)=>Object.is(previous.dependencies[key],value)))return;
  effects.push(()=>{previous?.cleanup?.();slots[position]={dependencies,cleanup:callback()};});
 };
 const props={
  useRef:initial=>slots[index++]??(slots[index-1]={current:initial}),
  useState:initial=>{
   const position=index++;
   if(!(position in slots))slots[position]=initial;
   return [slots[position],next=>{slots[position]=typeof next==='function'?next(slots[position]):next;}];
  },
  useCallback:callback=>{
   const position=index++;
   return slots[position]??(slots[position]=callback);
  },
  useEffect:effect,useLayoutEffect:effect,
  AppState:{addEventListener(_event,listener){lifecycle.add(listener);return{remove:()=>lifecycle.delete(listener)};}},
  Platform:{OS:'android'},router:{navigate:route=>routes.push(route)},nativePushDestination,
  nativePushRefresh:()=>{},notifications:async()=>sdk,
  Storage:{getItemAsync:async()=>null,setItemAsync:async()=>{},deleteItemAsync:async()=>{}},
  ApiError:class ApiError extends Error{},
 };
 const exports={};
 new Function(...Object.keys(props),'exports',code)(...Object.values(props),exports);
 const input={session:{user:{id:'driver'},accessToken:'first'},busy:false,guestReady:true,locale:'en',guest:null,
  onOpen:()=>{opened++;},
  request:async path=>{
   requests.push(path);
   if(requests.length===1)return new Promise(resolve=>{resolveRead=resolve;});
   return {reviews:[{vehicleId:vehicle}]};
  }};
 return {input,routes,requests,dismissed,opened:()=>opened,cleared:()=>cleared,
  render(){index=0;exports.useNativePush(input);while(effects.length)effects.shift()();},
  resume(){lastResponse={notification:{request:{content:{data:payload}}}};for(const callback of lifecycle)callback('active');},
  finishFirstRead:()=>resolveRead({reviews:[{vehicleId:vehicle}]}),
  remove:exports.removeNativePushScope,
 };
}

async function settle(){for(let wait=0;wait<14;wait++)await Promise.resolve();}

test('a tray tap recovered on resume reauthorizes after session refresh before opening the truck',async()=>{
 const device=harness();
 device.render();await settle();
 device.resume();await settle();device.render();
 assert.deepEqual(device.requests,['/api/mobile/capacity']);
 device.input.session={...device.input.session,accessToken:'refreshed'};
 device.render();device.finishFirstRead();await settle();
 assert.deepEqual(device.routes,[]);
 device.render();await settle();
 assert.deepEqual(device.requests,['/api/mobile/capacity','/api/mobile/capacity']);
 assert.deepEqual(device.routes,[{pathname:'/manage-capacity',params:{vehicleId:vehicle}}]);
 assert.equal(device.opened(),1);
 assert.equal(device.cleared(),1);
});

test('revoking member notifications dismisses the member’s Capacity review from the Android tray',async()=>{
 const device=harness();
 await device.remove('MEMBER');
 assert.deepEqual(device.dismissed,['CAPACITY','HANDOVER','SUPPORT']);
});
