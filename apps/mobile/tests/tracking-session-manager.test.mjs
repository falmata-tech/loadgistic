import {randomUUID} from 'node:crypto';
import {dispatchOperation,dispatchOperationLabels} from '../../../src/lib/business-workspaces/dispatch-groups.ts';
import {routeStopError,stopInput} from '../src/api/tracking-stop-draft.ts';
import * as nextDeliveryHelpers from '../../../src/lib/tracking-sessions/next-delivery.ts';
import * as customerLinks from '../../../src/lib/tracking-sessions/customer-links.ts';
import {formatDeviceDate} from '../src/localization/device-date.ts';
import {trackingLocationCopy} from '../src/localization/location-copy.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as contracts from '../../../src/lib/tracking-sessions/contracts.ts';
import {trackingLinkToken} from '../../../src/lib/tracking-sessions/client.ts';
import {capacityTripSummary} from '../../../src/lib/capacity-trip-summary.js';
import * as agreementDraft from '../../../src/lib/tracking-sessions/agreement-draft.ts';
import * as refreshPolicy from '../../../src/lib/tracking-refresh-policy.js';
import * as sessionStatus from '../../../src/lib/tracking-sessions/status.ts';
import {ApiError} from '../src/api/response.ts';
import {trackingNextStatuses} from '../../../src/lib/tracking-progress.js';
const id='16000000-0000-4000-8000-000000000001',shipmentId='16000000-0000-4000-8000-000000000002',linkId='16000000-0000-4000-8000-000000000003';
const view=()=>({id,reference:'Saved load',state:'CONNECTED',revision:0,workspaceId:null,shipmentId,route:[{placeRef:'A',label:'A',coordinate:[38,9]},{placeRef:'B',label:'B',coordinate:[39,10]}],cargoSummary:'Saved cargo',pickupDate:'',deliveryDate:'',capabilities:{canIssueLink:true,canRevokeLink:true,canAcceptProvider:false,canReview:true,canManageTeam:false},links:[],tracking:{shipmentId,code:'Reference',status:'IN_TRANSIT',updatedAt:'2027-01-15T08:00:00Z',trackingMode:'STATUS_ONLY',location:null,events:[]}});
const issue={link:{id:linkId,url:`https://loadgistic.com/track/${'a'.repeat(43)}`,code:'ABCD-EF23',expiresAt:new Date(Date.now()+7*86400000).toISOString(),allowLocation:false}},reply=data=>({ok:true,data});
const savedLink={id:linkId,createdAt:new Date().toISOString(),expiresAt:issue.link.expiresAt,revokedAt:null,allowLocation:false};
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
function screen(){
 let cursor=0,slots=[],queued=[],props={sessionId:id},linkIssued=false;
 const replaced=[],calls=[],timers=[],listeners=new Set(),port={request:async(path,body)=>{
  if(body){linkIssued=true;return reply(issue);}
  return reply({...view(),links:linkIssued?[savedLink]:[]});
 }};
 const account={session:{user:{id:'local-user'}},request:async(path,body,options)=>{calls.push({path,body,options});return port.request(path,body,options);}};
 const hooks={useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>slots[index]=typeof value==='function'?value(slots[index]):value];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useCallback:(callback,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i])))slots[index]={deps,callback};return slots[index].callback;},useEffect:(fn,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i]))){slots[index]={deps};queued.push(()=>{old?.cleanup?.();slots[index].cleanup=fn();});}}};
 hooks.useLayoutEffect=hooks.useEffect;
 hooks.useMemo=(compute,deps)=>{
  const index=cursor++,previous=slots[index];
  if(!previous||deps.some((value,i)=>!Object.is(value,previous.deps[i])))slots[index]={deps,value:compute()};
  return slots[index].value;
 };
 const React={...hooks,createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}})},AppState={currentState:'active',addEventListener:(_,fn)=>{listeners.add(fn);return {remove:()=>listeners.delete(fn)};}};
 const hosts=Object.fromEntries(['TrackingAgreementDetails','TrackingAgreementFields','TrackingContinuityStatus','TrackingRequests','PartialLoadWarning','Text','View','Button','Card','Copy','ErrorText','Field','LoadingSpinner','LoadingSkeleton','Title','Choices','PrivateFile','TrackingMap','Switch','TrackingTeamAccess','PlacePicker','DatePicker','AppLink','WorkspaceTabs','WorkspaceTaskPane','WorkspaceTaskHeader','WorkspaceFact','WorkspaceAction','PrivateTrackingStops','CityStops','TrackingStopField','TrackingDetailTask','ScrollView','TrackingActivityButton','TrackingCustomerAccess','ConfirmationButton'].map(name=>[name,name]));
 const t=(text,values={})=>text.replace(/\{(\w+)\}/g,(_,key)=>String(values[key]));
 hosts.DispatchVehicleShipments='DispatchVehicleShipments';
 const ports={...nextDeliveryHelpers,capacityTripSummary,dispatchOperation,dispatchOperationLabels,MapFilterSheet:'MapFilterSheet',React,randomUUID,routeStopError,stopInput,...customerLinks,trackingNextStatuses,router:{canGoBack:()=>false,replace:entry=>replaced.push(entry)},useTrackingActivityOpen:()=>{},formatDeviceDate,trackingLocationCopy,...hooks,...hosts,...contracts,...agreementDraft,...refreshPolicy,...sessionStatus,AppState,Share:{share:async()=>{}},trackingLinkToken,ApiError,palette:{ink:'#123'},emptyPlace:()=>({placeRef:'',label:''}),__DEV__:false,statusLabel:value=>value,useAccount:()=>account,useLanguage:()=>({t,locale:'en'}),useFocusEffect:fn=>hooks.useEffect(fn,[fn]),trackingData:(raw,schema)=>{assert.equal(raw.ok,true);return schema.parse(raw.data);},setInterval:(fn,delay)=>{const timer={fn,delay,cleared:false};timers.push(timer);return timer;},clearInterval:timer=>{timer.cleared=true;}};
 const compile=(path)=>{const input=readFileSync(new URL(path,import.meta.url),'utf8'),parsed=ts.createSourceFile(path,input,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return exports;};
 Object.assign(ports,compile('../src/hooks/account-query.ts'));Object.assign(ports,compile('../src/hooks/foreground-refresh.ts'));const component=compile('../src/components/tracking-session-manager.tsx');
 let control;
 return {calls,port,timers,account,replaced,
  renderDraft(input){
   cursor=0;
   const tree=component.CreateTrackingSession(input);
   queued.splice(0).forEach(fn=>fn());
   return tree;
  },
  control(input){control??=compile('../src/components/tracking-customer-access.tsx').TrackingCustomerAccess;cursor=0;const tree=control(input);queued.splice(0).forEach(fn=>fn());return tree;},render(next=props){props=next;cursor=0;const wrapper=component.TrackingSessionManager(props),tree=wrapper.type(wrapper.props);queued.splice(0).forEach(fn=>fn());return tree;},renderLinks(input){cursor=0;return component.TrackingShipmentLinks(input);},background(){AppState.currentState='background';for(const listener of listeners)listener('background');},unmount(){for(const slot of slots)slot?.cleanup?.();}};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...(['WorkspaceTaskPane','TrackingDetailTask'].includes(tree.type)&&!tree.props.active?[]:nodes(tree.props?.children))];
