import {dispatchEligibility} from '../src/api/dispatch-permission.ts';
import * as nativeNetworkReturn from '../src/navigation/network-return.ts';
import * as networkReturn from '../../../src/lib/network-return-intent.js';
import {savedLaneFilters} from '../../../src/lib/broker-saved-lanes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as exampleDispatch from '../../../src/lib/dispatch-examples.js';
import * as discovery from '../src/api/discovery.ts';
import * as searchContract from '../../../src/lib/transporter-search.js';
import {capacityIntroduction,publicWorkspaceIntro} from '../../../src/lib/platform-copy.js';
import * as trip from '../../../src/lib/dispatch-row-trip.ts';
import * as capacityRefresh from '../src/map/capacity-refresh.ts';
import * as navigation from '../src/navigation/destinations.ts';

// Execute the actual Capacity screen, effects and handlers with native hosts and
// the transport boundary substituted. Browser evidence is collected separately.
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,predicate)=>nodes(tree).find(predicate);
const text=tree=>tree==null||typeof tree==='boolean'?'':typeof tree==='string'||typeof tree==='number'?String(tree):Array.isArray(tree)?tree.map(text).join(' '):text(tree.props?.children);
const settle=async()=>{for(let index=0;index<10;index++)await Promise.resolve();};
const payload=(title,page=1)=>({items:[{key:title,kind:'COMPANY',title,handle:'matching-company',description:'Public freight service',city:'Adama',capacityId:'',matchingTrucks:2}],total:24,page,hasMore:page===1,configurations:[]});

