import {parseDriverTrackingSummary} from '../../../src/lib/driver-tracking-summary.ts';
import {TRACKING_REFRESH_INTERVAL_MS} from '../../../src/lib/tracking-refresh-policy.js';
import {customerLinkGuide} from '../../../src/lib/tracking-sessions/customer-links.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {statusLabel as mobileStatusLabel} from '../src/api/tracking.ts';
import {statusLabel as webStatusLabel} from '../../../src/lib/domain.js';
import {ApiError} from '../src/api/response.ts';
import {TRACKING_SESSION_REFRESH_INTERVAL_MS,trackingShipmentActiveStatus} from '../../../src/lib/tracking-refresh-policy.js';

// Actual screen + query + foreground lifecycle; substitute native hosts and HTTP.
// This is UI/read lifecycle evidence, not a provider or device-delivery claim.
const activeActor='11111111-1111-4111-8111-111111111111',activeVehicle='22222222-2222-4222-8222-222222222222';
function screen({home=false,from}={}){
 const stores=new Map(),setters=new WeakMap(),queued=[],timers=[],listeners=new Set(),calls=[];
 let slots=[],cursor=0,focused=true,server={id:'shipment',code:'LGT-LOCAL',status:'UNLOADING',mode:'STATUS_ONLY',canLocate:true,nextStatuses:[],route:[],events:[],deliveries:[],recipients:[],appeals:[]};
 const port={request:async()=>server},account={session:{user:{id:'assigned-driver'}},request:async(path,body)=>{calls.push({path,body});return port.request(path,body);}};
 const hooks={
  useState(initial){const index=cursor++,saved=slots;if(!(index in saved))saved[index]=typeof initial==='function'?initial():initial;let stable=setters.get(saved);if(!stable){stable=new Map();setters.set(saved,stable);}if(!stable.has(index))stable.set(index,value=>{saved[index]=typeof value==='function'?value(saved[index]):value;});return[saved[index],stable.get(index)];},
  useRef(initial){const index=cursor++;return slots[index]||(slots[index]={current:initial});},
  useCallback(callback,deps){const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i])))slots[index]={deps,callback};return slots[index].callback;},
  useEffect(fn,deps){const index=cursor++,saved=slots,old=saved[index];if(!old||!deps||deps.some((value,i)=>!Object.is(value,old.deps?.[i]))){saved[index]={deps};queued.push(()=>{old?.cleanup?.();saved[index].cleanup=fn();});}}
 };
 hooks.useLayoutEffect=hooks.useEffect;
 const React={createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const AppState={currentState:'active',addEventListener(_name,fn){listeners.add(fn);return{remove:()=>listeners.delete(fn)};}};
 const hosts=Object.fromEntries(['View','Text','Modal','Pressable','SafeAreaView','Page','Copy','Card','Field','Button','ErrorText','LoadingSpinner','LoadingSkeleton','Title','AppLink','Choices','PrivateFile','FilePicker','ShipmentProofCamera','TrackingWorkspace','TrackingPartnerForm','TrackingShipmentLinks','TrackingActivityButton','TrackingCustomerAccess','TrackingDemoLabel','WorkspaceAction','WorkspaceFact','WorkspaceTaskHeader','WorkspaceTaskPane','TrackingDetailTask'].map(name=>[name,name]));
 const setFile=()=>{};
 const ports={React,customerLinkGuide,...hooks,...hosts,ApiError,AppState,TRACKING_SESSION_REFRESH_INTERVAL_MS,trackingShipmentActiveStatus,useLocalSearchParams:()=>({id:'shipment'}),useAccount:()=>account,useLanguage:()=>({t:value=>value,locale:'en'}),useTrackingActivityOpen:()=>'',useFileSelection:()=>({file:null,setFile}),uploadBody:(body,file)=>({command:body,proof:file}),currentTrackingLocation:value=>value,foregroundTrackingDue:()=>false,trackingIssueRecovery:()=>null,trackingLocationResult:()=>'',statusLabel:value=>value,isDemoTrackingShipment:()=>false,demoTrackingLabel:()=>'',formatWeekdayDate:value=>value,formatDeviceDate:value=>value,locationAreaLabel:value=>value,TRACKING_JOURNEY:['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE'],privacyRadii:[5,10],palette:{},router:{canGoBack:()=>false,replace(){}},setInterval(fn,delay){const timer={fn,delay,cleared:false};timers.push(timer);return timer;},clearInterval(timer){timer.cleared=true;},useFocusEffect(fn){hooks.useEffect(()=>focused?fn():undefined,[focused,fn]);}};
 function compile(path){const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return exports;}
 const navigation=[],used=new Set(),scope={actorId:activeActor,vehicleId:activeVehicle};
 ports.useLocalSearchParams=()=>({id:'shipment',from});
 ports.router={canGoBack:()=>false,push:path=>navigation.push(path),replace:path=>navigation.push(path)};
 if(home){
  account.session.user.id=activeActor;
  Object.assign(ports,{parseDriverTrackingSummary,TRACKING_REFRESH_INTERVAL_MS,
   useMemo:fn=>fn(),statusLabel:mobileStatusLabel,StyleSheet:{create:styles=>styles},
   MapFilterSheet:'MapFilterSheet',ScrollView:'ScrollView',AppIcon:'AppIcon',RouteStops:'RouteStops',
   useLanguage:()=>({t:(label,values={})=>label.replace(/\{(\w+)\}/g,(_,key)=>String(values[key]))}),
  });
 }
 Object.assign(ports,compile('../src/hooks/account-query.ts'));Object.assign(ports,compile('../src/hooks/foreground-refresh.ts'));
 const component=home?compile('../src/components/driver-active-tracking.tsx').DriverActiveTracking:compile('../src/screens/shipment-detail.tsx').default;
 function resolve(tree,path='root'){if(Array.isArray(tree))return tree.map((child,i)=>resolve(child,`${path}/${i}`));if(!tree||typeof tree!=='object')return tree;if(typeof tree.type==='function'){const key=`${path}:${tree.type.name}:${tree.key||''}`;used.add(key);slots=stores.get(key)||[];stores.set(key,slots);cursor=0;return resolve(tree.type(tree.props),`${key}/content`);}return{...tree,props:{...tree.props,children:resolve(tree.props.children,`${path}/children`)}};}
 return{calls,port,timers,navigation,scope,render(){
  used.clear();
  const tree=resolve(React.createElement(component,scope));
  for(const [key,entries] of stores)if(!used.has(key)){
   for(const slot of entries)slot?.cleanup?.();
   stores.delete(key);
  }
  queued.splice(0).forEach(fn=>fn());return tree;
 },server(value){server={...server,...value};},focus(value){focused=value;},background(value){AppState.currentState=value?'background':'active';for(const fn of [...listeners])fn(AppState.currentState);},poll(){return timers.find(timer=>!timer.cleared&&timer.delay===(home?TRACKING_REFRESH_INTERVAL_MS:TRACKING_SESSION_REFRESH_INTERVAL_MS));}};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children),...nodes(tree.props?.providerControls),...nodes(tree.props?.overviewActions)];
