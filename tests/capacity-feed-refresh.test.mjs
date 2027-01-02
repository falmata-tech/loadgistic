import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {matchesProfileVehicle,profileVehicleNumber} from '../src/lib/vehicle-number.js';
import * as mapLoading from '../src/lib/capacity-map-loading.js';
import {initialCapacityQueryShape} from '../src/lib/capacity-filter-presentation.ts';
import {privatePhotoFilterAvailable} from '../src/lib/business-capacity/photo-filter.js';
import {fleetMapRefreshResult,projectFleetMap} from '../src/lib/fleet-map.js';
import {capacityRefreshResult,currentCapacitySelection,pauseCapacityRefreshResult} from '../apps/mobile/src/map/capacity-refresh.ts';
import {addTransporterToNetworkHref} from '../apps/mobile/src/navigation/network-return.ts';
import {parseSession} from '../apps/mobile/src/session/contract.ts';

const settle=async()=>{for(let index=0;index<20;index++)await Promise.resolve();};
const row=(id,vehicle='vehicle-a',percent=20)=>({id,vehicle_id:vehicle,vehicleId:vehicle,status:'PARTIAL',available_percent:percent,availablePercent:percent});
const page=(items,nextCursor=null)=>({items,hasMore:nextCursor!==null,nextCursor});

function clock(){
 let now=0,id=0;const timers=new Map();
 const schedule=(callback,delay,repeat=0)=>{const key=++id;timers.set(key,{callback,at:now+delay,repeat});return key;};
 return {timers,setTimeout:(fn,delay)=>schedule(fn,delay),clearTimeout:key=>timers.delete(key),
  setInterval:(fn,delay)=>schedule(fn,delay,delay),clearInterval:key=>timers.delete(key),
  advance(delta){const end=now+delta;for(;;){const next=[...timers].filter(([,timer])=>timer.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);if(next[1].repeat)timers.set(next[0],{...next[1],at:now+next[1].repeat});next[1].callback();}now=end;}
 };
}

function hooks(){
 const slots=[],effects=[];let cursor=0,dirty=false;
 const same=(a,b)=>a&&b&&a.length===b.length&&a.every((value,index)=>Object.is(value,b[index]));
 const memo=(factory,deps)=>{const index=cursor++;if(!slots[index]||!same(slots[index].deps,deps))slots[index]={deps,value:factory()};return slots[index].value;};
 const react={useState(initial){const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>{const next=typeof value==='function'?value(slots[index]):value;if(!Object.is(next,slots[index])){slots[index]=next;dirty=true;}}];},useRef(initial){const index=cursor++;return slots[index]||(slots[index]={current:initial});},useMemo:memo,useCallback:(fn,deps)=>memo(()=>fn,deps),useEffect(create,deps){const index=cursor++,old=slots[index];if(!old||!same(old.deps,deps)){slots[index]={deps,create,cleanup:old?.cleanup};effects.push(index);}}};
 return {react,render(fn,props){for(let pass=0;pass<15;pass++){dirty=false;cursor=0;const state=fn(props);while(effects.length){const effect=slots[effects.shift()];effect.cleanup?.();effect.cleanup=effect.create();}if(!dirty)return state;}throw Error('Unsettled feed hooks');},close(){for(const slot of slots)slot?.cleanup?.();}};
}

// Keep the actual component's hook/effect/request code unchanged, replacing only
// its unrelated JSX return with a test observation port. These are request and
// state-transition tests, not browser/native visual acceptance.
function componentPrefix(file,name,before,observation,ports){
 const parsed=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const original=parsed.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name.text===name);
 const end=original.body.statements.findIndex(node=>before(ts.createPrinter().printNode(ts.EmitHint.Unspecified,node,parsed)));
 assert.ok(end>0,'component test boundary must exist');
 const returned=ts.createSourceFile('observation.ts',`return ${observation};`,ts.ScriptTarget.Latest,true).statements[0];
 const updated=ts.factory.updateFunctionDeclaration(original,[ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],original.asteriskToken,original.name,original.typeParameters,original.parameters,original.type,ts.factory.updateBlock(original.body,[...original.body.statements.slice(0,end),returned]));
 const source=ts.createPrinter().printNode(ts.EmitHint.Unspecified,updated,parsed);
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};new Function(...Object.keys(ports),'exports',compiled)(...Object.values(ports),exports);
 return exports[name];
}