function harness({guestGroup,guestScope=null,tripData={},labels={},width=390,brokerId=undefined,mode='open',verified=true,initialQuery='',blocked=[],business=false,account=false,emptyMap=false,initialFilters,showModeSwitch=false,exampleView=false,session=undefined,onPartnerBack=undefined,savedAccount={}}={}){
 const currentSession=session===undefined?(mode==='private'?{state:'ACTIVE',user:{role:'CUSTOMER'}}:null):session;
 const hooks=[],effects=[];let cursor=0,effectIndex=0,dirty=false,now=0,nextTimer=0,tree,focusCallback,focusCleanup;
 const timers=new Map(),requests=[],mapLoads=[],navigations=[],routerCalls=[],backHandlers=new Set();
 const navigate=(method,href)=>{routerCalls.push({method,href});navigations.push(href);};
 const clock={setTimeout(callback,delay){const id=++nextTimer;timers.set(id,{callback,at:now+delay});return id;},clearTimeout:id=>timers.delete(id),advance(delta){const end=now+delta;for(;;){const next=[...timers].filter(([,timer])=>timer.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].callback();}now=end;}};
 const same=(left,right)=>left&&right&&left.length===right.length&&left.every((value,index)=>Object.is(value,right[index]));
 const memo=(factory,deps)=>{const index=cursor++,previous=hooks[index];if(!previous||!same(previous.deps,deps))hooks[index]={value:factory(),deps};return hooks[index].value;};
 const react={useState(initial){const index=cursor++;if(!(index in hooks))hooks[index]=typeof initial==='function'?initial():initial;return[hooks[index],value=>{const next=typeof value==='function'?value(hooks[index]):value;if(!Object.is(next,hooks[index])){hooks[index]=next;dirty=true;}}];},useRef(initial){const index=cursor++;return hooks[index]||(hooks[index]={current:initial});},useMemo:memo,useCallback:(callback,deps)=>memo(()=>callback,deps),useEffect(create,deps){const index=effectIndex++,previous=effects[index];if(!previous||!same(previous.deps,deps))effects[index]={deps,create,cleanup:previous?.cleanup,pending:true};}};
 const node=(type,props,key)=>type===header.PublicWorkspaceHeader||type===header.WorkspaceModeTabs?type(props):({type,props:props||{},key}),native=Object.fromEntries(['View','Text','ScrollView','Pressable','TextInput'].map(name=>[name,name]));
 native.useWindowDimensions=()=>({width,height:844});native.Platform={OS:'android'};native.StyleSheet={create:value=>value,absoluteFill:{position:'absolute',top:0,right:0,bottom:0,left:0}};native.Keyboard={dismiss(){}};
 native.BackHandler={addEventListener:(event,handler)=>{assert.equal(event,'hardwareBackPress');backHandlers.add(handler);return{remove:()=>backHandlers.delete(handler)};}};
 const request=(path,signal,scope)=>new Promise((resolve,reject)=>{requests.push({path,signal,scope,resolve,reject});signal.addEventListener('abort',()=>reject(new Error('Aborted')),{once:true});});
 const visitor={ready:true,snapshot:{foreground:true,capacity:verified?{startedAt:1}:null},controller:{request:(scope,path,_options,signal)=>request(path,signal,scope),touch:async()=>{},clear:async()=>{}}};
 const truck={id:'11111111-1111-4111-8111-111111111111',provider_handle:'chosen-company',handle:'chosen-company',
  provider:'Chosen Company',truck:'Toyota',configuration:'Cargo van',currentVisible:true,currentPoints:[{label:'Addis Ababa'}],...tripData};
 const load=(...args)=>{mapLoads.push(args);args[typeof args[3]==='function'&&typeof args[2]!=='function'?3:2](emptyMap?[]:[truck]);return Promise.resolve();};
 const loadBusiness=(...args)=>{mapLoads.push(args);args[2](emptyMap?[]:[truck]);return Promise.resolve();};
 const loadAccount=(...args)=>{mapLoads.push(args);args[1](emptyMap?[]:[truck]);return Promise.resolve();};
 const imports={'../navigation/network-return':nativeNetworkReturn,'../../../../src/lib/network-return-intent.js':networkReturn,'../components/business-partners':{BusinessPartners:'BusinessPartners'},react,'react/jsx-runtime':{jsx:node,jsxs:node},'react-native':native,'expo-router':{Link:'Link',Redirect:'Redirect',router:{navigate:href=>navigate('navigate',href),push:href=>navigate('push',href),replace:href=>navigate('replace',href)},useLocalSearchParams:()=>({view:mode}),useFocusEffect:callback=>react.useEffect(()=>{focusCallback=callback;focusCleanup=callback();return()=>focusCleanup?.();},[callback])},
  '../session/chat-alert-provider':{useChatUpdates:()=>({transportUnreadCount:0})},'../hooks/content-blocks':{useBlockedProviders:()=>({blocked})},'../localization/provider':{useLanguage:()=>({t:message=>labels[message]||message})},'../session/visitor-provider':{useVisitor:()=>visitor},'../session/provider':{useAccount:()=>({session:currentSession,busy:false,...savedAccount})},
  '../components/transporter-directory':{TransporterDirectory:'Directory'},'../components/app-link':{AppLink:'AppLink'},'../components/visitor-access':{VisitorAccess:'VisitorAccess'},'../components/app-icon':{AppIcon:'AppIcon'},'../components/CapacityMap':{__esModule:true,default:'CapacityMap'},'../api/http':{apiOrigin:'http://local.test',apiRequest:(path,{signal})=>request(path,signal)},'../api/discovery':discovery,
  '../api/business-workspaces':{loadBusinessCapacity:business?loadBusiness:()=>{throw Error('business-only loader used by visitor Capacity');},loadAccountCapacity:account?loadAccount:()=>{throw Error('account-only loader used by visitor Capacity');}},'../api/response':{ApiError:class ApiError extends Error{}},'../hooks/foreground-refresh':{useForegroundRefresh:()=>{}},'../hooks/account-query':{useAccountQuery:()=>({data:null})},
  '../components/broker-saved-lanes':{BrokerSavedLanes:'SavedLanes'},'../../../../src/lib/broker-saved-lanes.js':{savedLaneFilters},'../components/discovery-filters':{DiscoveryFilters:'DiscoveryFilters'},'../components/dispatch-partners':{DispatchPartners:'DispatchPartners'},'../components/dispatch-vehicle-rows':{DispatchVehicleRows:'DispatchVehicleRows'},'../components/results-drawer':{ResultsDrawer:'ResultsDrawer'},'../../../../src/lib/vehicle-configurations':{VEHICLE_CONFIGURATIONS:[]},'../components/discovery-results':{DiscoveryResults:'DiscoveryResults'},'../components/loading-bar':{MapLoadingBar:'MapLoadingBar'},'../../../../src/lib/platform-copy.js':{capacityIntroduction,publicWorkspaceIntro},'../../../../src/lib/transporter-search.js':searchContract,'../api/public-capacity':{loadCapacity:load,loadSharedCapacity:load}
 };
 imports['../components/ui']={Title:'Title',Copy:'Copy',LoadingSkeleton:'LoadingSkeleton',palette:{blue:'#155eef',ink:'#0b1d3a',surface:'#fff',controlBorder:'#7b8da6',border:'#d7dfeb',borderSoft:'#e5eaf1',muted:'#526375'}};
 imports['../components/workspace-recovery']={WorkspaceRecovery:'WorkspaceRecovery'};
 imports['../components/practice-entry']={PracticeEntry:'PracticeEntry'};
 imports['../components/fleet-shifts']={FleetShifts:'FleetShifts'};
 imports['../components/example-dispatch-groups']={ExampleDispatchGroups:'ExampleDispatchGroups'};
 const guestModule=ts.transpileModule(readFileSync(new URL('../src/components/guest-example-scope.tsx',import.meta.url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const guest={};
 new Function('require','exports',guestModule)(name=>name==='react'?{...react,createContext:()=>null,useContext:()=>guestScope}:
  name==='../../../../src/lib/dispatch-examples.js'?exampleDispatch:imports[name],guest);
 imports['../components/guest-example-scope']=guest;
 imports['../components/business-documents']={BusinessDocuments:'BusinessDocuments'};
 imports['../navigation/destinations']=navigation;
 imports['../hooks/dispatch-permission']={useDispatchPermission:workspace=>({allowed:dispatchEligibility(workspace)==='manager'})};
 imports['../../../../src/lib/dispatch-row-trip']=trip;
 imports['../map/capacity-refresh']=capacityRefresh;
 const header={};
 const headerModule=ts.transpileModule(readFileSync(new URL('../src/components/public-workspace-header.tsx',import.meta.url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','exports',headerModule)(name=>name==='./ui'?imports['../components/ui']:imports[name],header);
 imports['../components/public-workspace-header']=header;
 const source=ts.transpileModule(readFileSync(new URL('../src/screens/capacity.tsx',import.meta.url),'utf8')+'\nexports.TestCapacity=Capacity;',{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};new Function('require','exports','setTimeout','clearTimeout','requestAnimationFrame',source)(name=>{assert.ok(name in imports,'Unexpected dependency '+name);return imports[name];},exports,clock.setTimeout,clock.clearTimeout,callback=>callback());
 const props={guestGroup,initialQuery,onPartnerBack,brokerId,initialMode:mode,initialFilters:initialFilters??{provider:'chosen-company',truck:truck.id,status:'EMPTY'},showModeSwitch,exampleView,...(business?{business:{workspaceId:'7c2cc023-fec4-418b-a594-9537ccffc34f',scopeKey:'synthetic-actor:synthetic-workspace',request:async()=>{}}}:{}),...(account?{account:{scopeKey:'synthetic-actor',request:async()=>{},networkHref:'/network'}}:{})};
 const render=()=>{for(let pass=0;pass<10;pass++){dirty=false;cursor=effectIndex=0;tree=exports.TestCapacity(props);for(const effect of effects)if(effect.pending){effect.pending=false;effect.cleanup?.();effect.cleanup=effect.create();}if(!dirty)return tree;}throw Error('Unsettled screen');};
 return{render,receiveGroup:group=>{props.guestGroup=group;return render();},entry:()=>{cursor=0;return exports.default();},clock,requests,mapLoads,navigations,routerCalls,visitor,backHandlerCount:()=>backHandlers.size,pressBack:()=>[...backHandlers].at(-1)?.()??false,blur:()=>focusCleanup?.(),focus:()=>{focusCleanup=focusCallback?.();},close(){for(const effect of effects)effect.cleanup?.();}};
}
const input=tree=>find(tree,node=>node.type==='TextInput');
const results=tree=>find(tree,node=>node.type==='DiscoveryResults');
const map=tree=>find(tree,node=>node.type==='CapacityMap');
const open=tree=>find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Search transporters').props.onPress();
const edit=(tree,value)=>input(tree).props.onChangeText(value);
const submit=tree=>find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Search').props.onPress();

test('guest private Capacity entry preserves public history and does not request private data',async()=>{
 const view=harness({showModeSwitch:true,initialFilters:{status:'PARTIAL'}});try{
  view.render();await settle();const tree=view.render();
  const titles=nodes(tree).filter(node=>node.type==='Text'&&node.props.accessibilityRole==='header');
  assert.deepEqual(titles.map(text),[publicWorkspaceIntro.mobile]);
  assert.ok(!text(tree).includes(publicWorkspaceIntro.description));
  const tab=label=>find(tree,node=>node.type==='Pressable'&&node.props.accessibilityRole==='tab'&&node.props.accessibilityLabel===label);
  assert.equal(text(tab('Manage partners')),'Partners');
  tab('Discover Transporters').props.onPress();assert.deepEqual(view.routerCalls,[]);
  tab('Dispatch workflow').props.onPress();
  assert.deepEqual(view.routerCalls,[{method:'replace',href:'/?view=private'}],'selecting Private keeps the map route; only an explicit sign-in action opens authentication');
  assert.equal(view.mapLoads.length,0);assert.equal(view.requests.length,0);
 }finally{view.close();}
});

test('signed-out phone map labels records directly and ignores an obsolete visitor grant',async()=>{
 const view=harness({mode:'private',session:null,verified:true,showModeSwitch:true,initialFilters:{}});
 try{
  view.render();await settle();
  const tree=view.render();
  assert.equal(map(tree).props.examplePhoto,true);assert.equal(view.mapLoads.length,1);assert.equal(view.requests.length,0);
  assert.equal(find(tree,node=>node.type==='AppLink'&&node.props.message==='Sign in'),undefined);
  assert.equal(map(tree).props.examplesDisclosed,undefined);
  assert.ok(!text(tree).includes(publicWorkspaceIntro.description));
  assert.equal(map(tree).props.previewDispatch,true);
  map(tree).props.onSelect(map(tree).props.items[0]);
  assert.equal(text(view.render()).includes(publicWorkspaceIntro.description),false);
  map(tree).props.onDeselect();
  assert.ok(!text(view.render()).includes(publicWorkspaceIntro.description));
  assert.equal(view.mapLoads.length,1);
  assert.equal(find(tree,node=>node.type==='AppLink'&&node.props.message==='Build your own network'),undefined);
  assert.ok(find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Vehicle filters'));
 }finally{view.close();}
});

test('guest filters keep the introduction and tablet map in place on open, cancel and apply',async()=>{
 const view=harness({width:820,mode:'private',session:null,showModeSwitch:true,initialFilters:{}});
 try{
  view.render();await settle();let tree=view.render();const originalMap=map(tree);
  assert.ok(text(tree).includes(publicWorkspaceIntro.description));
  const openFilters=()=>find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Vehicle filters').props.onPress();
  openFilters();tree=view.render();
  assert.ok(text(tree).includes(publicWorkspaceIntro.title));
  assert.ok(text(tree).includes(publicWorkspaceIntro.description));
  assert.ok(find(tree,node=>node.type==='DiscoveryFilters'));
  assert.equal(view.mapLoads.length,1,'opening a filter leaves the underlying map alone');
  assert.equal(nodes(tree).filter(node=>node.props.accessibilityRole==='tab').length,3);
  assert.equal(map(tree).type,originalMap.type);assert.equal(map(tree).key,originalMap.key);
  assert.equal(map(tree).props.items,originalMap.props.items);assert.equal(view.mapLoads.length,1);
  find(tree,node=>node.type==='DiscoveryFilters').props.onClose();tree=view.render();
  assert.ok(text(tree).includes(publicWorkspaceIntro.description));
  assert.equal(map(tree).key,originalMap.key);assert.equal(view.mapLoads.length,1);
  openFilters();tree=view.render();
  find(tree,node=>node.type==='DiscoveryFilters').props.onApply({status:'PARTIAL'});tree=view.render();
  assert.ok(text(tree).includes(publicWorkspaceIntro.description));
  assert.equal(find(tree,node=>node.type==='DiscoveryFilters'),undefined);
  assert.equal(view.mapLoads.length,2,'only applying changed filters reloads map data');
 }finally{view.close();}
});

test('the signed-in example map keeps its workspace return',async()=>{
 for(const [role,href] of [['CUSTOMER','/?view=private'],['DRIVER','/network']]){
  const view=harness({mode:'private',exampleView:true,session:{user:{role}}});try{
   view.render();await settle();const tree=view.render();
   assert.equal(text(tree).includes(publicWorkspaceIntro.description),false);
   assert.equal(find(tree,node=>node.type==='AppLink'&&node.props.message==='Back to your workspace').props.href,href);
   assert.equal(map(tree).props.previewDispatch,false);
  }finally{view.close();}
 }
});

test('signed-in Capacity view switches replace the view instead of opening sign-in or duplicating history',async()=>{
 for(const [mode,label,href] of [['open','Dispatch workflow','/?view=private'],['private','Discover Transporters','/?view=directory']]){
  const view=harness({mode,business:mode==='private',showModeSwitch:true,session:{user:{role:'CUSTOMER'}}});try{
   view.render();await settle();const tree=view.render();
   find(tree,node=>node.type==='Pressable'&&node.props.accessibilityRole==='tab'&&node.props.accessibilityLabel===label).props.onPress();
   assert.deepEqual(view.routerCalls,[{method:'replace',href}]);
  }finally{view.close();}
 }
});

test('empty private Capacity shows an actionable Network path for the current business, not a public no-match',async()=>{
 const view=harness({mode:'private',business:true,emptyMap:true,initialFilters:{}});try{
  view.render();await settle();const tree=view.render();
  assert.ok(text(tree).includes('No vehicles are shared with this account yet.'));
  const action=find(tree,node=>node.type==='Pressable'&&text(node)==='Add partners');assert.ok(action);
  action.props.onPress();assert.deepEqual(view.navigations,['/network?partners=find&workspace=7c2cc023-fec4-418b-a594-9537ccffc34f']);assert.equal(view.mapLoads.length,1);
 }finally{view.close();}
});
test('a selected account with restrictive private vehicle filters offers filter review, not a missing-connection message',async()=>{
 const view=harness({mode:'private',business:true,emptyMap:true,initialFilters:{provider:'matching-company',status:'EMPTY'}});try{
  view.render();await settle();let tree=view.render();
  assert.ok(text(tree).includes('No matching available vehicles.'));
  assert.ok(!text(tree).includes('No vehicles are shared with this account yet.'));
  const review=find(tree,node=>node.type==='Pressable'&&text(node)==='Review filters');assert.ok(review);
  review.props.onPress();tree=view.render();
  assert.equal(find(tree,node=>node.type==='DiscoveryFilters').props.initial.status,'EMPTY');
  assert.equal(view.mapLoads.length,1,'reviewing filters must preserve the map request until they are applied');
 }finally{view.close();}
});
test('private filtered, provider-account and public empty maps keep their separate outcomes',async()=>{
 for(const options of [
  {mode:'private',business:true,emptyMap:true,initialFilters:{status:'EMPTY'},message:'No matching available vehicles.',action:null},
  {mode:'private',account:true,emptyMap:true,initialFilters:{},message:'No vehicles are shared with this account yet.',action:'Manage partners'},
  {mode:'open',emptyMap:true,initialFilters:{},message:'No matching available vehicles.',action:null}
 ]){
  const view=harness(options);try{view.render();await settle();const tree=view.render();assert.ok(text(tree).includes(options.message));
   const action=find(tree,node=>node.type==='Pressable'&&['Find transporters','Manage partners'].includes(text(node)));
   assert.equal(action?text(action):null,options.action);if(options.action){action.props.onPress();assert.deepEqual(view.navigations,['/network']);}
  }finally{view.close();}
 }
});

for(const mode of ['open','private'])test(`${mode} profile search ignores truck filters and Show trucks retains the current map filters`,async()=>{
 const blocked=['hidden-company'],view=harness({mode,blocked});try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();edit(tree,'Adama');tree=view.render();submit(tree);tree=view.render();
  const query=new URL(view.requests[0].path,'http://local.test').searchParams;
  assert.deepEqual([...query.keys()].sort(),['blocked','page','q'],'only profile text, bounded page and existing blocklist belong to search');assert.equal(query.get('blocked'),JSON.stringify(blocked));
  view.requests[0].resolve(payload('Independent public match'));await settle();tree=view.render();const baseline=results(tree).props.result;
  find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Vehicle filters').props.onPress();tree=view.render();
  const next={status:'PARTIAL',vehicleCategory:'Mini Box Truck',loadType:'PTL',stopOption:'MULTI_PICK',freshness:'UPDATE_NEEDED',nearLat:'9.0',nearLng:'38.0',nearRadiusKm:'20',ownerDocs:'IDENTITY,BUSINESS_LICENSE',driverDocs:'DRIVER_IDENTITY',truckDocs:'VEHICLE_OWNERSHIP,VEHICLE_AUTHORIZATION'};
  find(tree,node=>node.type==='DiscoveryFilters').props.onApply(next);tree=view.render();await settle();tree=view.render();view.clock.advance(500);tree=view.render();
  assert.equal(view.requests.length,1,'changing map filters must not restart profile lookup');assert.equal(input(tree).props.value,'Adama');assert.equal(results(tree).props.result,baseline,'current profile matches remain available');assert.equal(view.mapLoads.length,2,'the explicit map filter application still loads trucks');
  results(tree).props.onPage(2);tree=view.render();const nextPage=new URL(view.requests[1].path,'http://local.test').searchParams;assert.deepEqual([...nextPage.keys()].sort(),['blocked','page','q']);assert.equal(nextPage.get('page'),'2');view.requests[1].resolve(payload('Independent public match',2));await settle();tree=view.render();
  const beforeIdentity=map(tree).key;results(tree).props.onMap(baseline.items[0]);tree=view.render();await settle();tree=view.render();assert.notEqual(map(tree).key,beforeIdentity);
  assert.deepEqual(view.mapLoads.at(-1)[mode==='private'?4:5],{...next,provider:'matching-company',truck:'',blocked:JSON.stringify(blocked)},'Show trucks combines explicit identity with the latest truck filters and all document requirements');assert.equal(view.requests.length,2);if(mode==='private')assert.equal(view.requests[0].scope,'capacity');
 }finally{view.close();}
});

test('native drawer-only search waits 500ms and counts trimmed Unicode characters',async()=>{
 const view=harness({initialQuery:'Saved draft'});try{
  let tree=view.render();await settle();tree=view.render();view.clock.advance(500);assert.equal(view.requests.length,0);
  open(tree);tree=view.render();edit(tree,' 😀 ');tree=view.render();view.clock.advance(500);assert.equal(view.requests.length,0);assert.ok(text(tree).includes('Enter at least two characters.'));
  edit(tree,' Ab ');tree=view.render();view.clock.advance(499);assert.equal(view.requests.length,0);
  edit(tree,'  አዲ  ');tree=view.render();view.clock.advance(499);assert.equal(view.requests.length,0);view.clock.advance(1);tree=view.render();
  assert.equal(view.requests.length,1);const query=new URL(view.requests[0].path,'http://local.test').searchParams;assert.equal(query.get('q'),'አዲ');assert.equal(query.get('page'),'1');assert.deepEqual([...query.keys()].sort(),['page','q']);assert.equal(results(tree).props.loading,true);
 }finally{view.close();}
});

test('one active request coalesces latest text, hides stale matches and preserves the map',async()=>{
 const view=harness();try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();const originalMap=map(tree);
  edit(tree,'First');tree=view.render();submit(tree);tree=view.render();const first=view.requests[0];first.resolve(payload('First match'));await settle();tree=view.render();const stale=results(tree);
  assert.equal(stale.props.result.items[0].title,'First match');edit(tree,'Second');tree=view.render();assert.equal(results(tree)?.props.result||null,null);
  stale.props.onMap(stale.props.result.items[0]);stale.props.onPage(2);stale.props.onRetry();tree=view.render();assert.equal(map(tree).key,originalMap.key,'obsolete Show trucks cannot change the map');assert.equal(view.requests.length,1,'obsolete pagination and retry cannot restart the previous query');
  view.clock.advance(500);tree=view.render();const second=view.requests[1];
  edit(tree,'Third');tree=view.render();view.clock.advance(500);tree=view.render();edit(tree,'Newest');tree=view.render();view.clock.advance(500);tree=view.render();
  assert.equal(view.requests.length,2,'typing cannot overlap a still-active search');assert.equal(second.signal.aborted,false,'transport abort is not used to assume database cancellation');
  second.resolve(payload('Obsolete second'));await settle();tree=view.render();assert.equal(view.requests.length,3);assert.equal(new URL(view.requests[2].path,'http://local.test').searchParams.get('q'),'Newest');assert.equal(results(tree).props.result,null);
  view.requests[2].resolve(payload('Current match'));await settle();tree=view.render();assert.equal(results(tree).props.result.items[0].title,'Current match');assert.equal(map(tree).key,originalMap.key);assert.equal(map(tree).props.items,originalMap.props.items);assert.equal(view.mapLoads.length,1);
 }finally{view.close();}
});

test('submit is immediate without a delayed duplicate, and changed text resets pagination',async()=>{
 const view=harness();try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();edit(tree,'Adama');tree=view.render();input(tree).props.onSubmitEditing();tree=view.render();assert.equal(view.requests.length,1);
  view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,1);view.requests[0].resolve(payload('Adama match'));await settle();tree=view.render();results(tree).props.onPage(2);tree=view.render();assert.equal(new URL(view.requests[1].path,'http://local.test').searchParams.get('page'),'2');
  edit(tree,'Addis');tree=view.render();submit(tree);tree=view.render();assert.equal(view.requests.length,2);view.requests[1].resolve(payload('Old page',2));await settle();tree=view.render();assert.equal(new URL(view.requests[2].path,'http://local.test').searchParams.get('page'),'1');
 }finally{view.close();}
});

test('selecting a map marker closes search interest and reopening cannot show previous matches',async()=>{
 const view=harness();try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();edit(tree,'Adama');tree=view.render();submit(tree);tree=view.render();view.requests[0].resolve(payload('Previous match'));await settle();tree=view.render();assert.equal(results(tree).props.result.items[0].title,'Previous match');
  map(tree).props.onSelect(map(tree).props.items[0]);tree=view.render();assert.equal(results(tree),undefined);open(tree);tree=view.render();assert.equal(results(tree)?.props.result||null,null,'the old generation must stay hidden during the new pause');view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,2);
 }finally{view.close();}
});

test('private foreground pause discards prior results before the same session resumes',async()=>{
 const view=harness({mode:'private'});try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();edit(tree,'Adama');tree=view.render();submit(tree);tree=view.render();view.requests[0].resolve(payload('Previous private match'));await settle();tree=view.render();assert.equal(results(tree).props.result.items[0].title,'Previous private match');
  view.visitor.snapshot.foreground=false;tree=view.render();assert.equal(results(tree),undefined);view.visitor.snapshot.foreground=true;tree=view.render();assert.equal(results(tree)?.props.result||null,null,'restoring an unchanged session cannot expose invalidated matches');view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,2);
 }finally{view.close();}
});

