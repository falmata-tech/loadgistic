import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {chatAlertSnapshot} from '../../../src/lib/chat-read-policy.js';
import {chatAlertCopy,createChatAlertTracker,createContinuityAlertTracker} from '../../../src/lib/chat-alert-delivery.js';
import {handoverAlertSnapshot,handoverAlertCopy,createHandoverAlertTracker,mobileProviderUpdateHref} from '../../../src/lib/handover-alerts.js';
import {createWorkspaceAlerts,workspaceAlertHref,workspaceAlertLabels} from '../../../src/lib/workspace-alerts.ts';
import {backgroundNoticeVisible} from '../src/location/background-notice.ts';

// Run the real provider effects; native hosts, timers and HTTP are bounded ports.
// SQL/session revocation and real Expo workflow evidence remain separate checks.
function runtime(file,{state='ONBOARDING',platform='android',guest=null,role='DRIVER',platformRole=role,continuity,failStop=false}={}){
 const alerts=[],slots=[],effects=[],timers=new Map(),requests=[],guestRequests=[],pushInputs=[],removedKeys=[],revokedPushScopes=[],navigations=[],commands=[];
 let cursor=0,nextTimer=0,backgroundStops=0,phonePreparations=0;
 const session={state,user:{id:'current-actor',role,platformRole},accessToken:'synthetic-access'};
 const account={session,busy:false,request:async(path,body)=>{requests.push(path);if(body)commands.push(body);return path.endsWith('location-leases')?{shipments:[]}:{unreadCount:0,waitingCount:0,items:[],...(continuity&&path.includes('chat-alerts')?{continuity}:{})};}};
 const same=(a,b)=>a?.length===b?.length&&a.every((value,index)=>Object.is(value,b[index]));
 const hooks={
  useState(initial){const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},
  useRef(initial){const index=cursor++;return slots[index]||(slots[index]={current:initial});},
  useMemo(compute,deps){const index=cursor++,old=slots[index];if(old&&same(old.deps,deps))return old.value;const value=compute();slots[index]={deps,value};return value;},
  useCallback(value,deps){return hooks.useMemo(()=>value,deps);},
  useEffect(effect,deps){const index=cursor++,old=slots[index];if(old&&same(old.deps,deps))return;effects.push(()=>{old?.cleanup?.();const cleanup=effect();slots[index]={deps,cleanup};});},
 };
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const Context={Provider:'Context.Provider'};
 const language={locale:'en',t:message=>message};
 const sources={
  React,...hooks,createContext:()=>Context,useContext:()=>({}),useAccount:()=>account,useLanguage:()=>language,
  AppState:{currentState:'active',addEventListener:()=>({remove(){}})},Platform:{OS:platform},StyleSheet:{create:value=>value,absoluteFill:{}},
  ...Object.fromEntries(['Modal','Pressable','ScrollView','Text','View','SafeAreaView','AppIcon','LocationDisclosure'].map(name=>[name,name])),
  router:{navigate(){},push:target=>navigations.push(target)},formatDeviceDate:value=>value,Storage:{getItemAsync:async()=>guest?'saved-synthetic-guest':null,deleteItemAsync:async key=>{removedKeys.push(key);}},ConsentStorage:{getItemAsync:async()=>null},
  brokerageStorageKey:'synthetic-guest',watchBrokerageAccess:()=>()=>{},parseSavedChat:()=>guest?{kind:'ACTIVE',requestId:guest.id,token:guest.token,validUntil:guest.validUntil}:null,
  apiRequest:async(path)=>{guestRequests.push(path);return{unreadCount:0,waitingCount:0,items:[]};},
  createWorkspaceAlerts,workspaceAlertHref,workspaceAlertLabels,
  isChatMessageVisible:()=>false,blockChatReading(){},chatAlertSnapshot,chatAlertCopy,createChatAlertTracker,createContinuityAlertTracker,handoverAlertSnapshot,handoverAlertCopy,createHandoverAlertTracker,mobileProviderUpdateHref,
  browserAlerts:()=>({prepare:async()=>'OFF',dispose:async()=>{},enabled:()=>false,status:()=>'OFF',reconcile:async()=>{},deliver:async input=>alerts.push(input)}),
  useNativePush:input=>{pushInputs.push(input);return{status:'UNSUPPORTED',optedIn:false,error:'',toggle:async()=>{}};},removeNativePushScope:async scope=>{revokedPushScopes.push(scope);},watchNativePushRefresh:()=>()=>{},
  palette:{ink:'#0b1d3a',blue:'#155eef'},BackgroundNoticeLayout:Context,backgroundNoticeVisible,
  Location:{},authorizeBackgroundLocation:async()=>{throw Error('Unexpected location authorization');},backgroundConsentKey:id=>id,
  preparePhoneLocation:async()=>{phonePreparations++;throw Error('Phone enrollment is unavailable');},
  deviceTrackingId:async()=>{throw Error('Unexpected device request');},readTrackingLeases:async()=>[],replaceTrackingLeases:async()=>{},revokeTrackingLease:async()=>{},startBackgroundTracking:async()=>{throw Error('Unexpected background start');},stopBackgroundTracking:async()=>{backgroundStops++;if(failStop)throw Error('Device unavailable');},trackingLeases:value=>value,
  setTimeout:(callback,delay=0)=>{const id=++nextTimer;timers.set(id,{callback,delay});return id;},clearTimeout:id=>timers.delete(id),
  setInterval:(callback,delay)=>{const id=++nextTimer;timers.set(id,{callback,delay,interval:true});return id;},clearInterval:id=>timers.delete(id),
 };
 const parsed=ts.createSourceFile(file,readFileSync(new URL(file,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};
 new Function(...Object.keys(sources),'exports',code)(...Object.values(sources),exports);
 const component=exports.ChatAlertProvider||exports.BackgroundTracking;
 async function settle(){for(let index=0;index<12;index++)await Promise.resolve();}
 return{account,alerts,requests,guestRequests,pushInputs,removedKeys,revokedPushScopes,navigations,commands,backgroundStops:()=>backgroundStops,phonePreparations:()=>phonePreparations,
  async render(){cursor=0;const tree=component({children:'child'});while(effects.length)effects.shift()();await settle();return tree;},
  async tick(delay){for(const [id,timer]of [...timers])if(timer.delay<=delay){if(!timer.interval)timers.delete(id);timer.callback();}await settle();},
  unmount(){for(const slot of slots)slot?.cleanup?.();timers.clear();},
 };
}
for(const state of ['ONBOARDING','JOIN_FLEET']){
 test(`${state} cannot start member chat/handover/push activity`,async()=>{
  const view=runtime('../src/session/chat-alert-provider.tsx',{state});await view.render();
  assert.deepEqual(view.requests,[],'Pending identities must not hit active-workspace endpoints');assert.equal(view.pushInputs.at(-1).session,null);view.unmount();
 });
 test(`${state} cannot start global background location activity`,async()=>{
  const view=runtime('../src/components/background-tracking.tsx',{state});await view.render();await view.tick(0);
  assert.deepEqual(view.requests,[]);assert.equal(view.backgroundStops(),0);view.unmount();
 });
}
test('ACTIVE starts existing member alerts and location lease read; leaving ACTIVE cancels member work',async()=>{
 const chat=runtime('../src/session/chat-alert-provider.tsx',{state:'ONBOARDING'});await chat.render();chat.account.session={...chat.account.session,state:'ACTIVE'};await chat.render();
 assert.deepEqual(chat.requests,['/api/mobile/notifications/tasks?agreements=1&shifts=1','/api/mobile/chat-alerts?continuity=1','/api/mobile/notifications/handover?capacityReview=1&visibility=1&foreground=1']);assert.equal(chat.pushInputs.at(-1).session,chat.account.session);
 chat.account.session={...chat.account.session,state:'JOIN_FLEET'};await chat.render();await chat.tick(5000);assert.equal(chat.requests.length,3);assert.equal(chat.pushInputs.at(-1).session,null);chat.unmount();
 const background=runtime('../src/components/background-tracking.tsx',{state:'ACTIVE'});await background.render();await background.tick(0);assert.deepEqual(background.requests,['/api/mobile/shipments/location-leases']);assert.equal(background.backgroundStops(),1);
 background.account.session={...background.account.session,state:'ONBOARDING'};await background.render();await background.tick(60000);assert.equal(background.requests.length,1);background.unmount();
});
test('retired guest chat is cleared without polling or notification authority',async()=>{
 const guest={id:'synthetic-chat',token:'synthetic-chat-token',validUntil:Date.now()+60000},view=runtime('../src/session/chat-alert-provider.tsx',{state:'ONBOARDING',guest});
 await view.render();await view.render();assert.deepEqual(view.requests,[]);assert.deepEqual(view.guestRequests,[]);assert.equal(view.pushInputs.at(-1).session,null);assert.equal(view.pushInputs.at(-1).guest,null);
 assert.deepEqual(view.removedKeys,['synthetic-guest']);assert.deepEqual(view.revokedPushScopes,['GUEST']);view.unmount();
});

test('a driver keeps agreed location duty when viewing a business workspace; a business-only user never starts it',async()=>{
 const driver=runtime('../src/components/background-tracking.tsx',{state:'ACTIVE',role:'CUSTOMER',platformRole:'DRIVER'});await driver.render();await driver.tick(0);assert.deepEqual(driver.requests,['/api/mobile/shipments/location-leases']);assert.equal(driver.backgroundStops(),1);driver.unmount();
 const customer=runtime('../src/components/background-tracking.tsx',{state:'ACTIVE',role:'CUSTOMER',platformRole:'SHIPPER'});await customer.render();await customer.tick(0);assert.deepEqual(customer.requests,[]);assert.equal(customer.backgroundStops(),0);customer.unmount();
});

test('a driver with an assigned vehicle and no phone-tracked shipments never enrolls the phone',async()=>{
 const driver=runtime('../src/components/background-tracking.tsx',{state:'ACTIVE'});
 driver.account.session.user.currentDrivenVehicleId='assigned-gps-vehicle';
 await driver.render();
 await driver.tick(0);
 assert.deepEqual(driver.requests,['/api/mobile/shipments/location-leases']);
 assert.equal(driver.phonePreparations(),0);
 assert.equal(driver.backgroundStops(),1);
 driver.unmount();
});

test('a failed check does not claim status-only shipments paused and retries without navigating',async()=>{
 const driver=runtime('../src/components/background-tracking.tsx',{state:'ACTIVE'});
 const read=driver.account.request;let attempts=0;
 driver.account.request=(path,body)=>++attempts===1?Promise.reject(Error('Temporary interruption')):read(path,body);
 await driver.render();await driver.tick(0);
 const flatten=node=>node&&typeof node==='object'?[node,...(node.props?.children||[]).flatMap(flatten)]:[];
 const initial=await driver.render();
 const notice=flatten(initial).find(node=>node.type==='Pressable');
 assert.ok(notice);
 assert.ok(flatten(notice).some(node=>node.type==='Text'&&node.props.children.includes('Couldn’t check shipment location sharing. Tap to retry.')));
 notice.props.onPress();
 await driver.render();
 assert.deepEqual(driver.requests,['/api/mobile/shipments/location-leases']);
 assert.deepEqual(driver.navigations,[]);
 assert.equal(attempts,2);
 assert.equal(flatten(await driver.render()).some(node=>node.type==='Pressable'),false);
 driver.unmount();
});

test('a device cleanup failure cannot imply location sharing has stopped',async()=>{
 const driver=runtime('../src/components/background-tracking.tsx',{state:'ACTIVE',failStop:true});
 await driver.render();
 await driver.tick(0);
 const banner=JSON.stringify(await driver.render());
 assert.match(banner,/Couldn’t confirm location sharing stopped\. Tap to retry\./);
 assert.doesNotMatch(banner,/Location updates paused/);
 assert.equal(driver.backgroundStops(),1);
 assert.equal(driver.phonePreparations(),0);
 driver.unmount();
});

test('a confirmed phone-tracked shipment retains the reporting error when authorization fails',async()=>{
 const driver=runtime('../src/components/background-tracking.tsx',{state:'ACTIVE'});
 driver.account.request=async()=>({shipments:[{shipmentId:'local',radius:3}]});
 await driver.render();
 await driver.tick(0);
 assert.match(JSON.stringify(await driver.render()),/Location updates paused\. Tap to retry\./);
 assert.equal(driver.phonePreparations(),0);
 driver.unmount();
});

test('a business owner opens their exact Tracking session from Updates without provider or external delivery',async()=>{
 const item={caseId:'2a093fa6-1667-43ab-b36f-9a37919ce064',sessionId:'3f231667-f61c-4a70-bcff-fa517166dac6',reference:'LGT-AB2813FC',openedAt:'2026-10-01T01:00:00Z'};
 const view=runtime('../src/session/chat-alert-provider.tsx',{state:'ACTIVE',role:'CUSTOMER',platformRole:'SHIPPER',continuity:{unreadCount:1,items:[item]}});
 view.account.session.user.usernameChosen=false;
 await view.render();
 const tree=await view.render();
 assert.equal(tree.props.value.unreadCount,1);
 assert.deepEqual(view.requests,['/api/mobile/chat-alerts?continuity=1']);
 function element(node,predicate) {
  if(!node||typeof node!=='object')return null;
  if(predicate(node))return node;
  return (node.props?.children||[]).map(child=>element(child,predicate)).find(Boolean);
 }
 const row=element(tree,node=>node.type==='Pressable'&&node.props.key===item.caseId);
 assert.ok(row);row.props.onPress();
 assert.deepEqual(view.commands,[{caseId:item.caseId,sessionId:item.sessionId}]);
 assert.deepEqual(view.navigations,[{pathname:'/tracking-update',params:{sessionId:item.sessionId}}]);
 view.account.session=null;
 assert.equal((await view.render()).props.value.unreadCount,0);
 view.unmount();
});

test('Expo web sends the running browser a generic Tracking destination, with no customer reference or receipt',async()=>{
 const continuity={unreadCount:0,items:[]};
 const view=runtime('../src/session/chat-alert-provider.tsx',{state:'ACTIVE',platform:'web',role:'CUSTOMER',platformRole:'SHIPPER',continuity});
 try{
  await view.render();assert.deepEqual(view.alerts,[]);
  const item={caseId:'10000000-0000-4000-8000-000000000001',sessionId:'10000000-0000-4000-8000-000000000002',
   openedAt:'2026-12-27T12:00:00Z',reference:'LGT-PRIVATE'};
  continuity.unreadCount=1;continuity.items.push(item);await view.tick(5000);await view.tick(5000);
  assert.deepEqual(view.alerts,[{eventKey:'continuity:'+item.caseId,body:'Tracking interruption',href:'/tracking-update?sessionId='+item.sessionId}]);
  assert.deepEqual(view.commands,[]);assert.deepEqual(view.navigations,[]);
 }finally{view.unmount();}
});

test('duplicate reminder taps send one write and a late success cannot restore a revoked driver feed',async()=>{
 const view=runtime('../src/session/chat-alert-provider.tsx',{state:'ACTIVE'});
 const base=view.account.request;
 let denied=false,complete;const writes=[];
 view.account.request=async(path,body)=>{
  if(!path.includes('/notifications/handover'))return base(path,body);
  if(body){
   writes.push(body);
   return new Promise(resolve=>{complete=resolve;});
  }
  if(denied)throw Object.assign(Error('Forbidden'),{status:403});
  return{unreadCount:0,items:[],reminderEmail:false};
 };
 function toggle(node){
  if(!node?.props)return null;
  if(node.props.accessibilityRole==='switch')return node;
  return (node.props.children||[]).map(toggle).find(Boolean)??null;
 }
 try{
  await view.render();
  const email=toggle(await view.render());assert.ok(email);
  email.props.onPress();email.props.onPress();
  assert.deepEqual(writes,[{reminderEmail:true}]);
  denied=true;
  await view.tick(5000);
  assert.equal(toggle(await view.render()),null);
  complete({unreadCount:0,items:[],reminderEmail:true});
  await view.render();
  assert.equal(toggle(await view.render()),null);
 }finally{view.unmount();}
});

test('inactive workspaces and platform staff never poll operational tasks',async()=>{
 for(const platformRole of ['ADMIN','SUPPORT','DRIVER']){
  const view=runtime('../src/session/chat-alert-provider.tsx',{state:'ACTIVE',role:'DRIVER',platformRole});
  try{
   view.account.session.access={granted:platformRole!=='DRIVER'};
   await view.render();await view.tick(5000);
   assert.equal(view.requests.includes('/api/mobile/notifications/tasks?agreements=1&shifts=1'),false);
  }finally{view.unmount();}
 }
});

test('tasks open the selected team inbox and a role change immediately removes the prior team',async()=>{
 const view=runtime('../src/session/chat-alert-provider.tsx',{state:'ACTIVE',role:'CUSTOMER',platformRole:'SHIPPER'});
 const actorId='20000000-0000-4000-8000-000000000001',workspaceId='20000000-0000-4000-8000-000000000002';
 const workspace={id:workspaceId,kind:'BROKER',permissions:{team:true}};
 const request=view.account.request;
 let reads=0;
 view.account.session.user={...view.account.session.user,id:actorId,selectedBusinessWorkspace:workspace};
 view.account.request=(path,body)=>{
  if(path!=='/api/mobile/notifications/tasks?agreements=1&shifts=1')return request(path,body);
  reads++;
  return Promise.resolve({actorId,workspaceId,items:[{kind:'PARTNER_REQUEST',id:'20000000-0000-4000-8000-000000000003',workspaceId,updatedAt:'2026-12-27T10:00:00Z'}]});
 };
 function task(node){
  if(!node?.props)return null;
  if(node.type==='Pressable'&&node.props.key==='PARTNER_REQUEST')return node;
  return (node.props.children||[]).map(task).find(Boolean)??null;
 }
 try{
  await view.render();const tree=await view.render();
  assert.equal(tree.props.value.unreadCount,1);
  assert.deepEqual(view.alerts,[],'the baseline is quiet');
  task(tree).props.onPress();
  assert.deepEqual(view.navigations,['/network?workspace='+workspaceId]);
  view.account.session.user.selectedBusinessWorkspace={...workspace,permissions:{team:false}};
  const denied=await view.render();
  assert.equal(denied.props.value.unreadCount,0);
  assert.equal(task(denied),null);
  await view.tick(5000);assert.equal(reads,1);
 }finally{view.unmount();}
});
