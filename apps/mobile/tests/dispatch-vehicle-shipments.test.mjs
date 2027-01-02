import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import ts from 'typescript';
import {z} from 'zod';
import * as groups from '../../../src/lib/business-workspaces/dispatch-groups.ts';
import {assignmentShift} from '../../../src/lib/fleet-shifts.ts';
import * as shifts from '../src/api/fleet-shifts.ts';
import {businessApiPathAllowed} from '../../../src/lib/mobile/business-api-path.js';
import {statusLabel} from '../src/api/tracking.ts';

const {allowedPath}=createRequire(import.meta.url)('../scripts/local-preview-proxy.cjs');
const workspaceId=randomUUID(),vehicleId=randomUUID(),path='/api/business-workspaces/'+workspaceId+'/dispatch-groups/vehicles/'+vehicleId;
const props={workspaceId,vehicleId,vehicle:'F0102'};
const team={id:workspaceId,membershipRevision:1,permissions:{tracking:true,capacity:true}};
const user={id:randomUUID(),role:'CUSTOMER',selectedBusinessWorkspace:team};
const session={state:'ACTIVE',user};
const shipment={id:randomUUID(),reference:'LGT-S1',status:'ISSUE',origin:'Adama',destination:'Mojo'};
const work={workspaceId,vehicleId,activeCount:1,pendingCount:2,shipments:[shipment]};
const answer=data=>({data:{ok:true,data}});
const file=new URL('../src/components/dispatch-vehicle-shipments.tsx',import.meta.url);
const ast=ts.createSourceFile('dispatch-vehicle-shipments.tsx',readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(ast,ast.statements.filter(n=>!ts.isImportDeclaration(n))));
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
function render(query,current=session,options={}){
 const reads=[],links=[];
 let focused=true,cursor=0,scope,slots=[];
 const React={Fragment:'Fragment',createElement:(type,props,...children)=>{
  if(typeof type!=='function')return {type,props,children};
  if(props.key!==undefined&&scope!==props.key){slots=[];scope=props.key;}
  return type(props);
 }};
 const ports={React,...groups,...shifts,assignmentShift,z,statusLabel,useEffect:run=>run(),StyleSheet:{create:value=>value},palette:{},useAccount:()=>({session:current}),
  useTripTimeReached:until=>!!until&&Date.parse(until)<=Date.now(),
  useIsFocused:()=>focused,useAccountQuery:url=>{if(url)reads.push(url);return typeof query==='function'?query(url):query;},useForegroundRefresh(){},TRACKING_REFRESH_INTERVAL_MS:60000,
  useLanguage:()=>({t:(label,args)=>label.replace(/\{(\w+)\}/g,(_,key)=>String(args?.[key]))}),
  useState:initial=>{const n=cursor++;if(!(n in slots))slots[n]=initial;return [slots[n],next=>{slots[n]=next;}];},
  router:{push:target=>{links.push(target);focused=false;}}};
 for(const name of ['ScrollView','View','Pressable','Text','AppIcon','MapFilterSheet','RouteStops','DispatchGlance','Button','LoadingSpinner','LoadingSkeleton'])ports[name]=name;
 const mod={};
 new Function('exports',...Object.keys(ports),code)(mod,...Object.values(ports));
 const flatten=tree=>Array.isArray(tree)?tree.flatMap(flatten):tree?.type?[tree,...flatten(tree.children)]:[];
 const all=()=>{cursor=0;return flatten(mod.DispatchVehicleShipments({...props,...options}));};
 return {all,reads,links,returnToView:()=>{focused=true;},
  find:key=>all().find(item=>item.type===key||item.props?.message===key||item.props?.accessibilityLabel===key),
  text:()=>all().filter(node=>node.type==='Text').flatMap(node=>node.children).join(' ')};
}