function transport(){
 const requests=[];let ignoreAbort=false;
 return {requests,setIgnoreAbort:value=>{ignoreAbort=value;},fetch:(url,{signal})=>new Promise((resolve,reject)=>{
  const request={url,signal,reply:(data,status=200)=>resolve({ok:status>=200&&status<300,status,json:async()=>data}),fail:reject};requests.push(request);
  if(!ignoreAbort)signal.addEventListener('abort',()=>reject(signal.reason instanceof Error?signal.reason:new Error('Aborted')),{once:true});
 })};
}

test('private fleet polling keeps a malformed read retryable and clears the selected fleet on auth failure',async()=>{
 for(const denial of [{status:401,data:{error:'Please sign in.'}},{status:200,data:{actorId:'different-owner',items:[]}}]){
  const runtime=hooks(),time=clock(),http=transport(),eventTarget={addEventListener(){},removeEventListener(){}};
  const actual=componentPrefix('src/components/fleet-dispatch-map.tsx','FleetDispatchMap',source=>source.startsWith('const visible'),
   '{items,selectedId,chooser,setChooser,error,denied,refresh}',{React:runtime.react,useTranslation:()=>({locale:'en'}),document:{visibilityState:'visible',...eventTarget},window:eventTarget,
     setTimeout:time.setTimeout,clearTimeout:time.clearTimeout,fleetMapRefreshResult,browserRequest:async(url,options)=>{
      const response=await http.fetch(url,options);return {response,data:await response.json()};
     }});
  const [item]=projectFleetMap({vehicles:[{id:'vehicle-1',make:'Isuzu',assigned_driver:{id:'driver-1',name:'Driver'}}]});
  const props={actorId:'owner',initial:[item],initialSelected:item.id,filters:{query:'',publication:'',space:''}};
  const render=()=>runtime.render(actual,props);
  try{
   let view=render();view.setChooser(true);view.refresh.current();
   http.requests[0].reply({actorId:'owner',items:[null]});await settle();view=render();
   assert.deepEqual(view.items,[item]);assert.equal(view.selectedId,item.id);assert.equal(view.chooser,true);
   assert.equal(view.error,true);assert.equal(view.denied,false);
   view.refresh.current();http.requests[1].reply(denial.data,denial.status);await settle();view=render();
   assert.deepEqual(view.items,[]);assert.equal(view.selectedId,'');assert.equal(view.chooser,false);
   assert.equal(view.error,true);assert.equal(view.denied,true);
  }finally{runtime.close();}
 }
});

function web({apiPath='/api/public/capacity',initialItems=[row('old')],loadError='',query={},profileMap=false,preview=false,profileDeparture=null}={}){
 const runtime=hooks(),time=clock(),http=transport(),listeners=new Set(),blocked=[];
 const document={visibilityState:'visible',addEventListener:(name,fn)=>{assert.equal(name,'visibilitychange');listeners.add(fn);},removeEventListener:(_name,fn)=>listeners.delete(fn)};
 const Component=componentPrefix('src/components/public-capacity-feed.tsx','CapacityFeedState',source=>source.startsWith('function useMyLocation'),
  '{items,selectedId,loading,error,loadWindow,explore,selectTruck,routeScope,photoFilter,photoFilterAvailable,changeRouteScope}',
  {matchesProfileVehicle,profileVehicleNumber,useDispatchReadings:rows=>rows,React:runtime.react,useTranslation:()=>({t:message=>message}),window:{...time,addEventListener(){},removeEventListener(){}},document,fetch:http.fetch,...mapLoading,useBlockedProviders:()=>({blocked}),filterPresentation:{nearbyDistance:{defaultKm:50}},initialCapacityQueryShape,privatePhotoFilterAvailable,returnedFromProfile:origin=>origin==='capacity'?profileDeparture:null,requestAnimationFrame:fn=>fn()});
 let props={apiPath,profileMap,preview,initial:{items:initialItems,loadError},query,search:{searchTerm:'',submittedSearch:null,drawerOpen:false,setDrawerOpen(){},pause(){}},onReset(){}};
 return {time,http,render(next){props={...props,...next};return runtime.render(Component,props);},visibility(value){document.visibilityState=value;for(const listener of listeners)listener();},close:()=>runtime.close()};
}

test('switching the web capacity filter to upcoming clears the current trip photo and keeps it cleared on return',()=>{
 const h=web({query:{routeScope:'CURRENT',photoPresent:'true',photoMaxAgeHours:'24'}});
 try{
  let state=h.render();
  assert.equal(state.photoFilterAvailable,true);assert.equal(state.photoFilter,'24');
  state.changeRouteScope('PLANNED');state=h.render();
  assert.equal(state.routeScope,'PLANNED');assert.equal(state.photoFilterAvailable,false);assert.equal(state.photoFilter,'');
  state.changeRouteScope('CURRENT');state=h.render();
  assert.equal(state.photoFilterAvailable,true);assert.equal(state.photoFilter,'');
 }finally{h.close();}
});