test('leaving a retained Capacity screen cancels delayed interest and resumes only when focused',async()=>{
 const view=harness();try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();edit(tree,'Adama');tree=view.render();view.blur();tree=view.render();view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,0,'an open drawer on a hidden route must not start a query');view.focus();tree=view.render();view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,1);assert.equal(view.mapLoads.length,2,'returning to the visible map refreshes its current authorized vehicles once');
 }finally{view.close();}
});

test('dispatch browsing uses only mapped results and returns to the same row without issuing a search',async()=>{
 const view=harness({initialFilters:{}});try{
  let tree=view.render();await settle();tree=view.render();
  const items=map(tree).props.items;
  open(tree);tree=view.render();
  const roster=find(tree,node=>node.type==='DispatchVehicleRows');
  assert.equal(roster.props.items,items);
  roster.props.remember(185);
  roster.props.choose(items[0]);tree=view.render();
  assert.equal(map(tree).props.selected.id,items[0].id);
  assert.equal(map(tree).props.fromVehicleList,true);
  assert.equal(find(tree,node=>node.type==='ResultsDrawer'),undefined);
  assert.equal(view.pressBack(),true);tree=view.render();
  assert.equal(find(tree,node=>node.type==='DispatchVehicleRows').props.readOffset(),185);
  assert.equal(view.requests.length,0);
  edit(tree,'Adama');tree=view.render();
  assert.equal(find(tree,node=>node.type==='DispatchVehicleRows'),undefined);
  assert.equal(view.pressBack(),true);tree=view.render();
  assert.equal(find(tree,node=>node.type==='ResultsDrawer'),undefined);
 }finally{view.close();}
});