test('the authorized shift drives the stop shortcut even on a vehicle in another group',()=>{
 const shiftId=randomUUID(),groupId=randomUUID(),number='LG-VEH-001',until='2099-01-01T14:00:00Z';
 const row={id:shiftId,batchId:randomUUID(),vehicleId,number,team:'Test team',status:'ISSUE',reply:'Gate closed',
  operation:'TERMINAL',startsAt:'2099-01-01T08:00:00Z',endsAt:'2099-01-01T12:00:00Z',canReply:false,
  revision:1,priority:'NORMAL',point:'Gate C',note:'',target:null};
 const board={workspaceId,vehicleId:null,canPlan:true,vehicles:[{agreementId:randomUUID(),vehicleId,number,until,transporter:'Van fleet'}],shifts:[row]};
 const active={...work,groups:[{id:groupId,operation:'LOCAL'}]};
 for(const [current,expected] of [[board,'TERMINAL'],[{...board,shifts:[]},null],[{...board,workspaceId:randomUUID()},null],[{...board,canPlan:false},null]]){
  const shown=[];
  const panel=render(url=>url===path?answer(active):answer(current),session,{shiftId,groupId,shortcut:op=>shown.push(op)});
  const text=panel.text();
  assert.deepEqual(panel.reads,[shifts.shiftPath({workspaceId}),path]);
  assert.deepEqual(shown,expected?[expected]:[]);
  if(expected)assert.match(text,/Gate closed/);
  else assert.doesNotMatch(text,/Gate closed|Gate C/);
 }
});

test('only scoped reads are allowed for vehicle assignments, including the local mobile proxy',()=>{
 for(const allow of [businessApiPathAllowed,allowedPath]){
  assert.equal(allow(path,'GET'),true);
  assert.equal(allow(path,'POST'),false);
  for(const page of ['1','2','9999']){
   assert.equal(allow(path+'?page='+page,'GET'),true);
   assert.equal(allow(path+'?page='+page,'POST'),false);
  }
  for(const page of ['0','-1','1.5','01','10000','3&page=4','3&vehicle=other']){
   assert.equal(allow(path+'?page='+page,'GET'),false);
  }
  for(const invalid of [path+'/extra',path+'?group=1',path.replace(vehicleId,'any'),path.replace(workspaceId,'../other')]){
   assert.equal(allow(invalid,'GET'),false,invalid);
  }
 }
});

test('a guest, different team, transporter or team missing either grant never requests vehicle assignments',()=>{
 for(const modified of [null,{state:'SETUP',user},{state:'ACTIVE',user:{...user,role:'PROVIDER'}},
  ...[{...team,id:randomUUID()},{...team,permissions:{capacity:true}},{...team,permissions:{tracking:true}}]
   .map(selectedBusinessWorkspace=>({state:'ACTIVE',user:{...user,selectedBusinessWorkspace}}))]){
  const panel=render(answer(work),modified);
  assert.deepEqual(panel.all(),[]);
  assert.deepEqual(panel.reads,[]);
 }
});

test('team counts open the active route and link to the exact workspace session without a new assignment',()=>{
 const panel=render(answer(work));
 const button=panel.find('Pressable');
 assert.equal(button.props.accessibilityLabel,'Your team’s shipments · 1 active · 2 pending');
 assert.deepEqual(panel.reads,[path]);
 assert.equal(panel.find('RouteStops'),undefined);
 button.props.onPress();
 assert.deepEqual(panel.find('RouteStops').props.stops,['Adama','Mojo']);
 const row=panel.all().find(node=>node.props?.accessibilityRole==='link');
 assert.match(row.props.accessibilityLabel,/Issue reported/);
 row.props.onPress();
 assert.deepEqual(panel.links,[{pathname:'/business-tracking-task',params:{workspace:workspaceId,id:shipment.id}}]);
 assert.equal(panel.find('MapFilterSheet'),undefined);
});

