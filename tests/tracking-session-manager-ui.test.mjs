import {missingLockedPickupPin,vehicleUseLabel,nextDelivery} from '../src/lib/tracking-sessions/next-delivery.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import {capacityTripSummary} from '../src/lib/capacity-trip-summary.js';
import * as customerLinks from '../src/lib/tracking-sessions/customer-links.ts';
import {hasReportingDetails} from '../src/lib/tracking-sessions/continuity-view.ts';
import * as contracts from '../src/lib/tracking-sessions/contracts.ts';
import {dispatchSignal} from '../src/lib/dispatch-signals.js';
import {assignmentShift} from '../src/lib/fleet-shifts.ts';
import {shiftStatus,shiftOperations} from '../src/lib/fleet-shift-model.ts';
import {assignmentGroupCheck,assignmentWorkCheck,dispatchCheck,dispatchOperationLabels,dispatchWorkPageSize,lastDispatchWorkPage,operationForSelection,scopedDispatchWork} from '../src/lib/business-workspaces/dispatch-groups.ts';
import {trackingLinkToken} from '../src/lib/tracking-sessions/client.ts';
import * as agreementDraft from '../src/lib/tracking-sessions/agreement-draft.ts';
import * as refreshPolicy from '../src/lib/tracking-refresh-policy.js';
import * as sessionStatus from '../src/lib/tracking-sessions/status.ts';
import {supportForTrackingHref} from '../src/lib/support/tracking-context.ts';
const id='16000000-0000-4000-8000-000000000001',shipmentId='16000000-0000-4000-8000-000000000002',linkId='16000000-0000-4000-8000-000000000003',url=`https://loadgistic.com/track/${'a'.repeat(43)}`;
test('driver reference only identifies the connected shipment and never repeats the office reference',()=>{
 const session=view();
 for(const change of [{state:'PENDING_PROVIDER'},{state:'CANCELLED'},{shipmentId:null},{tracking:null},{tracking:{...session.tracking,shipmentId:id}},{brokerReference:session.tracking.code},{reference:session.tracking.code}]){
  assert.equal(sessionStatus.driverShipmentReference({...session,...change}),null);
 }
});

const view=()=>({id,reference:'Saved load',state:'CONNECTED',revision:1,workspaceId:null,shipmentId,route:[{placeRef:'A',label:'A',coordinate:[38,9]},{placeRef:'B',label:'B',coordinate:[39,10]}],cargoSummary:'Saved cargo',pickupDate:'',deliveryDate:'',capabilities:{canIssueLink:true,canRevokeLink:true,canAcceptProvider:false,canReview:true,canManageTeam:false},links:[],tracking:{shipmentId,code:'Saved reference',status:'COMPLETED',updatedAt:'2027-01-15T08:00:00Z',trackingMode:'STATUS_ONLY',location:null,events:[]}});
const issue={link:{id:linkId,url,code:'ABCD-EF23',expiresAt:'2027-01-22T08:00:00Z',allowLocation:false}};
const savedLink={id:linkId,createdAt:'2027-01-15T08:00:00Z',expiresAt:issue.link.expiresAt,revokedAt:null,allowLocation:false};
const reply=(data,status=200)=>({response:{ok:status===200,status},data:{ok:status===200,data}});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
function harness(component='TrackingSessionManager',tab){
 let cursor=0,slots=[],queued=[],props={sessionId:id},linkIssued=false;
 const calls=[],timers=[],listeners=new Map(),port={request:async(path,options)=>{
  if(options?.method==='POST'){linkIssued=true;return reply(issue);}
  return reply({...view(),links:linkIssued?[savedLink]:[]});
 }};
 const hooks={useId:()=>{const index=cursor++;return slots[index]||(slots[index]='tracking-field-'+index);},useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>slots[index]=typeof value==='function'?value(slots[index]):value];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useCallback:(callback,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i])))slots[index]={deps,callback};return slots[index].callback;},useEffect:(fn,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i]))){slots[index]={deps};queued.push(()=>{old?.cleanup?.();slots[index].cleanup=fn();});}}};
 const React={...hooks,createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}})};
 const path=component==='TrackingStopField'?'src/components/tracking-stop-field.tsx':component==='HandoverStatus'?'src/components/delivery-follow-up.tsx':component==='DispatchVehicleWork'?'src/components/dispatch-vehicle-work.tsx':'src/components/tracking-session-manager.tsx';
 const parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,exports={};
 const agreementViews={hasReportingDetails,TrackingAgreementDetails:'TrackingAgreementDetails',TrackingAgreementFields:'TrackingAgreementFields',TrackingContinuityStatus:'TrackingContinuityStatus'};
 const ports={React,capacityTripSummary,DeliveryRuns:'DeliveryRuns',...customerLinks,TrackingStopField:'TrackingStopField',TrackingStopEditor:'TrackingStopEditor',PrivateTrackingStops:'PrivateTrackingStops',stopStyles:{},FormData:class {constructor(fields){this.fields=fields;}get(name){return this.fields[name]??null;}}, navigator:{clipboard:{writeText:async()=>{}}},...agreementViews,ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',Search:'Search',FileText:'FileText',RecordTaskDialog:'RecordTaskDialog',Link2:'Link2',ListChecks:'ListChecks',MessageSquare:'MessageSquare',RefreshCw:'RefreshCw',Star:'Star',TrackingDetailDialog:'TrackingDetailDialog',TrackingActivity:'TrackingActivity',CustomerTrackingAccess:'CustomerTrackingAccess',DisplayDate:'DisplayDate',...contracts,...agreementDraft,...refreshPolicy,...sessionStatus,supportForTrackingHref,styles:{sessionRow:'tracking-session-row',sessionIdentity:'tracking-session-identity'},trackingLinkToken,trackingStatusLabels:{},Text:'Text',SurfaceSkeleton:'SurfaceSkeleton',TrackingProofLink:'TrackingProofLink',TrackingRequests:'TrackingRequests',PartialLoadWarning:'PartialLoadWarning',TrackingLocationMap:'TrackingLocationMap',TrackingSharing:'TrackingSharing',DatePicker:'DatePicker',EthiopiaPlaceInput:'EthiopiaPlaceInput',useTranslation:()=>({t:value=>value}),browserRequest:async(path,options)=>{calls.push({path,options});return port.request(path,options);},document:{visibilityState:'visible',addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:(event,fn)=>{if(listeners.get(event)===fn)listeners.delete(event);}},window:{addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:(event,fn)=>{if(listeners.get(event)===fn)listeners.delete(event);}},setTimeout:(fn,delay)=>{const timer={fn:()=>{timer.fired=true;return fn();},delay,cleared:false,fired:false};timers.push(timer);return timer;},clearTimeout:timer=>{if(timer)timer.cleared=true;}};
 Object.assign(ports,{z,ArrowRightLeft:'ArrowRightLeft',CheckCircle2:'CheckCircle2',ShipmentLink:'ShipmentLink',vehicleUseLabel,missingLockedPickupPin,DeliveryFollowUp:"DeliveryFollowUp",HandoverStatus:"HandoverStatus",dispatchOperationLabels,DispatchVehicleWork:'DispatchVehicleWork'});
 if(component==='TrackingStopField')Object.assign(ports,{MapPinPlus:'MapPinPlus',MapPin:'MapPin',Bookmark:'Bookmark'});
 if(component==='DispatchVehicleWork')Object.assign(ports,{dispatchSignal,DispatchReadiness:'Report',assignmentGroupCheck,assignmentWorkCheck,dispatchCheck,dispatchWorkPageSize,lastDispatchWorkPage,operationForSelection,scopedDispatchWork,displayStatus:value=>value,ChevronLeft:'ChevronLeft',
  assignmentShift,shiftStatus,shiftOperations,useFleetShifts:(...args)=>port.readShifts(...args),
  useTripTimeReached:until=>!!until&&Date.parse(until)<=Date.now(),
  ChevronRight:'ChevronRight',Package:'Package',X:'X',setInterval:()=>0,clearInterval:()=>{},
  useTranslation:()=>({t:(key,values)=>key.replace('{type}',values?.type||'')})});
 if(tab){
  ports.sessionStorage={getItem:key=>tab.get(key),setItem:(key,value)=>tab.set(key,value),removeItem:key=>tab.delete(key)};
  ports.location={origin:'https://loadgistic.com'};
  ports.document.referrer=ports.location.origin+'/app/tracking/'+id;
 }
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 return {calls,port,timers,listeners,render(next=props){
  props=next;cursor=0;
  const root=exports[component](props);
  const tree=component==='DispatchVehicleWork'?root.type(root.props):root;
  if(component==='DispatchVehicleWork'&&props.inDraft&&props.shiftId){
   tree.props.children=tree.props.children.map(node=>typeof node?.type==='function'?node.type(node.props):node);
  }
  queued.splice(0).forEach(fn=>fn());return tree;
 },unmount(){for(const slot of slots)slot?.cleanup?.();}};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,check=()=>true)=>nodes(tree).find(node=>node.type===type&&check(node));