for(const apiPath of ['/api/public/capacity','/api/business-workspaces/team/capacity']){
 test('zoom restarts the polling interval without duplicating the viewport read on '+apiPath,async()=>{
  const h=web({apiPath});
  try{
   const state=h.render();
   h.time.advance(14000);
   state.explore([1,2,3,4]);
   h.http.requests[0].reply(page([row('a')],'next'));await settle();
   h.http.requests[1].reply(page([row('b','vehicle-b')]));await settle();
   h.time.advance(1000);
   assert.equal(h.http.requests.length,2);
   state.explore([1,2,3,4]);
   h.time.advance(14000);
   assert.equal(h.http.requests.length,3);
   assert.equal(new URL(h.http.requests[2].url,'https://local.test').searchParams.get('viewport'),'1.0000,2.0000,3.0000,4.0000');
  }finally{h.close();}
 });
}

test('web polls every15s without aborting long cursor loads and preserves filters/viewport',async()=>{
 const h=web({query:{status:'PARTIAL'}});try{
  let state=h.render();state.explore([1,2,3,4]);assert.equal(h.http.requests.length,1);
  h.time.advance(15000);await settle();assert.equal(h.http.requests.length,1);assert.equal(h.http.requests[0].signal.aborted,false);
  h.http.requests[0].reply(page([row('a')],'next'));await settle();assert.equal(h.http.requests.length,2);
  h.time.advance(15000);await settle();assert.equal(h.http.requests.length,2,'page progress resets its30s deadline; timer cannot starve page2');
  h.http.requests[1].reply(page([row('b','vehicle-b')]));await settle();state=h.render();assert.deepEqual(state.items.map(item=>item.id),['a','b']);
  h.time.advance(15000);assert.equal(h.http.requests.length,3);
  const params=new URL(h.http.requests[2].url,'https://local.test').searchParams;
  assert.equal(params.get('status'),'PARTIAL');assert.equal(params.get('viewport'),'1.0000,2.0000,3.0000,4.0000');assert.equal(params.has('cursor'),false);
 }finally{h.close();}
});

test('returning from a private profile respects a revoked map grant',async()=>{
 const h=web({apiPath:'/api/account-capacity',initialItems:[],profileDeparture:{recordId:'old',vehicleId:'vehicle-a'}});
 try{
  const state=h.render();assert.equal(state.selectedId,'old');assert.deepEqual(state.items,[]);
  state.loadWindow();h.http.requests[0].reply({},403);await settle();
  const denied=h.render();assert.equal(denied.selectedId,null);assert.deepEqual(denied.items,[]);
 }finally{h.close();}
});

test('a delayed map never polls the whole network before its first viewport',()=>{
 for(const apiPath of ['/api/public/capacity','/api/business-workspaces/workspace/capacity']){
  const h=web({apiPath});
  try{
   const state=h.render();
   h.time.advance(30000);h.visibility('hidden');h.visibility('visible');
   assert.equal(h.http.requests.length,0);
   state.explore([1,2,3,4]);
   assert.equal(h.http.requests.length,1);
   assert.equal(new URL(h.http.requests[0].url,'https://local.test').searchParams.get('viewport'),'1.0000,2.0000,3.0000,4.0000');
  }finally{h.close();}
 }
});

test('web pauses hidden reads, aborts the old window and refreshes once on return',async()=>{
 const h=web();try{h.render().explore([1,2,3,4]);assert.equal(h.http.requests.length,1);h.visibility('hidden');assert.equal(h.http.requests[0].signal.aborted,true);await settle();h.time.advance(45000);assert.equal(h.http.requests.length,1);h.visibility('visible');assert.equal(h.http.requests.length,2);h.visibility('visible');assert.equal(h.http.requests.length,2);}finally{h.close();}
});

test('web retains the selected private vehicle while its exclusive badge waits for a fresh read',async()=>{
 const initial={...row('old'),exclusive_to_workspace:true,dedicated_until:'2030-01-01T00:00:00Z'};
 const h=web({apiPath:'/api/business-workspaces/workspace/capacity',initialItems:[initial]});
 try{
  let state=h.render();state.selectTruck('old');state=h.render();
  assert.equal(state.items[0].exclusive_to_workspace,true);
  h.visibility('hidden');state=h.render();
  assert.equal(state.selectedId,'old');
  assert.equal(state.items[0].exclusive_to_workspace,false);
  assert.equal(state.items[0].dedicated_until,undefined);
  h.visibility('visible');h.http.requests[0].reply(page([initial]));await settle();
  state=h.render();assert.equal(state.items[0].exclusive_to_workspace,true);
  state.loadWindow();h.http.requests[1].reply({},503);await settle();state=h.render();
  assert.equal(state.selectedId,'old');
  assert.equal(state.items[0].exclusive_to_workspace,false);
 }finally{h.close();}
});