test('pending requests stay separate from active shipments and zero comes only from a valid read',()=>{
 const data={...work,activeCount:0,shipments:[]};
 const panel=render(answer(data));
 panel.find('Pressable').props.onPress();
 assert.match(panel.text(),/No active shipments\./);
 panel.find('All team shipments').props.onPress();
 assert.deepEqual(panel.links,['/business-tracking']);
 const empty=render(answer({...data,pendingCount:0}));
 assert.match(empty.text(),/0 active · 0 pending/);
 assert.equal(empty.find('Pressable'),undefined);
});

test('a partial vehicle preview distinguishes active jobs from the whole team list',()=>{
 const shipments=Array.from({length:3},()=>({...shipment,id:randomUUID()}));
 for(const activeCount of [3,6]){
  const panel=render(answer({...work,activeCount,shipments}));
  panel.find('Pressable').props.onPress();
  assert.equal(panel.text().includes('1–3 of 6 active shipments'),activeCount===6);
  assert.equal(Boolean(panel.find('Next page')),activeCount===6);
  panel.find('All team shipments').props.onPress();
  assert.deepEqual(panel.links,['/business-tracking']);
 }
});

test('work advice uses the requested shipment terms even in a mixed group',()=>{
 for(const [vehicleUse,expected] of [['EXCLUSIVE',/existing work/],['SHARED',/remaining space and delivery order/],[undefined,/delivery window and stop order/]]){
  const panel=render(answer(work),session,{vehicleUse});
  panel.find('Pressable').props.onPress();
  assert.match(panel.text(),expected);
 }
 const pending=render(answer({...work,activeCount:0,shipments:[]}),session,{vehicleUse:'EXCLUSIVE'});
 pending.find('Pressable').props.onPress();
 assert.doesNotMatch(pending.text(),/existing work/);
});

test('a selected group can guide a check without suggesting shipment terms or changing the vehicle work query',()=>{
 const groupId=randomUUID();
 const query=answer({...work,groups:[{id:groupId,operation:'LOCAL'}]});
 const signal={vehicleId,status:'PARTIAL',currentVisible:true,currentPoints:['A','B'],regular:[]};
 for(const selection of [groupId,undefined,randomUUID()]){
  const panel=render(query,session,{signal,groupId:selection,onSuggestion:()=>assert.fail()});
  panel.find('Pressable').props.onPress();
  assert.match(panel.text(),selection===groupId?/Confirm the service area/:/Check space and pickup time/);
  assert.doesNotMatch(panel.text(),/Local delivery|Group suggestion/);
  assert.equal(panel.all().some(n=>n.props?.label==='Use Local delivery'),false);
  assert.ok(panel.reads.every(url=>url===path));
 }
});

test('an empty assignment draft shows one relevant group check without needing to open a sheet',()=>{
 const groupId=randomUUID(),query=answer({...work,groups:[{id:groupId,operation:'TERMINAL'}],activeCount:0,pendingCount:0,shipments:[]});
 const panel=render(query,session,{groupId,vehicleUse:'SHARED'});
 assert.match(panel.text(),/depot, handover time and next leg/);
 assert.equal(panel.find('Pressable'),undefined);
 assert.equal(panel.find('MapFilterSheet'),undefined);
 assert.doesNotMatch(render(query,session,{groupId:randomUUID()}).text(),/depot/);
 assert.doesNotMatch(render(query,session,{onMap:true,groupId}).text(),/depot/);
});

test('a live service area takes precedence over generic route guidance and ends at the saved time',()=>{
 const localArea={until:new Date(Date.now()+3600000).toISOString()};
 const signal={vehicleId,status:'EMPTY',currentVisible:true,currentPoints:[],localArea,regular:[]};
 const panel=render(answer(work),session,{signal,onMap:true});
 panel.find('Pressable').props.onPress();
 assert.match(panel.text(),/Check the pickup pin/);
 signal.localArea={until:'2005-01-01T00:00:00Z'};
 assert.match(panel.text(),/Confirm space and location/);
 signal.localArea=localArea;
 signal.currentVisible=false;
 assert.match(panel.text(),/Confirm space and location/);
});

