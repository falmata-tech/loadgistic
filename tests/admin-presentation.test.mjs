import {businessDocumentLabel} from '../src/lib/business-directory/client-contract.js';
import {supportCategoryName} from '../src/lib/support-policy.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import {statusLabel} from '../src/lib/domain.js';
import * as demoTrackingIdentity from '../src/lib/demo-tracking-identity.js';
import {readWindowedPage} from '../src/lib/pagination.js';
import * as accountNavigation from '../src/lib/admin-account-navigation.js';
import * as teamNavigation from '../src/lib/team-navigation.js';
import * as reviewNavigation from '../src/lib/review-navigation.js';
import {supportRevisionTag} from '../src/lib/support-polling.js';
import * as transporterKind from '../src/lib/transporter-kind.js';

const id='00000000-0000-4000-8000-000000000001',vehicle='00000000-0000-4000-8000-000000000002';
const user={id,role:'ADMIN',can_manage_support:true};
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(typeof tree.type==='function'?tree.type(tree.props):tree.props?.children)];
const text=tree=>tree===undefined||tree===null||typeof tree==='boolean'?'':typeof tree==='string'||typeof tree==='number'?String(tree):Array.isArray(tree)?tree.map(text).join(' '):tree?.type==='Text'?tree.props.message:text(tree?.props?.children);
const all=(tree,type)=>nodes(tree).filter(n=>n.type===type);
const adminUsernames=async(_actor,selection)=>{
 const row=(user_id)=>({user_id,username:user_id===id?'current-admin':'synthetic-member',username_chosen:true});
 return selection.ids?selection.ids.map(row):[row(selection.username==='@current-admin'?id:vehicle)];
};
function load(file,overrides={}){
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const node=(type,props)=>({type,props:props||{}}),simple=new Proxy({},{get:(_target,key)=>key});
 const imports={
  '@/lib/business-directory/client-contract.js':{businessDocumentLabel},
  '@/lib/transporter-kind.js':transporterKind,
  '@/components/workspace-filter-form':{WorkspaceFilterForm:'WorkspaceFilterForm'},
  '@/components/navigation-link':{NavigationLink:'Link'},'@/components/display-date':{DisplayDate:'DisplayDate'},react:{isValidElement:value=>Boolean(value?.type&&value.props)},'react/jsx-runtime':{jsx:node,jsxs:node},'next/link':{__esModule:true,default:'Link'},'lucide-react':simple,'zod':{z},
  'next/navigation':{redirect:path=>{throw Error('REDIRECT:'+path);},notFound:()=>{throw Error('NOT_FOUND');}},
  '@/components/localization':{Text:'Text',Localized:'Localized'},'./localization':{Text:'Text',Localized:'Localized'},'@/components/page-header':{PageHeader:'PageHeader'},'@/components/flash':{Flash:'Flash'},'@/components/status-pill':{StatusPill:'StatusPill'},'@/components/pagination':{Pagination:'Pagination'},'@/components/disclosure-summary':{DisclosureSummary:'DisclosureSummary'},
  '@/components/transport-request-queue-summary':{TransportRequestQueueSummary:'TransportSummary'},'@/components/lifecycle-controls':{TrackingRecoveryControls:'Recovery'},'@/components/tracking-location-map':{TrackingLocationMap:'TrackingMap'},'@/components/tracking-proof-link':{TrackingProofLink:'Proof'},
  '@/components/demo-tracking-label':{DemoTrackingLabel:'DemoTrackingLabel'},'@/lib/demo-tracking-identity.js':demoTrackingIdentity,
  '@/components/provider-authority-review':{ProviderAuthorityReview:'AuthorityReview'},'@/components/workspace-task-dialog':{WorkspaceTaskDialog:'TaskDialog'},'@/components/admin-record-documents':{AdminRecordDocuments:'RecordDocuments'},'@/lib/admin-account-navigation.js':accountNavigation,'@/components/admin-broker-work':{AdminBrokerWork:async()=>({type:'BrokerWork',props:{}})},'@/components/admin-account-overview':{AdminAccountOverviewView:'AccountOverview'},'@/components/record-task-dialog':{RecordTaskDialog:'RecordTask'},'@/components/admin-tracking-detail.module.css':{__esModule:true,default:simple},'@/lib/platform-admin/account':{adminUsernames,getAdminAccountOverview:async()=>{throw Error('UNEXPECTED_ACCOUNT_OVERVIEW');},getAdminRecordDocuments:async()=>({permitted:false,items:[],total:0,page:1,pageCount:1})},
  '@/components/tracking-map-data':{trackingMapData:()=>{throw Error('Unexpected map projection without authorized test data');}},
  '@/lib/auth':{requireUser:async()=>user},'@/lib/ui':{displayStatus:statusLabel,relativeTime:()=> '1h ago'},
  '@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS',TRUST:'TRUST'},getAdminOperations:async()=>({items:[],counts:{},pagination:{page:1,pageCount:1,total:0}})},
  '@/lib/workspace.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{TRUST:'TRUST',OPERATIONS:'OPERATIONS'}},
  '@/lib/lifecycle.js':{getTrackingRecovery:async()=>({actions:[]}),adminTrackingLocation:async()=>null},'@/lib/provider-tracking.js':{listProviderTrackingAppeals:async()=>[]},
  '@/lib/review-navigation.js':reviewNavigation,
  '@/lib/platform-admin/staff-work':{},
  '@/lib/pagination.js':{readWindowedPage},'@/lib/support-policy.js':{supportCategoryName},'@/lib/team-navigation.js':teamNavigation,'@/lib/support-polling.js':{supportRevisionTag},'@/components/support-refresh':{SupportRefresh:'Refresh'},
  '@/app/admin/admin-presentation.module.css':{__esModule:true,default:simple},...overrides
 };
 const exports={};new Function('require','exports',code)(name=>{assert.ok(name in imports,'Unbounded import '+name);return imports[name];},exports);return exports.default||exports;
}
test('admin searches describe only fields supported by the selected inventory',async()=>{
 const page=load('src/app/admin/operations/page.tsx');
 const hints=[
  ['USERS','Search Accounts','Name, email or @username'],
  ['WORKSPACES','Search organizations and profiles','Name or city'],
  ['TRUCKS','Search Vehicles','Vehicle number or plate'],
  ['DRIVERS','Search Driver Access','Driver or vehicle number'],
  ['TRACKING','Search Tracking','Shipment code or route'],
  ['CAPACITY','Search Capacity','Vehicle or transporter'],
  ['ROUTES','Search preferred routes','City or transporter'],
 ];
 for(const [view,label,hint] of hints){
  const tree=await page({searchParams:Promise.resolve({view})});
  const search=all(tree,'Localized').find(node=>node.props.id==='operations-search');
  assert.equal(search.props.placeholder,hint);
  assert.ok(search.props.copy.includes('placeholder'));
  assert.match(text(all(tree,'label').find(node=>node.props.htmlFor==='operations-search')),new RegExp(label));
 }
});