const find=(tree,type,message)=>nodes(tree).find(node=>node.type===type&&(!message||node.props.message===message));
const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
async function ready(h){h.render();await settle();return h.render();}

test('an open provider shipment reads owner completion without a manual refresh and stops terminal polling',async()=>{
 const h=screen();let tree=await ready(h);assert.equal(find(tree,'TrackingWorkspace').props.status,'UNLOADING');assert.equal(h.calls.length,1);assert.ok(h.poll());
 h.server({status:'COMPLETED'});await h.poll().fn();await settle();tree=h.render();assert.equal(find(tree,'TrackingWorkspace').props.status,'COMPLETED');assert.equal(h.poll(),undefined);assert.equal(h.calls.length,2);assert.ok(h.calls.every(call=>call.body===undefined));
});
test('a drafted Tracking update pauses polling and returns to the same explicit draft before closing',async()=>{
 const h=screen();h.server({status:'IN_TRANSIT',nextStatuses:['UNLOADING','ISSUE']});let tree=await ready(h);find(tree,'Button','Tracking update').props.onPress();tree=h.render();assert.equal(h.poll(),undefined);
 find(tree,'Button','Report an issue').props.onPress();tree=h.render();find(tree,'Field').props.onChangeText('Keep this draft');tree=h.render();assert.equal(find(tree,'Field').props.value,'Keep this draft');assert.equal(h.calls.length,1);assert.equal(h.poll(),undefined);
 find(tree,'Modal').props.onRequestClose();tree=h.render();assert.equal(find(tree,'Modal'),undefined);assert.ok(h.poll());assert.equal(h.calls.length,1);
});
test('a related in-flight task pauses quiet reads until its own operation is finished',async()=>{
 const h=screen();let tree=await ready(h);const related=find(tree,'TrackingShipmentLinks');related.props.onBusyChange(true);tree=h.render();assert.equal(h.poll(),undefined);assert.equal(h.calls.length,1);related.props.onBusyChange(false);h.render();assert.ok(h.poll());
});
test('provider polling skips background, stops on blur, and does not overlap a slow read',async()=>{
 const h=screen();await ready(h);h.background(true);await h.poll().fn();await settle();assert.equal(h.calls.length,1);
 let finish;h.port.request=()=>new Promise(resolve=>{finish=resolve;});h.background(false);await settle();assert.equal(h.calls.length,2);await h.poll().fn();assert.equal(h.calls.length,2);finish({id:'shipment',code:'LGT-LOCAL',status:'UNLOADING',mode:'STATUS_ONLY',nextStatuses:[],route:[],events:[],deliveries:[],recipients:[],appeals:[]});await settle();h.render();h.focus(false);h.render();assert.equal(h.poll(),undefined);
});
test('quiet refresh retains a recoverable shipment but removes an authorization-denied record',async()=>{
 const h=screen();await ready(h);h.port.request=async()=>{throw new ApiError(503,'UNAVAILABLE','Try again.');};await h.poll().fn();await settle();let tree=h.render();assert.ok(find(tree,'TrackingWorkspace'));assert.ok(find(tree,'ErrorText').props.message);
 h.port.request=async()=>{throw new ApiError(403,'FORBIDDEN','Unavailable.');};await h.poll().fn();await settle();tree=h.render();assert.equal(find(tree,'TrackingWorkspace'),undefined);assert.ok(find(tree,'Button','Refresh shipment'));
});