const labelled=(tree,type,message)=>find(tree,type,node=>node.props['aria-label']===message||nodes(node).some(child=>child.type==='Text'&&child.props.message===message));
const map=tree=>find(tree,'TrackingLocationMap');
const secret=tree=>find(tree,'input',node=>node.props.value===issue.link.code);
async function ready(h){h.render();await settle();return h.render();}
function openTask(h,tree,message){
 const active=find(tree,'TrackingDetailDialog');
 if(active){active.props.onClose();tree=h.render();}
 labelled(tree,'button',message).props.onClick();
 return h.render();
}
test('held refresh and a failed issue readback retain saved map, drafts and once-shown credentials until recovery',async()=>{
 const h=harness();
 const sharing=view();sharing.tracking.trackingMode='LOCATION_AND_STATUS';
 h.port.request=async()=>reply(sharing);
 let tree=openTask(h,await ready(h),'Customer links');const form=labelled(tree,'form','Create customer link');find(form,'select').props.onChange({target:{value:'14'}});find(form,'input').props.onChange({target:{checked:true}});tree=h.render();
 const held=deferred();h.port.request=async(path,options)=>options?.method?reply(issue):held.promise;labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});await settle();tree=h.render();assert.ok(map(tree));assert.ok(secret(tree));assert.equal(find(labelled(tree,'form','Create customer link'),'select').props.value,14);assert.equal(h.calls.filter(call=>call.options?.method==='POST').length,1);
 held.resolve(reply(null,503));await settle();tree=h.render();assert.ok(map(tree));assert.ok(secret(tree));assert.ok(find(tree,'p',node=>node.props.role==='alert'));assert.equal(find(labelled(tree,'form','Create customer link'),'button').props.disabled,true);
 h.port.request=async()=>reply({...sharing,links:[savedLink]});labelled(tree,'button','Refresh Tracking').props.onClick();await settle();tree=h.render();assert.ok(map(tree));assert.ok(secret(tree));assert.equal(find(labelled(tree,'form','Create customer link'),'select').props.value,14);assert.equal(find(labelled(tree,'form','Create customer link'),'input').props.checked,true);assert.equal(find(labelled(tree,'form','Create customer link'),'button').props.disabled,false);assert.equal(h.calls.filter(call=>call.options?.method==='POST').length,1);h.unmount();
});
test('automatic per-load refresh checks every 20 seconds without resetting drafts, credentials or adding writes',async()=>{
 const h=harness();h.port.request=async(path,options)=>reply(options?.method?issue:{...view(),links:[savedLink],tracking:{...view().tracking,status:'IN_TRANSIT'}});let tree=openTask(h,await ready(h),'Review transporter');find(labelled(tree,'form','Publish review'),'textarea').props.onChange({target:{value:'Unsaved review'}});tree=openTask(h,tree,'Customer links');labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});await settle();tree=h.render();assert.ok(secret(tree));const timer=h.timers.find(timer=>!timer.cleared);assert.ok(timer);assert.equal(timer.delay,20000);const reads=h.calls.length;timer.fn();await settle();tree=h.render();assert.equal(h.calls.length,reads+1);assert.equal(h.calls.at(-1).options.method,undefined);assert.ok(secret(tree));tree=openTask(h,tree,'Review transporter');assert.equal(find(labelled(tree,'form','Publish review'),'textarea').props.value,'Unsaved review');assert.equal(h.calls.filter(call=>call.options.method==='POST').length,1);h.unmount();assert.ok(h.timers.every(timer=>timer.cleared||timer.fired));
});
test('refocusing a completed shipment removes the transient share controls after another window revokes the link',async()=>{
 const h=harness();let tree=await ready(h);
 assert.equal(h.timers.length,0);
 tree=openTask(h,tree,'Customer links');
 labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});
 await settle();tree=h.render();assert.ok(secret(tree));
 h.port.request=async()=>reply({...view(),links:[{...savedLink,revokedAt:'2027-01-16T08:00:00Z'}]});
 h.listeners.get('focus')();await settle();tree=h.render();
 assert.equal(secret(tree),undefined);
 assert.equal(labelled(tree,'button','Copy link'),undefined);
 assert.ok(map(tree));assert.ok(h.timers.every(timer=>timer.cleared));h.unmount();
});
test('authoritative denial clears saved map and once-shown credentials, while identity changes cannot accept late reads',async()=>{
 for(const status of[401,403,404,410]){const h=harness();let tree=openTask(h,await ready(h),'Customer links');labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});await settle();tree=h.render();assert.ok(secret(tree));h.port.request=async()=>reply(null,status);labelled(tree,'button','Refresh Tracking').props.onClick();await settle();tree=h.render();assert.equal(map(tree),undefined);assert.equal(secret(tree),undefined);h.unmount();}
 const h=harness();let tree=await ready(h);const old=deferred();h.port.request=()=>old.promise;labelled(tree,'button','Refresh Tracking').props.onClick();h.render({sessionId:shipmentId});old.resolve(reply(view()));await settle();tree=h.render();assert.equal(map(tree),undefined);assert.equal(secret(tree),undefined);h.unmount();
});
test('review uses explicit current capability and exact normal command, then renders saved review without guest/team powers',async()=>{
 const h=harness();let tree=openTask(h,await ready(h),'Review transporter');assert.equal(find(tree,'TrackingSharing'),undefined);find(labelled(tree,'form','Publish review'),'textarea').props.onChange({target:{value:'  Useful update  '}});find(labelled(tree,'form','Publish review'),'input').props.onChange({target:{checked:true}});tree=h.render();let saved=view();h.port.request=async(path,options)=>{if(options?.method){assert.equal(path,`/api/tracking/sessions/${id}/review`);assert.deepEqual(JSON.parse(options.body),{rating:5,note:'Useful update',termsAccepted:true});saved={...saved,capabilities:{...saved.capabilities,canReview:false},tracking:{...saved.tracking,review:{rating:5,note:'Useful update'}}};return reply({});}return reply(saved);};labelled(tree,'form','Publish review').props.onSubmit({preventDefault(){}});await settle();tree=h.render();assert.equal(find(tree,'TrackingDetailDialog').props.title,'Your review');assert.equal(labelled(tree,'form','Publish review'),undefined);h.unmount();
 const denied=harness();denied.port.request=async()=>reply({...view(),capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false,canReview:false,canManageTeam:false}});tree=await ready(denied);assert.equal(labelled(tree,'form','Publish review'),undefined);assert.equal(find(tree,'TrackingSharing'),undefined);denied.unmount();
});

test('owner link expiry and review rating retain distinct explicit accessible labels',async()=>{
 const h=harness();let tree=await ready(h);
 assert.equal(labelled(tree,'label','Link expiry'),undefined);assert.equal(labelled(tree,'label','Rating'),undefined);
 const selectors=['Link expiry','Rating'].map(message=>{
  tree=openTask(h,tree,message==='Link expiry'?'Customer links':'Review transporter');
  const label=labelled(tree,'label',message);assert.ok(label);assert.equal(find(label,'select'),undefined);
  const select=find(tree,'select',node=>node.props.id===label.props.htmlFor);assert.ok(select);assert.ok(label.props.htmlFor);return select;
 });
 assert.notEqual(selectors[0].props.id,selectors[1].props.id);assert.equal(selectors[0].props.value,7);assert.equal(selectors[1].props.value,5);h.unmount();
});

test('shipment list waits for the first result, retains saved cards on retry and clears private details on denial',async()=>{
 const h=harness('SessionList'),pending=deferred();
 h.port.request=()=>pending.promise;
 let tree=h.render({});
 assert.ok(find(tree,'SurfaceSkeleton'));
 assert.equal(labelled(tree,'p','No Tracking sessions yet.'),undefined);
 const unloading={...view(),tracking:{...view().tracking,status:'UNLOADING'}};
 const savedList=reply({workspaceId:null,total:1,page:1,pageCount:1,sessions:[unloading]});
 pending.resolve(savedList);
 await settle();tree=h.render();
 const card=()=>find(tree,'button',node=>node.props.className==='card tracking-session-row');
 assert.ok(labelled(card(),'span','Unloading'));card().props.onClick({currentTarget:{isConnected:true,focus(){}}});tree=h.render();
 const detail=()=>nodes(tree).find(node=>node.type?.name==='TrackingSessionManager');
 assert.equal(detail().props.sessionId,id);
 assert.equal(card(),undefined);
 assert.equal(labelled(tree,'button','Refresh Tracking'),undefined);
 detail().props.onSessionRead({...view(),revision:2});
 h.port.request=async()=>savedList;
 labelled(tree,'button','Back').props.onClick();await settle();tree=h.render();
 assert.ok(labelled(card(),'span','Completed'));
 h.port.request=async()=>savedList;
 labelled(tree,'button','Refresh Tracking').props.onClick();await settle();tree=h.render();
 assert.ok(labelled(card(),'span','Completed'));
 h.port.request=async()=>reply(null,503);
 labelled(tree,'button','Refresh Tracking').props.onClick();await settle();tree=h.render();
 assert.ok(card());assert.equal(detail(),undefined);assert.ok(find(tree,'p',node=>node.props.role==='alert'));
 h.port.request=async()=>reply(null,403);
 labelled(tree,'button','Refresh Tracking').props.onClick();await settle();tree=h.render();
 assert.equal(card(),undefined);assert.equal(detail(),undefined);
 h.port.request=async()=>reply({workspaceId:null,total:0,page:1,pageCount:1,sessions:[]});
 labelled(tree,'button','Refresh Tracking').props.onClick();await settle();tree=h.render();
 assert.ok(labelled(tree,'p','No Tracking sessions yet.'));assert.equal(find(tree,'SurfaceSkeleton'),undefined);
 h.unmount();
});