test('web hung page expires after30s and a subsequent poll recovers',async()=>{
 const h=web();try{h.render().explore([1,2,3,4]);h.time.advance(30000);await settle();let state=h.render();assert.equal(h.http.requests.length,1);assert.equal(h.http.requests[0].signal.aborted,true);assert.ok(state.error);h.time.advance(15000);assert.equal(h.http.requests.length,2);h.http.requests[1].reply(page([row('fresh')]));await settle();state=h.render();assert.deepEqual(state.items.map(item=>item.id),['fresh']);assert.equal(state.error,'');}finally{h.close();}
});

for(const path of ['/api/account-capacity','/api/business-workspaces/owned/capacity','/api/shared-capacity','/api/admin/capacity-network'])for(const status of [401,403,404])test(`web ${path} denial${status} clears private cache/selection`,async()=>{
 const h=web({apiPath:path});try{let state=h.render();state.selectTruck('old');state=h.render();state.loadWindow();h.http.requests[0].reply({},status);await settle();state=h.render();assert.deepEqual(state.items,[]);assert.equal(state.selectedId,null);}finally{h.close();}
});

test('private200 omission revalidates one selected truck without viewport, then removes a revoked row',async()=>{
 const h=web({apiPath:'/api/account-capacity',query:{status:'PARTIAL'}});try{
  let state=h.render();state.selectTruck('old');h.render().explore([1,2,3,4]);h.http.requests[0].reply(page([row('other','vehicle-b')]));await settle();assert.equal(h.http.requests.length,2);
  const params=new URL(h.http.requests[1].url,'https://local.test').searchParams;assert.equal(params.get('truck'),'old');assert.equal(params.get('status'),'PARTIAL');assert.equal(params.has('viewport'),false);assert.equal(params.has('cursor'),false);
  h.time.advance(9000);assert.equal(h.http.requests.length,2,'the exact check remains part of the same in-flight window');
  h.http.requests[1].reply(page([]));
  await settle();state=h.render();assert.equal(state.selectedId,null);assert.deepEqual(state.items.map(item=>item.id),['other']);
 }finally{h.close();}
});

test('private selected read preserves an authorized outside-viewport popup and fresh values',async()=>{
 const h=web({apiPath:'/api/account-capacity'});try{let state=h.render();state.selectTruck('old');h.render().explore([1,2,3,4]);h.http.requests[0].reply(page([]));await settle();h.http.requests[1].reply(page([row('old','vehicle-a',80)]));await settle();state=h.render();assert.equal(state.selectedId,'old');assert.equal(state.items[0].available_percent,80);assert.equal(h.http.requests.length,2);}finally{h.close();}
});

test('an exact linked read may replace the publication only for the same selected vehicle',async()=>{
 for(const apiPath of ['/api/public/capacity','/api/account-capacity']){
  const h=web({apiPath,query:{truck:'old'}});try{
   h.render().loadWindow();h.http.requests[0].reply(page([]));await settle();
   h.http.requests[1].reply(page([row('new','vehicle-a',60)]));await settle();
   const state=h.render();assert.equal(state.selectedId,'new');assert.deepEqual(state.items.map(item=>[item.id,item.available_percent]),[['new',60]]);
  }finally{h.close();}
 }
});

test('a stable map vehicle number selects only its matching publication on initial and retried reads',async()=>{
 const number='LG-VEH-F0102',target={...row('latest'),platform_number:number};
 const other={...row('other'),platform_number:'LG-VEH-F0103'};
 for(const returned of [target,other]){
  const query={vehicle:number,routeScope:'CURRENT'},apiPath='/api/business-workspaces/workspace/capacity';
  const initially=web({apiPath,query,initialItems:[returned]});
  try{assert.equal(initially.render().selectedId,returned===target?'latest':null);}finally{initially.close();}
  const retry=web({apiPath,query,initialItems:[],loadError:'Unavailable'});
  try{
   retry.render().loadWindow();const requested=new URL(retry.http.requests[0].url,'http://localhost');
   assert.equal(requested.searchParams.get('vehicle'),number);assert.equal(requested.searchParams.get('routeScope'),'CURRENT');
   retry.http.requests[0].reply(page([returned]));await settle();
   assert.equal(retry.render().selectedId,returned===target?'latest':null);
  }finally{retry.close();}
 }
});