test('idle Completion reads owner decisions without losing its focused task or appeal draft',async()=>{
 const h=screen();let tree=await ready(h);find(tree,'Button','Completion record').props.onPress();tree=h.render();find(tree,'Field','Explain the approval problem').props.onChangeText('Owner review still pending');tree=h.render();assert.ok(h.poll());
 await h.poll().fn();await settle();tree=h.render();assert.equal(find(tree,'Field','Explain the approval problem').props.value,'Owner review still pending');assert.ok(nodes(tree).some(node=>node.type==='TrackingDetailTask'&&node.props.title==='Completion record'&&node.props.active));
 h.server({status:'COMPLETED'});await h.poll().fn();await settle();tree=h.render();assert.equal(find(tree,'Title','Waiting for shipment owner approval'),undefined);assert.ok(nodes(tree).some(node=>node.type==='TrackingDetailTask'&&node.props.title==='Completion record'&&node.props.active));assert.equal(h.poll(),undefined);
});

test('ACKed Tracking status keeps its exact draft until confirmed readback and refresh never resubmits',async()=>{
 const h=screen();h.server({status:'IN_TRANSIT',nextStatuses:['ISSUE']});let tree=await ready(h);find(tree,'Button','Tracking update').props.onPress();tree=h.render();find(tree,'Button','Report an issue').props.onPress();tree=h.render();find(tree,'Field').props.onChangeText('Actual retained incident draft');tree=h.render();let posts=0,canRead=false;h.port.request=async(_path,body)=>{if(body){posts++;return{ok:true};}if(!canRead)throw new ApiError(503,'UNAVAILABLE','Try again.');return{id:'shipment',code:'LGT-LOCAL',status:'ISSUE',mode:'STATUS_ONLY',canLocate:true,nextStatuses:['IN_TRANSIT'],route:[],events:[],deliveries:[],recipients:[],appeals:[]};};
 nodes(tree).find(n=>n.type==='Button'&&String(n.props.label).startsWith('Save:')).props.onPress();await settle();tree=h.render();assert.ok(find(tree,'Modal'));assert.equal(find(tree,'Field').props.value,'Actual retained incident draft');assert.equal(posts,1);assert.equal(nodes(tree).find(n=>n.type==='Button'&&String(n.props.label).startsWith('Save:')).props.disabled,true);
 canRead=true;find(tree,'Button','Refresh shipment').props.onPress();await settle();tree=h.render();assert.equal(find(tree,'Modal'),undefined);assert.equal(find(tree,'TrackingWorkspace').props.status,'ISSUE');assert.equal(posts,1);
});