test('the authorized create button waits for hydration and can open while the session list loads',()=>{
 const h=harness('SessionList'),pending=deferred(),props={workspaceId:id,canCreate:true};
 h.port.request=()=>pending.promise;
 assert.equal(labelled(h.render(props),'button','Create Tracking session').props.disabled,true);
 const create=labelled(h.render(props),'button','Create Tracking session');
 assert.equal(create.props.disabled,false);
 create.props.onClick();
 assert.ok(nodes(h.render(props)).some(node=>node.type?.name==='CreateTrackingSession'));
 assert.equal(labelled(h.render({...props,canCreate:false}),'button','Create Tracking session'),undefined);
 h.unmount();
});

test('an unexpected workspace response cannot replace the authorized office shipment',async()=>{
 const h=harness();
 h.port.request=async()=>reply({...view(),workspaceId:shipmentId});
 h.render({workspaceId:linkId,sessionId:id});await settle();
 assert.equal(map(h.render()),undefined);
 assert.ok(labelled(h.render(),'button','Refresh Tracking'));
 h.unmount();
});

test('office can move through a handover and back to the filtered shipment list',async()=>{
 const h=harness('SessionList');
 const child=()=>nodes(h.render()).find(node=>node.type?.name==='TrackingSessionManager');
 const row={...view(),workspaceId:linkId,brokerReference:'A17-2'};
 h.port.request=async()=>reply({workspaceId:linkId,total:1,page:1,pageCount:1,sessions:[row]});
 h.render({workspaceId:linkId});await settle();
 find(h.render(),'input').props.onChange({target:{value:'A17-2'}});
 find(h.render(),'form').props.onSubmit({preventDefault(){}});
 h.render();await settle();
 find(h.render(),'button',node=>node.props['data-tracking-session']===id).props.onClick();
 child().props.openShipment(shipmentId);
 assert.equal(child().props.sessionId,shipmentId);
 assert.equal(child().props.workspaceId,linkId);
 assert.equal(child().props.initialVehicleId,undefined);
 labelled(h.render(),'button','Back').props.onClick();
 await settle();
 assert.equal(find(h.render(),'input').props.value,'A17-2');
 assert.equal(JSON.parse(h.calls.at(-1).options.body).reference,'A17-2');
 h.unmount();
});

test('return to the exact stop after following a shipment from a run',async()=>{
 const h=harness('SessionList');
 h.port.request=async()=>reply({workspaceId:linkId,total:0,page:1,pageCount:1,sessions:[]});
 h.render({workspaceId:linkId,canCreate:true,sharedShipments:{type:'Shared',props:{}}});
 await settle();
 labelled(h.render(),'button','Delivery runs').props.onClick();
 const runs=()=>find(h.render(),'DeliveryRuns').props;
 runs().setPage(2);runs().select(id);runs().openJob(shipmentId);
 const child=nodes(h.render()).find(node=>node.type?.name==='TrackingSessionManager');
 child.props.openShipment(linkId);
 labelled(h.render(),'button','Delivery run').props.onClick();
 await settle();
 assert.equal(runs().selection,id);
 assert.equal(runs().returnToStop,shipmentId);
 assert.equal(runs().page,2);
 runs().select('');assert.equal(runs().returnToStop,'');
 h.unmount();
});

test('a held handover shows the reason and keeps receipt and discrepancy drafts separate',async()=>{
 const h=harness('HandoverStatus');
 const session={...view(),state:'PENDING_PROVIDER',workspaceId:linkId,handoverState:'WAITING',canRecordHandover:true};
 assert.equal(sessionStatus.trackingManagerStatusMessage(session),'Handover pending');
 const props={session,disabled:false,refresh:async()=>true};
 const field=()=>find(h.render(),'textarea').props;
 const choice=message=>labelled(h.render(),'button',message).props.onClick();
 h.render(props);choice('Record handover');
 field().onChange({target:{value:'Aster'}});
 choice('Report an issue');assert.equal(field().value,'');
 field().onChange({target:{value:'Seal intact\nOne carton missing'}});
 choice('Received');assert.equal(field().value,'Aster');
 choice('Report an issue');assert.equal(field().value,'Seal intact\nOne carton missing');
 h.port.request=async()=>reply({state:'ISSUE'});
 const send=()=>find(h.render(),'form').props.onSubmit({preventDefault(){}});
 await Promise.all([send(),send()]);
 assert.equal(h.calls.length,1);
 assert.deepEqual(JSON.parse(h.calls[0].options.body),{sessionId:id,workspaceId:linkId,state:'ISSUE',note:'Seal intact One carton missing'});
 session.handoverState='ISSUE';session.handoverNote='Seal intact One carton missing';
 assert.equal(sessionStatus.trackingManagerStatusMessage(session),'Handover issue');
 choice('Record handover');assert.equal(field().value,'');
 assert.equal(labelled(h.render(),'button','Report an issue'),undefined);
 assert.ok(labelled(h.render(),'button','Confirm receipt'));
 h.unmount();
});

test('a partner handoff suggests a vehicle search only on the newly created request',async()=>{
 const h=harness('SessionList'),props={workspaceId:linkId,canCreate:true,initialVehicleSearch:'northstar'};
 const existing={...view(),workspaceId:linkId};
 h.port.request=async()=>reply({workspaceId:linkId,total:1,page:1,pageCount:1,sessions:[existing]});
 const child=name=>nodes(h.render()).find(node=>node.type?.name===name);
 const openExisting=()=>find(h.render(),'button',node=>node.props['data-tracking-session']===id).props.onClick();
 const back=()=>labelled(h.render(),'button','Back').props.onClick();
 h.render(props);await settle();
 openExisting();
 assert.equal(child('TrackingSessionManager').props.initialVehicleSearch,undefined);
 back();await settle();
 labelled(h.render(),'button','Create Tracking session').props.onClick();
 child('CreateTrackingSession').props.onCreated({id:shipmentId});
 assert.equal(child('TrackingSessionManager').props.initialVehicleSearch,'northstar');
 assert.equal(child('TrackingSessionManager').props.initialVehicleId,undefined);
 await settle();back();await settle();openExisting();
 assert.equal(child('TrackingSessionManager').props.initialVehicleSearch,undefined);
 h.unmount();
});

test('explicit shared collection return takes precedence over preserved route creation context',()=>{
 const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',pickup:{placeRef:'A',label:'A'},delivery:{placeRef:'B',label:'B'},extraStops:false};
 const sharedShipments={type:'SharedShipments',props:{children:[]}};
 const props={workspaceId:id,canCreate:true,initialTrip:trip,sharedShipments};
 const shared=harness('SessionList');shared.port.request=()=>deferred().promise;
 const tree=shared.render({...props,initialShared:true});
 assert.equal(find(tree,'section',node=>node.props['data-testid']==='tracking-create-view'),undefined);
 assert.ok(find(tree,'section',node=>node.props['data-testid']==='tracking-list-view'));
 assert.ok(find(tree,'SharedShipments'),'Back returns to the actual shared collection');
 assert.equal(labelled(tree,'button','Shared shipments').props['aria-pressed'],true);
 assert.equal(labelled(tree,'button','Tracking sessions').props['aria-pressed'],false);
 shared.unmount();
 const fresh=harness('SessionList');fresh.port.request=()=>deferred().promise;
 const creation=fresh.render({...props,initialShared:false});
 assert.ok(find(creation,'section',node=>node.props['data-testid']==='tracking-create-view'),'normal route action still opens creation');
 assert.deepEqual(nodes(creation).find(node=>node.type?.name==='CreateTrackingSession').props.trip,trip,'route-specific draft is retained');
 fresh.unmount();
});

