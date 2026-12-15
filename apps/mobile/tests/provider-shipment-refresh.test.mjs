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
function screen(){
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
 const hosts=Object.fromEntries(['View','Text','Modal','Pressable','SafeAreaView','Page','Copy','Card','Field','Button','ErrorText','LoadingSpinner','LoadingSkeleton','Title','AppLink','Choices','PrivateFile','FilePicker','ShipmentProofCamera','TrackingWorkspace','TrackingPartnerForm','TrackingShipmentLinks','TrackingActivityButton','TrackingDemoLabel','WorkspaceAction','WorkspaceFact','WorkspaceTaskHeader','WorkspaceTaskPane','TrackingDetailTask'].map(name=>[name,name]));
 const setFile=()=>{};
 const ports={React,...hooks,...hosts,ApiError,AppState,TRACKING_SESSION_REFRESH_INTERVAL_MS,trackingShipmentActiveStatus,useLocalSearchParams:()=>({id:'shipment'}),useAccount:()=>account,useLanguage:()=>({t:value=>value,locale:'en'}),useTrackingActivityOpen:()=>'',useFileSelection:()=>({file:null,setFile}),uploadBody:(body,file)=>({command:body,proof:file}),currentTrackingLocation:value=>value,foregroundTrackingDue:()=>false,trackingIssueRecovery:()=>null,trackingLocationResult:()=>'',statusLabel:value=>value,isDemoTrackingShipment:()=>false,demoTrackingLabel:()=>'',formatWeekdayDate:value=>value,formatDeviceDate:value=>value,locationAreaLabel:value=>value,TRACKING_JOURNEY:['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE'],privacyRadii:[5,10],palette:{},router:{canGoBack:()=>false,replace(){}},setInterval(fn,delay){const timer={fn,delay,cleared:false};timers.push(timer);return timer;},clearInterval(timer){timer.cleared=true;},useFocusEffect(fn){hooks.useEffect(()=>focused?fn():undefined,[focused,fn]);}};
 function compile(path){const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return exports;}
 Object.assign(ports,compile('../src/hooks/account-query.ts'));Object.assign(ports,compile('../src/hooks/foreground-refresh.ts'));const component=compile('../src/screens/shipment-detail.tsx').default;
 function resolve(tree,path='root'){if(Array.isArray(tree))return tree.map((child,i)=>resolve(child,`${path}/${i}`));if(!tree||typeof tree!=='object')return tree;if(typeof tree.type==='function'){const key=`${path}:${tree.type.name}:${tree.key||''}`;slots=stores.get(key)||[];stores.set(key,slots);cursor=0;return resolve(tree.type(tree.props),`${key}/content`);}return{...tree,props:{...tree.props,children:resolve(tree.props.children,`${path}/children`)}};}
 return{calls,port,timers,render(){const tree=resolve(React.createElement(component,{}));queued.splice(0).forEach(fn=>fn());return tree;},server(value){server={...server,...value};},focus(value){focused=value;},background(value){AppState.currentState=value?'background':'active';for(const fn of [...listeners])fn(AppState.currentState);},poll(){return timers.find(timer=>!timer.cleared&&timer.delay===TRACKING_SESSION_REFRESH_INTERVAL_MS);}};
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