test('Android Back closes only a focused search drawer and cancels its search interest',async()=>{
 const view=harness();try{
  let tree=view.render();await settle();tree=view.render();
  assert.ok(map(tree).props.selected,'the deep link starts with the vehicle selected');
  assert.equal(view.backHandlerCount(),1,'the vehicle layer owns Back');
  open(tree);tree=view.render();edit(tree,'Adama');tree=view.render();
  assert.equal(view.backHandlerCount(),1,'focused search drawer owns Back');
  assert.equal(view.pressBack(),true,'Back is consumed instead of exiting the activity');
  tree=view.render();assert.equal(find(tree,node=>node.type==='ResultsDrawer'),undefined);
  assert.ok(map(tree).props.selected,'dismissing search preserves the earlier selection');
  assert.equal(view.backHandlerCount(),1,'the selected vehicle still owns Back');
  assert.equal(view.pressBack(),true);tree=view.render();assert.equal(map(tree).props.selected,null);
  view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,0,'dismissal cancels the pending search');
  assert.equal(view.pressBack(),false,'Back returns to the navigator after dismissal');
  open(tree);tree=view.render();submit(tree);tree=view.render();assert.equal(view.requests.length,1);
  assert.equal(view.pressBack(),true);tree=view.render();
  view.requests[0].resolve(payload('Late match'));await settle();tree=view.render();
  open(tree);tree=view.render();assert.equal(results(tree)?.props.result||null,null,'late responses cannot restore a dismissed search');
 }finally{view.close();assert.equal(view.backHandlerCount(),0,'unmount removes any remaining Back listener');}
});