test('Dispatch prepares a shipment request while ordinary Tracking creation starts without a transporter',()=>{
 const h=harness('CreateTrackingSession');
 const trip={vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',extraStops:false};
 const dispatch=h.render({workspaceId:id,trip});
 const notice='Tracking starts when the transporter accepts your request.';
 assert.ok(labelled(dispatch,'h2','Assign shipment'));
 assert.ok(labelled(dispatch,'p',notice));
 assert.ok(labelled(dispatch,'button','Continue to request'));
 assert.equal(labelled(dispatch,'button','Assign shipment'),undefined);
 const scheduled=h.render({workspaceId:id,trip:{...trip,timetable:{current:false,starts:'2027-01-02T04:00Z',ends:'2027-01-02T13:00Z'}}});
 assert.match(JSON.stringify(scheduled),/Planned route/);
 for(const picker of nodes(scheduled).filter(node=>node.type==='DatePicker')){
  assert.equal(picker.props.defaultValue,undefined);
  assert.equal(picker.props.timeZone,'Africa/Addis_Ababa');
 }
 const ordinary=h.render({workspaceId:id});
 assert.ok(labelled(ordinary,'button','Create Tracking session'));
 assert.equal(labelled(ordinary,'h2','Assign shipment'),undefined);
 assert.equal(labelled(ordinary,'p',notice),undefined);
 assert.equal(h.calls.length,0);
 h.unmount();
});

test('cancelled Dispatch creation cannot prefill the next unrelated load',()=>{
 const h=harness('SessionList'),props={workspaceId:id,canCreate:true,initialTrip:{vehicleId:shipmentId,vehicleNumber:'LG-VEH-0001',extraStops:false}};
 h.port.request=()=>deferred().promise;
 const task=()=>nodes(h.render(props)).find(node=>node.type?.name==='CreateTrackingSession');
 task().props.onCancel();
 labelled(h.render(props),'button','Create Tracking session').props.onClick();
 assert.equal(task().props.trip,undefined);
 h.unmount();
});

test('provider agreement never renders customer sharing, even with stale issue capability',async()=>{
 const h=harness();h.render({sessionId:id,sharingOnly:true,providerOnly:true});await settle();const tree=h.render();assert.equal(labelled(tree,'form','Create customer link'),undefined);assert.equal(labelled(tree,'button','Copy link'),undefined);assert.ok(labelled(tree,'p','No reporting agreement yet.'));h.unmount();
});
test('a pending shipment shows a sent request only after the request service confirms it',async()=>{
 const h=harness(),pending={...view(),state:'PENDING_PROVIDER',shipmentId:null,tracking:null,capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false,canManageRequest:true}};
 h.port.request=async()=>reply(pending);
 let tree=await ready(h);
 const status=()=>find(tree,'span',node=>node.props.role==='status'&&node.props.className==='status').props.children[0].props.message;
 assert.equal(status(),'Pending');
 const requests=find(tree,'TrackingRequests');
 for(const [state,label] of [['NOT_REQUESTED','Not assigned to a vehicle'],['REQUESTED','Request sent'],['DECLINED','Declined'],['WITHDRAWN','Withdrawn']]){
  requests.props.onRequestStatusChange({sessionId:id,revision:pending.revision,status:state});
  tree=h.render();assert.equal(status(),label);
 }
 h.unmount();
 const expired=harness();expired.port.request=async()=>reply({...pending,requestExpired:true});
 tree=await ready(expired);assert.equal(status(),'This tracking request has expired.');
 assert.equal(find(tree,'TrackingRequests'),undefined);expired.unmount();
});

test('pending assignment uses its own capability when customer sharing is unavailable',async()=>{
 const h=harness();h.port.request=async()=>reply({...view(),state:'PENDING_PROVIDER',shipmentId:null,tracking:null,capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false,canManageRequest:true}});const tree=await ready(h);assert.ok(find(tree,'TrackingRequests'));assert.equal(labelled(tree,'button','Customer links'),undefined);h.unmount();
});


test('copying a link records sharing intent while copying its separate code is clipboard-only',async()=>{
 const h=harness();let tree=openTask(h,await ready(h),'Customer links');labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});await settle();tree=h.render();const before=h.calls.length;
 labelled(tree,'button','Copy code').props.onClick();await settle();assert.equal(h.calls.length,before);
 labelled(tree,'button','Copy link').props.onClick();await settle();assert.equal(h.calls.at(-1).path,'/api/tracking/activity');const command=JSON.parse(h.calls.at(-1).options.body);assert.equal(command.action,'SHARE');assert.equal(command.sessionId,id);assert.equal(command.linkId,linkId);assert.match(command.openId,/^[a-f0-9-]{36}$/);h.unmount();
});

test('pending requester and reporting agreement retain distinct reconciliation identities',async()=>{
 const h=harness();h.port.request=async()=>reply({...view(),state:'PENDING_PROVIDER',shipmentId:null,tracking:null,continuityTerms:{accepted:null,proposed:null,canPropose:true,canDecide:false},capabilities:{canIssueLink:true,canRevokeLink:true,canAcceptProvider:false,canManageRequest:true}});const tree=await ready(h);const request=find(tree,'TrackingRequests'),agreement=find(tree,'TrackingAgreementDetails');assert.ok(request);assert.ok(agreement);assert.notEqual(request.props.key,agreement.props.key);h.unmount();
});

test('shipment binding can retry an uncertain response and requires exact shipment/workspace readback',async()=>{
 const h=harness('TrackingShipmentLinks');h.port.request=async()=>{throw Error('response lost');};let tree=h.render({shipmentId,providerOnly:true});labelled(tree,'button','Tracking agreement').props.onClick();await settle();tree=h.render();assert.equal(labelled(tree,'button','Try again').props.disabled,false);assert.equal(find(tree,'TrackingDetailDialog'),undefined);
 h.port.request=async()=>reply({...view(),shipmentId:linkId});labelled(tree,'button','Try again').props.onClick();await settle();tree=h.render();assert.equal(find(tree,'TrackingDetailDialog'),undefined);
 h.port.request=async()=>reply(view());labelled(tree,'button','Try again').props.onClick();await settle();tree=h.render();assert.equal(find(tree,'TrackingDetailDialog').props.title,'Tracking agreement');assert.equal(h.calls.length,3);assert.deepEqual(JSON.parse(h.calls[0].options.body),JSON.parse(h.calls[2].options.body));h.unmount();
 const scoped=harness('TrackingShipmentLinks');scoped.port.request=async()=>reply(view());tree=scoped.render({shipmentId,workspaceId:linkId});labelled(tree,'button','Customer links').props.onClick();await settle();tree=scoped.render();assert.equal(find(tree,'TrackingDetailDialog'),undefined);assert.ok(labelled(tree,'button','Try again'));scoped.unmount();
});
test('late binding for the previous shipment cannot open a dialog on the next record',async()=>{
 const h=harness('TrackingShipmentLinks'),pending=deferred();h.port.request=()=>pending.promise;let tree=h.render({shipmentId,providerOnly:true});labelled(tree,'button','Tracking agreement').props.onClick();h.render({shipmentId:linkId,providerOnly:true});pending.resolve(reply(view()));await settle();tree=h.render();assert.equal(find(tree,'TrackingDetailDialog'),undefined);assert.equal(labelled(tree,'button','Tracking agreement').props.disabled,false);h.unmount();
});

test('linked agreement retains its exact manager through Close, blocks busy exits and cancels another record scope',async()=>{
 const h=harness('TrackingShipmentLinks');h.port.request=async()=>reply(view());
 let tree=h.render({shipmentId,providerOnly:true});labelled(tree,'button','Tracking agreement').props.onClick();await settle();tree=h.render();
 const manager=nodes(tree).find(node=>node.type?.name==='TrackingSessionManager');assert.ok(manager);assert.equal(manager.props.active,true);
 manager.props.onTaskBusyChange(true);tree=h.render();let dialog=find(tree,'TrackingDetailDialog');assert.equal(dialog.props.busy,true);dialog.props.onClose();assert.equal(find(h.render(),'TrackingDetailDialog').props.open,true);
 manager.props.onTaskBusyChange(false);tree=h.render();find(tree,'TrackingDetailDialog').props.onClose();tree=h.render();
 const retained=nodes(tree).find(node=>node.type?.name==='TrackingSessionManager');assert.equal(retained.props.sessionId,manager.props.sessionId);assert.equal(retained.props.key,manager.props.key);assert.equal(retained.props.active,false);assert.equal(find(tree,'TrackingDetailDialog').props.open,false);
 const bindings=h.calls.length;labelled(tree,'button','Tracking agreement').props.onClick();tree=h.render();assert.equal(find(tree,'TrackingDetailDialog').props.open,true);assert.equal(h.calls.length,bindings);
 tree=h.render({shipmentId:linkId,providerOnly:true});assert.equal(find(tree,'TrackingDetailDialog'),undefined);h.unmount();
});