const find=(tree,type,message)=>nodes(tree).find(node=>node.type===type&&(!message||node.props.message===message));
const hasTranslatedCopy=(tree,text)=>nodes(tree).some(node=>node.type==='Copy'&&node.props.children.includes(text));
const secret=tree=>nodes(tree).some(node=>node.type==='Text'&&node.props.children.includes(issue.link.code));
async function ready(h){h.render();await settle();return h.render();}
function openPane(h,tree,pane){
 for(let i=0;i<3;i++){const current=nodes(tree).find(node=>node.type==='TrackingDetailTask'&&node.props.active);if(!current)break;current.props.onBack();tree=h.render();}
 if(pane==='progress')return tree;
 if(pane==='sharing'){find(tree,'Button','Customer links').props.onPress();return h.render();}
 const direct=find(tree,'Button','Review your transporter');if(direct){direct.props.onPress();return h.render();}
 find(tree,'Button','Shipment details').props.onPress();tree=h.render();find(tree,'WorkspaceAction','Review').props.onPress();return h.render();
}
test('a team approval gate preserves existing links and only sends the selected owner to documents',async()=>{
 for(const team of [id,null]){
  const h=screen(),data=view();data.workspaceId=team;
  h.account.session.user.selectedBusinessWorkspace={id,permissions:{owner:true}};
  data.capabilities.canIssueLink=false;data.capabilities.teamLinkVerificationRequired=true;
  data.links=[savedLink];h.port.request=async()=>reply(data);
  const overview=await ready(h);
  const message=team?customerLinks.customerLinkGuide.team:customerLinks.customerLinkGuide.partner;
  assert.equal(hasTranslatedCopy(overview,message),false);
  const links=openPane(h,overview,'sharing');
  assert.ok(hasTranslatedCopy(links,message));
  assert.equal(find(links,'Button','Create customer link'),undefined);
  assert.ok(find(links,'Button','Revoke link'));
  assert.equal(Boolean(find(links,'Button','Business documents')),Boolean(team));
  h.account.session.user.selectedBusinessWorkspace.permissions.owner=false;
  assert.equal(find(h.render(),'Button','Business documents'),undefined);
  assert.match(h.calls[0].path,/teamLinks=1/);
  h.unmount();
 }
});
test('newly lapsed approval reloads the shipment without issuing twice',async()=>{
 const h=screen(),data=view();data.workspaceId=id;
 h.port.request=async()=>reply(data);
 const tree=openPane(h,await ready(h),'sharing');
 data.capabilities.canIssueLink=false;data.capabilities.teamLinkVerificationRequired=true;
 h.port.request=async(_,body)=>{
  if(body)throw new ApiError(403,'TRACKING_TEAM_VERIFICATION_REQUIRED','Approval required');
  return reply(data);
 };
 find(tree,'Button','Create customer link').props.onPress();await settle();
 const updated=h.render();
 assert.ok(hasTranslatedCopy(updated,customerLinks.customerLinkGuide.team));
 assert.equal(find(updated,'Button','Create customer link'),undefined);
 assert.equal(h.calls.filter(call=>call.body).length,1);
 h.unmount();
});
test('the selected route shows the vehicle timetable without promising those dates for this shipment',()=>{
 const h=screen();
 try{
  const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',extraStops:false,
   timetable:{current:false,starts:'2027-01-02T04:00Z',ends:'2027-01-02T13:00Z'}};
  const draft=h.renderDraft({workspaceId:id,trip});
  assert.match(JSON.stringify(draft),/Planned route/);
  for(const label of ['Expected pickup','Expected delivery']){
   assert.equal(find(draft,'DatePicker',label).props.value,'');
  }
 }finally{h.unmount();}
});

test('uncertain Dispatch creation offers saved Tracking without cancelling back to the map',async()=>{
 const h=screen(),actions=[];
 const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',extraStops:false,
  pickup:{label:'Holeta',placeRef:'a'},delivery:{label:'Adama',placeRef:'b'}};
 const render=()=>h.renderDraft({workspaceId:id,trip,onCancel:()=>actions.push('back'),onCheckSaved:()=>actions.push('saved')});
 try{
  const draft=render();
  find(draft,'Button','Cancel').props.onPress();
  find(draft,'Field','Cargo').props.onChangeText('Pallets');
  find(draft,'DatePicker','Expected delivery').props.onChange('2027-01-15');
  h.port.request=async()=>{throw new ApiError(0,'REQUEST_TIMEOUT','Offline');};
  find(render(),'Button','Continue to request').props.onPress();await settle();
  const uncertain=render();
  assert.equal('dispatchOperation' in h.calls.find(call=>call.body).body,false);
  assert.equal(find(uncertain,'Button','Continue to request'),undefined);
  assert.ok(find(uncertain,'Button','Retry this shipment'));
  find(uncertain,'Button','Check saved Tracking').props.onPress();
  assert.deepEqual(actions,['back','saved']);
  assert.equal(h.calls.filter(call=>call.body).length,1);
 }finally{h.unmount();}
});
test('Dispatch prepares a shipment request and leaves ordinary Tracking creation independent',()=>{
 const h=screen(),notice='Tracking starts when the transporter accepts your request.';
 const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',extraStops:false};
 const dispatch=h.renderDraft({workspaceId:id,trip});
 assert.ok(find(dispatch,'Title','Assign shipment'));
 const panel=find(dispatch,'DispatchVehicleShipments');
 assert.equal(panel.props.workspaceId,id);
 assert.equal(panel.props.vehicleId,trip.vehicleId);
 assert.ok(find(dispatch,'Copy',notice));
 assert.ok(find(dispatch,'Button','Continue to request'));
 assert.equal(find(dispatch,'Button','Assign shipment'),undefined);
 const ordinary=h.renderDraft({workspaceId:id});
 assert.equal(find(ordinary,'DispatchVehicleShipments'),undefined);
 assert.ok(find(ordinary,'Title','Create Tracking session'));
 assert.ok(find(ordinary,'Button','Create Tracking session'));
 assert.equal(find(ordinary,'Copy',notice),undefined);
 assert.equal(h.calls.some(call=>call.body),false);
 h.unmount();
});

test('legacy shipment Tracking retries a failed exact binding without opening another shipment or workspace',async()=>{
 const h=screen(),workspaceId='16000000-0000-4000-8000-000000000004';
 const props={shipmentId,workspaceId};
 const pending=deferred();h.port.request=()=>pending.promise;
 const initial=find(h.renderLinks(props),'Button','Customer links');
 initial.props.onPress();initial.props.onPress();
 assert.equal(h.calls.length,1);
 pending.reject(new ApiError(503,'UNAVAILABLE','Try again.'));await settle();
 let tree=h.renderLinks(props);
 assert.equal(find(tree,'ErrorText').props.message,'Could not open Tracking.');
 const retry=()=>find(tree,'Button','Try again').props.onPress();
 h.port.request=async()=>reply({...view(),workspaceId,shipmentId:linkId});retry();await settle();
 tree=h.renderLinks(props);assert.ok(find(tree,'Button','Try again'));
 h.port.request=async()=>reply(view());retry();await settle();
 tree=h.renderLinks(props);assert.ok(find(tree,'Button','Try again'));
 h.port.request=async()=>reply({...view(),workspaceId});retry();await settle();
 tree=h.renderLinks(props);
 assert.equal(tree.type.name,'TrackingSessionManager');
 assert.equal(tree.props.sessionId,id);
 assert.ok(h.calls.every(call=>call.path==='/api/tracking/sessions/from-shipment'&&call.body.shipmentId===shipmentId&&call.body.workspaceId===workspaceId));
});
test('native detail starts with overview and presents links and review in focused tasks',async()=>{
 const h=screen();let tree=await ready(h);
 assert.ok(find(tree,'TrackingMap'));
 assert.equal(find(tree,'Button','Create customer link'),undefined);
 assert.equal(find(tree,'Button','Publish review'),undefined);
 tree=openPane(h,tree,'sharing');
 assert.ok(find(tree,'Button','Create customer link'));
 assert.equal(find(tree,'TrackingMap'),undefined);
 assert.equal(find(tree,'Button','Publish review'),undefined);
 tree=openPane(h,tree,'review');
 assert.ok(find(tree,'Button','Publish review'));
 assert.equal(find(tree,'Button','Create customer link'),undefined);
 h.unmount();
});
test('native pending requests use the saved invitation state on return, without a duplicate next step',async()=>{
 const h=screen(),pending={...view(),shipmentId:null,tracking:null,state:'PENDING_PROVIDER',capabilities:{...view().capabilities,canManageRequest:true}};
 h.port.request=async()=>reply(pending);
 let tree=await ready(h);
 for(const [status,label] of [['NOT_REQUESTED','Not assigned to a vehicle'],['REQUESTED','Request sent'],['WITHDRAWN','Withdrawn']]){
  find(tree,'Button','Tracking requests').props.onPress();tree=h.render();
  find(tree,'TrackingRequests').props.onRequestStatusChange({sessionId:id,revision:pending.revision,status});
  tree=openPane(h,tree,'progress');
  assert.ok(nodes(tree).some(node=>node.type==='Text'&&node.props.children.includes(label)));
  assert.equal(hasTranslatedCopy(tree,'Next'),false);
 }
 h.unmount();
});

