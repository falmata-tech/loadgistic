import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as customerLinks from '../src/lib/tracking-sessions/customer-links.ts';
import * as contracts from '../src/lib/tracking-sessions/contracts.ts';
import {trackingLinkToken} from '../src/lib/tracking-sessions/client.ts';
import * as agreementDraft from '../src/lib/tracking-sessions/agreement-draft.ts';
import * as refreshPolicy from '../src/lib/tracking-refresh-policy.js';
import * as sessionStatus from '../src/lib/tracking-sessions/status.ts';
import {supportForTrackingHref} from '../src/lib/support/tracking-context.ts';
const id='16000000-0000-4000-8000-000000000001',shipmentId='16000000-0000-4000-8000-000000000002',linkId='16000000-0000-4000-8000-000000000003',url=`https://loadgistic.com/track/${'a'.repeat(43)}`;
const view=()=>({id,reference:'Saved load',state:'CONNECTED',revision:1,workspaceId:null,shipmentId,route:[{placeRef:'A',label:'A',coordinate:[38,9]},{placeRef:'B',label:'B',coordinate:[39,10]}],cargoSummary:'Saved cargo',pickupDate:'',deliveryDate:'',capabilities:{canIssueLink:true,canRevokeLink:true,canAcceptProvider:false,canReview:true,canManageTeam:false},links:[],tracking:{shipmentId,code:'Saved reference',status:'COMPLETED',updatedAt:'2027-01-15T08:00:00Z',trackingMode:'STATUS_ONLY',location:null,events:[]}});
const issue={link:{id:linkId,url,code:'ABCD-EF23',expiresAt:'2027-01-22T08:00:00Z',allowLocation:false}};
const savedLink={id:linkId,createdAt:'2027-01-15T08:00:00Z',expiresAt:issue.link.expiresAt,revokedAt:null,allowLocation:false};
const reply=(data,status=200)=>({response:{ok:status===200,status},data:{ok:status===200,data}});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
function harness(component='TrackingSessionManager'){
 let cursor=0,slots=[],queued=[],props={sessionId:id},linkIssued=false;
 const calls=[],timers=[],listeners=new Map(),port={request:async(path,options)=>{
  if(options?.method==='POST'){linkIssued=true;return reply(issue);}
  return reply({...view(),links:linkIssued?[savedLink]:[]});
 }};
 const hooks={useId:()=>{const index=cursor++;return slots[index]||(slots[index]='tracking-field-'+index);},useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>slots[index]=typeof value==='function'?value(slots[index]):value];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useCallback:(callback,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i])))slots[index]={deps,callback};return slots[index].callback;},useEffect:(fn,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i]))){slots[index]={deps};queued.push(()=>{old?.cleanup?.();slots[index].cleanup=fn();});}}};
 const React={...hooks,createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}})};
 const path='src/components/tracking-session-manager.tsx',parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,exports={};
 const agreementViews={TrackingAgreementDetails:'TrackingAgreementDetails',TrackingAgreementFields:'TrackingAgreementFields',TrackingContinuityStatus:'TrackingContinuityStatus'};
 const ports={React,...customerLinks,navigator:{clipboard:{writeText:async()=>{}}},...agreementViews,ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',Search:'Search',FileText:'FileText',RecordTaskDialog:'RecordTaskDialog',Link2:'Link2',ListChecks:'ListChecks',MessageSquare:'MessageSquare',RefreshCw:'RefreshCw',Star:'Star',TrackingDetailDialog:'TrackingDetailDialog',TrackingActivity:'TrackingActivity',CustomerTrackingAccess:'CustomerTrackingAccess',DisplayDate:'DisplayDate',...contracts,...agreementDraft,...refreshPolicy,...sessionStatus,supportForTrackingHref,styles:{sessionRow:'tracking-session-row',sessionIdentity:'tracking-session-identity'},trackingLinkToken,trackingStatusLabels:{},Text:'Text',SurfaceSkeleton:'SurfaceSkeleton',TrackingProofLink:'TrackingProofLink',TrackingRequests:'TrackingRequests',PartialLoadWarning:'PartialLoadWarning',TrackingLocationMap:'TrackingLocationMap',TrackingSharing:'TrackingSharing',DatePicker:'DatePicker',EthiopiaPlaceInput:'EthiopiaPlaceInput',useTranslation:()=>({t:value=>value}),browserRequest:async(path,options)=>{calls.push({path,options});return port.request(path,options);},document:{visibilityState:'visible',addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:(event,fn)=>{if(listeners.get(event)===fn)listeners.delete(event);}},window:{addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:(event,fn)=>{if(listeners.get(event)===fn)listeners.delete(event);}},setTimeout:(fn,delay)=>{const timer={fn:()=>{timer.fired=true;return fn();},delay,cleared:false,fired:false};timers.push(timer);return timer;},clearTimeout:timer=>{if(timer)timer.cleared=true;}};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 return {calls,port,timers,listeners,render(next=props){props=next;cursor=0;const tree=exports[component](props);queued.splice(0).forEach(fn=>fn());return tree;},unmount(){for(const slot of slots)slot?.cleanup?.();}};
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
 const h=harness();h.render({sessionId:id,sharingOnly:true,providerOnly:true});await settle();const tree=h.render();assert.equal(labelled(tree,'form','Create customer link'),undefined);assert.equal(labelled(tree,'button','Copy link'),undefined);assert.ok(labelled(tree,'p','No GPS reporting agreement yet.'));h.unmount();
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