test('closed manager pauses polling and writes while retaining uncertain link draft until a fresh authorized reopen',async()=>{
 const h=harness();let tree=openTask(h,await ready(h),'Customer links');find(labelled(tree,'form','Create customer link'),'select').props.onChange({target:{value:'14'}});tree=h.render();
 h.port.request=async(path,options)=>{if(options?.method)throw Error('response lost');return reply(view());};labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});await settle();
 tree=h.render({sessionId:id,active:false});const posts=h.calls.filter(call=>call.options?.method==='POST').length;labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});await settle();assert.equal(h.calls.filter(call=>call.options?.method==='POST').length,posts);assert.equal(find(labelled(h.render(),'form','Create customer link'),'select').props.value,14);
 const read=deferred();h.port.request=()=>read.promise;tree=h.render({sessionId:id,active:true});await settle();tree=h.render();labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});assert.equal(h.calls.filter(call=>call.options?.method==='POST').length,posts);
 read.resolve(reply(view()));await settle();tree=h.render();assert.equal(find(labelled(tree,'form','Create customer link'),'select').props.value,14);assert.equal(h.calls.filter(call=>call.options?.method==='POST').length,posts);h.unmount();
});

test('overview keeps facts/agreement in a record task and direct authorized unloading proof next to approval',async()=>{
 const h=harness();const event={id:linkId,status:'UNLOADING',note:'',createdAt:'2027-01-15T08:00:00Z',hasProof:true};
 h.port.request=async()=>reply({...view(),capabilities:{...view().capabilities,canApprove:true,canReadProof:true},tracking:{...view().tracking,status:'UNLOADING',events:[event]}});
 const tree=await ready(h);assert.ok(find(tree,'RecordTaskDialog',node=>node.props.title==='Shipment details'));
 const approvalSection=nodes(tree).find(node=>node.type==='section'&&node.props['aria-label']==='Approve unloading');assert.ok(approvalSection);const proof=find(approvalSection,'TrackingProofLink');assert.equal(proof.props.eventId,linkId);assert.equal(proof.props.endpoint,`/api/tracking/sessions/${id}/proof/${linkId}`);assert.ok(labelled(approvalSection,'button','Approve unloading'));assert.equal(labelled(tree,'button','Shipment progress').props['aria-haspopup'],'dialog');h.unmount();
});

test('expired links are history without an available revoke or cutoff action',async()=>{
 const h=harness();
 const old={...savedLink,createdAt:'2020-01-01T00:00:00Z',expiresAt:'2020-01-02T00:00:00Z'};
 h.port.request=async()=>reply({...view(),links:[old]});
 const tree=openTask(h,await ready(h),'Customer links');
 assert.ok(find(tree,'Text',node=>node.props.message==='Expired'));
 assert.equal(labelled(tree,'button','Revoke link'),undefined);
 assert.equal(find(tree,'CustomerTrackingAccess'),undefined);
 h.unmount();
});

test('team verification appears only inside Customer links and keeps revocation available',async()=>{
 for(const team of [id,null]){
  const h=harness(),data=view();
  data.workspaceId=team;data.tracking.status='IN_TRANSIT';
  data.capabilities.canIssueLink=false;data.capabilities.teamLinkVerificationRequired=true;
  data.links=[{...savedLink,expiresAt:new Date(Date.now()+60000).toISOString()}];
  h.port.request=async()=>reply(data);
  h.render({sessionId:id,workspaceId:team});await settle();
  const message=team?customerLinks.customerLinkGuide.team:customerLinks.customerLinkGuide.partner;
  const overview=h.render();
  assert.equal(labelled(overview,'p',message),undefined);
  const tree=openTask(h,overview,'Customer links');
  assert.ok(labelled(tree,'p',message));
  assert.equal(labelled(tree,'form','Create customer link'),undefined);
  assert.ok(labelled(tree,'button','Revoke link'));
  assert.equal(labelled(tree,'a','Business documents')?.props.href,team?'/app/business/account#business-documents':undefined);
  assert.match(h.calls[0].path,/teamLinks=1/);
  h.unmount();
 }
});
test('an approval change refreshes link capabilities without retrying issue',async()=>{
 const h=harness(),data=view();
 data.workspaceId=id;data.tracking.status='IN_TRANSIT';
 h.port.request=async()=>reply(data);
 const tree=openTask(h,await ready(h),'Customer links');
 data.capabilities.canIssueLink=false;data.capabilities.teamLinkVerificationRequired=true;
 h.port.request=async(_,options)=>options?.method==='POST'
  ?{response:{ok:false,status:403},data:{ok:false,error:{code:'TRACKING_TEAM_VERIFICATION_REQUIRED'}}}:reply(data);
 labelled(tree,'form','Create customer link').props.onSubmit({preventDefault(){}});await settle();
 const refreshed=h.render();
 assert.ok(labelled(refreshed,'p',customerLinks.customerLinkGuide.team));
 assert.equal(labelled(refreshed,'form','Create customer link'),undefined);
 assert.equal(h.calls.filter(call=>call.options.method==='POST').length,1);
 h.unmount();
});
test('direct customer links need a fresh fleet capability, including when the previous server reported link rights',async()=>{
 for(const needs of [undefined,['FLEET_MINIMUM','VEHICLE_AUTHORITY'],[]]){
  const h=harness(),data=view();data.capabilities.directLinkRequirements=needs;
  data.capabilities.canIssueLink=!needs?.length;
  h.port.request=async()=>reply(data);
  h.render({sessionId:id,sharingOnly:true,directCustomer:true});await settle();
  const tree=h.render();
  assert.equal(Boolean(labelled(tree,'form','Create customer link')),needs?.length===0);
  assert.equal(Boolean(labelled(tree,'li',customerLinks.customerLinkChecklist.FLEET_MINIMUM)),Boolean(needs?.length));
  assert.equal(Boolean(labelled(tree,'a','Your documents')),Boolean(needs?.length));
  assert.equal(find(tree,'TrackingAgreementDetails'),undefined);
  h.unmount();
 }
});

test('fleet links offer approximate location only for a location-enabled shipment',async()=>{
 for(const enabled of [false,true]){
  const h=harness(),data=view();
  data.capabilities.directLinkRequirements=[];
  data.tracking.trackingMode=enabled?'LOCATION_AND_STATUS':'STATUS_ONLY';
  h.port.request=async()=>reply(data);
  h.render({sessionId:id,sharingOnly:true,directCustomer:true});await settle();
  const tree=h.render();
  assert.equal(Boolean(labelled(tree,'label',customerLinks.customerLinkGuide.location)),enabled);
  h.unmount();
 }
});

test('private stop details bind to the loaded workspace and stay out of shared link tools',async()=>{
 const h=harness();
 h.port.request=async()=>reply({...view(),workspaceId:shipmentId});
 const props={sessionId:id,workspaceId:shipmentId};
 h.render(props);await settle();
 const details=find(h.render(props),'PrivateTrackingStops');
 assert.equal(details.props.workspaceId,shipmentId);
 assert.equal(details.props.sessionId,id);
 assert.deepEqual(details.props.placeRefs,['A','B']);
 assert.equal(find(h.render({...props,sharingOnly:true}),'PrivateTrackingStops'),undefined);
 h.unmount();
});

test('vehicle use is independent of the selected group and permits an undecided request',async()=>{
 for(const vehicleUse of ['', 'SHARED','EXCLUSIVE']){
  const h=harness('CreateTrackingSession');
  const trip={pickup:{placeRef:'A',label:'A'},delivery:{placeRef:'B',label:'B'},vehicleNumber:'LG-VEH-0001',extraStops:false,dispatchGroup:linkId};
  const tree=h.render({workspaceId:id,trip,canManageTeam:false});
  const selector=find(labelled(tree,'label','Vehicle use'),'select');
  assert.equal(selector.props.name,'vehicleUse');
  assert.equal(selector.props.value,'');
  assert.deepEqual(selector.props.children.map(option=>option.props.value),['','SHARED','EXCLUSIVE']);
  h.port.request=async()=>reply({...view(),workspaceId:id,state:'PENDING_PROVIDER',shipmentId:null,tracking:null});
  const submit=pickup=>find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:{cargo:'Coffee',delivery:'2027-01-22',pickup,vehicleUse}});
  if(vehicleUse==='EXCLUSIVE'){await submit('');assert.equal(h.calls.length,0);}
  await submit('2027-01-22');
  const body=JSON.parse(h.calls[0].options.body);
  assert.ok(!Object.hasOwn(body,'dispatchOperation')&&!Object.hasOwn(body,'dispatchGroup'));
  assert.equal(body.vehicleUse,vehicleUse||undefined);
  h.unmount();
 }
});