test('native in-transit shipments still show unloading as the next step',async()=>{
 const h=screen(),tree=await ready(h);
 assert.ok(nodes(tree).some(node=>node.type==='Copy'&&node.props.children.includes('Next')&&node.props.children.includes('UNLOADING')));
 h.unmount();
});

test('native expired, cancelled and completed sessions never prompt another shipment step',async()=>{
 for(const [data,label] of [
  [{...view(),state:'PENDING_PROVIDER',requestExpired:true,tracking:null,shipmentId:null},'This tracking request has expired.'],
  [{...view(),state:'CANCELLED',tracking:null,shipmentId:null},'Tracking cancelled'],
  [{...view(),tracking:{...view().tracking,status:'COMPLETED'}},'Completed']
 ]){
  const h=screen();h.port.request=async()=>reply(data);
  const tree=await ready(h);
  assert.ok(nodes(tree).some(node=>node.type==='Text'&&node.props.children.includes(label)));
  assert.equal(hasTranslatedCopy(tree,'Next'),false);
  assert.equal(find(tree,'Button','Tracking requests'),undefined);
  h.unmount();
 }
});

test('Continue to request opens the intended vehicle only for a matching team with request access',async()=>{
 for(const [workspaceId,canManageRequest] of [[id,true],[id,false],[linkId,true]]){
  const h=screen();
  h.port.request=async()=>reply({...view(),workspaceId,shipmentId:null,tracking:null,state:'PENDING_PROVIDER',capabilities:{...view().capabilities,canManageRequest}});
  h.render({sessionId:id,workspaceId:id,initialVehicleId:shipmentId,initialVehicleSearch:'LG-VEH-F0102'});await settle();
  const tree=h.render(),request=find(tree,'TrackingRequests');
  assert.equal(!!request,workspaceId===id&&canManageRequest);
  if(request){
   assert.equal(request.props.initialVehicleId,shipmentId);
   assert.equal(request.props.initialQuery,'LG-VEH-F0102');
   find(tree,'TrackingDetailTask').props.onBack();
   assert.ok(find(h.render(),'Button','Tracking requests'));
  }
  assert.equal(h.calls.some(call=>call.body),false);
  h.unmount();
 }
});
test('native provider request authority stays independent from customer link issuance',async()=>{
 const h=screen();
 h.port.request=async()=>reply({...view(),shipmentId:null,tracking:null,state:'PENDING_PROVIDER',capabilities:{...view().capabilities,canIssueLink:false,canRevokeLink:false,canManageRequest:true,canReview:false}});
 let tree=await ready(h);
 assert.equal(find(tree,'TrackingRequests'),undefined);
 find(tree,'Button','Tracking requests').props.onPress();tree=h.render();const requests=find(tree,'TrackingRequests');assert.ok(requests);
 requests.props.onBusyChange(true);tree=h.render();let requestTask=nodes(tree).find(node=>node.type==='TrackingDetailTask'&&node.props.active);assert.equal(requestTask.props.disabled,true);requestTask.props.onBack();tree=h.render();assert.ok(find(tree,'TrackingRequests'));
 requests.props.onBusyChange(false);tree=h.render();requestTask=nodes(tree).find(node=>node.type==='TrackingDetailTask'&&node.props.active);assert.equal(requestTask.props.disabled,false);requestTask.props.onBack();tree=h.render();find(tree,'Button','Shipment details').props.onPress();tree=h.render();
 assert.ok(find(tree,'TrackingActivityButton'));
 assert.equal(find(tree,'Button','Create customer link'),undefined);
 assert.equal(h.calls.filter(call=>call.body).length,0);
 h.unmount();
});
test('native provider agreement excludes link controls even while an older server reports legacy sharing rights',async()=>{
 const h=screen(),data={...view(),links:[savedLink],continuityTerms:{accepted:null,proposed:null,canPropose:true,canDecide:false}};
 h.port.request=async()=>reply(data);
 const props={sessionId:id,sharingOnly:true,agreementOnly:true};
 h.render(props);await settle();const tree=h.render(props);
 assert.ok(find(tree,'TrackingAgreementDetails'));
 assert.equal(find(tree,'Button','Create customer link'),undefined);
 assert.equal(find(tree,'Button','Revoke link'),undefined);
 assert.equal(find(tree,'TrackingActivityButton'),undefined);
 assert.equal(h.calls.filter(call=>call.body).length,0);
 h.unmount();
});
test('native held/failed readback preserves map, drafts and once-shown credentials, then clears on authoritative denial',async()=>{
 const h=screen();let tree=openPane(h,await ready(h),'review');
 find(tree,'Field','Comment (optional)').props.onChangeText('Unsaved draft');
 tree=openPane(h,tree,'sharing');
 const held=deferred();h.port.request=async(path,body)=>body?reply(issue):held.promise;
 find(tree,'Button','Create customer link').props.onPress();await settle();tree=h.render();
 assert.ok(secret(tree));
 held.reject(new ApiError(503,'UNAVAILABLE','Please try again.'));await settle();tree=h.render();
 assert.ok(secret(tree));assert.equal(find(tree,'Button','Create customer link').props.disabled,true);
 tree=openPane(h,tree,'progress');assert.ok(find(tree,'TrackingMap'));
 tree=openPane(h,tree,'review');assert.equal(find(tree,'Field','Comment (optional)').props.value,'Unsaved draft');
 tree=openPane(h,tree,'sharing');
 h.port.request=async()=>reply({...view(),links:[savedLink]});find(tree,'Button','Refresh Tracking').props.onPress();
 await settle();tree=h.render();assert.ok(secret(tree));assert.equal(find(tree,'Button','Create customer link').props.disabled,false);assert.equal(h.calls.filter(call=>call.body).length,1);
 h.port.request=async()=>{throw new ApiError(410,'EXPIRED','Unavailable');};find(tree,'Button','Refresh Tracking').props.onPress();await settle();tree=h.render();
 assert.equal(find(tree,'TrackingMap'),undefined);assert.equal(secret(tree),false);h.unmount();
});
test('native per-load refresh keeps credentials and draft, and backgrounding clears the displayed secret',async()=>{
 const h=screen();let tree=openPane(h,await ready(h),'review');
 find(tree,'Field','Comment (optional)').props.onChangeText('Draft');
 tree=openPane(h,tree,'sharing');find(tree,'Button','Create customer link').props.onPress();await settle();tree=h.render();assert.ok(secret(tree));
 const timer=h.timers.find(timer=>!timer.cleared);assert.equal(timer.delay,20000);const before=h.calls.length;
 await timer.fn();await settle();tree=h.render();assert.equal(h.calls.length,before+1);assert.ok(secret(tree));assert.equal(h.calls.filter(call=>call.body).length,1);
 tree=openPane(h,tree,'review');assert.equal(find(tree,'Field','Comment (optional)').props.value,'Draft');
 tree=openPane(h,tree,'sharing');h.background();tree=h.render();assert.equal(secret(tree),false);h.unmount();
});
test('native refresh hides the code and Share when revocation is confirmed',async()=>{
 const h=screen();let tree=openPane(h,await ready(h),'sharing');
 find(tree,'Button','Create customer link').props.onPress();await settle();tree=h.render();
 assert.ok(secret(tree));
 assert.equal(find(tree,'Copy','Tracking ID'),undefined);
 assert.ok(find(tree,'Copy','Tracking link'));
 assert.ok(find(tree,'Copy','Tracking code'));
 assert.deepEqual(find(tree,'TrackingCustomerAccess').props.target,{sessionId:id});
 h.port.request=async()=>reply({...view(),links:[{...savedLink,revokedAt:'2027-01-16T08:00:00Z'}]});
 await h.timers.find(timer=>!timer.cleared).fn();await settle();h.render();tree=h.render();
 assert.equal(secret(tree),false);assert.equal(find(tree,'Button','Share link and code'),undefined);
 tree=openPane(h,tree,'progress');assert.ok(find(tree,'TrackingMap'));h.unmount();
});
test('native review uses current capability and exact normal body, then displays the saved review',async()=>{
 const h=screen();let tree=openPane(h,await ready(h),'review');assert.equal(find(tree,'TrackingTeamAccess'),undefined);
 find(tree,'Field','Comment (optional)').props.onChangeText(' Helpful ');
 find(tree,'Switch').props.onValueChange(true);tree=h.render();
 assert.equal(find(tree,'Button','Publish review').props.disabled,true);
 const rating=find(tree,'Choices');assert.equal(rating.props.compact,true);rating.props.onChange('5');tree=h.render();let saved=view();
 h.port.request=async(path,body)=>{if(body){assert.equal(path,`/api/tracking/sessions/${id}/review`);assert.deepEqual(body,{rating:5,note:'Helpful',termsAccepted:true});saved={...saved,capabilities:{...saved.capabilities,canReview:false},tracking:{...saved.tracking,review:{rating:5,note:'Helpful'}}};return reply({});}return reply(saved);};
 find(tree,'Button','Publish review').props.onPress();await settle();tree=h.render();
 assert.ok(find(tree,'Title','Your review'));assert.equal(find(tree,'Button','Publish review'),undefined);h.unmount();
});