test('ACKed appeal retains its reason on failed readback, then refresh displays exact saved history once',async()=>{
 const h=screen();let tree=await ready(h);find(tree,'Button','Completion record').props.onPress();tree=h.render();find(tree,'Field','Explain the approval problem').props.onChangeText('Owner approval still missing');tree=h.render();let posts=0,canRead=false;h.port.request=async(_path,body)=>{if(body){posts++;return{ok:true};}if(!canRead)throw new ApiError(503,'UNAVAILABLE','Try again.');return{id:'shipment',code:'LGT-LOCAL',status:'UNLOADING',mode:'STATUS_ONLY',canLocate:true,nextStatuses:[],route:[],events:[],deliveries:[],recipients:[],appeals:[{id:'exact-appeal',reason:'Owner approval still missing',status:'OPEN'}]};};
 nodes(tree).find(n=>n.type==='Button'&&n.props.message==='Ask the team to review'&&typeof n.props.busy==='boolean').props.onPress();await settle();tree=h.render();assert.equal(find(tree,'Field','Explain the approval problem').props.value,'Owner approval still missing');assert.equal(nodes(tree).find(n=>n.type==='Button'&&n.props.message==='Ask the team to review'&&typeof n.props.busy==='boolean').props.disabled,true);assert.equal(posts,1);canRead=true;find(tree,'Button','Refresh shipment').props.onPress();await settle();tree=h.render();assert.equal(find(tree,'Field','Explain the approval problem'),undefined);assert.ok(nodes(tree).some(n=>n.type==='Copy'&&String(n.props.children).includes('Owner approval still missing')));assert.equal(posts,1);
});

test('uncertain Tracking status requires readback and explicit Resume without a second mutation',async()=>{
 for(const failure of ['network','malformed','408']){
  const h=screen();h.server({status:'IN_TRANSIT',nextStatuses:['ISSUE']});let tree=await ready(h);find(tree,'Button','Tracking update').props.onPress();tree=h.render();find(tree,'Button','Report an issue').props.onPress();tree=h.render();find(tree,'Field').props.onChangeText('Retain uncertain issue note');tree=h.render();const read=h.port.request;let posts=0,canRead=false;
  h.port.request=async(path,body)=>{if(body){posts++;if(failure==='network')throw Error('ACK lost');if(failure==='408')throw new ApiError(408,'TIMEOUT','Timed out');return{};}if(!canRead)throw new ApiError(503,'UNAVAILABLE','Try again');return read(path);};
  const save=nodes(tree).find(n=>n.type==='Button'&&String(n.props.label).startsWith('Save:'));save.props.onPress();await settle();tree=h.render();save.props.onPress();await settle();assert.equal(posts,1);assert.equal(find(tree,'Field').props.value,'Retain uncertain issue note');assert.equal(find(tree,'Button','Resume draft'),undefined);canRead=true;find(tree,'Button','Refresh shipment').props.onPress();await settle();tree=h.render();assert.equal(nodes(tree).find(n=>n.type==='Button'&&String(n.props.label).startsWith('Save:')).props.disabled,true);find(tree,'Button','Resume draft').props.onPress();tree=h.render();assert.equal(find(tree,'Field').props.value,'Retain uncertain issue note');assert.equal(nodes(tree).find(n=>n.type==='Button'&&String(n.props.label).startsWith('Save:')).props.disabled,false);assert.ok(!nodes(tree).some(n=>n.type==='Copy'&&n.props.children.includes('Status saved.')));
 }
});

test('authoritative denial during committed status readback removes the old record rather than retaining a saved editor',async()=>{
 const h=screen();h.server({status:'IN_TRANSIT',nextStatuses:['ISSUE']});let tree=await ready(h);find(tree,'Button','Tracking update').props.onPress();tree=h.render();find(tree,'Button','Report an issue').props.onPress();tree=h.render();find(tree,'Field').props.onChangeText('Must not leak after denial');tree=h.render();let posts=0;h.port.request=async(_path,body)=>{if(body){posts++;return{ok:true};}throw new ApiError(403,'FORBIDDEN','Unavailable');};nodes(tree).find(n=>n.type==='Button'&&String(n.props.label).startsWith('Save:')).props.onPress();await settle();tree=h.render();assert.equal(find(tree,'TrackingWorkspace'),undefined);assert.equal(find(tree,'Field'),undefined);assert.ok(find(tree,'Button','Refresh shipment'));assert.equal(posts,1);
});