test('a group filter never proposes customer terms to staff',async()=>{
 const h=harness('DispatchVehicleWork'),choices=[];
 const props={inDraft:true,workspaceId:id,vehicleId:shipmentId,groupId:linkId,onShipmentType:value=>choices.push(value)};
 const work={workspaceId:id,vehicleId:shipmentId,groups:[{id:linkId,operation:'LOCAL'}],activeCount:0,pendingCount:0,shipments:[]};
 h.port.request=async()=>reply(work);
 const suggestion=tree=>find(tree,'button',node=>node.props.children.includes('Use Local delivery'));
 assert.equal(suggestion(h.render(props)),undefined);
 await settle();
 assert.equal(h.calls[0].path,'/api/business-workspaces/'+id+'/dispatch-groups/vehicles/'+shipmentId);
 assert.equal(suggestion(h.render({...props,groupId:id})),undefined);
 assert.equal(suggestion(h.render({...props,groupId:undefined})),undefined);
 assert.equal(suggestion(h.render({...props,inDraft:false})),undefined);
 assert.deepEqual(choices,[]);
 assert.equal(suggestion(h.render(props)),undefined);
 for(const next of [reply({...work,groups:[]}),reply({...work,workspaceId:linkId}),reply({...work,vehicleId:id}),reply(null,403)]){
  h.port.request=async()=>next;
  await h.listeners.get('visibilitychange')();
  assert.equal(suggestion(h.render()),undefined);
 }
 assert.deepEqual(choices,[]);
 h.unmount();
});

test('a second delivery keeps the pickup private, a transfer starts at the previous destination',()=>{
 const session={...view(),workspaceId:id,canAddDelivery:true,vehicleUse:'EXCLUSIVE',pickupDate:'2027-01-17',deliveryDate:'2027-01-18',brokerReference:'shop A'};
 const first={placeRef:'A',placeLabel:'Town',label:'Bakery',latitude:9,longitude:38,instructions:'Only for shop A',windowStart:'09:00',windowEnd:'09:30'};
 const second={...first,placeRef:'B',label:'Yard',longitude:39};
 const stops=[first,second];
 const delivery=nextDelivery(session,'delivery',stops);
 assert.equal(delivery.relatedSessionId,session.id);
 assert.equal(delivery.pickup.input.pin.label,'Bakery');
 assert.equal(delivery.pickup.input.windowStart,'09:00');
 assert.equal(delivery.pickup.input.instructions,undefined);
 assert.equal(delivery.brokerReference,undefined);
 assert.equal(nextDelivery(session,'handover',stops),null);
 assert.equal(nextDelivery(session,'delivery',stops.slice().reverse()),null);
 assert.equal(nextDelivery({...session,canAddDelivery:false},'delivery',stops),null);
 const onward=nextDelivery({...session,canAddHandover:true},'handover',stops);
 assert.equal(onward.handoverFromId,id);
 assert.equal(onward.pickup.input.pin.label,'Yard');
 assert.equal(onward.pickup.input.windowStart,undefined);
 assert.equal(onward.pickupDate,'');
 assert.equal(onward.vehicleUse,undefined);
});

test('a locked city-only pickup explains why an in-city delivery cannot be added',async()=>{
 const pickup={input:{placeRef:'Batu'},placeLabel:'Batu'};
 for(const source of [{handoverFromId:id},{relatedSessionId:id},{}]){
  const followUp={...source,pickup,pickupDate:'2027-01-22'};
  const h=harness('CreateTrackingSession');
  const tree=h.render({workspaceId:id,followUp});
  nodes(tree).find(node=>node.type==='TrackingStopField'&&node.props.name==='delivery').props.onChange(pickup);
  await find(h.render(),'form').props.onSubmit({preventDefault(){},currentTarget:{cargo:'Coffee',pickup:'2027-01-22',delivery:'2027-01-22'}});
  assert.equal(h.calls.length,0);
  const error=JSON.stringify(h.render());
  assert.match(error,source.handoverFromId||source.relatedSessionId?/saved without a pin and cannot be changed/:/drop a different pin/);
  assert.equal(missingLockedPickupPin(followUp,[pickup.input,{placeRef:'Hawassa'},pickup.input]),false);
  assert.equal(missingLockedPickupPin({...followUp,pickup:{input:{...pickup.input,pin:{label:'Depot'}}}},[pickup.input,pickup.input]),false);
  h.unmount();
 }
});

test('saved shipment details display the server-confirmed dispatch type',async()=>{
 const h=harness();
 h.port.request=async()=>reply({...view(),dispatchOperation:'TERMINAL'});
 const tree=await ready(h);
 const driver=labelled(tree,'div','Driver’s shipment reference');
 assert.ok(nodes(driver).some(node=>node.type==='dd'&&node.props.children.includes(view().tracking.code)));
 const details=labelled(tree,'div','Shipment type');
 assert.ok(nodes(details).some(node=>node.type==='dd'&&node.props.children.includes(dispatchOperationLabels.TERMINAL)));
 h.unmount();
});

test('shipment retry preserves the exact request and private stop choices after a lost reply',async()=>{
 const h=harness('CreateTrackingSession');
 const props={workspaceId:id,trip:{pickup:{placeRef:'A',label:'A'},delivery:{placeRef:'B',label:'B'},vehicleNumber:'LG-VEH-0001',extraStops:false}};
 const submit=(tree,pickup='2027-01-22')=>find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:{cargo:'Coffee',pickup,delivery:'2027-01-22',vehicleUse:'SHARED'}});
 let tree=h.render(props);
 const stops=nodes(tree).filter(item=>item.type==='TrackingStopField');
 assert.deepEqual(stops.map(item=>item.props.value.input.placeRef),['A','','B']);
 stops[0].props.onChange({placeLabel:'A',input:{placeRef:'A',pin:{label:'Gate 1',latitude:9,longitude:38},instructions:'Ask for the dock lead',windowStart:'11:30',windowEnd:'12:30'}});
 await submit(h.render(),'');tree=h.render();
 assert.equal(h.calls.length,0);
 assert.match(JSON.stringify(tree),/Choose a pickup date for the pickup window/);
 const picker=nodes(tree).find(node=>node.type==='DatePicker'&&node.props.name==='pickup');
 assert.equal(picker.props.keepLabel,true);
 assert.equal(picker.props.required,true,'an explicit pickup window requires a pickup date');
 picker.props.onChange('2027-01-22');
 assert.doesNotMatch(JSON.stringify(h.render()),/Choose a pickup date for the pickup window/);
 h.port.request=async()=>{throw Error('Lost reply')};
 await submit(h.render());tree=h.render();
 assert.equal(find(tree,'fieldset').props.disabled,true);
 const first=JSON.parse(h.calls.at(-1).options.body);
 assert.match(first.clientRequestId,/^[0-9a-f-]{36}$/);
 assert.equal(first.route.length,2);
 assert.equal(first.vehicleUse,'SHARED');
 assert.equal(first.route[0].instructions,'Ask for the dock lead');
 assert.equal(first.route[0].windowEnd,'12:30');
 assert.equal(first.route[0].pin.label,'Gate 1');
 assert.deepEqual(first.route[1],{placeRef:'B'});
 const created={...view(),workspaceId:id,state:'PENDING_PROVIDER',shipmentId:null,tracking:null};
 let saved;h.port.request=async()=>reply(created);
 tree=h.render({...props,onCreated:value=>{saved=value;}});
 await labelled(tree,'button','Retry this shipment').props.onClick();await settle();
 assert.equal(h.calls.length,2);
 assert.equal(h.calls[1].options.body,h.calls[0].options.body);
 assert.equal(saved.id,created.id);
 h.unmount();
});

test('same city requires distinct points and submits only the saved stop ID with the city',async()=>{
 const h=harness('CreateTrackingSession');
 const city={placeRef:'A',label:'A'};
 const props={workspaceId:id,trip:{pickup:city,delivery:city,vehicleNumber:'LG-VEH-0001',extraStops:false}};
 const submit=()=>find(h.render(),'form').props.onSubmit({preventDefault(){},currentTarget:{cargo:'Coffee',delivery:'2027-01-22'}});
 const field=i=>nodes(h.render()).filter(row=>row.type==='TrackingStopField')[i].props;
 const edit=i=>{field(i).onEdit();return find(h.render(),'TrackingStopEditor').props;};
 const saved={id:linkId,placeRef:'A',placeLabel:'A',label:'Dock one',latitude:9,longitude:38,saveAs:'PICKUP'};
 h.render({...props,canManageTeam:false});
 const delegated=edit(0);
 assert.equal(delegated.allowRemove,false);
 delegated.onApply({placeLabel:'A',input:{placeRef:'A',savedStopId:saved.id},saved});
 await submit();
 assert.equal(h.calls.length,0);
 edit(2).onApply({placeLabel:'A',input:{placeRef:'A',pin:{label:'Dock two',latitude:9.1,longitude:38}}});
 h.port.request=async()=>({response:{ok:false,status:409},data:{ok:false,error:{code:'TRACKING_SAVED_STOP_NOT_FOUND'}}});
 await submit();
 const body=JSON.parse(h.calls[0].options.body);
 assert.deepEqual(body.route[0],{placeRef:'A',savedStopId:saved.id});
 assert.equal(body.route[1].pin.label,'Dock two');
 assert.equal(find(h.render(),'fieldset').props.disabled,false);
 h.render({...props,canManageTeam:true});
 const editor=edit(0);
 assert.equal(editor.allowRemove,true);
 editor.onRemove(saved.id);editor.onClose();
 assert.deepEqual(field(0).value.input,{placeRef:'A',pin:{label:'Dock one',latitude:9,longitude:38}});
 h.unmount();
});