test('unfocused Capacity never consumes Android Back and remounting focus restores one listener',async()=>{
 const view=harness();try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();
  assert.equal(view.backHandlerCount(),1);
  view.blur();tree=view.render();assert.equal(view.backHandlerCount(),0,'blur removes the Back listener even while the drawer state is retained');
  assert.equal(view.pressBack(),false);
  view.focus();tree=view.render();assert.equal(view.backHandlerCount(),1,'focus reinstalls exactly one listener');
 }finally{view.close();assert.equal(view.backHandlerCount(),0,'unmount removes the focused listener');}
});

test('inline clear and drawer close cancel pending work without changing truck state',async()=>{
 const view=harness();try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();const original=map(tree);
  assert.ok(!find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Clear search'));
  edit(tree,'Active');tree=view.render();submit(tree);tree=view.render();edit(tree,'Queued');tree=view.render();view.clock.advance(500);tree=view.render();
  const clear=find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Clear search');assert.ok(clear);assert.ok(clear.props.style.minHeight>=44&&clear.props.style.minWidth>=44);clear.props.onPress();tree=view.render();assert.equal(input(tree).props.value,'');assert.equal(results(tree),undefined);assert.equal(view.requests[0].signal.aborted,false,'clear discards interest while issued work remains bounded');view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,1);assert.equal(map(tree).key,original.key);assert.equal(map(tree).props.items,original.props.items);assert.equal(view.mapLoads.length,1);
  edit(tree,'Closed');tree=view.render();find(tree,node=>node.type==='ResultsDrawer').props.onClose();tree=view.render();view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,1);open(tree);tree=view.render();view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,1,'reopening cannot overlap the already issued request');view.requests[0].resolve(payload('Cleared match'));await settle();tree=view.render();assert.equal(view.requests.length,2);assert.equal(new URL(view.requests[1].path,'http://local.test').searchParams.get('q'),'Closed');assert.equal(results(tree).props.result,null);
 }finally{view.close();}
});