test('the signed-in Tracking manager shows place, shipment radius, GPS source and freshness only with location sharing',async()=>{
 const h=screen(),data=view(),reported={coordinate:[38,9],radiusKm:5,label:'Bahir Dar, Ethiopia',source:'GPS',updatedAt:'2027-01-15T08:00:00Z'};
 data.tracking={...data.tracking,trackingMode:'LOCATION_AND_STATUS',location:reported};h.port.request=async()=>reply(data);
 let tree=await ready(h);
 assert.equal(find(tree,'TrackingMap').props.location.radius,5);
 const copy=()=>nodes(tree).filter(node=>node.type==='Text'||node.type==='Copy').map(node=>String(node.props.children));
 assert.ok(copy().includes('Around Bahir Dar, Ethiopia · Within 5 km of the map pin'));
 assert.ok(copy().some(text=>text.startsWith('Approximate location · GPS device · Location updated ')));
 data.tracking={...data.tracking,trackingMode:'STATUS_ONLY',location:null};
 find(tree,'Button','Refresh Tracking').props.onPress();await settle();tree=h.render();
 assert.equal(find(tree,'TrackingMap').props.location,null);
 assert.ok(!copy().some(text=>/Bahir Dar|5 km of the map pin|GPS device/.test(text)));
 h.unmount();
});

test('focused links keep their draft and prevent task Back only while the actual write is pending',async()=>{
 const h=screen(),busy=[];let tree=await ready(h);tree=h.render({sessionId:id,onBusyChange:value=>busy.push(value)});
 tree=openPane(h,tree,'sharing');find(tree,'Choices').props.onChange('14');tree=h.render();
 const pending=deferred();h.port.request=async(_path,body)=>body?pending.promise:reply({...view(),links:[savedLink]});
 find(tree,'Button','Create customer link').props.onPress();tree=h.render();
 let task=nodes(tree).find(node=>node.type==='TrackingDetailTask'&&node.props.active);assert.equal(task.props.disabled,true);task.props.onBack();tree=h.render();assert.ok(find(tree,'Button','Create customer link'));assert.deepEqual(busy,[true]);
 pending.reject(new ApiError(503,'UNAVAILABLE','Please try again.'));await settle();tree=h.render();
 task=nodes(tree).find(node=>node.type==='TrackingDetailTask'&&node.props.active);assert.equal(task.props.disabled,false);task.props.onBack();tree=h.render();assert.ok(find(tree,'TrackingMap'));
 tree=openPane(h,tree,'sharing');assert.equal(find(tree,'Choices').props.value,'14');assert.equal(find(tree,'Button','Create customer link').props.disabled,true);assert.equal(h.calls.filter(call=>call.body).length,1);assert.deepEqual(busy,[true,false]);h.unmount();
});
test('owner approval exposes the latest authorized unloading proof without expanding the whole timeline',async()=>{
 for(const canReadProof of [true,false]){
  const h=screen(),events=[{id:shipmentId,status:'UNLOADING',note:'Earlier proof',createdAt:'2027-01-15T08:00:00Z',hasProof:true},{id:linkId,status:'UNLOADING',note:'Latest proof',createdAt:'2027-01-15T09:00:00Z',hasProof:true}];
  h.port.request=async()=>reply({...view(),capabilities:{...view().capabilities,canApprove:true,canReadProof},tracking:{...view().tracking,status:'UNLOADING',events}});
  let tree=await ready(h);assert.ok(find(tree,'Button','Approve unloading'));const proof=find(tree,'PrivateFile');assert.equal(Boolean(proof),canReadProof);assert.equal(nodes(tree).some(node=>node.type==='Copy'&&node.props.children.includes('Earlier proof')),false);
  if(proof){await proof.props.load();assert.match(h.calls.at(-1).path,new RegExp('/proof/'+linkId+'\\?format=base64$'));}
  find(tree,'Button','Shipment progress').props.onPress();tree=h.render();assert.equal(nodes(tree).filter(node=>node.type==='PrivateFile').length,canReadProof?2:0);assert.equal(find(tree,'Button','Approve unloading'),undefined);h.unmount();
 }
});

test('permission-driven child removal releases its guard and a late response cannot unlock its replacement',async()=>{
 const busy=[],pending=deferred();let parentBusy=false;const changed=value=>{parentBusy=value;busy.push(value);};
 const h=screen();let tree=await ready(h);tree=h.render({sessionId:id,onBusyChange:changed});tree=openPane(h,tree,'sharing');h.port.request=async()=>pending.promise;find(tree,'Button','Create customer link').props.onPress();assert.deepEqual(busy,[true]);h.unmount();assert.deepEqual(busy,[true,false]);
 const replacement=screen(),next=deferred();tree=await ready(replacement);tree=replacement.render({sessionId:id,onBusyChange:changed});tree=openPane(replacement,tree,'sharing');replacement.port.request=async()=>next.promise;find(tree,'Button','Create customer link').props.onPress();assert.equal(parentBusy,true);
 pending.reject(new ApiError(403,'FORBIDDEN','No longer authorized'));await settle();assert.equal(parentBusy,true);assert.deepEqual(busy,[true,false,true]);assert.equal(h.calls.filter(call=>call.body).length,1);
 next.reject(new ApiError(503,'UNAVAILABLE','Interrupted'));await settle();assert.equal(parentBusy,false);assert.equal(replacement.calls.filter(call=>call.body).length,1);replacement.unmount();
});

