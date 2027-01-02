import * as customerLinks from '../src/lib/tracking-sessions/customer-links.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {trackingNextStatuses,trackingIssueRecovery} from '../src/lib/tracking-progress.js';
const actor='10000000-0000-4000-8000-000000000001',id='20000000-0000-4000-8000-000000000002';
const node=(type,props,key)=>({type,key,props:props||{}});
const nodes=value=>value==null||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(typeof value.type==='function'?value.type(value.props):value.props?.children)];
const find=(tree,type,predicate=()=>true)=>nodes(tree).find(value=>value.type===type&&predicate(value));
const text=tree=>nodes(tree).filter(value=>value.type==='Text').map(value=>value.props.message);
function fixture(status='IN_TRANSIT'){
 return{id,code:'LGT-ABC123',operational_status:status,tracking_mode:'STATUS_ONLY',assigned_driver_user_id:actor,assigned_vehicle_id:'vehicle',platform_number:'LG-VEH-1',driver_name:'Pilot Driver',cargo_summary:'Packaging supplies',origin:'Adama',destination:'Hawassa',events:[{id:'proof',status:'LOADING',has_proof:true,created_at:'2026-12-06T12:00:00Z'}],tracking_recipients:[{recipient_role:'OWNER',recipient_email:'owner@example.test'}],email_deliveries:[{delivery_kind:'TRACKING_ACCESS',status:'SENT',attempts:1}],can_add_partner:false};
}
function page(shipment,user={id:actor,role:'DRIVER'},selfAssigned=true){
 const ports={
  '@/components/delivery-runs':{AssignedRun:'DeliveryRun'},
  '@/components/private-tracking-stops':{PrivateTrackingStops:'Directions'},
  '@/lib/tracking-sessions/customer-links':customerLinks,
  '@/components/customer-tracking-access':{CustomerTrackingAccess:'CustomerTrackingAccess'},
  '@/components/display-date':{DisplayDate:'Date'},'@/lib/ui':{displayStatus:value=>value},'@/lib/tracking-progress.js':{trackingNextStatuses,trackingIssueRecovery},'@/components/localization':{Text:'Text',Localized:'Localized'},'next/link':{default:'Link'},
  '@/lib/lifecycle.js':{getTrackingRecovery:async()=>({id,actions:['CORRECT'],revision:'exact-revision'})},'@/components/lifecycle-controls':{TrackingRecoveryControls:'Recovery'},'@/components/tracking-proof-link':{TrackingProofLink:'Proof'},'@/components/demo-tracking-label':{DemoTrackingLabel:'Demo'},'@/lib/demo-tracking-identity.js':{isDemoTrackingShipment:()=>false},'next/navigation':{redirect:path=>{throw Error('REDIRECT:'+path);},notFound:()=>{throw Error('NOT_FOUND');}},'lucide-react':new Proxy({},{get:(_o,key)=>key}),
  '@/lib/auth':{requireUser:async()=>user},'@/lib/provider-tracking.js':{getProviderShipment:async()=>shipment},'@/lib/provider-shipment-history.js':{providerShipmentHistoryParams:()=> 'page=2'},'@/components/page-header':{PageHeader:'Header'},'@/components/flash':{Flash:'Flash'},'@/components/status-pill':{StatusPill:'Status'},'@/components/provider-tracking-controls':{ProviderTrackingControls:'Progress'},'@/components/tracking-location-map':{TrackingLocationMap:'Map'},'@/components/tracking-map-data':{trackingMapData:()=>({route:[{label:'Adama'},{label:'Addis'},{label:'Hawassa'}]})},'@/lib/provider-workspace.js':{providerWorkspaceCapabilities:()=>({ownsProviderAccount:user.owner===true,drivesTruck:selfAssigned,currentDrivenVehicleId:selfAssigned?'vehicle':null})},'@/components/workspace-task-dialog':{WorkspaceTaskDialog:'Editor'},'@/components/tracking-partner-form':{TrackingPartnerForm:'Partner'},'@/components/tracking-session-manager':{TrackingShipmentLinks:'Agreement'},'@/components/provider-shipment-refresh':{ProviderShipmentRefresh:'Refresh'},'@/components/tracking-activity':{TrackingActivity:'Activity'},'@/lib/support/tracking-context':{supportForTrackingHref:()=>'/app/support?shipment='+id},'@/components/record-task-dialog':{RecordTaskDialog:'Task'},'@/components/provider-shipment-detail.module.css':{default:new Proxy({},{get:(_o,key)=>key})},'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'}
 };
 const code=ts.transpileModule(readFileSync('src/app/app/provider-shipments/[id]/page.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,exports={};new Function('require','exports',code)(key=>{assert.ok(key in ports,key);return ports[key];},exports);return query=>exports.default({params:Promise.resolve({id}),searchParams:Promise.resolve(query||{})});
}
test('provider overview contains map/current action while record data and proof stay in exact bounded tasks',async()=>{
 const tree=await page(fixture())({page:'2'}),tasks=nodes(tree).filter(value=>value.type==='Task');assert.deepEqual(tasks.map(value=>value.props.title),['Tracking update','Shipment details','Shipment progress']);
 assert.equal(find(tasks[1],'Directions').props.shipmentId,id);
 const progress=find(tree,'Task',value=>value.props.title==='Tracking update'),control=find(progress,'Progress');assert.equal(control.props.task,true);assert.equal(control.props.focused,true);assert.equal(control.props.canCaptureProof,true);assert.equal(control.props.allowDeviceLocation,true);
 const details=find(tree,'Task',value=>value.props.title==='Shipment details');assert.ok(find(details,'Recovery',value=>value.props.context.revision==='exact-revision'));assert.ok(find(details,'Agreement',value=>value.props.providerOnly===true));assert.ok(find(details,'Activity',value=>value.props.shipmentId===id));assert.ok(find(details,'Link',value=>value.props.href==='/app/support?shipment='+id));assert.ok(text(details).includes('Email updates'));
 const timeline=find(tree,'Task',value=>value.props.title==='Shipment progress');assert.equal(find(timeline,'Proof').props.shipmentId,id);assert.equal(find(timeline,'Proof').props.eventId,'proof');assert.ok(text(timeline).includes('Loading and unloading proof apply to the whole shipment.'));
 assert.equal(find(tree,'Map').props.showProgress,false);assert.equal(find(tree,'Refresh').props.actorId,actor);assert.equal(find(tree,'Link').props.href,'/app/provider-shipments?page=2');
});
test('waiting approval keeps eligibility and appeal history without a permanently expanded form',async()=>{
 const shipment=fixture('UNLOADING');shipment.appeals=[{id:'appeal',reason:'Approval delayed',status:'RESOLVED',resolution_note:'Owner contacted'}];const tree=await page(shipment)({}),appeal=find(tree,'Task',value=>value.props.title==='Ask the team to review');assert.ok(appeal);assert.equal(find(appeal,'form').props.action,`/api/provider-shipments/${id}/appeal`);assert.ok(nodes(appeal).some(value=>value.props.children==='Owner contacted'));
 const manager=await page(shipment,{id:'fleet-manager',role:'TRANSPORTER'},false)({});assert.equal(find(find(manager,'Task',value=>value.props.title==='Ask the team to review'),'form'),undefined);assert.equal(find(manager,'Progress').props.canCaptureProof,false);assert.equal(find(manager,'Progress').props.allowDeviceLocation,false);
});
test('completed record removes progress/waiting controls and retains email, review and permitted dispute job',async()=>{
 const shipment=fixture('COMPLETED');shipment.review={id:'review',rating:2,note:'Delay',dispute_status:null};const tree=await page(shipment)({});assert.equal(find(tree,'Progress'),undefined);assert.equal(text(tree).includes('Waiting for shipment owner approval'),false);const record=find(tree,'Task',value=>value.props.title==='Completion record');assert.ok(text(record).includes('Email updates'));assert.ok(find(record,'Editor',value=>value.props.title==='Dispute this review'));assert.equal(find(record,'input',value=>value.props.name==='shipmentId').props.value,id);
 shipment.review.dispute_status='PENDING';const pending=await page(shipment)({});assert.equal(find(pending,'Editor',value=>value.props.title==='Dispute this review'),undefined);assert.ok(text(pending).includes('Dispute pending. The rating stays visible and counted during review.'));
});
test('unclaimed partner setup and denied/provider scopes retain their original boundaries',async()=>{
 const shipment=fixture();shipment.can_add_partner=true;const tree=await page(shipment)({});assert.equal(find(tree,'Partner').props.shipmentId,id);await assert.rejects(page(null)({}),/NOT_FOUND/);await assert.rejects(page(shipment,{id:actor,role:'CUSTOMER'})({}),/REDIRECT:\/app\/home/);
});

test('only unclaimed fleet loads offer a direct customer workflow while every authorized driver retains partner handoff',async()=>{
 for(const [model,owner] of [['FLEET_TRANSPORTER',true],['SELF_MANAGED_DRIVER',true],['OWNER_OPERATOR',true],['COMPANY_DRIVER',false]]){
  const current=await page({...fixture(),can_add_partner:true},{id:actor,owner,role:model==='FLEET_TRANSPORTER'?'TRANSPORTER':'DRIVER',provider_operating_model:model})({});
  assert.equal(Boolean(find(current,'Agreement',n=>n.props.directCustomer)),model==='FLEET_TRANSPORTER');
  assert.equal(Boolean(find(current,'Task',n=>n.props.title==='Customer links')),owner&&model!=='FLEET_TRANSPORTER');
  assert.equal(find(current,'Partner').props.shipmentId,id);
 }
 const managed=await page({...fixture(),can_add_partner:false},{id:actor,role:'TRANSPORTER',owner:true,provider_operating_model:'FLEET_TRANSPORTER'})({});
 assert.equal(find(managed,'Agreement',n=>n.props.directCustomer),undefined);
});


// Render the actual stop switcher with an already-loaded, same-vehicle run.
function assignedRun(props){
 const sibling='20000000-0000-4000-8000-000000000003';
 const run={id:'run',title:'Afternoon run',stops:[id,sibling].map((shipmentId,i)=>({
  shipmentId,sessionId:String(i),recipient:'Recipient '+i,status:'IN_TRANSIT',
 }))};
 const state=[];let cursor=0;
 const react={
  useState(value){
   const key=cursor++;
   if(!(key in state))state[key]=value===null?{manifests:[run]}:value;
   return [state[key],next=>{state[key]=next;}];
  },
  useRef:current=>({current}),useCallback:value=>value,useEffect(){},
 };
 const ports={
  'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},react:{default:react},
  'next/link':{default:'Link'},'./delivery-runs.module.css':{default:{}},
  './localization':{Text:'Text',useTranslation:()=>({t:label=>label})},
  './tracking-detail-dialog':{TrackingDetailDialog:'Dialog'},
  './run-route-preview':{RoutePreview:'RoutePreview'},
 };
 const code=ts.transpileModule(readFileSync('src/components/delivery-runs.tsx','utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const exports={};new Function('require','exports',code)(key=>ports[key]??{},exports);
 const draw=()=>{cursor=0;return nodes(exports.AssignedRun(props));};
 draw().find(row=>row.props?.['aria-haspopup']==='dialog').props.onClick();
 const opened=draw();
 assert.equal(opened.find(row=>row.type==='Link'),undefined);
 opened.find(row=>row.type==='RoutePreview').props.onSelect(1);
 return {sibling,link:draw().find(row=>row.type==='Link').props};
}
test('a driver changing assigned stops keeps the verified Home breadcrumb without copying arbitrary query values',async()=>{
 for(const [from,shipment,home] of [
  ['driver-home',fixture(),true],['driver-home',{...fixture(),assigned_driver_user_id:'other'},false],
  ['driver-home',{...fixture(),assigned_vehicle_id:'different'},false],[undefined,fixture(),false],
  ['https://example.test/',fixture(),false],[['driver-home','driver-home'],fixture(),false],
 ]){
  const tree=await page(shipment)({from});
  assert.equal(find(tree,'Link').props.href,home?'/app/home':'/app/provider-shipments');
  const {link,sibling}=assignedRun(find(tree,'DeliveryRun').props);
  assert.equal(link.href,'/app/provider-shipments/'+sibling+(home?'?from=driver-home':''));
  assert.equal(link.replace,home);
 }
});