test('a web deep link selects its sole authorized current publication on initial load',()=>{
 const h=web({query:{truck:'old'},initialItems:[row('current')]});try{assert.equal(h.render().selectedId,'current');}finally{h.close();}
});

test('an unavailable linked truck opens after its first completed, authorized exact response',async()=>{
 for(const apiPath of ['/api/public/capacity','/api/account-capacity']){
  const h=web({apiPath,query:{truck:'old'},initialItems:[],loadError:'Temporarily unavailable'});
  try{
   assert.equal(h.render().selectedId,null);h.render().loadWindow();h.http.requests[0].reply({},503);await settle();
   assert.equal(h.render().selectedId,null);h.render().loadWindow();assert.equal(new URL(h.http.requests[1].url,'http://local').searchParams.get('truck'),'old');
   h.http.requests[1].reply(page([row('current','vehicle-a')]));await settle();
   assert.equal(h.render().selectedId,'current');h.render().selectTruck(null);h.render().loadWindow();h.http.requests[2].reply(page([row('current')]));await settle();
   assert.equal(h.render().selectedId,null);
  }finally{h.close();}
 }
});
test('profile retry opens only the requested transporter, canonical vehicle and eligible audience',async()=>{
 const query={provider:'selected-provider',vehicle:'LG-VEH-F0102'};
 const candidate={...row('latest'),provider_handle:query.provider,platform_number:'LG-VEH-F0102',account_is_demo:true};
 for(const [returned,preview,expected] of [[candidate,true,'latest'],[{...candidate,platform_number:'LG-TRK-F0102'},false,'latest'],
   [{...candidate,provider_handle:'other'},false,null],[{...candidate,platform_number:'LG-VEH-F0103'},true,null],[{...candidate,account_is_demo:false},true,null]]){
  const h=web({apiPath:preview?'/api/public/capacity':'/api/business-workspaces/workspace/capacity',profileMap:true,preview,query,initialItems:[],loadError:'Unavailable'});
  try{
   assert.equal(h.render().selectedId,null);
   const requested=new URL(h.http.requests[0].url,'http://local');assert.equal(requested.searchParams.get('provider'),query.provider);assert.equal(requested.searchParams.get('vehicle'),query.vehicle);
   h.http.requests[0].reply(page([returned]));await settle();const state=h.render();
   assert.equal(state.selectedId,expected);assert.deepEqual(state.items.map(r=>r.id),expected?[expected]:[]);
  }finally{h.close();}
 }
});

test('a denied, absent, ambiguous or dismissed failed deep link cannot select a later public or private row',async()=>{
 for(const outcome of ['denied','absent','ambiguous','dismissed']){
  const h=web({apiPath:'/api/account-capacity',query:{truck:'old'},initialItems:[],loadError:'Unavailable'});
  try{
   h.render().loadWindow();if(outcome==='dismissed')h.render().selectTruck(null);
   if(outcome==='denied')h.http.requests[0].reply({},403);
   else h.http.requests[0].reply(page(outcome==='absent'?[]:outcome==='ambiguous'?[row('first'),row('second')]:[row('one')]));
   await settle();assert.equal(h.render().selectedId,null);
   h.render().loadWindow();h.http.requests[1].reply(page([row('current')]));await settle();assert.equal(h.render().selectedId,null);
  }finally{h.close();}
 }
});

test('private exact checks fail closed on timeout, malformed pages and another truck',async()=>{
 for(const result of [null,{items:'invalid',hasMore:false},page([row('unrelated','foreign')]),page([row('old','foreign')]),page([row('old')],'next')]){
  const h=web({apiPath:'/api/account-capacity'});try{let state=h.render();state.selectTruck('old');h.render().loadWindow();h.http.requests[0].reply(page([row('other','vehicle-b')]));await settle();assert.equal(h.http.requests.length,2);if(result===null)h.time.advance(10000);else h.http.requests[1].reply(result);await settle();state=h.render();assert.equal(state.selectedId,null);assert.deepEqual(state.items.map(item=>item.id),['other']);assert.ok(state.error);assert.equal(h.http.requests.length,2);}finally{h.close();}
 }
});

test('completed pages without an absent selection need no extra authorization query',async()=>{
 for(const selected of [null,'old'])for(const apiPath of ['/api/public/capacity','/api/account-capacity']){
  const h=web({apiPath});try{let state=h.render();if(selected)state.selectTruck(selected);h.render().loadWindow();h.http.requests[0].reply(page([row('old','vehicle-a',80)]));await settle();state=h.render();assert.equal(h.http.requests.length,1);assert.equal(state.loading,false);assert.equal(state.items[0].available_percent,80);}finally{h.close();}
 }
});