test('submit uses the newest input event and access loss or unmount aborts cleanup',async()=>{
 const view=harness({mode:'private'});try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();edit(tree,'Latest event');input(tree).props.onSubmitEditing();tree=view.render();assert.equal(new URL(view.requests[0].path,'http://local.test').searchParams.get('q'),'Latest event');view.clock.advance(500);tree=view.render();assert.equal(view.requests.length,1,'an immediate submit consumes even an input effect that has not mounted yet');
  view.visitor.snapshot.capacity=null;tree=view.render();assert.equal(view.requests[0].signal.aborted,true);await settle();tree=view.render();assert.equal(results(tree),undefined);view.clock.advance(500);assert.equal(view.requests.length,1);
 }finally{view.close();}
 const unmounted=harness();let tree=unmounted.render();await settle();tree=unmounted.render();open(tree);tree=unmounted.render();edit(tree,'Pending');tree=unmounted.render();submit(tree);tree=unmounted.render();unmounted.close();assert.equal(unmounted.requests[0].signal.aborted,true);await settle();unmounted.clock.advance(500);assert.equal(unmounted.requests.length,1);
});

test('private search remains behind its session and timeout is bounded and retryable',async()=>{
 const denied=harness({mode:'private',verified:false});try{const tree=denied.render();assert.equal(find(tree,node=>node.type==='ResultsDrawer'),undefined);denied.clock.advance(500);assert.equal(denied.requests.length,0);assert.equal(denied.mapLoads.length,0);}finally{denied.close();}
 const view=harness({mode:'private'});try{
  let tree=view.render();await settle();tree=view.render();open(tree);tree=view.render();edit(tree,'Adama');tree=view.render();submit(tree);tree=view.render();const request=view.requests[0];assert.equal(request.scope,'capacity');assert.ok(request.path.startsWith('/api/mobile/visitor/capacity/search?'));
  view.clock.advance(searchContract.TRANSPORTER_SEARCH_TIMEOUT_MS-1);assert.equal(request.signal.aborted,false);view.clock.advance(1);await settle();tree=view.render();assert.equal(request.signal.aborted,true);assert.equal(results(tree).props.loading,false);assert.ok(results(tree).props.error);results(tree).props.onRetry();tree=view.render();assert.equal(view.requests.length,2);assert.equal(view.requests[1].path,request.path);
  view.requests[1].resolve({items:[]});await settle();tree=view.render();assert.ok(results(tree).props.error,'malformed responses remain retryable');results(tree).props.onRetry();tree=view.render();view.requests[2].resolve(payload('Authorized match'));await settle();tree=view.render();assert.equal(results(tree).props.result.items[0].title,'Authorized match');assert.equal(view.mapLoads.length,1);
 }finally{view.close();}
});