test('a committed loading proof remains attached to its retained draft until the authoritative status read succeeds',async()=>{
 const h=screen();h.server({status:'TO_PICKUP',nextStatuses:['LOADING']});let tree=await ready(h);find(tree,'Button','Tracking update').props.onPress();tree=h.render();nodes(tree).find(n=>n.type==='Pressable'&&n.props.accessibilityRole==='radio').props.onPress();tree=h.render();const proof={id:'owned-camera-capture',file:{uri:'owned-camera-memory',name:'capture.jpg',type:'image/jpeg'}};find(tree,'ShipmentProofCamera').props.onChange(proof);tree=h.render();let posts=0,canRead=false;h.port.request=async(_path,body)=>{if(body){posts++;assert.equal(body.command.proofCaptureId,proof.id);assert.equal(body.proof,proof.file);return{ok:true};}if(!canRead)throw new ApiError(503,'UNAVAILABLE','Read failed');return{id:'shipment',code:'LGT-LOCAL',status:'LOADING',mode:'STATUS_ONLY',canLocate:true,nextStatuses:['IN_TRANSIT'],route:[],events:[],deliveries:[],recipients:[],appeals:[]};};nodes(tree).find(n=>n.type==='Button'&&String(n.props.label).startsWith('Save:')).props.onPress();await settle();tree=h.render();assert.equal(find(tree,'ShipmentProofCamera').props.proof,proof);assert.equal(find(tree,'ShipmentProofCamera').props.disabled,true);canRead=true;find(tree,'Button','Refresh shipment').props.onPress();await settle();tree=h.render();assert.equal(find(tree,'Modal'),undefined);assert.equal(find(tree,'TrackingWorkspace').props.status,'LOADING');assert.equal(posts,1);
});

test('native and web use the same in-transit label while retaining the four shipment step enums',()=>{
 for(const status of ['TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING'])assert.equal(mobileStatusLabel(status),webStatusLabel(status));
 assert.equal(mobileStatusLabel('IN_TRANSIT'),'En route');
});