test('public200 omission removes a no-longer-available selected signal; transient failure retains its dated snapshot',async()=>{
 for(const missing of [true,false]){const h=web();try{let state=h.render();state.selectTruck('old');h.render().loadWindow();h.http.requests[0].reply(page([]));await settle();if(missing)h.http.requests[1].reply(page([]));else h.http.requests[1].reply({},503);await settle();state=h.render();assert.equal(state.selectedId,missing?null:'old');assert.equal(state.items.length,missing?0:1);assert.equal(Boolean(state.error),!missing);}finally{h.close();}}
});

test('web selected publication follows the authorized replacement vehicle signal without duplicate marker or lookup',async()=>{
 for(const apiPath of ['/api/public/capacity','/api/account-capacity']){const h=web({apiPath});try{let state=h.render();state.selectTruck('old');h.render().loadWindow();h.http.requests[0].reply(page([row('new','vehicle-a',80)]));await settle();state=h.render();assert.equal(state.selectedId,'new');assert.deepEqual(state.items.map(item=>[item.id,item.available_percent]),[['new',80]]);assert.equal(h.http.requests.length,1);}finally{h.close();}}
});

test('an old private403 cannot erase a new scope and deliberate selection supersedes its pending exact read',async()=>{
 const h=web({apiPath:'/api/account-capacity',initialItems:[row('old'),row('chosen','vehicle-b')]});try{
  h.http.setIgnoreAbort(true);let state=h.render();state.selectTruck('old');h.render().loadWindow();h.http.requests[0].reply(page([]));await settle();assert.equal(h.http.requests.length,2);
  h.render().selectTruck('chosen');assert.equal(h.http.requests[1].signal.aborted,true);assert.equal(h.http.requests.length,3);
  h.http.requests[2].reply(page([row('chosen','vehicle-b',80)]));await settle();h.http.requests[1].reply({},403);await settle();state=h.render();assert.equal(state.selectedId,'chosen');assert.deepEqual(state.items.map(item=>item.id),['chosen']);
 }finally{h.close();}
});

test('old audience responses cannot clear or restore a newer authorized feed',async()=>{
 const h=web({apiPath:'/api/business-workspaces/old/capacity'});try{h.http.setIgnoreAbort(true);h.render().loadWindow();const old=h.http.requests[0];h.render({apiPath:'/api/business-workspaces/new/capacity'}).loadWindow();const current=h.http.requests[1];assert.equal(old.signal.aborted,true);current.reply(page([row('new-scope')]));await settle();old.reply({},403);await settle();const state=h.render();assert.deepEqual(state.items.map(item=>item.id),['new-scope']);assert.equal(state.error,'');}finally{h.close();}
});