test('a return via a different city keeps both endpoints, and a request conflict prevents an accidental second shipment',async()=>{
 const h=harness('CreateTrackingSession');
 const city={placeRef:'A',label:'A'};
 const props={workspaceId:id,trip:{pickup:city,passing:{placeRef:'B',label:'B'},delivery:city,vehicleNumber:'LG-VEH-0001',extraStops:false}};
 const submit=()=>find(h.render(),'form').props.onSubmit({preventDefault(){},currentTarget:{cargo:'Coffee',delivery:'2027-01-22'}});
 h.render(props);
 h.port.request=async()=>({response:{ok:false,status:409},data:{ok:false,error:{code:'TRACKING_REQUEST_CONFLICT'}}});
 await submit();
 assert.deepEqual(JSON.parse(h.calls[0].options.body).route,[{placeRef:'A'},{placeRef:'B'},{placeRef:'A'}]);
 assert.equal(find(h.render(),'fieldset').props.disabled,true);
 await submit();
 assert.equal(h.calls.length,1);
 h.unmount();
});

const workloadProps={workspaceId:id,vehicleId:shipmentId,groupId:linkId,vehicleNumber:'LG-VEH-F0102'};
const workload=(page=1,total=6)=>({
 workspaceId:id,vehicleId:shipmentId,groups:[{id:linkId,operation:'LOCAL'}],
 activeCount:total,pendingCount:1,...(page>1?{page}:{}),
 shipments:Array.from({length:Math.min(3,total-3*(page-1))},(_,offset)=>{
  const index=3*(page-1)+offset+1;
  return {id:'21000000-0000-4000-8000-00000000000'+index,reference:'Shipment '+index,
   origin:'Adama',destination:'Addis Ababa',status:'IN_TRANSIT'};
 }),
});
const workloadRange=tree=>find(tree,'Text',node=>node.props.message==='{first}–{last} of {total} active shipments')?.props.values;
const openWorkload=async(h,props=workloadProps)=>{
 h.render(props);await settle();
 find(h.render(),'button',button=>button.props['data-testid']==='dispatch-work').props.onClick();
 return h.render();
};

test('a timed-out workload read retries once for the same vehicle and never retries a denial',async()=>{
 for(const failure of ['recovered','timed out again','denied']){
  const h=harness('DispatchVehicleWork');
  let attempts=0;
  h.port.request=async()=>{
   attempts++;
   if(failure==='denied')return {response:{ok:false,status:403},data:{ok:false}};
   if(attempts===1||failure==='timed out again')throw Error('REQUEST_TIMEOUT');
   return reply(workload());
  };
  h.render(workloadProps);await settle();
  assert.equal(attempts,failure==='denied'?1:2);
  assert.equal(new Set(h.calls.map(call=>call.path)).size,1);
  assert.equal(!!find(h.render(),'button',button=>button.props['data-testid']==='dispatch-work'),failure==='recovered');
  h.unmount();
 }
});

test('vehicle workload pages through every active job and links only current dispatch identifiers',async()=>{
 const h=harness('DispatchVehicleWork');
 h.port.request=async path=>reply(workload(path.endsWith('?page=2')?2:1));
 let tree=await openWorkload(h);
 const first='/api/business-workspaces/'+id+'/dispatch-groups/vehicles/'+shipmentId;
 assert.equal(h.calls[0].path,first);
 assert.deepEqual(workloadRange(tree),{first:1,last:3,total:6});
 assert.equal(labelled(tree,'button','Previous page').props.disabled,true);
 const hrefs=tree=>nodes(tree).filter(node=>node.type==='a').map(link=>link.props.href);
 const expected=page=>[...workload(page).shipments.map(row=>
  '/app/tracking/'+row.id+'?fromDispatch='+id+'&vehicleId='+shipmentId+'&dispatchGroup='+linkId),'/app/business/tracking'];
 assert.deepEqual(hrefs(tree),expected(1));
 const next=labelled(tree,'button','Next page');
 assert.equal(next.props.type,'button');
 next.props.onClick();
 const waiting=h.render();
 assert.ok(find(waiting,'SurfaceSkeleton'));
 assert.ok(labelled(waiting,'button','Next page').props.disabled);
 assert.deepEqual(hrefs(waiting),['/app/business/tracking']);
 await settle();tree=h.render();
 assert.equal(h.calls.at(-1).path,first+'?page=2');
 assert.deepEqual(workloadRange(tree),{first:4,last:6,total:6});
 assert.equal(labelled(tree,'button','Next page').props.disabled,true);
 assert.deepEqual(hrefs(tree),expected(2));
 assert.ok(labelled(tree,'a','All team shipments'));
 await h.listeners.get('visibilitychange')();
 assert.equal(h.calls.at(-1).path,first+'?page=2');
 labelled(tree,'button','Previous page').props.onClick();
 h.render();await settle();
 assert.equal(h.calls.at(-1).path,first);
 assert.deepEqual(hrefs(h.render()),expected(1));
 const stale=h.render({...workloadProps,groupId:shipmentId});
 assert.equal(find(stale,'a').props.href.includes('dispatchGroup'),false);
 h.unmount();
});

test('workload guidance uses the selected live membership and does not mistake a preferred area for a current offer',async()=>{
 const h=harness('DispatchVehicleWork');
 h.port.request=async()=>reply({...workload(1,0),groups:[{id:linkId,operation:'LOCAL'},{id:id,operation:'TERMINAL'}]});
 const props={...workloadProps,facts:{status:'EMPTY',hasRoute:false}};
 const advice=tree=>find(tree,'p')?.props.children[0];
 assert.match(advice(await openWorkload(h,props)),/service area/);
 const localArea={until:new Date(Date.now()+3600000).toISOString()};
 assert.match(advice(h.render({...props,groupId:id})),/depot/);
 assert.match(advice(h.render({...props,groupId:undefined,facts:{...props.facts,localArea}})),/pickup pin/);
 assert.match(advice(h.render({...props,facts:{...props.facts,localArea:{until:'2005-01-01T00:00:00Z'}}})),/Confirm space and location/);
 assert.match(advice(h.render({...props,groupId:shipmentId})),/Confirm the route/);
 h.unmount();
});

test('a selected group can guide a first dispatch before opening the workload and a stale group cannot',async()=>{
 const h=harness('DispatchVehicleWork');
 h.port.request=async()=>reply({...workload(1,0),pendingCount:0});
 const edits=[];
 const props={...workloadProps,inDraft:true,onStop:value=>edits.push(value)};
 h.render(props);await settle();
 const check=tree=>find(tree,'Text',node=>node.props.message==='Pin delivery stop');
 const shortcut=find(h.render(),'button',node=>node.props['aria-haspopup']==='dialog');
 shortcut.props.onClick();
 assert.deepEqual(edits,['pin']);
 assert.equal(find(h.render(),'Report').props.reading.reported,false);
 assert.ok(check(h.render()));
 assert.equal(find(h.render(),'button').props['aria-expanded'],false);
 assert.equal(check(h.render({...props,groupId:id})),undefined);
 assert.equal(check(h.render({...props,groupId:undefined})),undefined);
 assert.ok(h.calls.every(call=>!call.options.method));
 h.unmount();
});

test('draft guidance follows the authenticated shift and withdraws promptly without falling back to another group',async()=>{
 const h=harness('DispatchVehicleWork');
 const number=workloadProps.vehicleNumber,shiftId='16000000-0000-4000-8000-000000000004';
 const shift={id:shiftId,number,vehicleId:shipmentId,point:'Gate B',operation:'TERMINAL',status:'SENT',endsAt:'2099-01-02T00:00:00Z'};
 const board={workspaceId:id,vehicleId:null,canPlan:true,vehicles:[{number,vehicleId:shipmentId,until:'2099-01-03T00:00:00Z'}],shifts:[shift]};
 let current=board;
 const edits=[];
 h.port.request=async()=>reply(workload(1,0));
 h.port.readShifts=(scope,open,groups)=>{
  assert.deepEqual(scope,{workspaceId:id});assert.equal(open,true);assert.equal(groups,false);
  return {board:current,error:'',loading:false};
 };
 h.render({...workloadProps,inDraft:true,shiftId,onStop:value=>edits.push(value)});await settle();
 const shortcut=()=>find(h.render(),'button',node=>node.props['aria-haspopup']==='dialog');
 shortcut().props.onClick();
 assert.deepEqual(edits,['depot']);
 current={...board,shifts:[]};
 assert.equal(shortcut(),undefined);
 assert.ok(labelled(h.render(),'button','Refresh'));
 current={...board,shifts:[{...shift,operation:'LOCAL'}]};
 shortcut().props.onClick();
 assert.deepEqual(edits,['depot','pin']);
 assert.ok(h.calls.every(call=>!call.options.method));
 h.unmount();
});