test('customer access checks the exact target and requires confirmed authority before one protected command',async()=>{
 for(const target of [{shipmentId},{sessionId:id}]){
  const h=screen(),busy=[],saved=deferred();
  const props={target,disabled:false,onBusyChange:value=>busy.push(value)};
  h.port.request=async(path,body)=>body?saved.promise:reply({canEnd:true,ended:false});
  assert.equal(h.control(props),null);await settle();
  const button=h.control(props);assert.equal(button.type,'ConfirmationButton');
  assert.equal(button.props.confirm,'End customer access');assert.equal(button.props.cancel,'Cancel');
  assert.match(button.props.detail,/permanently/);
  assert.equal(h.calls.length,1);assert.equal(h.calls[0].path,'/api/tracking/customer-access?'+new URLSearchParams(target));
  button.props.onConfirm();button.props.onConfirm();await settle();
  assert.equal(h.calls.length,2);assert.equal(h.calls[1].path,'/api/tracking/customer-access');assert.deepEqual(h.calls[1].body,target);
  assert.deepEqual(busy,[true]);
  saved.resolve(reply({canEnd:false,ended:true}));await settle();
  assert.equal(h.control(props).props.message,'Customer access ended');
  assert.deepEqual(busy,[true,false]);h.unmount();
 }
});
test('no access command for viewers or invalid permission data, including an ambiguous write',async()=>{
 const props={target:{shipmentId},disabled:false,onBusyChange:()=>{}};
 for(const access of [{canEnd:false,ended:false},{canEnd:true,ended:true},{canEnd:true,extra:true}]){
  const h=screen();h.port.request=async()=>reply(access);
  h.control(props);await settle();assert.equal(find(h.control(props),'ConfirmationButton'),undefined);assert.equal(h.calls.length,1);
 }
 const h=screen();let ended=false;
 h.port.request=async(path,body)=>{if(body){ended=true;throw Error('network interrupted');}return reply({canEnd:!ended,ended});};
 h.control(props);await settle();h.control(props).props.onConfirm();await settle();
 const failed=h.control(props);assert.ok(find(failed,'ErrorText'));assert.equal(find(failed,'ConfirmationButton'),undefined);
 await find(failed,'Button','Refresh').props.onPress();await settle();
 assert.equal(h.control(props).props.message,'Customer access ended');assert.equal(h.calls.filter(call=>call.body).length,1);
});

test('owner cutoff clears the one-time code, blocks sibling actions and preserves confirmation after permissions disappear',async()=>{
 const h=screen();let tree=openPane(h,await ready(h),'sharing');
 find(tree,'Button','Create customer link').props.onPress();await settle();tree=h.render();
 const control=find(tree,'TrackingCustomerAccess');assert.ok(secret(tree));
 control.props.onBusyChange(true);tree=h.render();assert.equal(secret(tree),false);
 assert.equal(find(tree,'Button','Create customer link').props.disabled,true);
 h.port.request=async()=>reply({...view(),capabilities:{...view().capabilities,canIssueLink:false,canRevokeLink:false}});
 await control.props.onSettled(true);control.props.onBusyChange(false);await settle();tree=h.render();
 assert.ok(find(tree,'Copy','Customer access ended'));
 assert.equal(find(tree,'Button','Create customer link'),undefined);
 assert.equal(find(tree,'Button','Share link and code'),undefined);
 assert.equal(find(tree,'Button','Revoke link'),undefined);
 assert.equal(secret(tree),false);
 tree=openPane(h,tree,'progress');assert.ok(find(tree,'TrackingMap'));h.unmount();
});

test('expired and revoked customer links keep their history without offering active sharing controls',async()=>{
 const h=screen(),yesterday=new Date(Date.now()-86400000).toISOString();
 h.port.request=async()=>reply({...view(),links:[{...savedLink,expiresAt:yesterday},{...savedLink,id:shipmentId,revokedAt:yesterday}]});
 const tree=openPane(h,await ready(h),'sharing');
 assert.equal(find(tree,'Button','Revoke link'),undefined);
 assert.equal(find(tree,'TrackingCustomerAccess'),undefined);
 const labels=nodes(tree).filter(node=>node.type==='Copy').map(node=>node.props.children[0]);
 assert.ok(labels.includes('Expired'));assert.ok(labels.includes('Revoked'));
 assert.ok(find(tree,'Button','Create customer link'));h.unmount();
});

test('direct links open a document checklist before the fleet is eligible and never issue on a missing capability',async()=>{
 for(const needs of [undefined,['FLEET_MINIMUM'],[]]){
  const h=screen(),data=view();data.capabilities.directLinkRequirements=needs;
  data.capabilities.canIssueLink=!needs?.length;
  h.port.request=async()=>reply(data);
  const props={sessionId:id,sharingOnly:true,directCustomer:true};
  h.render(props);await settle();const tree=h.render(props);
  assert.equal(Boolean(find(tree,'Button','Your documents')),Boolean(needs?.length));
  assert.equal(Boolean(find(tree,'Button','Create customer link')),needs?.length===0);
  h.unmount();
 }
});

test('fleet links offer approximate location only for a location-enabled shipment',async()=>{
 for(const enabled of [false,true]){
  const h=screen(),data=view();
  data.capabilities.directLinkRequirements=[];
  data.tracking.trackingMode=enabled?'LOCATION_AND_STATUS':'STATUS_ONLY';
  h.port.request=async()=>reply(data);
  const props={sessionId:id,sharingOnly:true,directCustomer:true};
  h.render(props);await settle();const tree=h.render(props);
  assert.equal(Boolean(find(tree,'Switch')),enabled);
  h.unmount();
 }
});

test('dispatch group is a filter only and exclusive use requires a pickup date',async()=>{
 const h=screen();
 try{
  const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',dispatchGroup:linkId,
   pickup:{label:'Holeta',placeRef:'a'},delivery:{label:'Adama',placeRef:'b'}};
  const render=()=>h.renderDraft({workspaceId:id,trip});
  const panel=find(render(),'DispatchVehicleShipments');
  // Pass the selected group to vehicle guidance without setting shipment terms.
  assert.equal(panel.props.groupId,trip.dispatchGroup);
  assert.equal(panel.props.key,trip.dispatchGroup);
  assert.equal(panel.props.onSuggestion,undefined);
  const field=()=>find(render(),'WorkspaceAction','Vehicle use');
  assert.equal(field().props.detail,'Confirm with transporter');
  field().props.onPress();
  find(find(render(),'MapFilterSheet'),'Choices').props.onChange('EXCLUSIVE');
  assert.equal(field().props.detail,'Exclusive use');
  find(render(),'Field','Cargo').props.onChangeText('Coffee');
  find(render(),'DatePicker','Expected delivery').props.onChange('2027-01-15');
  assert.equal(find(render(),'DatePicker','Expected pickup').props.required,true);
  assert.equal(find(render(),'Button','Continue to request').props.disabled,true);
  assert.ok(find(render(),'ErrorText','Choose a pickup date for exclusive use.'));
  find(render(),'DatePicker','Expected pickup').props.onChange('2027-01-14');
  h.port.request=async()=>reply({...view(),workspaceId:id});
  find(render(),'Button','Continue to request').props.onPress();await settle();
  const body=h.calls.find(call=>call.body).body;
  assert.equal(body.vehicleUse,'EXCLUSIVE');
  assert.equal('dispatchOperation' in body,false);
  assert.equal('dispatchGroup' in body,false);
  assert.equal('groupId' in body,false);
 }finally{h.unmount();}
});