test('the first guest map load honors a linked group, then the visitor can switch without affecting team membership',async()=>{
 const guestScope={group:'freight',chooseGroup:value=>{guestScope.group=value;}};
 const view=harness({mode:'private',session:null,showModeSwitch:true,initialFilters:{},guestScope,guestGroup:'express'});
 try{
  view.render();await settle();
  assert.deepEqual(view.mapLoads.map(load=>load[6]),['express']);
  assert.equal(guestScope.group,'express');
  view.receiveGroup('depot');await settle();
  assert.equal(guestScope.group,'depot');
  view.blur();view.render();
  guestScope.chooseGroup('freight');
  assert.equal(find(view.render(),node=>node.type==='ExampleDispatchGroups').props.value,'freight');
  view.focus();view.render();await settle();
  assert.equal(guestScope.group,'freight','a retained page must not reapply its old URL on focus');
  assert.equal(view.mapLoads.at(-1)[6],'freight');
  find(view.render(),node=>node.type==='ExampleDispatchGroups').props.onSelect('');
  view.render();await settle();
  assert.equal(guestScope.group,'');
  assert.deepEqual(view.mapLoads.map(load=>load[6]),['express','depot','freight','']);
 }finally{view.close();}
 const group='a1111100-0000-4000-8000-000000000011';
 const team=harness({mode:'private',business:true,initialFilters:{dispatchGroup:group},guestScope,guestGroup:'depot'});
 try{
  team.render();await settle();
  assert.equal(guestScope.group,'');
  assert.equal(map(team.render()).props.dispatchGroup,group);
  assert.equal(find(team.render(),node=>node.type==='ExampleDispatchGroups'),undefined);
 }finally{team.close();}
});

test('guest group changes clear stale vehicle and roster state, and never search outside the group',async()=>{
 const view=harness({mode:'private',session:null,showModeSwitch:true,initialFilters:{status:'EMPTY'}});
 const picker=()=>find(view.render(),node=>node.type==='ExampleDispatchGroups');
 const rows=()=>find(view.render(),node=>node.type==='DispatchVehicleRows');
 try{
  view.render();await settle();
  assert.equal(picker().props.value,'');
  const first=map(view.render());
  first.props.onSelect(first.props.items[0]);
  assert.ok(map(view.render()).props.selected);
  picker().props.onSelect('express');view.render();await settle();
  assert.equal(map(view.render()).props.selected,null,'also clear a van that belongs to both groups');
  assert.equal(view.mapLoads.at(-1)[6],'express');
  assert.deepEqual(view.mapLoads.at(-1)[5],{status:'EMPTY'});
  assert.equal(map(view.render()).props.dispatchGroup,undefined);
  find(view.render(),node=>node.props.accessibilityLabel==='Search vehicles').props.onPress();
  edit(view.render(),'@chosen');view.render();view.clock.advance(1000);
  assert.equal(rows().props.items.length,1);
  rows().props.remember(128);
  edit(view.render(),'outside');view.render();view.clock.advance(1000);
  assert.equal(rows(),undefined);assert.ok(text(view.render()).includes('No matching available vehicles.'));
  assert.equal(view.requests.length,0);
  picker().props.onSelect('depot');view.render();await settle();
  assert.equal(view.mapLoads.at(-1)[6],'depot');
  assert.equal(input(view.render()),undefined);
  find(view.render(),node=>node.props.accessibilityLabel==='Search vehicles').props.onPress();
  assert.equal(input(view.render()).props.value,'');assert.equal(rows().props.readOffset(),0);
  picker().props.onSelect('');view.render();await settle();
  assert.equal(view.mapLoads.at(-1)[6],'');
  assert.equal(picker().props.value,'');
 }finally{view.close();}
});

test('empty guest group recovers from a retained incompatible vehicle filter without leaving the group',async()=>{
 const initialFilters={vehicleCategory:'Pickup truck'},view=harness({mode:'private',session:null,showModeSwitch:true,initialFilters,emptyMap:true});
 const picker=()=>find(view.render(),node=>node.type==='ExampleDispatchGroups');
 const clear=()=>find(view.render(),node=>node.type==='Pressable'&&text(node).trim()==='Clear filters');
 try{
  view.render();await settle();
  assert.equal(clear(),undefined);
  picker().props.onSelect('express');view.render();await settle();
  assert.deepEqual(view.mapLoads.at(-1)[5],initialFilters);
  assert.equal(view.mapLoads.at(-1)[6],'express');
  find(view.render(),node=>node.props.accessibilityLabel==='Vehicle filters').props.onPress();
  const form=find(view.render(),node=>node.type==='DiscoveryFilters');
  assert.equal(form.props.exampleGroup,'express');
  assert.equal(form.props.initial.vehicleCategory,'Pickup truck');
  form.props.onClose();
  clear().props.onPress();view.render();await settle();
  assert.equal(clear(),undefined);
  assert.deepEqual(view.mapLoads.at(-1)[5],{});
  assert.equal(view.mapLoads.at(-1)[6],'express');
  assert.equal(picker().props.value,'express');
 }finally{view.close();}
});

test('group searches find the planned cities shown in the list and the translated vehicle type',async()=>{
 const id='a1111100-0000-4000-8000-000000000011';
 const view=harness({mode:'private',business:true,initialFilters:{dispatchGroup:id,routeScope:'PLANNED'},
  tripData:{matchedRoutes:['planned'],plannedLegs:[{routeId:'planned',points:[{label:'Batu'},{label:'Hawassa'}]}]},
  labels:{'Cargo van':'Vaanii fe’umsaa'}});
 const rows=term=>{edit(view.render(),term);return find(view.render(),node=>node.type==='DispatchVehicleRows');};
 try{
  view.render();await settle();
  find(view.render(),node=>node.props.accessibilityLabel==='Search vehicles').props.onPress();
  assert.equal(rows('Addis'),undefined,'a current route cannot substitute for the matched planned leg');
  assert.equal(rows('Hawassa').props.items.length,1);
  assert.equal(rows('vaanii').props.items.length,1);
  assert.equal(rows('cargo van').props.items.length,1);
  assert.equal(view.requests.length,0);
  assert.equal(view.mapLoads.length,1);
 }finally{view.close();}
});