test('the draft check follows the proposed vehicle use, independent of previous group types',async()=>{
 const h=harness('DispatchVehicleWork');
 h.port.request=async()=>reply(workload(1,2));
 const draft={...workloadProps,inDraft:true,vehicleUse:'EXCLUSIVE'};
 let tree=await openWorkload(h,draft);
 assert.ok(find(tree,'Text',node=>node.props.message==='Check when existing work ends.'));
 tree=h.render({...draft,vehicleUse:'SHARED'});
 assert.ok(find(tree,'Text',node=>node.props.message==='Check remaining space and delivery order.'));
 assert.equal(find(tree,'a'),undefined);
 assert.equal(assignmentWorkCheck(0,'EXCLUSIVE'),'');
 h.unmount();
});

test('vehicle workload never submits or leaves an open draft and refreshes a shrinking last page',async()=>{
 const h=harness('DispatchVehicleWork');
 h.port.request=async path=>reply(workload(path.endsWith('?page=2')?2:1,4));
 let tree=await openWorkload(h,{...workloadProps,inDraft:true});
 assert.equal(find(tree,'a'),undefined);
 labelled(tree,'button','Next page').props.onClick();h.render();await settle();tree=h.render();
 assert.deepEqual(find(tree,'Text',node=>node.props.message==='{shown} of {total} active shipments').props.values,{shown:4,total:4});
 assert.equal(find(tree,'a'),undefined);
 assert.ok(nodes(tree).filter(node=>node.type==='button').every(button=>button.props.type==='button'));
 h.port.request=async()=>reply({...workload(1,2),page:1});
 await h.listeners.get('visibilitychange')();tree=h.render();
 assert.equal(workloadRange(tree),undefined);
 assert.equal(labelled(tree,'button','Next page'),undefined);
 h.port.request=async()=>reply(workload(1,0));
 await h.listeners.get('visibilitychange')();tree=h.render();
 assert.ok(!h.calls.at(-1).path.includes('?'));
 assert.ok(find(tree,'Text',node=>node.props.message==='No active shipments.'));
 h.unmount();
});

test('vehicle workload rejects a stale scope or page and ignores a late page after vehicle selection changes',async()=>{
 for(const bad of [reply({...workload(2),workspaceId:linkId}),reply({...workload(2),vehicleId:id}),reply(workload()),reply(null,403)]){
  const h=harness('DispatchVehicleWork');
  h.port.request=async()=>reply(workload());
  const tree=await openWorkload(h);
  h.port.request=async()=>bad;
  labelled(tree,'button','Next page').props.onClick();h.render();await settle();
  const denied=h.render();
  assert.equal(find(denied,'a'),undefined);
  assert.ok(labelled(denied,'button','Try again'));
  h.unmount();
 }
 const h=harness('DispatchVehicleWork');
 h.port.request=async()=>reply(workload());
 const tree=await openWorkload(h),held=deferred();
 h.port.request=async()=>held.promise;
 labelled(tree,'button','Next page').props.onClick();h.render();
 const interrupted=h.calls.at(-1);
 h.unmount();
 assert.ok(interrupted.options.signal.aborted);
 held.resolve(reply(workload(2)));await settle();
 assert.equal(find(h.render(),'a',node=>node.props.href.includes(workload(2).shipments[0].id)),undefined);
 h.unmount();
});

test('vehicle workload restores only the same authorized vehicle, group and page once, never a cached record',async()=>{
 const tab=new Map(),h=harness('DispatchVehicleWork',tab);
 h.port.request=async path=>reply(workload(path.endsWith('?page=2')?2:1));
 const tree=await openWorkload(h);
 assert.ok(find(tree,'strong',node=>node.props.children.includes(workloadProps.vehicleNumber)));
 labelled(tree,'button','Next page').props.onClick();h.render();await settle();
 const link=find(h.render(),'a');
 link.props.onClick({button:0,ctrlKey:true});
 assert.equal(tab.size,0);
 link.props.onClick({button:0});
 h.unmount();
 assert.equal(tab.size,1);
 const [key,raw]=[...tab][0];
 const hint=JSON.parse(raw);
 assert.deepEqual(Object.keys(hint).sort(),['page','scope','until']);
 assert.equal(hint.page,2);
 assert.equal(hint.scope,[id,shipmentId,linkId].join('/'));
 for(const [change,entry,expected] of [
  [{},hint,2],[{groupId:id},hint,1],[{vehicleId:id},hint,1],[{workspaceId:shipmentId},hint,1],
  [{},{...hint,until:0},1],[{},{...hint,page:'2'},1],[{},{...hint,page:10000},1],
 ]){
  const storage=new Map([[key,JSON.stringify(entry)]]),back=harness('DispatchVehicleWork',storage);
  const props={...workloadProps,...change};
  back.port.request=async()=>reply({...workload(expected),workspaceId:props.workspaceId,vehicleId:props.vehicleId});
  back.render(props);await settle();
  assert.equal(back.calls[0].path.endsWith('?page=2'),expected===2);
  assert.equal(Boolean(find(back.render(),'TrackingDetailDialog')),expected===2);
  assert.equal(storage.size,0);
  back.unmount();
 }
 const denied=harness('DispatchVehicleWork',tab);
 denied.port.request=async()=>reply(null,403);
 denied.render(workloadProps);await settle();
 assert.equal(find(denied.render(),'TrackingDetailDialog'),undefined);
 assert.equal(tab.size,0);
 denied.unmount();
});

test('the handover hint belongs to a confirmed intermediate stop, not a city search or either endpoint',()=>{
 const h=harness('TrackingStopField');
 const seen=(name,input)=>{
  const tree=h.render({name,label:'City',value:{placeLabel:'Batu',input}});
  return !!find(tree,'Text',node=>node.props.message==='Changing vehicles here? Set this as the delivery city, then add a handover.');
 };
 assert.equal(seen('passing',{placeRef:''}),false);
 for(const name of ['pickup','delivery'])assert.equal(seen(name,{placeRef:'Batu'}),false);
 for(const details of [{},{savedStopId:id},{pin:{label:'Depot'}}])assert.equal(seen('passing',{placeRef:'Batu',...details}),true);
 assert.equal(seen('passing',{placeRef:''}),false);
 h.unmount();
});

test('a local handover pin shortcut is optional and opens on the confirmed intercity delivery only',()=>{
 const form=harness('CreateTrackingSession'),stop=harness('TrackingStopField');
 const city=placeRef=>({placeLabel:placeRef,input:{placeRef}});
 const field=name=>find(form.render(),'TrackingStopField',row=>row.props.name===name).props;
 const action=(name='delivery')=>labelled(stop.render(field(name)),'button','Local handover next? Pin this stop');
 const editor=()=>find(form.render(),'TrackingStopEditor').props;
 form.render({workspaceId:id,canManageTeam:false});
 assert.equal(action(),undefined);
 field('pickup').onChange(city('Addis'));
 field('delivery').onChange(city('Addis'));
 assert.equal(action(),undefined);
 const unpinned=city('Batu');
 unpinned.input.instructions='Call before unloading';
 field('delivery').onChange(unpinned);
 assert.equal(action('pickup'),undefined);
 field('passing').onChange(city('Mojo'));
 assert.equal(action(),undefined,'the passing stop already has handover guidance');
 field('passing').onChange(city(''));
 action().props.onClick();
 assert.equal(editor().startWithPin,true);
 assert.equal(editor().allowRemove,false);
 assert.equal(editor().value,unpinned);
 editor().onClose();
 assert.equal(field('delivery').value,unpinned);
 field('delivery').onEdit();
 assert.ok(!editor().startWithPin);
 editor().onClose();
 action().props.onClick();
 editor().onApply({placeLabel:'Batu',input:{...unpinned.input,pin:{label:'Depot',latitude:7.93,longitude:38.72}}});
 assert.equal(action(),undefined);
 field('delivery').onChange({placeLabel:'Batu',input:{placeRef:'Batu',savedStopId:id}});
 assert.equal(action(),undefined);
 assert.deepEqual(form.calls,[]);
 stop.unmount();form.unmount();
});