const nativeAccount=parseSession({accessToken:'synthetic.access',refreshToken:'synthetic.refresh',expiresAt:1800000000000,state:'ACTIVE',access:{granted:true,status:'FREE_ACCESS'},user:{id:'16000000-0000-4000-8000-000000000001',name:'Synthetic provider',email:'synthetic@example.test',role:'TRANSPORTER',platformRole:'TRANSPORTER',providerWorkspaceAvailable:true,businessWorkspaceEligible:true,businessWorkspaces:[],businessInvitations:[],selectedBusinessWorkspace:null,providerAccountName:'Synthetic provider',organizationName:null,businessName:null,operatingModel:'FLEET_TRANSPORTER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:false,currentDriverId:null,currentDrivenVehicleId:null}});
function native({session=null,legacyCapacityGrant=false}={}){
 let exampleGroup='';
 const runtime=hooks(),time=clock(),http=transport(),appListeners=new Set();let focus=true;
 const AppState={currentState:'active',addEventListener:(_name,fn)=>{appListeners.add(fn);return{remove:()=>appListeners.delete(fn)};}};
 const useFocusEffect=callback=>runtime.react.useEffect(()=>focus?callback():undefined,[callback,focus]);
 const hookSource=readFileSync('apps/mobile/src/hooks/foreground-refresh.ts','utf8').replace(/^import[^\n]+\n/gm,'');
 const hookExports={},hookCode=ts.transpileModule(hookSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('useCallback','useFocusEffect','AppState','setInterval','clearInterval','exports',hookCode)(runtime.react.useCallback,useFocusEffect,AppState,time.setInterval,time.clearInterval,hookExports);
 class ApiError extends Error{constructor(status){super('Request failed');this.status=status;}}
 const loader=(signal,onPage)=>mapLoading.loadCapacityMapWindow({signal,onPage:items=>onPage(items),requestPage:async cursor=>{const response=await http.fetch(`https://local.test/capacity?cursor=${cursor||''}`,{signal});if(!response.ok)throw new ApiError(response.status);return response.json();}});
 const visitor={ready:true,snapshot:{foreground:true,capacity:legacyCapacityGrant?{startedAt:1}:null},controller:{}},blocked=[];
 const ports={...runtime.react,Platform:{OS:"android"},useFocusEffect,useWindowDimensions:()=>({width:390,height:844,scale:1,fontScale:1}),useLanguage:()=>({t:value=>value}),useAccount:()=>({session}),useVisitor:()=>visitor,useBlockedProviders:()=>({blocked}),
  addTransporterToNetworkHref,useForegroundRefresh:hookExports.useForegroundRefresh,emptySignals:[],capacityRefreshResult,currentCapacitySelection,pauseCapacityRefreshResult,
  useDispatchPermission:()=>({allowed:false,loading:false,unavailable:false,reload(){}}),
  useGuestDispatchGroup:enabled=>[enabled?exampleGroup:'',value=>{exampleGroup=value;}],
  useTransporterSearch:()=>({input:'',cancel(){},clear(){},state:null}),transporterSearchQuery:()=>null,
  BackHandler:{addEventListener:()=>({remove(){}})},loadCapacity:(_origin,_query,signal,onPage)=>loader(signal,onPage),loadSharedCapacity:(_query,signal,onPage)=>loader(signal,onPage),
  loadBusinessCapacity:(_workspace,signal,onPage)=>loader(signal,onPage),loadAccountCapacity:(signal,onPage)=>loader(signal,onPage),apiOrigin:'https://local.test',fetch(){},ApiError,setTimeout:time.setTimeout,clearTimeout:time.clearTimeout};
 const Component=componentPrefix('apps/mobile/src/screens/capacity.tsx','Capacity',source=>source.startsWith('const resetResults'),'{items,selected,selection,selectMapSignal,refreshCapacity,loading,error,setFilters,chooseGroup}',ports);
 let props={initialQuery:'',initialMode:'open',initialFilters:{}};
 return {time,http,render(next){props={...props,...next};return runtime.render(Component,props);},focus(value){focus=value;},app(value){AppState.currentState=value;for(const listener of appListeners)listener(value);},close:()=>runtime.close()};
}

test('switching native dispatch groups starts one fresh read and replaces the previous refresh timer',async()=>{
 const h=native();
 try{
  let state=h.render({initialMode:'private',showModeSwitch:true});
  h.http.requests[0].reply(page([row('original')]));
  await settle();state=h.render();state.selectMapSignal(state.items[0]);state=h.render();
  h.time.advance(14950);
  state.chooseGroup('express');state=h.render();
  assert.equal(state.selected,null);
  assert.equal(h.http.requests.length,2);
  h.http.requests[1].reply(page([row('courier')]));
  await settle();state=h.render();
  assert.deepEqual(state.items.map(item=>item.id),['courier']);
  h.time.advance(14999);await settle();h.render();
  assert.equal(h.http.requests.length,2,'the old group cannot refresh this map');
  h.time.advance(1);await settle();h.render();
  assert.equal(h.http.requests.length,3);
 }finally{h.close();}
});

test('native15s foreground refresh waits for complete cursor work and follows new publication identity',async()=>{
 const h=native();try{let state=h.render();assert.equal(h.http.requests.length,1);h.time.advance(15000);await settle();h.render();assert.equal(h.http.requests.length,1);h.http.requests[0].reply(page([row('old')],'next'));await settle();h.time.advance(15000);h.render();assert.equal(h.http.requests.length,2);h.http.requests[1].reply(page([]));await settle();state=h.render();state.selectMapSignal(state.items[0]);state=h.render();h.time.advance(15000);h.render();assert.equal(h.http.requests.length,3);h.http.requests[2].reply(page([row('new','vehicle-a',80)]));await settle();state=h.render();assert.deepEqual(state.items.map(item=>item.id),['new']);assert.equal(state.selected.id,'new');assert.equal(state.selected.availablePercent,80);assert.equal(state.selection.signal.id,'new');}finally{h.close();}
});

test('native deep links retain the authorized replacement vehicle across later publications',async()=>{
 const h=native();try{
  h.render({initialFilters:{truck:'old'}});h.http.requests[0].reply(page([row('replacement','vehicle-a',60)]));await settle();
  let state=h.render();assert.equal(state.selected.id,'replacement');
  h.time.advance(15000);h.render();h.http.requests[1].reply(page([row('latest','vehicle-a',30)]));await settle();
  state=h.render();assert.equal(state.selected.id,'latest');assert.equal(state.selected.availablePercent,30);
 }finally{h.close();}
});

test('native background/blur pauses requests; resume reads once and privacy denial cannot retain a popup',async()=>{
 const h=native({session:nativeAccount});try{let state=h.render({initialMode:'private',account:{scopeKey:nativeAccount.user.id,request:async()=>{}}});assert.equal(h.http.requests.length,1);h.http.requests[0].reply(page([row('old')]));await settle();state=h.render();state.selectMapSignal(state.items[0]);h.render();h.app('background');h.time.advance(45000);h.render();assert.equal(h.http.requests.length,1);h.app('active');h.render();assert.equal(h.http.requests.length,2);h.app('active');h.render();assert.equal(h.http.requests.length,2);h.http.requests[1].reply({},403);await settle();state=h.render();assert.deepEqual(state.items,[]);assert.equal(state.selected,null);h.focus(false);h.render();h.time.advance(45000);h.render();assert.equal(h.http.requests.length,2);h.focus(true);h.render();assert.equal(h.http.requests.length,3);}finally{h.close();}
});

test('native keeps the selected private vehicle when its exclusive badge needs revalidation',async()=>{
 const session={...nativeAccount,user:{...nativeAccount.user,role:'CUSTOMER'}};
 const context={workspaceId:'workspace',scopeKey:session.user.id+':workspace',request(){}};
 const signal={...row('old'),exclusiveToWorkspace:true,dedicatedUntil:'2030-01-01T00:00:00Z'};
 const h=native({session});
 try{
  h.render({initialMode:'private',business:context});
  h.http.requests[0].reply(page([signal]));await settle();
  let state=h.render();state.selectMapSignal(state.items[0]);state=h.render();
  assert.equal(state.selected.exclusiveToWorkspace,true);
  h.app('background');state=h.render();
  assert.equal(state.selected.id,'old');assert.equal(state.selected.exclusiveToWorkspace,undefined);
  assert.equal(state.selected.dedicatedUntil,undefined);
  h.app('active');h.render();h.http.requests[1].reply(page([signal]));await settle();
  assert.equal(h.render().selected.exclusiveToWorkspace,true);
  h.time.advance(15000);h.render();h.http.requests[2].reply({},503);await settle();
  state=h.render();assert.equal(state.selected.id,'old');assert.equal(state.selected.exclusiveToWorkspace,undefined);
 }finally{h.close();}
});

test('native background cancels a cursor chain before further pages and a200 private omission clears selection',async()=>{
 const h=native({session:nativeAccount});try{let state=h.render({initialMode:'private',account:{scopeKey:nativeAccount.user.id,request:async()=>{}}});assert.equal(h.http.requests.length,1);const old=h.http.requests[0];h.app('background');assert.equal(old.signal.aborted,true);old.reply(page([row('late')],'next'));await settle();h.time.advance(45000);h.render();assert.equal(h.http.requests.length,1);h.app('active');h.render();assert.equal(h.http.requests.length,2);h.http.requests[1].reply(page([row('old')]));await settle();state=h.render();state.selectMapSignal(state.items[0]);h.render();h.time.advance(15000);h.render();h.http.requests[2].reply(page([]));await settle();state=h.render();assert.equal(state.selected,null);assert.deepEqual(state.items,[]);}finally{h.close();}
});

test('signed-out native Private mode cannot fetch from a stale account context or old visitor grant',async()=>{
 const h=native({legacyCapacityGrant:true});try{let state=h.render({initialMode:'private',account:{scopeKey:nativeAccount.user.id,request:async()=>{}}});assert.deepEqual(state.items,[]);assert.equal(state.selected,null);assert.equal(h.http.requests.length,0);h.time.advance(45000);h.app('background');h.app('active');h.focus(false);h.render();h.focus(true);state=h.render();await settle();assert.equal(h.http.requests.length,0);assert.deepEqual(state.items,[]);assert.equal(state.selected,null);}finally{h.close();}
});

test('native timed-out read recovers on a later tick and stale failed scope cannot erase new results',async()=>{
 const h=native();try{h.render();h.time.advance(30000);await settle();let state=h.render();assert.equal(state.loading,false);assert.ok(state.error);h.time.advance(15000);h.render();assert.equal(h.http.requests.length,2);h.http.setIgnoreAbort(true);state=h.render();state.setFilters({status:'EMPTY'});h.render();assert.equal(h.http.requests[1].signal.aborted,true);assert.equal(h.http.requests.length,3);h.http.requests[2].reply(page([row('current')]));await settle();h.http.requests[1].reply({},403);await settle();state=h.render();assert.deepEqual(state.items.map(item=>item.id),['current']);assert.equal(state.error,'');}finally{h.close();}
});