test('a courier needs a current service area for local guidance and the selected group for a depot check',()=>{
 const groupId=randomUUID();
 for(const configuration of ['Courier motorcycle','Courier car']){
  const summary=(overrides,operation='LOCAL')=>{
   const query=answer({...work,groups:[{id:groupId,operation}]});
   const signal={vehicleId,status:'PARTIAL',configuration,currentVisible:true,currentPoints:[],regular:[{geometry:'RADIUS'}],...overrides};
   const panel=render(query,session,{signal,groupId});
   panel.find('Pressable').props.onPress();
   return panel.text();
  };
  assert.match(summary({}),/Confirm the service area/);
  assert.match(summary({localArea:{until:new Date(Date.now()+3600000).toISOString()}}),/Confirm parcel size and weight with the driver/);
  assert.match(summary({},'GENERAL'),/Confirm parcel size and weight/);
  assert.match(summary({},'TERMINAL'),/depot/);
  assert.match(summary({},'FULL'),/Confirm full-load availability/);
  assert.match(summary({},'SHARED'),/remaining space/);
  assert.match(summary({status:'FULL'}),/No space reported/);
  assert.match(summary({capacityConfirmationNeeded:true}),/Confirm space and location/);
  assert.doesNotMatch(summary({vehicleId:randomUUID()}),/parcel size/);
 }
});

test('loading, denied, stale and malformed responses never expose the previous count or another vehicle’s work',()=>{
 const denied=answer(work);
 const panel=render(denied);
 panel.find('Pressable').props.onPress();
 denied.error='Denied';
 assert.ok(!panel.find('MapFilterSheet'));
 assert.ok(render({loading:true}).find('LoadingSpinner'));
 for(const data of [denied,answer({...work,workspaceId:randomUUID()}),answer({...work,vehicleId:randomUUID()}),
  answer({...work,activeCount:2}),answer({...work,activeCount:4,shipments:Array(4).fill(shipment)}),
  answer({...work,shipments:[{...shipment,recipient:'Unexpected'}]})]){
  const result=render(data);
  assert.match(result.text(),/Could not load shipments\./);
  assert.doesNotMatch(result.text(),/active|pending|LGT-S1/);
 }
});

const jobs=Array.from({length:7},(_,i)=>({...shipment,id:randomUUID(),reference:'LGT-'+(i+1)}));
const batch=(page,total=7)=>answer({...work,activeCount:total,...(page?{page}:{}),
 shipments:jobs.slice(((page||1)-1)*3,Math.min(total,(page||1)*3))});
const responses=url=>url===path?batch():url===path+'?page=2'?batch(2):url===path+'?page=3'?batch(3):{loading:true};

test('the office can see all seven jobs without leaving the vehicle or draft, and return to the same page',()=>{
 for(const onMap of [false,true]){
  const panel=render(responses,session,{onMap});
  panel.find('Pressable').props.onPress();
  assert.equal(panel.find('Previous page').props.disabled,true);
  assert.match(panel.text(),/1–3 of 7 active shipments/);
  panel.find('Next page').props.onPress();
  assert.match(panel.text(),/4–6 of 7 active shipments/);
  assert.doesNotMatch(panel.text(),/LGT-1/);
  panel.find('Next page').props.onPress();
  assert.match(panel.text(),/7 of 7 active shipments/);
  assert.equal(panel.find('Next page').props.disabled,true);
  panel.all().find(node=>node.props?.accessibilityRole==='link').props.onPress();
  const readsBeforeReturn=panel.reads.length;
  assert.equal(panel.find('MapFilterSheet'),undefined);
  assert.equal(panel.reads.length,readsBeforeReturn);
  assert.deepEqual(panel.links,[{pathname:'/business-tracking-task',params:{workspace:workspaceId,id:jobs[6].id}}]);
  panel.returnToView();
  assert.ok(panel.find('MapFilterSheet'));
  assert.match(panel.text(),/LGT-7/);
  panel.find('Previous page').props.onPress();
  assert.match(panel.text(),/LGT-4/);
  panel.find('MapFilterSheet').props.onClose();
  assert.equal(panel.find('MapFilterSheet'),undefined);
  assert.equal(panel.reads.at(-1),path);
  assert.equal(panel.reads.every(url=>[path,path+'?page=2',path+'?page=3'].includes(url)),true);
 }
});