test('staff inventories and totals are limited to the same granted work areas',async()=>{
 const counts={users:23,workspaces:5,trucks:16,drivers:13,tracking:17,board_capacity:12,routes:21};
 for(const [scope,views,values] of [
  ['CUSTOMERS',['USERS','WORKSPACES'],[23,5]],
  ['OPERATIONS',['TRUCKS','DRIVERS','TRACKING','CAPACITY','ROUTES'],[16,13,17,12,21]]
 ]){
  const page=load('src/app/admin/operations/page.tsx',{
   '@/lib/auth':{requireUser:async()=>({id,role:'SUPPORT'})},
   '@/lib/platform-admin.js':{
    hasPlatformPermission:(_,permission)=>permission===scope,
    PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS'},
    getAdminOperations:async(_,query,{view})=>{
     assert.equal(query,'Adama');
     assert.equal(view,scope==='CUSTOMERS'?'WORKSPACES':'TRUCKS');
     return {items:[],counts,pagination:{page:1,pageCount:1,total:0}};
    }
   }
  });
  const tree=await page({searchParams:Promise.resolve({view:'WORKSPACES',q:'Adama'})});
  const more=all(tree,'PageHeader')[0].props.action;
  for(const area of [tree,more]){
   const nav=all(area,'Localized').find(n=>n.props.as==='nav'&&n.props['aria-label']==='Platform record type');
   const links=all(nav,'Link');
   assert.deepEqual(links.map(n=>n.props.href),views.map(view=>'/admin/operations?view='+view+'&q=Adama'));
   assert.equal(links.filter(n=>n.props['aria-current']==='page').length,1);
   if(scope==='CUSTOMERS')assert.match(text(links[1]),/Workspaces/);
  }
  assert.deepEqual(all(more,'strong').map(n=>n.props.children),values);
 }
});

test('GPS records expose assignment and last report inline without raw hardware identifiers',async()=>{
 const reported='2026-12-25T09:00:00Z';
 const page=load('src/app/admin/devices/page.tsx',{
  '@/components/admin-device-provision':{AdminDeviceProvision:'Provision'},
  '@/lib/telematics.js':{
   getAdminProviderDevices:async()=>({owner:{id,name:'Test fleet'},items:[
    {id:vehicle,label:'Main tracker',imei:'sensitive-inventory-id',assignedVehicleLabel:'LG-VEH-001',last_seen_at:reported},
    {id,label:'Spare tracker',last_seen_at:null}
   ],pageCount:1}),
   getAdminDemoFixtureChoices:async()=>[]
  },
  '@/lib/telematics-gateway-registration.js':{},
  '@/lib/demo-admin-spare.js':{gpsDeviceDisplayLabel:device=>device.label}
 });
 const tree=await page({searchParams:Promise.resolve({owner:id,kind:'ORGANIZATION'})});
 const [main,spare]=all(tree,'article');
 assert.equal(all(tree,'details').length,0);
 assert.match(text(main),/Main tracker.*Assigned vehicle.*LG-VEH-001.*Last report/);
 assert.equal(all(main,'time')[0].props.dateTime,reported);
 assert.match(text(spare),/Spare tracker.*Not assigned to a vehicle.*No GPS report yet/);
 assert.doesNotMatch(text(tree),/sensitive-inventory-id/);
 assert.equal(all(tree,'TaskDialog')[0].props.triggerLabel,'Add GPS device');
});

test('business records use a neutral label and identify owners only on a confirmed handle match',async()=>{
 const base={role:'SHIPPER',workspace_name:'Loadgistic',active:true};
 const items=[{id,...base},{id:vehicle,...base,matched_business_name:'Freight desk',matched_business_handle:'freight-desk'}];
 const page=load('src/app/admin/operations/page.tsx',{'@/lib/platform-admin.js':{
  hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS'},
  getAdminOperations:async()=>({items,counts:{},pagination:{page:1,pageCount:1,total:2}})
 }});
 const tree=await page({searchParams:Promise.resolve({view:'USERS'})});
 const [member,owner]=all(tree,'article').map(node=>text(node).replace(/\s+/g,' ').replace(/@ /g,'@'));
 assert.match(member,/Business account/);
 assert.doesNotMatch(member,/Loadgistic|Owner|@current-admin/);
 assert.match(owner,/Freight desk · @freight-desk/);
 assert.match(owner,/Business account · Owner/);
 assert.doesNotMatch(owner,/Loadgistic|@synthetic-member/);
});