test('real dispatch groups keep the assigned members and search inside the authorized list',async()=>{
 const id='a1111100-0000-4000-8000-000000000011';
 const view=harness({mode:'private',business:true,showModeSwitch:true,initialFilters:{dispatchGroup:id}});
 try{
  view.render();await settle();
  const tree=view.render();
  assert.equal(find(tree,node=>node.type==='ExampleDispatchGroups'),undefined);
  assert.equal(view.mapLoads[0][4].dispatchGroup,id);
  assert.equal(map(tree).props.dispatchGroup,id);
  find(tree,node=>node.props.accessibilityLabel==='Search vehicles').props.onPress();
  edit(view.render(),'Addis');view.render();view.clock.advance(1000);
  assert.equal(find(view.render(),node=>node.type==='DispatchVehicleRows').props.items[0].provider,'Chosen Company');
  assert.equal(view.requests.length,0);
  assert.equal(view.mapLoads.length,1);
 }finally{view.close();}
});

test('Android Back leaves a selected dispatch vehicle on its map before returning to another workspace',async()=>{
 const view=harness({width:390,mode:'private',session:null,showModeSwitch:true,initialFilters:{}});
 try{
  view.render();await settle();const tree=view.render();
  const signal=map(tree).props.items[0];
  map(tree).props.onSelect(signal);
  assert.equal(map(view.render()).props.selected?.id,signal.id);
  assert.equal(view.pressBack(),true);
  assert.equal(map(view.render()).props.selected,null);
  assert.equal(view.pressBack(),false);
  assert.equal(view.mapLoads.length,1);
 }finally{view.close();}
});

test('partner Dispatch closes the search, then the selected vehicle, then returns to its source',()=>{
 let returned=0;
 const view=harness({mode:'private',onPartnerBack:()=>{returned++;}});
 try{
  let tree=view.render();
  open(tree);tree=view.render();
  assert.equal(view.pressBack(),true);
  assert.equal(returned,0);
  tree=view.render();
  assert.equal(results(tree),undefined);
  assert.ok(map(tree).props.selected);
  assert.equal(view.pressBack(),true);
  assert.equal(returned,0);
  tree=view.render();
  assert.equal(map(tree).props.selected,null);
  assert.equal(view.pressBack(),true);
  assert.equal(returned,1);
  view.blur();
  view.render();
  assert.equal(view.pressBack(),false);
 }finally{view.close();}
});

for(const width of [320,1024])test(`native ${width}px search isolates only a covered map and restores its accessibility`,async()=>{
 const view=harness({width});try{
  let tree=view.render();await settle();tree=view.render();const items=map(tree).props.items;
  open(tree);tree=view.render();
  let surface=find(tree,node=>node.props.testID==='dispatch-map-surface');
  assert.equal(surface.props.accessibilityElementsHidden,width<690);
  assert.equal(surface.props['aria-hidden'],width<690||undefined);
  assert.equal(surface.props.importantForAccessibility,width<690?'no-hide-descendants':'auto');
  assert.equal(surface.props.pointerEvents,width<690?'none':'auto');
  assert.equal(map(tree).props.items,items,'the map and loaded rows survive the focused search');
  find(tree,node=>node.type==='ResultsDrawer').props.onClose();tree=view.render();
  surface=find(tree,node=>node.props.testID==='dispatch-map-surface');assert.equal(surface.props.accessibilityElementsHidden,false);assert.equal(surface.props.pointerEvents,'auto');
 }finally{view.close();}
});


test('a saved Dispatch login never falls through to the visitor map while reconnecting',async()=>{
 let retry=0;
 const savedAccount={error:'Connection timed out',restoreRetryable:true,reload:async()=>{retry++;}};
 const view=harness({mode:'private',session:null,savedAccount});
 try{
  const recovery=view.entry();
  assert.equal(recovery.type,'WorkspaceRecovery');
  await recovery.props.retry();assert.equal(retry,1);
  savedAccount.restoreRetryable=false;
  const rejected=view.entry();
  assert.equal(rejected.type,'Redirect');
  assert.equal(rejected.props.href,'/account?from=capacity');
  assert.equal(view.mapLoads.length,0);
  assert.equal(view.requests.length,0);
 }finally{view.close();}
});

test('signed-out Partners loads just its read-only roster and leaves an old visitor session unused',async()=>{
 const view=harness({mode:'partners',session:null,verified:true,showModeSwitch:true,initialFilters:{}});
 try{
  view.render();await settle();const tree=view.render();
  const roster=find(tree,node=>node.type==='DispatchPartners');
  assert.ok(roster);
  assert.equal(find(tree,node=>node.type==='CapacityMap'),undefined);
  assert.equal(view.mapLoads.length,0);assert.equal(view.requests.length,0);
  assert.equal(find(tree,node=>node.props.accessibilityLabel==='Manage partners').props.accessibilityState.selected,true);
  find(tree,node=>node.props.accessibilityLabel==='Dispatch workflow').props.onPress();
  assert.deepEqual(view.routerCalls,[{method:'replace',href:'/?view=private'}]);
 }finally{view.close();}
});

test('narrow signed-in dispatch labels keep room for saved lanes and store only its team group ID',async()=>{
 const view=harness({mode:'private',width:320,brokerId:'broker',business:true,showModeSwitch:true,
  initialFilters:{originLabel:'Bole',destinationLabel:'Kera',dispatchGroup:'a1111100-0000-4000-8000-000000000011',dispatchGroupName:'City group'}});
 try{
  view.render();await settle();const tree=view.render();
  for(const label of ['Search vehicles','Vehicle filters']){
   const trigger=find(tree,node=>node.props.accessibilityLabel===label);
   assert.equal(find(trigger,node=>node.type==='Text').props.numberOfLines,2);
   assert.equal(find(trigger,node=>node.type==='AppIcon'),undefined);
  }
  const lane=find(tree,node=>node.type==='SavedLanes');
  assert.equal(lane.props.filters.dispatchGroup,'a1111100-0000-4000-8000-000000000011');
  assert.equal(lane.props.filters.dispatchGroupName,undefined);
 }finally{view.close();}
});