test('loading, a retry and any incorrect page never expose the wrong rows',()=>{
 let next={loading:true},retries=0;
 const panel=render(url=>url===path?batch():next);
 panel.find('Pressable').props.onPress();
 panel.find('Next page').props.onPress();
 assert.ok(panel.find('LoadingSkeleton'));
 assert.ok(panel.find('MapFilterSheet'));
 assert.doesNotMatch(panel.text(),/LGT-/);
 for(const invalid of [{error:'Unavailable'},batch(),batch(1),batch(3)]){
  next={...invalid,reload:()=>{retries++;}};
  assert.match(panel.text(),/Could not load shipments/);
  assert.doesNotMatch(panel.text(),/LGT-/);
  panel.find('Pressable').props.onPress();
 }
 assert.equal(retries,4);
 next=batch(2);
 assert.match(panel.text(),/LGT-4/);
 assert.equal(panel.reads.at(-1),path+'?page=2');
});

test('a shrinking queue follows the last valid page and a changed vehicle, team or actor clears it',()=>{
 for(const changed of ['vehicleId','membershipRevision','workspaceId','actorId']){
  const options={},member={...team};
  const actor={...user,selectedBusinessWorkspace:member};
  let shrunk=false;
  const panel=render(url=>shrunk&&url!==path?batch(2,5):responses(url),
   {state:'ACTIVE',user:actor},options);
  panel.find('Pressable').props.onPress();
  panel.find('Next page').props.onPress();
  panel.find('Next page').props.onPress();
  assert.match(panel.text(),/LGT-7/);
  shrunk=true;
  assert.match(panel.text(),/4–5 of 5 active shipments/);
  assert.equal(panel.find('Next page').props.disabled,true);
  assert.equal(panel.reads.at(-1),path+'?page=2');
  if(changed==='membershipRevision')member.membershipRevision++;
  else if(changed==='actorId')actor.id=randomUUID();
  else if(changed==='workspaceId'){member.id=randomUUID();options.workspaceId=member.id;}
  else options[changed]=randomUUID();
  assert.equal(panel.find('MapFilterSheet'),undefined);
  assert.doesNotMatch(panel.text(),/LGT-/);
  assert.equal(panel.reads.at(-1),path.replace(vehicleId,options.vehicleId||vehicleId).replace(workspaceId,member.id));
 }
});

test('only an authorized group can offer operational shortcuts and current readiness inside the assignment',()=>{
 const groupId=randomUUID(),signals={operations_until:new Date(Date.now()+60000).toISOString(),pickup_slots:0,depot_stage:'READY'};
 for(const operation of ['LOCAL','TERMINAL']){
  const query=answer({...work,signals,groups:[{id:groupId,operation}]});
  const chosen=[];
  const shortcut=value=>chosen.push(value);
  const panel=render(query,session,{groupId,shortcut});
  assert.deepEqual(panel.find('DispatchGlance').props.work,{...signals,dispatch_operation:operation});
  assert.deepEqual(chosen,[operation]);
  for(const options of [{groupId:randomUUID()},{groupId,onMap:true},{groupId,signal:{vehicleId}}]){
   assert.equal(render(query,session,{...options,shortcut}).find('DispatchGlance'),undefined);
  }
  assert.deepEqual(chosen,[operation]);
 }
});