test('only dispatchers selecting a passing stop see the handover guidance, without changing the route',()=>{
 const h=screen();
 const permissions={tracking:true,capacity:true};
 h.account.session.user.selectedBusinessWorkspace={id,permissions};
 const render=()=>h.renderDraft({workspaceId:id});
 const note=()=>find(render(),'Copy','Changing vehicles here? Set this as the delivery city, then add a handover.');
 const field=()=>find(render(),'TrackingStopField','Passing through city (optional)');
 try{
  assert.equal(note(),undefined);
  field().props.onChange({label:'Bat'});
  assert.equal(note(),undefined);
  for(const stop of [{},{pin:{latitude:7.94,longitude:38.72,label:'Depot'}},{saved:{id:shipmentId}}]){
   field().props.onChange({label:'Batu',placeRef:'bat',...stop});
   assert.ok(note());
   assert.equal(field().props.value.placeRef,'bat');
   assert.equal(find(render(),'TrackingStopField','Delivery city').props.value.placeRef,'');
   permissions.capacity=false;
   assert.equal(note(),undefined);
   permissions.capacity=true;
   find(render(),'Button','Remove stop').props.onPress();
   assert.equal(note(),undefined);
  }
  assert.deepEqual(h.calls,[]);
 }finally{h.unmount();}
});

test('a locked city-only pickup cannot suggest editing the inherited pin for a handover or exclusive delivery',()=>{
 for(const inherited of [{handoverFromId:linkId},{relatedSessionId:linkId},{}]){
  const h=screen(),locked=Object.keys(inherited).length>0;
  const source={...inherited,pickup:{placeLabel:'Batu',input:{placeRef:'A'}},pickupDate:'',deliveryDate:''};
  const render=()=>h.renderDraft({workspaceId:id,source});
  try{
   const advisory=locked?'This pickup was saved without a pin and cannot be changed. Stops in the same city need two pins.':
    'For stops in the same city, drop a different pin at each stop.';
   assert.equal(find(render(),'TrackingStopField','Pickup city').props.disabled,locked);
   find(render(),'TrackingStopField','Delivery city').props.onChange({label:'Batu',placeRef:'A'});
   assert.ok(find(render(),'ErrorText',advisory));
   find(render(),'TrackingStopField','Delivery city').props.onChange({label:'Hawassa',placeRef:'B'});
   assert.equal(find(render(),'ErrorText',advisory),undefined);
   find(render(),'TrackingStopField','Passing through city (optional)').props.onChange({label:'Batu',placeRef:'A'});
   assert.ok(find(render(),'ErrorText',advisory));
   assert.equal(h.calls.length,0);
  }finally{h.unmount();}
 }
});

test('a pickup window needs an explicit pickup day before dispatch can submit',async()=>{
 const h=screen();
 const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',
  pickup:{label:'Holeta',placeRef:'a',windowStart:'07:30',windowEnd:'08:30'},delivery:{label:'Adama',placeRef:'b'}};
 const render=()=>h.renderDraft({workspaceId:id,trip,onCreated:()=>{}});
 try{
  const draft=render();
  find(draft,'Field','Cargo').props.onChangeText('Coffee');
  find(draft,'DatePicker','Expected delivery').props.onChange('2027-01-15');
  const pending=render(),submit=find(pending,'Button','Continue to request');
  assert.equal(submit.props.disabled,true);
  assert.ok(find(pending,'ErrorText','Choose a pickup date for the pickup window.'));
  submit.props.onPress();await settle();
  assert.equal(h.calls.some(call=>call.body),false);
  const picker=find(pending,'DatePicker','Expected pickup');
  assert.equal(picker.props.required,true);
  assert.equal(picker.props.timeZone,'Africa/Addis_Ababa');
  picker.props.onChange('2027-01-14');
  h.port.request=async()=>reply({...view(),workspaceId:id});
  const ready=find(render(),'Button','Continue to request');
  assert.equal(ready.props.disabled,false);
  ready.props.onPress();await settle();
  const request=h.calls.find(call=>call.body);
  assert.equal(request.body.pickupDate,'2027-01-14');
  assert.equal(request.body.route[0].windowStart,'07:30');
 }finally{h.unmount();}
});

test('retry safely replays a prefilled shipment with private stops and one client request ID',async()=>{
 const h=screen(),created=[];
 const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',extraStops:false,
  pickup:{label:'Addis Ababa',placeRef:'a'},delivery:{label:'Addis Ababa',placeRef:'a'}};
 const render=()=>h.renderDraft({workspaceId:id,trip,onCreated:item=>created.push(item)});
 try{
  const draft=render();
  const type=find(draft,'WorkspaceAction','Vehicle use');
  assert.equal(type.props.detail,'Confirm with transporter');
  type.props.onPress();
  const choices=find(find(render(),'MapFilterSheet'),'Choices');
  assert.deepEqual(choices.props.options.map(row=>row.id),['ASK','EXCLUSIVE','SHARED']);
  choices.props.onChange('SHARED');
  assert.equal(find(render(),'WorkspaceAction','Vehicle use').props.detail,'Shared space');
  assert.equal(find(render(),'MapFilterSheet'),undefined);
  find(draft,'Field','Cargo').props.onChangeText('Coffee');
  find(draft,'DatePicker','Expected delivery').props.onChange('2027-01-15');
  const pin={label:'Gate',latitude:9.029,longitude:38.754};
  find(draft,'TrackingStopField','Pickup city').props.onChange({...trip.pickup,pin,instructions:'Door 2'});
  find(draft,'TrackingStopField','Delivery city').props.onChange({...trip.delivery,pin:{...pin,longitude:38.75}});
  h.port.request=async()=>{throw new ApiError(0,'REQUEST_TIMEOUT','Offline');};
  find(render(),'Button','Continue to request').props.onPress();await settle();
  const retry=find(render(),'Button','Retry this shipment');
  assert.equal(find(render(),'WorkspaceFact','Vehicle use').props.value,'Shared space');
  h.port.request=async()=>reply({...view(),workspaceId:id});
  retry.props.onPress();retry.props.onPress();await settle();
  const requests=h.calls.filter(call=>call.body);
  assert.equal(requests.length,2);
  assert.match(requests[0].body.clientRequestId,/^[0-9a-f-]{36}$/);
  assert.deepEqual(requests[0].body.route[0],{placeRef:'a',pin,instructions:'Door 2'});
  assert.equal(requests[0].body.vehicleUse,'SHARED');
  assert.deepEqual(requests[1].body,requests[0].body);
  assert.equal(created.length,1);
 }finally{h.unmount();}
});

test('private stops and dispatch type require selected tracking workspace and only mount inside details',async()=>{
 for(const [selected,tracking,visible,dispatchOperation='LOCAL'] of [[id,true,true],[id,true,true,'GENERAL'],[linkId,true,false],[id,false,false]]){
  const h=screen();
  h.account.session.user.selectedBusinessWorkspace={id:selected,permissions:{tracking,team:false}};
  h.port.request=async()=>reply({...view(),workspaceId:id,dispatchOperation,pickupDate:'2027-01-01',deliveryDate:'2027-01-01'});
  h.render({sessionId:id,workspaceId:id});await settle();
  const overview=h.render();
  assert.equal(find(overview,'PrivateTrackingStops'),undefined);
  find(overview,'Button','Shipment details').props.onPress();
  const details=h.render();
  assert.equal(find(details,'WorkspaceFact','Driver’s shipment reference')?.props.value,view().tracking.code);
  assert.equal(find(details,'WorkspaceFact','Shipment type')?.props.value,visible&&dispatchOperation==='LOCAL'?'Local delivery':undefined);
  assert.ok(find(details,'WorkspaceFact','Pickup and delivery'));
  assert.equal(find(details,'WorkspaceFact','Delivery'),undefined);
  assert.deepEqual(find(details,'PrivateTrackingStops')?.props.target,visible?{sessionId:id,workspaceId:id}:undefined);
  h.unmount();
 }
});