test('admin workspace details identify a transporter profile without implying public access',async()=>{
 const record={id,view:'WORKSPACES',record_kind:'PROVIDER_PROFILE',type:'TRANSPORT_COMPANY',name:'Fleet',handle:'fleet',provider_handle:'fleet'};
 const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS'},getAdminOperationRecord:async()=>record}});
 const tree=await page({params:Promise.resolve({view:'workspaces',id}),searchParams:Promise.resolve({kind:record.record_kind})});
 assert.equal(statusLabel(all(tree,'StatusPill')[0].props.status),'Transporter profile');
 assert.ok(all(tree,'dt').some(term=>text(term)==='Username'));
 assert.equal(text(all(tree,'a').find(a=>a.props.href==='/@fleet')).trim(),'Transporter profile');
});
test('record rows open details without entering edit mode or offering destructive list commands',async()=>{
 const record={id,record_kind:'PROVIDER_PROFILE',name:'Long transporter name',workspace_name:'Fleet',role:'DRIVER',active:true,type:'TRANSPORT_COMPANY',make:'Make',model:'Model',platform_number:'LG-002',plate:'AA-002',owner_name:'Fleet',status:'PARTIAL',visibility:'PRIVATE_NETWORK',geometry:'ROUTE',provider_name:'Fleet',provider_handle:'fleet',driver_name:'Driver',code:'TRK-02',cargo_summary:'Freight',origin:'A',destination:'B',can_manage_capacity:true,can_manage_tracking:false};
 const expected={USERS:['user'],WORKSPACES:[],TRUCKS:['vehicle'],DRIVERS:['driver_permissions','driver'],TRACKING:[],CAPACITY:['capacity'],ROUTES:['provider_profile']};
 for(const [view,kinds]of Object.entries(expected)){
  const page=load('src/app/admin/operations/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS'},getAdminOperations:async()=>({items:[record],counts:{},pagination:{page:1,pageCount:1,total:1}})}});
  const tree=await page({searchParams:Promise.resolve({view})});const row=all(tree,'article').find(n=>text(n).includes(view==='TRACKING'?'TRK-02':view==='TRUCKS'||view==='CAPACITY'?'LG-002':view==='ROUTES'?'Fleet':'Long transporter name'));
  assert.ok(row);const group=nodes(row).find(n=>n.props?.className==='rowActions');assert.ok(group,'actions must be grouped for '+view);
  assert.equal(all(group,'form').length,0,'commands belong to the deliberate detail task for '+view);
  assert.equal(all(group,'details').length,0,'records are not editing accordions');
  assert.ok(all(group,'Link').some(n=>n.props.href.startsWith(`/admin/operations/${view.toLowerCase()}/${view==='USERS'?'@current-admin':id}`)));
 }
});
test('Capacity details humanize enum display while preserving status and Off Duty command',async()=>{
 const record={id,view:'CAPACITY',platform_number:'LG-002',status:'PARTIAL',visibility:'PRIVATE_NETWORK',availability_geometry:'ROUTE',make:'Make',model:'Model',owner_name:'Fleet'};
 const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{OPERATIONS:'OPERATIONS'},getAdminOperationRecord:async()=>record}});
 const tree=await page({params:Promise.resolve({view:'capacity',id}),searchParams:Promise.resolve({})});
 assert.equal(text(all(tree,'PageHeader')[0].props.title).replace(/\s+/g,' ').trim(),'LG-002 · Partial');assert.ok(text(tree).includes('Dispatch Vehicles'));assert.equal(all(tree,'StatusPill')[0].props.status,'PARTIAL');
 const form=all(tree,'form').find(n=>n.props.action===`/api/admin/records/capacity/${id}`);assert.ok(form);assert.ok(all(form,'button').some(n=>n.props.name==='command'&&n.props.value==='OFF_DUTY'));
});
test('a related vehicle returns to the capacity report and its searched inventory',async()=>{
 const inventory='/admin/operations?view=CAPACITY&q=Local+fleet&page=2';
 const source=`/admin/operations/capacity/${id}?${new URLSearchParams({returnTo:inventory})}`;
 const record={id,view:'CAPACITY',vehicle_id:vehicle,platform_number:'LG-002',status:'PARTIAL',availability_geometry:'ROUTE'};
 const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{OPERATIONS:'OPERATIONS',CUSTOMERS:'CUSTOMERS'},getAdminOperationRecord:async(_actor,view)=>view==='CAPACITY'?record:{id:vehicle,view,active:true,platform_number:'LG-002'}}});
 const read=path=>{
  const url=new URL(path,'https://local.test'),[,,,view,id]=url.pathname.split('/');
  return page({params:Promise.resolve({view,id}),searchParams:Promise.resolve(Object.fromEntries(url.searchParams))});
 };
 const back=tree=>all(tree,'PageHeader')[0].props.action;
 const capacity=await read(source);
 const related=all(capacity,'Link').find(node=>text(node).trim()==='Open vehicle').props.href;
 const vehiclePage=await read(related);
 assert.equal(back(vehiclePage).props.href,source);
 assert.equal(text(back(vehiclePage)).trim(),'Back');
 assert.equal(back(await read(back(vehiclePage).props.href)).props.href,inventory);
 assert.equal(accountNavigation.adminOperationReturnPath(related),related);
 const save=all(vehiclePage,'input').find(node=>node.props.name==='returnTo');
 assert.equal(accountNavigation.adminOperationReturnPath(save.props.value),related);
 const badReturn=`/admin/operations/trucks/${vehicle}?${new URLSearchParams({returnTo:source.replace('view%3DCAPACITY','view%3DUSERS')})}`;
 assert.equal(back(await read(badReturn)).props.href,'/admin/operations?view=TRUCKS');
 const tooDeep=`/admin/operations/workspaces/${vehicle}?${new URLSearchParams({kind:'ORGANIZATION',returnTo:related})}`;
 assert.equal(accountNavigation.adminOperationReturnPath(tooDeep),null);
});
test('Driver Open owner names the exact organization kind missing from the bounded Driver projection',async()=>{
 const record={id,view:'DRIVERS',name:'Assigned driver',active:true,owner_name:'Exact fleet',owner_id:vehicle};
 const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{OPERATIONS:'OPERATIONS'},getAdminOperationRecord:async()=>record}});
 const tree=await page({params:Promise.resolve({view:'drivers',id}),searchParams:Promise.resolve({})});
 const owner=all(tree,'Link').find(node=>text(node).trim()==='Open owner');
 assert.ok(owner);assert.equal(owner.props.href,`/admin/operations/workspaces/${vehicle}?kind=ORGANIZATION`);
 assert.ok(all(tree,'form').some(node=>node.props.action===`/api/admin/records/driver_permissions/${id}`));
 const truck=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{OPERATIONS:'OPERATIONS'},getAdminOperationRecord:async()=>({...record,view:'TRUCKS',owner_kind:'PROVIDER_PROFILE'})}});
 const truckTree=await truck({params:Promise.resolve({view:'trucks',id}),searchParams:Promise.resolve({})});
 assert.equal(all(truckTree,'Link').find(node=>text(node).trim()==='Open owner').props.href,`/admin/operations/workspaces/${vehicle}?kind=PROVIDER_PROFILE`);
});