function loads(count=1,page=1){
 const items=Array.from({length:count},(_,index)=>({
  id:'33333333-3333-4333-8333-'+String(index+1).padStart(12,'0'),code:'LGT-S'+(index+1),
  status:index===0?'IN_TRANSIT':'LOADING',origin:'Adama, Ethiopia',destination:'Mojo, Ethiopia',
  pickupDate:null,deliveryDate:'2020-05-01',updatedAt:'2020-05-01T12:00:00Z',
 })).slice((page-1)*5,page*5);
 return {actorId:activeActor,vehicleId:activeVehicle,activeCount:count,pageCount:Math.max(1,Math.ceil(count/5)),page,items};
}
const activeChip=tree=>nodes(tree).find(node=>node.props.testID==='driver-active-tracking');
const press= (tree,label)=>nodes(tree).find(node=>node.props.accessibilityLabel===label).props.onPress();
async function homeReady(h){
 h.render();h.render();await settle();return h.render();
}
test('driver Home opens an overdue active shipment directly, and back respects its origin',async()=>{
 const h=screen({home:true});
 h.port.request=async()=>loads();
 const tree=await homeReady(h);
 assert.equal(activeChip(tree).props.accessibilityLabel,'Open shipment · LGT-S1 · En route');
 assert.ok(h.poll());
 activeChip(tree).props.onPress();
 assert.deepEqual(h.navigation,[{pathname:'/shipment-detail',params:{id:loads().items[0].id,from:'driver-home'}}]);
 assert.deepEqual(h.calls,[{path:'/api/mobile/shipments/active?page=1',body:undefined}]);
 for(const [from,label,path] of [['driver-home','Home','/account?tab=capacity'],[undefined,'Tracking','/shipments'],['other','Tracking','/shipments']]){
  const detail=screen({from}),row=find(await ready(detail),'WorkspaceTaskHeader');
  assert.equal(row.props.backMessage,label);row.props.onBack();assert.deepEqual(detail.navigation,[path]);
 }
});
test('the Home sheet pages through every active shipment and reopens the right record',async()=>{
 const h=screen({home:true});h.port.request=async path=>loads(7,path.endsWith('2')?2:1);
 let tree=await homeReady(h);
 assert.equal(activeChip(tree).props.accessibilityLabel,'Active shipments · 7');
 activeChip(tree).props.onPress();tree=h.render();
 assert.ok(find(tree,'MapFilterSheet'));
 assert.equal(nodes(tree).filter(node=>node.type==='RouteStops').length,5);
 press(tree,'Next page');
 tree=h.render();assert.equal(find(tree,'RouteStops'),undefined);assert.ok(find(tree,'LoadingSkeleton'));
 await settle();tree=h.render();assert.equal(nodes(tree).filter(node=>node.type==='RouteStops').length,2);
 assert.equal(h.calls.at(-1).path,'/api/mobile/shipments/active?page=2');
 press(tree,'Previous page');h.render();await settle();tree=h.render();
 assert.equal(h.calls.at(-1).path,'/api/mobile/shipments/active?page=1');
 press(tree,'Open shipment · LGT-S4 · Loading · Adama, Ethiopia · Mojo, Ethiopia');
 assert.equal(h.navigation[0].params.id,loads(7).items[3].id);
});
test('active load loss, assignment changes, blur and request failures never expose stale records',async()=>{
 const h=screen({home:true});h.port.request=async()=>loads();
 assert.ok(activeChip(await homeReady(h)));
 h.background(true);assert.equal(h.render(),null);assert.equal(h.poll(),undefined);
 h.port.request=async()=>({...loads(0),vehicleId:null});h.background(false);
 assert.equal(await homeReady(h),null);assert.equal(h.poll(),undefined);
 h.focus(false);h.render();assert.equal(h.render(),null);
 h.port.request=async()=>loads();h.focus(true);assert.ok(activeChip(await homeReady(h)));
 h.port.request=async()=>{throw new ApiError(503,'UNAVAILABLE','No private details');};
 await h.poll().fn();await settle();let tree=h.render();
 assert.equal(activeChip(tree).props.accessibilityLabel,'Refresh shipments');
 h.port.request=async()=>loads();press(tree,'Refresh shipments');
 assert.equal(activeChip(h.render()).props.accessibilityLabel,'Refresh shipments','retry cannot display the previous response');
 await settle();
 assert.ok(activeChip(h.render()).props.accessibilityLabel.includes('LGT-S1'));
 h.scope.vehicleId='44444444-4444-4444-8444-444444444444';
 assert.equal(h.render(),null);await settle();tree=h.render();
 assert.equal(activeChip(tree).props.accessibilityLabel,'Refresh shipments');
 assert.deepEqual(h.navigation,[]);
});

test('a late active-shipment response cannot replace a new assigned vehicle',async()=>{
 const h=screen({home:true});
 let finish;
 h.port.request=()=>new Promise(resolve=>{finish=resolve;});
 assert.equal(await homeReady(h),null);
 const newer=loads();newer.items[0].code='LGT-REASSIGNED';
 newer.vehicleId='55555555-5555-4555-8555-555555555555';
 h.scope.vehicleId=newer.vehicleId;
 h.port.request=async()=>newer;
 assert.equal(h.render(),null);await settle();
 assert.equal(activeChip(h.render()).props.accessibilityLabel,'Open shipment · LGT-REASSIGNED · En route');
 finish(loads());await settle();
 assert.equal(activeChip(h.render()).props.accessibilityLabel,'Open shipment · LGT-REASSIGNED · En route');
});
test('last load completion dismisses the active list and a new load stays collapsed',async()=>{
 const h=screen({home:true});h.port.request=async()=>loads(2);
 activeChip(await homeReady(h)).props.onPress();
 assert.ok(find(h.render(),'MapFilterSheet'));
 h.port.request=async()=>loads(0);
 h.poll().fn();await settle();assert.equal(h.render(),null);
 assert.ok(h.poll(),'an authorized idle assignment can receive a new load');
 h.port.request=async()=>loads(2);
 h.poll().fn();await settle();
 const resumed=h.render();assert.ok(activeChip(resumed));assert.equal(find(resumed,'MapFilterSheet'),undefined);
});