test('delegated dispatchers can open the draft without GPS agreement controls',async()=>{
 const h=screen();
 h.account.session.user.selectedBusinessWorkspace={id,permissions:{tracking:true,team:false,capacity:true}};
 h.port.request=async()=>reply({available:true});
 h.renderDraft({workspaceId:id});await settle();
 const draft=h.renderDraft({workspaceId:id});
 assert.ok(find(draft,'Button','Create Tracking session'));
 assert.equal(find(draft,'TrackingAgreementFields'),undefined);
 assert.equal(h.calls.length,0);
 h.unmount();
});

function dispatchTeam(h,capacity=true){
 h.account.session.user.selectedBusinessWorkspace={id,permissions:{tracking:true,team:false,capacity}};
}
function pinnedStops(data){
 return data.route.map(({placeRef,label,coordinate},i)=>({placeRef,placeLabel:label,
  label:i?'Station':'Coffee mill',latitude:coordinate[1],longitude:coordinate[0],
  instructions:'Private desk',windowStart:'07:30',windowEnd:'08:30'}));
}
test('another delivery carries the exclusive vehicle, pickup and times but never another customer’s private details',async()=>{
 const manager=screen(),draft=screen();
 try{
  const job={...view(),workspaceId:id,vehicleUse:'EXCLUSIVE',canAddDelivery:true,
   pickupDate:'2027-01-15',deliveryDate:'2027-01-15',assignedVehicleId:shipmentId,assignedVehicleNumber:'LG-VEH-F0102'};
  dispatchTeam(manager);
  manager.port.request=async path=>path.startsWith('/api/tracking/stops?')?reply({stops:pinnedStops(job)}):reply(job);
  manager.render({sessionId:id,workspaceId:id});
  await settle();
  assert.match(manager.calls[0].path,/&dispatch=1&/);
  const add=find(manager.render(),'WorkspaceAction','Add another delivery');
  add.props.onPress();add.props.onPress();await settle();
  assert.equal(manager.calls.filter(call=>call.path.startsWith('/api/tracking/stops?')).length,1);
  const form=nodes(manager.render()).find(node=>node.type?.name==='CreateTrackingSession');
  const render=()=>draft.renderDraft(form.props);
  const tree=render(),pickup=find(tree,'TrackingStopField','Pickup city');
  assert.equal(pickup.props.disabled,true);
  assert.equal(pickup.props.value.pin.label,'Coffee mill');
  assert.equal(pickup.props.value.instructions,undefined);
  assert.equal(find(tree,'Field','Your shipment reference (optional)').props.value,'');
  assert.equal(find(tree,'DatePicker','Expected pickup').props.disabled,true);
  assert.equal(find(tree,'WorkspaceFact','Vehicle use').props.value,'Exclusive use for these deliveries');
  assert.equal(find(tree,'DispatchVehicleShipments').props.vehicleId,shipmentId);
  find(tree,'TrackingStopField','Delivery city').props.onChange({label:'Another drop',placeRef:'C'});
  draft.port.request=async()=>reply({...view(),workspaceId:id,id:linkId});
  find(render(),'Button','Continue to request').props.onPress();await settle();
  const body=draft.calls.find(call=>call.body).body;
  assert.equal(body.relatedSessionId,id);
  assert.deepEqual(manager.replaced,[{pathname:'/business-tracking-task',params:{workspace:id,id:linkId,vehicle:shipmentId,search:'LG-VEH-F0102'}}]);
  assert.equal(body.pickupDate,job.pickupDate);
  assert.equal(body.vehicleUse,'EXCLUSIVE');
  assert.equal(body.route[0].windowStart,'07:30');
  assert.equal(body.route[1].placeRef,'C');
  assert.doesNotMatch(JSON.stringify(body),/Station|Private desk/);
 }finally{manager.unmount();draft.unmount();}
});

test('handover starts at the prior destination with a new schedule and no inherited driver',async()=>{
 const manager=screen(),draft=screen();
 try{
  const job={...view(),workspaceId:id,vehicleUse:'EXCLUSIVE',canAddHandover:true,
   pickupDate:'2027-01-15',deliveryDate:'2027-01-15',assignedVehicleId:shipmentId,assignedVehicleNumber:'LG-VEH-F0102'};
  job.tracking.status='COMPLETED';
  dispatchTeam(manager);
  const stops=pinnedStops(job);
  manager.port.request=async path=>path.startsWith('/api/tracking/stops?')?reply({stops}):reply(job);
  manager.render({sessionId:id,workspaceId:id});await settle();
  stops[1].placeRef='incorrect';
  find(manager.render(),'WorkspaceAction','Add a handover').props.onPress();await settle();
  assert.ok(find(manager.render(),'ErrorText','Could not load stops.'));
  stops[1].placeRef='B';
  find(manager.render(),'WorkspaceAction','Add a handover').props.onPress();await settle();
  const form=nodes(manager.render()).find(node=>node.type?.name==='CreateTrackingSession');
  const tree=draft.renderDraft(form.props),pickup=find(tree,'TrackingStopField','Pickup city');
  assert.equal(form.props.source.handoverFromId,id);
  form.props.onCreated({id:linkId,workspaceId:id});
  assert.deepEqual(manager.replaced,[{pathname:'/business-tracking-task',params:{workspace:id,id:linkId}}]);
  assert.equal(pickup.props.disabled,true);
  assert.equal(pickup.props.value.pin.label,'Station');
  assert.equal(pickup.props.value.windowStart,undefined);
  assert.equal(find(tree,'DatePicker','Expected pickup').props.value,'');
  assert.equal(find(tree,'WorkspaceAction','Vehicle use').props.detail,'Confirm with transporter');
  assert.equal(find(tree,'DispatchVehicleShipments'),undefined);
 }finally{manager.unmount();draft.unmount();}
});

test('switching the handover outcome keeps both unsent notes distinct and Back discards both',async()=>{
 const h=screen();
 try{
  dispatchTeam(h);
  h.port.request=async()=>reply({...view(),workspaceId:id,state:'PENDING_PROVIDER',tracking:null,shipmentId:null,
   handoverFromId:linkId,handoverState:'WAITING',canRecordHandover:true,priorReference:'First trip'});
  h.render({sessionId:id,workspaceId:id});await settle();
  const draft=field=>find(h.render(),'Field',field).props;
  const choose=value=>find(h.render(),'Choices').props.onChange(value);
  const open=()=>find(h.render(),'Button','Record handover').props.onPress();
  open();
  draft('Received by').onChangeText('Beti');
  choose('ISSUE');
  assert.equal(draft('What happened?').value,'');
  draft('What happened?').onChangeText('Seal broken');
  choose('RECEIVED');
  assert.equal(draft('Received by').value,'Beti');
  choose('ISSUE');
  assert.equal(draft('What happened?').value,'Seal broken');
  find(h.render(),'TrackingDetailTask').props.onBack();
  open();
  assert.equal(draft('Received by').value,'');
  choose('ISSUE');
  assert.equal(draft('What happened?').value,'');
  assert.equal(h.calls.some(call=>call.body),false);
 }finally{h.unmount();}
});