const boundedQueues=[
 {file:'src/app/admin/reviews/content/page.tsx',table:'content_reports',path:'/admin/reviews/content',empty:'No content reports yet.',unavailable:'CONTENT_QUEUE_UNAVAILABLE',row:{id,handle:'exact-provider',category:'PROFILE',detail:'Exact report detail',status:'PENDING',created_at:'2026-10-14T00:00:00Z',decision_note:null}},
 {file:'src/app/admin/privacy/page.tsx',table:'account_deletion_requests',path:'/admin/privacy',empty:'No deletion requests yet.',unavailable:'PRIVACY_QUEUE_UNAVAILABLE',row:{id,subject_user_id:vehicle,status:'REQUESTED',requested_at:'2026-10-14T00:00:00Z',review_due_at:'2026-11-13T00:00:00Z',retention_reason:null,review_after:null,completed_at:null}},
];
function boundedQueue(queue,response){
 const ranges=[];
 const client={from:table=>({select:()=>table==='profiles'?{in:async(_column,ids)=>{assert.deepEqual(ids,[vehicle]);return {data:[{id:vehicle,full_name:'Exact account owner',email:'owner@example.invalid'}],error:null};}}:{order:()=>({range:async(start,end)=>{assert.equal(table,queue.table);ranges.push([start,end]);return response(start,end);}})}})};
 return {ranges,page:load(queue.file,{'@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>client}})};
}
for(const queue of boundedQueues){
 test(`${queue.table} recovers stale pages and normalizes invalid pages without losing exact controls`,async()=>{
  for(const value of ['99999','1.5','-1','Infinity','1000001']){
   const view=boundedQueue(queue,start=>({data:start===0?[queue.row]:[],count:1,error:null}));
   const tree=await view.page({searchParams:Promise.resolve({page:value})});
   assert.equal(all(tree,'section').length,1,'saved record must remain visible for '+value);
   assert.equal(text(tree).includes(queue.empty),false);
   assert.deepEqual(view.ranges,value==='99999'?[[1999960,1999979],[0,19]]:[[0,19]]);
   assert.equal(all(tree,'Link').filter(node=>['Previous','Next'].includes(text(node))).length,0);
   const form=all(tree,'form')[0];assert.equal(form.props.action,queue.table==='content_reports'?`/api/admin/content/${id}`:`/api/admin/privacy/${id}`);
   if(queue.table==='content_reports')assert.deepEqual(all(form,'button').map(node=>node.props.value),['HIDE','DISMISS']);
   else{
    assert.ok(all(tree,'Link').some(node=>node.props.href==='/admin/operations/users/@synthetic-member'));
    assert.ok(all(form,'input').some(node=>node.props.name==='reviewed'&&node.props.required));
    assert.ok(all(form,'input').some(node=>node.props.name==='confirmation'&&node.props.pattern==='DELETE'&&node.props.required));
   }
  }
  const view=boundedQueue(queue,()=>({data:[queue.row],count:45,error:null}));
  const tree=await view.page({searchParams:Promise.resolve({page:'2'})});assert.deepEqual(view.ranges,[[20,39]]);
  const links=all(tree,'Link');assert.ok(links.some(node=>node.props.href===`${queue.path}?page=1`));assert.ok(links.some(node=>node.props.href===`${queue.path}?page=3`));
  if(queue.table==='content_reports')assert.equal(all(tree,'input').find(node=>node.props.name==='page').props.value,2);
 });
 test(`${queue.table} keeps genuine emptiness and reports both initial and recovery read failures`,async()=>{
  const empty=boundedQueue(queue,()=>({data:[],count:0,error:null}));
  const tree=await empty.page({searchParams:Promise.resolve({page:'4'})});assert.ok(text(tree).includes(queue.empty));assert.deepEqual(empty.ranges,[[60,79],[0,19]]);
  for(const failFirst of [true,false]){
   const view=boundedQueue(queue,start=>start===0||failFirst?{data:null,count:null,error:{message:'Synthetic query failure'}}:{data:[],count:1,error:null});
   await assert.rejects(()=>view.page({searchParams:Promise.resolve({page:'4'})}),new RegExp(queue.unavailable));
   assert.equal(view.ranges.length,failFirst?1:2);
  }
 });
 test(`${queue.table} recovers the actual later-range PostgREST416 without masking other errors`,async()=>{
  const overflow={data:null,count:null,status:416,error:{code:'PGRST103',message:'Requested range not satisfiable'}};
  const view=boundedQueue(queue,start=>start>0?overflow:{data:[queue.row],count:1,status:200,error:null});
  const tree=await view.page({searchParams:Promise.resolve({page:'99999'})});
  assert.equal(all(tree,'section').length,1);assert.equal(text(tree).includes(queue.empty),false);assert.deepEqual(view.ranges,[[1999960,1999979],[0,19]]);
  const cases=[{status:503,code:'PGRST000'},{status:401,code:'PGRST301'},{status:403,code:'42501'},{status:416,code:'UNEXPECTED_RANGE_ERROR'},{status:503,code:'PGRST103'}];
  for(const failure of cases){
   const failed=boundedQueue(queue,()=>({data:null,count:null,status:failure.status,error:{code:failure.code}}));
   await assert.rejects(()=>failed.page({searchParams:Promise.resolve({page:'4'})}),new RegExp(queue.unavailable));
   assert.deepEqual(failed.ranges,[[60,79]],'other failures must not become page recovery');
  }
  const first=boundedQueue(queue,()=>overflow);await assert.rejects(()=>first.page({searchParams:Promise.resolve({page:'1'})}),new RegExp(queue.unavailable));assert.deepEqual(first.ranges,[[0,19]]);
  const retry=boundedQueue(queue,start=>start>0?overflow:{data:null,count:null,status:503,error:{code:'PGRST000'}});
  await assert.rejects(()=>retry.page({searchParams:Promise.resolve({page:'4'})}),new RegExp(queue.unavailable));assert.deepEqual(retry.ranges,[[60,79],[0,19]]);
 });
}
const interruption={
 id,reference:'Private shipment',vehicleNumber:'LG-001',reviewReason:null,reportingWindowMinutes:30,
 deadlineAt:'2026-12-01T12:00:00Z',openedAt:'2026-12-01T12:01:00Z',
 lastUsableFixAt:null,recoveredAt:null,trackingEndedAt:null,reviewState:'NEEDS_REVIEW',
};
const attentionClear='There are no urgent cases in your work areas.';
function staffWork(client){
 return load('src/lib/platform-admin/staff-work.ts',{'server-only':{},'../team-navigation.js':teamNavigation,
  '../supabase-adapter.js':{createSupabaseAdminClient:()=>client}});
}
function attentionPage({read=async()=>({data:[],error:null}),items=[],permissions=['TRUST'],role='SUPPORT'}={}){
 const calls=[];
 const page=load('src/app/admin/attention/page.tsx',{
  '@/lib/auth':{requireUser:async()=>({id,role})},
  '@/lib/platform-admin.js':{hasPlatformPermission:(_,permission)=>permissions.includes(permission)},
  '@/lib/platform-admin/staff-work':{...staffWork(),staffWorkExceptions:async()=>items},
  '@/lib/tracking-sessions/continuity-view':load('src/lib/tracking-sessions/continuity-view.ts'),
  '@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(...args)=>{calls.push(args);return read();}})},
 });
 return {page,calls};
}
test('Needs attention sends trust reviewers to the open interruption queue without suggesting a total',async()=>{
 for(const [reviewState,label] of [['NEEDS_REVIEW','Needs review'],['ON_HOLD','New work on hold']]){
  const data=Array.from({length:20},()=>({...interruption,reviewState}));
  const {page,calls}=attentionPage({read:async()=>({data,error:null})});
  const tree=await page();
  assert.deepEqual(calls,[['tracking_continuity_review_queue',{actor_user_id:id,requested_page:1}]]);
  assert.ok(text(tree).includes(label));
  assert.equal(text(tree).includes(attentionClear),false);
  assert.equal(text(tree).includes(interruption.reference),false);
  assert.equal(text(tree).includes('20'),false);
  assert.equal(all(tree,'Link').filter(link=>link.props.href==='/admin/reviews/tracking').length,1);
 }
});
test('Needs attention distinguishes resolved interruptions from an unavailable queue',async()=>{
 for(const data of [[],[{...interruption,reviewState:'DISMISSED'},{...interruption,reviewState:'RESTORED'}]]){
  const tree=await attentionPage({read:async()=>({data,error:null})}).page();
  assert.ok(text(tree).includes(attentionClear));
  assert.equal(all(tree,'Link').some(link=>link.props.href==='/admin/reviews/tracking'),false);
 }
 for(const read of [async()=>({error:{message:'FORBIDDEN'},data:[]}),async()=>({data:[{}]}),async()=>{throw Error('Offline');}]){
  const tree=await attentionPage({read}).page();
  assert.equal(text(tree).includes(attentionClear),false);
  assert.ok(all(tree,'p').some(p=>p.props.role==='alert'&&text(p).includes('Could not load tracking interruption reviews.')));
  assert.ok(all(tree,'Link').some(link=>link.props.href==='/admin/reviews/tracking'));
 }
});
test('Needs attention never reads or links the interruption queue without trust permission',async()=>{
 for(const permissions of [['OPERATIONS'],['SUPPORT']]){
  const {page,calls}=attentionPage({permissions,read:async()=>({data:[interruption]})});
  const tree=await page();
  assert.deepEqual(calls,[]);
  assert.ok(text(tree).includes(attentionClear));
  assert.equal(all(tree,'Link').some(link=>link.props.href==='/admin/reviews/tracking'),false);
 }
});
test('attention links open the exact document and direct only admins to a waiting thread',async()=>{
 const items=[{id,kind:'DOCUMENT',status:'PENDING',label:'Business licence'},{id:vehicle,kind:'SUPPORT',status:'WAITING'}];
 for(const role of ['ADMIN','SUPPORT']){
  const tree=await attentionPage({items,role,permissions:['TRUST','SUPPORT']}).page();
  const hrefs=all(tree,'Link').map(link=>link.props.href);
  assert.ok(hrefs.includes('/admin/reviews?tab=documents&status=PENDING&attention='+id));
  const waiting=teamNavigation.teamQueuePath('support',role,{view:'WAITING'});
  assert.ok(hrefs.includes(role==='ADMIN'?teamNavigation.teamConversationHref('support',vehicle,waiting):waiting+'&attention='+vehicle));
 }
});
function queueTarget(kind){
 const document=kind==='DOCUMENT',status=document?'PENDING':'WAITING',clock=document?'submitted_at':'created_at';
 const time='2026-12-23T12:01:02.345678+00:00';
 const item={kind,id,status,label:'Shared title',due_at:time,related_id:null};
 return staffWork({
  async rpc(name,args){assert.equal(name,'staff_work_exceptions');assert.deepEqual(args,{actor_user_id:id});return {data:[item]};},
  from(table){
   assert.equal(table,document?'verification_requests':'support_conversations');
   const checks=[];
   return {
    select(field,options){assert.equal(field,options.head?'id':clock);return this;},
    eq(key,value){checks.push([key,value]);return this;},
    is(key,value){checks.push([key,value]);return this;},
    async maybeSingle(){assert.ok(checks.some(([key,value])=>key==='id'&&value===id));return {data:{[clock]:time}};},
    async or(query){
     assert.deepEqual(checks,document?[['status',status]]:[['status',status],['assigned_agent_user_id',null]]);
     assert.equal(query,`${clock}.${document?'gt':'lt'}.${time},and(${clock}.eq.${time},id.lt.${id})`);
     return {count:25};
    }
   };
  }
 });
}
test('a Trust attention selection resolves the correct page and never substitutes another same-name request',async()=>{
 const target=queueTarget('DOCUMENT'),rows=[vehicle,id].map(id=>({id,document_name:'Shared title',status:'PENDING'}));
 const page=load('src/app/admin/reviews/page.tsx',{'@/lib/platform-admin/staff-work':target,
  '@/lib/verification.js':{listVerificationRequests:async(actor,options)=>{
   assert.equal(actor.id,id);assert.equal(options.status,'PENDING');assert.equal(options.page,3);assert.equal(options.q,undefined);
   return {items:rows,page:3,pageCount:4,total:44};
  }}});
 const read=()=>page({searchParams:Promise.resolve({attention:id,q:'Other',page:2,status:'REJECTED'})});
 const tree=await read();
 assert.deepEqual(all(tree,'a').map(link=>link.props.href),['/api/files/verification/'+id]);
 assert.deepEqual(all(tree,'form').map(form=>form.props.action),['/api/admin/verifications/'+id]);
 assert.equal(all(tree,'Pagination').length,0);
 rows.pop();
 const stale=await read();assert.equal(all(stale,'form').length,0);assert.equal(all(stale,'a').length,0);
 assert.ok(text(stale).includes('This selection is no longer available'));
});
test('staff attention keeps waiting rows unassigned and only exposes an explicit claim on the selected row',async()=>{
 const items=[vehicle,id].map(id=>({id,status:'WAITING',customer_name:'Customer',can_claim:id===vehicle,category:'ACCOUNT'}));
 const page=load('src/app/support/page.tsx',{'@/lib/platform-admin/staff-work':queueTarget('SUPPORT'),
  '@/lib/auth':{requireUser:async()=>({...user,role:'SUPPORT'})},
  '@/lib/support.js':{listSupportInbox:async(_actor,view,options)=>{
   assert.equal(view,'WAITING');assert.equal(options.page,2);
   return {items,agent:{available:true,open_count:1},counts:{assigned:1,waiting:30,closed:1},page:2};
  }}});
 const read=()=>page({searchParams:Promise.resolve({view:'WAITING',attention:id})});
 const tree=await read();
 assert.equal(all(tree,'article').length,1);assert.equal(all(tree,'form').some(form=>form.props.action.endsWith('/claim')),false);
 assert.equal(all(tree,'Link').some(link=>link.props.href.startsWith('/support/')),false);
 items[1].can_claim=true;
 assert.ok(all(await read(),'form').some(form=>form.props.action==='/api/support/conversations/'+id+'/claim'));
 items.pop();assert.equal(all(await read(),'article').length,0);
});
test('invalid or unauthorized attention IDs cannot trigger a table lookup',async()=>{
 const queue=staffWork({rpc:async()=>({data:[]}),from:()=>assert.fail('unauthorized table access')});
 for(const value of [vehicle,'invalid',[id]])assert.equal(await queue.staffQueueTarget(id,'DOCUMENT',value,12),null);
});
test('a privacy exception opens only its exact case without depending on queue pagination',async()=>{
 const request=boundedQueues.find(queue=>queue.table==='account_deletion_requests').row;
 const requestQuery={eq(column,value){assert.equal(column,'id');assert.equal(value,id);return this;},order(){return this;},async range(start,end){assert.deepEqual([start,end],[0,19]);return {data:[request],count:1,error:null};}};
 const client={from:table=>({select:()=>table==='profiles'?{in:async()=>({data:[{id:vehicle,full_name:'Account owner',email:'owner@example.invalid'}],error:null})}:requestQuery})};
 const attention=attentionPage({items:[{id,kind:'PRIVACY',status:'REQUESTED',due_at:request.review_due_at}],read:async()=>({data:[interruption]})});
 const attentionTree=await attention.page();
 assert.ok(all(attentionTree,'Link').some(link=>link.props.href==='/admin/reviews/tracking'));
 assert.ok(all(attentionTree,'Link').some(link=>link.props.href===`/admin/privacy?case=${id}`));
 const privacy=load('src/app/admin/privacy/page.tsx',{'@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>client}});
 const tree=await privacy({searchParams:Promise.resolve({case:id,page:'2'})});
 assert.deepEqual(all(tree,'section').map(section=>section.props['data-request-id']),[id]);
 assert.equal(all(tree,'form')[0].props.action,`/api/admin/privacy/${id}?detail=1`);
 assert.ok(all(tree,'Link').some(link=>link.props.href==='/admin/privacy'));
 await assert.rejects(()=>privacy({searchParams:Promise.resolve({case:'invalid'})}),/NOT_FOUND/);
});
test('unloading appeals are a separate Tracking view with context back to its search',async()=>{
 let appealReads=0;
 const page=load('src/app/admin/operations/page.tsx',{'@/lib/provider-tracking.js':{listProviderTrackingAppeals:async()=>{appealReads++;return [{id,shipment_id:vehicle,code:'LGT-SYNTHETIC',reason:'Exact appeal'}];}}});
 const search=await page({searchParams:Promise.resolve({view:'TRACKING',q:'LGT',page:'1'})});
 const inventory='/admin/operations?view=TRACKING&q=LGT&page=1',appeals=inventory+'&panel=appeals';
 assert.equal(appealReads,0);
 const menu=all(search,'PageHeader')[0].props.action;
 assert.equal(menu.props.triggerLabel,'More');
 assert.equal(menu.props.variant,'overview');
 assert.ok(all(menu,'Link').some(link=>link.props.href===appeals));
 const task=await page({searchParams:Promise.resolve({view:'TRACKING',q:'LGT',page:'1',panel:'appeals'})});
 assert.equal(appealReads,1);
 assert.equal(all(task,'form').length,0);
 assert.equal(all(task,'PageHeader')[0].props.action.props.href,inventory);
 const shipment=`/admin/operations/tracking/${vehicle}?${new URLSearchParams({returnTo:appeals})}`;
 assert.ok(all(task,'Link').some(link=>link.props.href===shipment));
 assert.equal(accountNavigation.adminOperationListReturnPath(appeals,'TRACKING'),appeals);
 assert.equal(accountNavigation.adminOperationReturnPath(shipment),shipment);
 assert.equal(accountNavigation.adminOperationReturnPath('/admin/operations?view=TRUCKS&panel=appeals'),null);
});
test('document review keeps authorized proof and decisions with exact related reference in a secondary disclosure',async()=>{
 const request={id,document_name:'Driver permit',submitter_name:'Driver',subject_type:'DRIVER',verification_type:'IDENTITY',status:'PENDING',original_name:'permit.png',submitted_at:'2026-10-13T10:00:00Z',related_vehicle_id:vehicle};
 const page=load('src/app/admin/reviews/page.tsx',{'@/lib/verification.js':{listVerificationRequests:async()=>({items:[request],page:1,pageCount:1,total:1})}});
 const tree=await page({searchParams:Promise.resolve({})});assert.ok(all(tree,'a').some(n=>n.props.href===`/api/files/verification/${id}`));
 assert.ok(all(tree,'details').some(n=>all(n,'DisclosureSummary').length===1&&all(n,'code').some(code=>text(code)===vehicle)));
 assert.ok(all(tree,'Link').some(n=>n.props.href===`/admin/operations/trucks/${vehicle}`));
 for(const status of ['APPROVED','MORE_INFO','REJECTED'])assert.ok(all(tree,'button').some(n=>n.props.name==='status'&&n.props.value===status));
});
test('team form retains separate permissions, email-code membership, account state and bounded chat limits',async()=>{
 const agent={user_id:vehicle,name:'Agent',email:'agent@example.invalid',active:true,available:true,max_open_conversations:3,open_count:1,closed_count:2,can_manage_support:true,can_manage_brokerage:false,can_manage_billing:true};
 const page=load('src/app/admin/support/page.tsx',{'@/lib/support.js':{listSupportAgents:async()=>({items:[agent],total:1,page:1,pageCount:1}),listSupportInbox:async()=>({items:[],counts:{assigned:1,waiting:2,closed:3},page:1,pageCount:1,total:0})}});
 const tree=await page({searchParams:Promise.resolve({tab:'team'})});const create=all(tree,'form').find(n=>n.props.action==='/api/admin/support-agents'),edit=all(tree,'form').find(n=>n.props.action===`/api/admin/support-agents/${vehicle}`);
 for(const name of ['canManageCustomers','canManageOperations','canManageTrust','canManageSupport']){assert.ok(all(create,'input').some(n=>n.props.name===name));assert.ok(all(edit,'input').some(n=>n.props.name===name));}
 for(const form of [create,edit])assert.ok(!all(form,'input').some(n=>n.props.name==='canManageBrokerage'));
 const billing=all(edit,'input').find(n=>n.props.name==='canManageBilling');assert.equal(billing.props.value,'on');
 for(const form of [create,edit]){const max=all(form,'input').find(n=>n.props.name==='maxOpenConversations');assert.equal(max,undefined);assert.equal(form.props.method,'post');}
 assert.ok(all(tree,'TaskDialog').some(n=>n.props.description==='Members sign in with an email code.'));
 assert.equal(all(tree,'details').length,0);assert.equal(all(tree,'TaskDialog').length,2);
});
test('platform team shows unassigned only for members without current responsibilities',async()=>{
 const items=[
  {user_id:id,name:'Unassigned staff',active:true,open_count:0,can_manage_support:false},
  {user_id:vehicle,name:'Team member',active:true,open_count:0,can_manage_support:true,can_manage_operations:true}
 ];
 const page=load('src/app/admin/support/page.tsx',{'@/lib/support.js':{listSupportAgents:async()=>({items,total:2,page:1,pageCount:1})}});
 const tree=await page({searchParams:Promise.resolve({tab:'team'})});
 const labels=member=>all(all(tree,'article').find(row=>row.props['data-member-id']===member),'span').map(text).filter(Boolean);
 assert.deepEqual(labels(id),['Unassigned']);
 assert.deepEqual(labels(vehicle),['Operations','Support']);
});
test('an empty Admin Support queue distinguishes no matches from no conversations',async()=>{
 const file='src/app/admin/support/page.tsx';
 for(const [view,counts,expected] of [
  ['WAITING',{assigned:2,waiting:0,closed:1},'No conversations here.'],
  ['CLOSED',{assigned:0,waiting:0,closed:0},'No support conversations.'],
  ['ALL',{assigned:0,waiting:0,closed:0},'No support conversations.'],
 ]){
  const page=load(file,{'@/lib/support.js':{listSupportInbox:async()=>({items:[],counts,page:1,pageCount:1,total:0})}});
  const tree=await page({searchParams:Promise.resolve({view})});
  const active=all(tree,'Link').find(node=>node.props.className==='active');
  assert.ok(active);
  const empty=all(tree,'div').find(node=>node.props.className==='empty-state compact');
  assert.equal(text(empty).trim(),expected);
 }
});
test('account erasure retains exact account reference and all irreversible confirmation safeguards',async()=>{
 const request={id,subject_user_id:vehicle,status:'PENDING',requested_at:'2026-10-13T00:00:00Z',review_due_at:'2026-10-20T00:00:00Z',retention_reason:null,review_after:null,completed_at:null};
 const client={from:table=>({select:()=>table==='profiles'?{in:async()=>({data:[{id:vehicle,full_name:'Account owner',email:'owner@example.invalid'}],error:null})}:{order:()=>({range:async()=>({data:[request],error:null,count:1})})}})};
 const page=load('src/app/admin/privacy/page.tsx',{'@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>client}});
 const tree=await page({searchParams:Promise.resolve({})});assert.ok(all(tree,'details').some(n=>all(n,'DisclosureSummary').length===1&&all(n,'code').some(code=>text(code)===vehicle)));
 const form=all(tree,'form').find(n=>n.props.action===`/api/admin/privacy/${id}`);assert.ok(form);assert.equal(form.props.method,'post');
 assert.ok(all(form,'input').some(n=>n.props.name==='reviewed'&&n.props.required&&n.props.value==='yes'));assert.ok(all(form,'input').some(n=>n.props.name==='confirmation'&&n.props.pattern==='DELETE'&&n.props.required));
 assert.ok(text(tree).includes('Deletion is permanent.'));
 assert.ok(text(tree).includes('Active shipments or transfers pause deletion.'));
});
test('delegated staff still cannot open unassigned record or review responsibilities',async()=>{
 const permissions={hasPlatformPermission:()=>false,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS',TRUST:'TRUST'}};
 const list=load('src/app/admin/operations/page.tsx',{'@/lib/platform-admin.js':permissions});
 await assert.rejects(()=>list({searchParams:Promise.resolve({view:'TRUCKS'})}),/REDIRECT:\/support/);
 const detail=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':permissions});
 await assert.rejects(()=>detail({params:Promise.resolve({view:'trucks',id}),searchParams:Promise.resolve({})}),/REDIRECT:\/admin\/operations/);
 const reviews=load('src/app/admin/reviews/page.tsx',{'@/lib/workspace.js':permissions,'@/lib/verification.js':{listVerificationRequests:()=>{throw Error('MUST_NOT_READ');}}});
 await assert.rejects(()=>reviews({searchParams:Promise.resolve({})}),/REDIRECT:\/support/);
 const content=load('src/app/admin/reviews/content/page.tsx',{'@/lib/platform-admin.js':permissions,'@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>{throw Error('MUST_NOT_READ');}}});
 await assert.rejects(()=>content({searchParams:Promise.resolve({})}),/REDIRECT:\/support/);
});
test('content review humanizes display but retains exact moderation command values',async()=>{
 for(const status of ['PENDING','HIDDEN','DISMISSED']){
  const request={id,handle:'provider',category:'PICTURE',detail:'Reported content detail',status,created_at:'2026-10-13T00:00:00Z',decision_note:null};
  const client={from:()=>({select:()=>({order:()=>({range:async()=>({data:[request],error:null,count:1})})})})};
  const page=load('src/app/admin/reviews/content/page.tsx',{'@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>client}});
  const tree=await page({searchParams:Promise.resolve({})});assert.ok(text(tree).includes('Picture'));assert.equal(all(tree,'StatusPill')[0].props.status,status);
  assert.ok(all(tree,'a').some(n=>n.props.href==='/providers/provider'));
  const decisions=all(tree,'button').filter(n=>n.props.name==='decision').map(n=>n.props.value);
  assert.deepEqual(decisions,status==='PENDING'?['HIDE','DISMISS']:status==='HIDDEN'?['RESTORE']:[]);
 }
});
const sharedDisclosure=load('src/components/disclosure-summary.tsx');
test('retired platform Brokerage queue denies access without reading requests',async()=>{
 let reads=0;
 const component=load('src/components/brokerage-queue.tsx',{
  '@/lib/transport-requests':{listBrokerageRequests:async()=>{reads++;throw Error('MUST_NOT_READ');}}
 }).BrokerageQueue;
 await assert.rejects(()=>component({query:{queue:'ALL',view:'FOLLOW_UP'},path:'/admin/support/transport-requests'}),/NOT_FOUND/);
 assert.equal(reads,0);
});


for(const targetRole of ['ADMIN','SUPPORT','TRANSPORTER'])test(`account access controls reflect current authority for ${targetRole} targets`,async()=>{
 for(const active of [true,false])for(const actorIsAdmin of [true,false])for(const subject of ['@synthetic-member','%40synthetic-member']){
  const account={fleet:{items:[]},account:{id:vehicle,name:'Synthetic account',email:'synthetic@example.invalid',phone:null,role:targetRole,active,created_at:'2026-10-15T00:00:00Z'},actorIsAdmin};
  // Cached ADMIN must not retain protected controls after a persisted downgrade.
  const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS'}},'@/lib/platform-admin/account':{adminUsernames,getAdminAccountOverview:async()=>account},'@/lib/auth':{requireUser:async()=>({...user,role:actorIsAdmin?'SUPPORT':'ADMIN'})}});
  const tree=await page({params:Promise.resolve({view:'users',id:subject}),searchParams:Promise.resolve({})}),actions=all(tree,'AccountOverview')[0].props.actions;
  const permitted=actorIsAdmin||targetRole==='TRANSPORTER';
  assert.equal(all(actions,'form').length,permitted?1:0);assert.equal(all(actions,'TaskDialog').length,permitted?1:0);
  if(permitted){const form=all(actions,'form')[0];assert.equal(form.props.action,`/api/admin/records/user/${vehicle}`);assert.equal(all(actions,'TaskDialog')[0].props.triggerLabel,active?'Suspend account':'Restore account');}
  else assert.ok(text(actions).includes('Read-only'));
  assert.equal(all(actions,'Link').some(link=>link.props.href==='/admin/support?tab=team'),actorIsAdmin&&targetRole==='SUPPORT');
 }
});
test('the current account retains its disabled self-suspension control',async()=>{
 const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS'}},'@/lib/platform-admin/account':{adminUsernames,getAdminAccountOverview:async()=>({fleet:{items:[]},account:{...user,name:'Current admin',active:true},actorIsAdmin:true})}});
 const tree=await page({params:Promise.resolve({view:'users',id:'@current-admin'}),searchParams:Promise.resolve({})}),actions=all(tree,'AccountOverview')[0].props.actions;assert.equal(all(actions,'TaskDialog')[0].props.disabled,true);assert.equal(all(actions,'TaskDialog')[0].props.triggerLabel,'Current account');assert.equal(all(actions,'form')[0].props.action,`/api/admin/records/user/${id}`);
});

for(const role of ['CUSTOMER','SHIPPER','RECEIVER'])test(`business member ${role} opens a private account without a personal username`,async()=>{
 let aliasReads=0;
 const account={fleet:{items:[]},account:{id:vehicle,name:'Business administrator',email:'synthetic@example.invalid',phone:null,role,active:true,created_at:'2026-10-15T00:00:00Z'},actorIsAdmin:true};
 const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{
  '@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS'}},
  '@/lib/platform-admin/account':{adminUsernames:async(...args)=>{aliasReads++;return adminUsernames(...args);},getAdminAccountOverview:async()=>account}
 });
 const tree=await page({params:Promise.resolve({view:'users',id:vehicle}),searchParams:Promise.resolve({})});
 const overview=all(tree,'AccountOverview')[0];assert.deepEqual(overview.props.usernames,{});assert.equal(aliasReads,0);
 const forms=all(overview.props.actions,'form');assert.equal(forms[0].props.action,`/api/admin/records/user/${vehicle}`);
 assert.ok(all(forms[0],'input').some(input=>input.props.name==='returnTo'&&input.props.value===`/admin/operations/users/${vehicle}`));
 await assert.rejects(page({params:Promise.resolve({view:'users',id:'@synthetic-member'}),searchParams:Promise.resolve({})}),new RegExp('REDIRECT:/admin/operations/users/'+vehicle));
 assert.equal(aliasReads,1);
});
test('staff business identity shows the workspace handle while omitting a legacy personal username',()=>{
 const {AdminAccountOverviewView:component}=load('src/components/admin-account-overview.tsx',{
  './page-header':{PageHeader:'PageHeader'},'./status-pill':{StatusPill:'StatusPill'},
  './workspace-task-dialog':{WorkspaceTaskDialog:'TaskDialog'},'./pagination':{Pagination:'Pagination'},
  './admin-account-overview.module.css':{__esModule:true,default:{}}
 });
 const empty={permitted:false,items:[],total:0,page:1,pageCount:1};
 const data={account:{id:vehicle,role:'CUSTOMER',name:'Business administrator',email:'synthetic@example.invalid',active:true,created_at:'2026-12-03'},providers:[],selectedProvider:null,driver:null,fleet:empty,tracking:empty,documents:empty,support:empty,devices:empty,
  businessAccounts:{...empty,permitted:true,total:1,items:[{id,handle:'business-handle',name:'Synthetic business',kind:'BROKER',active:true,memberRole:'OWNER',memberActive:true}]}};
 const tree=component({data,actions:null,usernames:{[vehicle]:'legacy-private-name'},task:'businesses'});
 assert.equal(JSON.stringify(tree).includes('legacy-private-name'),false);
 assert.equal(all(tree,'Text').some(n=>n.props.message==='Username'),false);
 assert.match(text(tree),/@\s+business-handle/);
 assert.ok(all(tree,'Pagination').some(n=>n.props.pageParam==='businessPage'&&n.props.path===`/admin/operations/users/${vehicle}`));
});
test('child links return to the exact Admin Account and its visible section pages',()=>{
 const {AdminAccountOverviewView:component}=load('src/components/admin-account-overview.tsx',{
  './page-header':{PageHeader:'PageHeader'},'./status-pill':{StatusPill:'StatusPill'},
  './workspace-task-dialog':{WorkspaceTaskDialog:'TaskDialog'},'./pagination':{Pagination:'Pagination'},
  './admin-account-overview.module.css':{__esModule:true,default:{}}
 });
 const provider={key:`ORGANIZATION:${id}`,id,kind:'ORGANIZATION',name:'Synthetic provider',relationship:'OWNER',isTransportProvider:true};
 const page={permitted:true,items:[],total:12,page:2,pageCount:3};
 const data={account:{id:vehicle,role:'TRANSPORTER',name:'Transport owner',email:'synthetic@example.invalid',active:true},providers:[provider],selectedProvider:provider,driver:null,actorIsAdmin:true,
  fleet:{...page,items:[{id:vehicle,make:'Hino',model:'500',active:true}]},tracking:{...page,page:3,items:[{id}]},documents:page,support:{...page,items:[{id}]},devices:{...page,page:1}};
 for(const task of ['fleet','tracking','support']){
  const tree=component({data,actions:null,usernames:{[vehicle]:'synthetic-member'},task});
  const links=all(tree,'Link').filter(link=>link.props.href.includes('returnTo=')&&!link.props.href.startsWith('/admin/operations/users/'));
  const expected=`/admin/operations/users/@synthetic-member?${new URLSearchParams({provider:provider.key,truckPage:'2',trackingPage:'3',documentPage:'2',supportPage:'2',task,returnTo:'/admin/operations?view=USERS'})}`;
  assert.ok(links.length>=1,task+' retains a real child return link');
  for(const link of links){
   const target=new URL(link.props.href,'https://account.invalid'),context=target.searchParams.get('returnTo');
   assert.equal(context,expected);
   assert.equal(target.pathname.startsWith('/support/')?teamNavigation.supportConversationReturnPath(context,'ADMIN'):accountNavigation.adminAccountReturnPath(context),expected);
  }
 }
});


test('Tracking overview separates management, timeline and appeals while urgent decisions remain reachable',async()=>{
 const record={id,view:'TRACKING',code:'LGT-BOUNDED',operational_status:'UNLOADING',cargo_summary:'Exact full cargo',origin:'A',destination:'B',vehicle_id:vehicle,platform_number:'LG-VEH-1',driver_name:'Driver',events:[{id:vehicle,status:'UNLOADING',has_proof:true,note:'Exact unloading proof',created_at:'2026-12-06T12:00:00Z'}]};
 const context={id,actions:['CANCEL','CORRECT'],revision:'exact-revision'},appeal={id:vehicle,status:'OPEN',reason:'Investigate handover'};
 const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS'},getAdminOperationRecord:async()=>record},'@/lib/lifecycle.js':{getTrackingRecovery:async()=>context,adminTrackingLocation:async()=>null},'@/lib/provider-tracking.js':{listProviderTrackingAppeals:async()=>[appeal]}});
 const tree=await page({params:Promise.resolve({view:'tracking',id}),searchParams:Promise.resolve({returnTo:'/admin/operations?view=TRACKING&panel=appeals'})}),tasks=all(tree,'RecordTask');
 assert.deepEqual(tasks.map(task=>task.props.title),['Record details','Status timeline','Unloading appeals']);assert.ok(tasks.every(task=>task.props.reference==='LGT-BOUNDED'));
 const details=tasks[0];assert.equal(all(details,'Recovery')[0].props.context,context);assert.equal(all(details,'Recovery')[0].props.returnTo,'/admin/operations/tracking/'+id+'?returnTo=%2Fadmin%2Foperations%3Fview%3DTRACKING%26panel%3Dappeals');assert.ok(text(details).includes('Exact full cargo'));
 const timeline=tasks[1];assert.equal(all(timeline,'Proof')[0].props.shipmentId,id);assert.equal(all(timeline,'Proof')[0].props.eventId,vehicle);assert.ok(text(timeline).includes('Exact unloading proof'));
 const urgent=all(tree,'div').find(node=>node.props.className==='urgent');assert.ok(urgent);assert.equal(all(urgent,'TaskDialog')[0].props.triggerLabel,'Review appeal');const form=all(urgent,'form')[0];assert.equal(form.props.action,'/api/admin/tracking-appeals/'+vehicle);assert.deepEqual(all(form,'option').map(option=>option.props.value),['','APPROVED','RELEASED','DISMISSED']);
});

test('closed Tracking appeals show their resolution with no decision form and denied record access is unchanged',async()=>{
 const record={id,view:'TRACKING',code:'LGT-CLOSED',operational_status:'COMPLETED',events:[]};
 const base={'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS'},getAdminOperationRecord:async()=>record},'@/lib/provider-tracking.js':{listProviderTrackingAppeals:async()=>[{id:vehicle,status:'APPROVED',reason:'Original reason',resolution_note:'Exact resolution'}]}};
 const tree=await load('src/app/admin/operations/[view]/[id]/page.tsx',base)({params:Promise.resolve({view:'tracking',id}),searchParams:Promise.resolve({})});assert.equal(all(tree,'div').some(node=>node.props.className==='urgent'),false);const history=all(tree,'RecordTask').find(node=>node.props.title==='Unloading appeals');assert.ok(text(history).includes('Exact resolution'));assert.equal(all(history,'form').length,0);assert.equal(all(tree,'Recovery').length,0);
 await assert.rejects(load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>false,PLATFORM_PERMISSIONS:{OPERATIONS:'OPERATIONS'}}})({params:Promise.resolve({view:'tracking',id}),searchParams:Promise.resolve({})}),/REDIRECT:\/admin\/operations/);
});


test('Tracking facts use the shared localized mode labels without mislabelling unknown modes',async()=>{
 for(const [mode,label]of [['LOCATION_AND_STATUS','Location and status updates'],['STATUS_ONLY','Status only'],['LEGACY_MODE','Legacy Mode']]){
  const record={id,view:'TRACKING',code:'LGT-MODE',tracking_mode:mode,events:[]};const page=load('src/app/admin/operations/[view]/[id]/page.tsx',{'@/lib/platform-admin.js':{hasPlatformPermission:()=>true,PLATFORM_PERMISSIONS:{OPERATIONS:'OPERATIONS'},getAdminOperationRecord:async()=>record}});
  const tree=await page({params:Promise.resolve({view:'tracking',id}),searchParams:Promise.resolve({})});const details=all(tree,'RecordTask').find(task=>task.props.title==='Record details');assert.ok(text(details).includes(label));
 }
});