test('reporting a discrepancy keeps assignment locked until confirmed receipt',async()=>{
 const h=screen();
 try{
  dispatchTeam(h);
  const job={...view(),state:'PENDING_PROVIDER',workspaceId:id,tracking:null,shipmentId:null,
   handoverFromId:linkId,handoverState:'WAITING',canRecordHandover:true,priorReference:'Prior leg',priorCargo:'Coffee'};
  h.port.request=async(path,body)=>{
   if(!body)return reply(job);
   assert.equal(path,'/api/tracking/handovers');
   assert.equal(body.sessionId,id);assert.equal(body.workspaceId,id);
   job.handoverState=body.state;job.handoverNote=body.note;job.canRecordHandover=body.state!=='RECEIVED';
   return reply({state:body.state,note:body.note});
  };
  h.render({sessionId:id,workspaceId:id});await settle();
  for(const [choice,field,description,button] of [
   ['ISSUE','What happened?','Two boxes missing','Report an issue'],
   ['RECEIVED','Received by','Saron','Confirm receipt']
  ]){
   const overview=h.render();
   assert.equal(find(overview,'Button','Tracking requests'),undefined);
   find(overview,'Button','Record handover').props.onPress();
   if(choice==='ISSUE')find(h.render(),'Choices').props.onChange(choice);
   else{
    const resolution=h.render();
    assert.equal(find(resolution,'Choices'),undefined);
    assert.equal(find(resolution,'Button','Report an issue'),undefined);
    assert.equal(find(resolution,'WorkspaceFact','Handover issue').props.value,'Two boxes missing');
    assert.equal(find(resolution,'Field',field).props.value,'');
   }
   assert.equal(find(h.render(),'Button',button).props.disabled,true);
   find(h.render(),'Field',field).props.onChangeText(description);
   const submit=find(h.render(),'Button',button);
   assert.equal(submit.props.disabled,false);
   submit.props.onPress();submit.props.onPress();await settle();
   assert.equal(job.handoverState,choice);
  }
  const ready=h.render();assert.ok(find(ready,'Button','Tracking requests'));
  assert.equal(find(ready,'Button','Record handover'),undefined);
  assert.equal(h.calls.filter(call=>call.body).length,2);
 }finally{h.unmount();}
});

test('a read-only team member or a staff member switching workspaces never receives dispatch work controls',async()=>{
 for(const [workspace,permissions] of [[id,{tracking:true,capacity:false}],[linkId,{tracking:true,capacity:true}]]){
  const h=screen();
  try{
   h.account.session.user.selectedBusinessWorkspace={id:workspace,permissions};
   h.port.request=async()=>reply({...view(),workspaceId:id,canAddDelivery:true,canAddHandover:true});
   h.render({sessionId:id,workspaceId:id});await settle();
   const overview=h.render();
   assert.equal(find(overview,'WorkspaceAction','Add another delivery'),undefined);
   assert.equal(find(overview,'WorkspaceAction','Add a handover'),undefined);
  }finally{h.unmount();}
 }
});

test('handover and same-vehicle links replace one detail without copying the driver or search',async()=>{
 for(const [source,actions] of [
  [{handoverFromId:linkId,handoverState:'RECEIVED',onwardSessionId:shipmentId},[['Previous shipment',linkId],['Next shipment',shipmentId]]],
  [{relatedSessionId:linkId},[['Original shipment',linkId]]],
  [{handoverFromId:id,onwardSessionId:id,relatedSessionId:id},[]],
 ]){
  const h=screen();
  try{
   dispatchTeam(h,false);
   h.port.request=async()=>reply({...view(),workspaceId:id,...source});
   h.render({sessionId:id,workspaceId:id,initialVehicleSearch:'Original driver'});await settle();
   const overview=h.render();
   for(const label of ['Previous shipment','Next shipment','Original shipment']){
    const link=find(overview,'Button',label),target=actions.find(([message])=>message===label)?.[1];
    if(!target){assert.equal(link,undefined);continue;}
    link.props.onPress();
    assert.deepEqual(h.replaced.at(-1),{pathname:'/business-tracking-task',params:{workspace:id,id:target}});
   }
   assert.equal(h.replaced.length,actions.length);
  }finally{h.unmount();}
 }
});

test('shipment links stay out of customer, agreement, sharing and other workspace views',async()=>{
 for(const props of [{sharingOnly:true},{directCustomer:true},{agreementOnly:true},{workspaceId:undefined},{}]){
  const h=screen();
  try{
   dispatchTeam(h);
   if(!Object.keys(props).length)h.account.session.user.selectedBusinessWorkspace.id=shipmentId;
   h.port.request=async()=>reply({...view(),workspaceId:id,handoverFromId:linkId,onwardSessionId:shipmentId,relatedSessionId:linkId});
   h.render({sessionId:id,workspaceId:id,...props});await settle();
   const overview=h.render();
   for(const label of ['Previous shipment','Next shipment','Original shipment'])assert.equal(find(overview,'Button',label),undefined);
   assert.equal(h.replaced.length,0);
  }finally{h.unmount();}
 }
});

test('an office link returns to its group without opening a fresh vehicle request',async()=>{
 const h=screen();
 try{
  dispatchTeam(h);
  const dispatchOrigin={vehicleId:shipmentId,dispatchGroup:linkId};
  h.port.request=async()=>reply({...view(),workspaceId:id,onwardSessionId:linkId});
  h.render({sessionId:id,workspaceId:id,dispatchOrigin});await settle();
  const overview=h.render(),header=find(overview,'WorkspaceTaskHeader');
  assert.equal(header.props.backMessage,'Dispatch workflow');
  assert.equal(find(overview,'TrackingRequests'),undefined);
  find(overview,'Button','Next shipment').props.onPress();
  assert.deepEqual(h.replaced.at(-1),{pathname:'/business-tracking-task',params:{workspace:id,id:linkId,...dispatchOrigin}});
  header.props.onBack();
  assert.deepEqual(h.replaced.at(-1),{pathname:'/',params:{view:'private',workspace:id,dispatchGroup:linkId}});
 }finally{h.unmount();}
});

test('only the active team dispatcher can prepare a local handover pin on an intercity destination',()=>{
 const h=screen(),permissions={tracking:true,capacity:true};
 const team={id,permissions};
 h.account.session.user.selectedBusinessWorkspace=team;
 const render=()=>h.renderDraft({workspaceId:id});
 const field=name=>find(render(),'TrackingStopField',name).props;
 const shortcut=()=>field('Delivery city').offerHandoverPin;
 try{
  assert.ok(!shortcut());
  field('Pickup city').onChange({placeRef:'a',label:'Addis'});
  field('Delivery city').onChange({placeRef:'a',label:'Addis'});
  assert.ok(!shortcut());
  field('Delivery city').onChange({placeRef:'b',label:'Batu'});
  assert.equal(shortcut(),true);
  permissions.capacity=false;
  assert.ok(!shortcut());
  permissions.capacity=true;
  team.id=linkId;
  assert.ok(!shortcut());
  team.id=id;
  field('Passing through city (optional)').onChange({placeRef:'c',label:'Mojo'});
  assert.ok(!shortcut());
  find(render(),'Button','Remove stop').props.onPress();
  assert.equal(shortcut(),true);
  assert.deepEqual(h.calls,[]);
 }finally{h.unmount();}
});

test('assignment shortcuts edit the existing stops without staging extra terms and require current dispatch access',()=>{
 const h=screen();
 try{
  const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',dispatchGroup:linkId,
   pickup:{label:'Mojo',placeRef:'a'},delivery:{label:'Batu',placeRef:'b'}};
  const draw=()=>h.renderDraft({workspaceId:id,trip});
  const panel=()=>find(draw(),'DispatchVehicleShipments').props;
  assert.equal(panel().shortcut,undefined);
  h.account.session.user.selectedBusinessWorkspace={id,permissions:{capacity:true,tracking:true}};
  const delivery=panel().shortcut('LOCAL'),pickup=panel().shortcut('TERMINAL');
  assert.equal(delivery.props.shortcut,'pin');
  assert.equal(pickup.props.shortcut,'saved');
  const pin={label:'New stop',placeRef:'c'},saved={label:'Depot',placeRef:'d'};
  delivery.props.onChange(pin);pickup.props.onChange(saved);
  assert.deepEqual(find(draw(),'TrackingStopField','Delivery city').props.value,pin);
  assert.deepEqual(find(draw(),'TrackingStopField','Pickup city').props.value,saved);
  assert.equal(find(draw(),'WorkspaceAction','Vehicle use').props.detail,'Confirm with transporter');
  assert.equal(h.calls.some(call=>call.body),false);
 }finally{h.unmount();}
});
