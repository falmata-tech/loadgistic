import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import {partnerApiPath} from '../src/lib/partner-workspace.js';
import {translateMessage} from '../src/lib/i18n/core.js';
import {formatWeekdayDate} from '../src/lib/date-calendar.js';
import {agreementCommand,readVehicles} from '../apps/mobile/src/api/dedicated-vehicles.ts';
import {agreementList,agreementChange} from '../src/lib/vehicle-agreements.ts';
import {accountConnectionPageSchema} from '../src/lib/account-connection-contract.ts';

const uuid=index=>'20000000-0000-4000-8000-'+String(index).padStart(12,'0');
const connectionId=uuid(1),vehicleId=uuid(2),workspaceId=uuid(3),actor=uuid(4);
const row={number:'LG-VEH-T01',vehicleId,agreement:{id:uuid(5),days:7,status:'INCOMING',expiresAt:'2027-01-03T12:00:00+00:00'}};
const example={page:1,pageCount:1,total:1,items:[row]};

test('vehicle commitments accept only a fixed term or a decision against a specific offer',()=>{
 for(const days of [1,7,30])assert.ok(agreementChange.safeParse({action:'PROPOSE',vehicleId,days}).success);
 for(const action of ['ACCEPT','DECLINE','CANCEL','END'])assert.ok(agreementChange.safeParse({action,agreementId:row.agreement.id}).success);
 for(const body of [{action:'ACCEPT',vehicleId},{action:'END',agreementId:row.agreement.id,actor},
   {action:'PROPOSE',days:2,vehicleId},{action:'PROPOSE',days:'7',vehicleId},{action:'PROPOSE',days:1,vehicleId,fromTeam:true},{}]){
  assert.equal(agreementChange.safeParse(body).success,false);
 }
});
test('a partner page is bounded and contains no competing workspace or private operator details',()=>{
 assert.ok(agreementList.safeParse(example).success);
 assert.ok(agreementList.safeParse({...example,items:[{...row,agreement:null}]}).success);
 for(const view of [{...example,total:2},{...example,page:2},{...example,total:2,items:[row,row]},
  {...example,items:[{...row,driverPhone:'private'}]},{...example,items:[{...row,agreement:{...row.agreement,workspaceId}}]}]){
  assert.equal(agreementList.safeParse(view).success,false);
 }
});
test('HTTP binds the identity and workspace revision, maps conflict and fails closed on unexpected private data',async()=>{
 const calls=[];
 const mock={result:{data:example,error:null}};
 function compile(file,imports){
  const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const out={};new Function('exports','require',code)(out,name=>imports[name]);return out;
 }
 const directory=compile('src/lib/account-directory.ts',{zod:{z},'./account-connection-contract':{accountConnectionAccount:z.object({})}});
 const endpoint=compile('src/app/api/vehicle-agreements/route.ts',{
  zod:{z},'@/lib/account-directory':directory,'@/lib/vehicle-agreements':{agreementChange,agreementList},
  '@/lib/business-workspaces/http':{
   businessActor:async()=>actor,businessLimit:async()=>{},businessBody:request=>request.json(),businessFailure:error=>{throw error;},
   businessJson:(value,status=200)=>Response.json(value,{status})},
  '@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(name,args)=>{calls.push({name,args});return mock.result;}})}
 });
 const url='http://127.0.0.1:3100/api/vehicle-agreements?connectionId='+connectionId;
 const withTeam=url+'&workspaceId='+workspaceId+'&membershipRevision=4';
 for(const bad of [withTeam+'&connectionId='+connectionId,withTeam+'&workspaceId='+workspaceId,url+'&membershipRevision=4',url+'&page=0',url+'&actor='+actor]){
  assert.equal((await endpoint.GET(new Request(bad))).status,400);
 }
 const change={action:'PROPOSE',vehicleId,days:1};
 const post=value=>endpoint.POST(new Request(withTeam,{method:'POST',body:JSON.stringify(value)}));
 assert.equal((await post({...change,actor})).status,400);assert.equal(calls.length,0);
 assert.deepEqual(await (await post(change)).json(),example);
 assert.deepEqual(calls[0],{name:'manage_vehicle_agreements_v2',args:{actor_user_id:actor,requested_workspace_id:workspaceId,
  required_membership_revision:4,gps_enabled:process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED==='true',partner_id:connectionId,requested_page:1,command:change}});
 const prior=process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED;
 try{
  process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED='false';
  const gps={start:'21:00',end:'04:00',minutes:60,schedule:'WEEKDAYS'};
  for(const action of [{...change,gps},{action:'ACCEPT',agreementId:row.agreement.id,gps}]){
   const denial=await post(action);
   assert.equal(denial.status,409);assert.equal((await denial.json()).error.code,'AGREEMENT_GPS_DISABLED');
  }
  assert.equal(calls.length,1);
  assert.equal((await post({action:'DECLINE',agreementId:row.agreement.id})).status,200);
  process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED='true';
  assert.equal((await post({...change,gps})).status,200);
  assert.equal(calls.at(-1).args.gps_enabled,true);
  assert.deepEqual(calls.at(-1).args.command,{...change,gps});
 }finally{
  if(prior===undefined)delete process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED;
  else process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED=prior;
 }
 mock.result={error:{message:'AGREEMENT_CONFLICT'}};
 assert.equal((await post(change)).status,409);
 mock.result={error:{message:'DIRECTORY_FORBIDDEN'}};
 assert.equal((await post(change)).status,403);
 mock.result={data:{...example,identity:'private identity'}};
 const failed=await endpoint.GET(new Request(url));assert.equal(failed.status,503);assert.doesNotMatch(await failed.text(),/private identity/);
 assert.equal(calls.at(-1).args.requested_workspace_id,null);
});
test('partners can display an optional task cue without changing legacy connection shapes',()=>{
 const account={kind:'BUSINESS',id:workspaceId,name:'Example',handle:'example',managerName:null,city:null};
 const old={id:connectionId,account,status:'ACCEPTED',direction:'OUTGOING',canManage:true,createdAt:'',updatedAt:''};
 const parse=item=>accountConnectionPageSchema.safeParse({...example,pageSize:8,items:[item]}).success;
 assert.ok(parse({...old,agreementStatus:'REVIEW'}));
 assert.ok(parse(old));assert.ok(parse({...old,agreementStatus:'INCOMING'}));
 assert.equal(parse({...old,agreementStatus:'PROPOSED_BY_ANOTHER_TEAM'}),false);
});
test('work hours are opt-in, round-trip overnight terms and reject silent edits',()=>{
 const gps={start:'22:00',end:'06:00',schedule:'WEEKDAYS',minutes:60};
 const review={action:'ACCEPT',agreementId:row.agreement.id,gps};
 assert.deepEqual(agreementChange.parse(review),review);
 assert.deepEqual(agreementChange.parse({action:'PROPOSE',vehicleId,days:7,gps}).gps,gps);
 for(const update of [{start:'24:01'},{start:'6:30 PM'},{minutes:15},{minutes:600},{end:'22:00'},{end:'22:59'},{schedule:'SATURDAY'},{latitude:9}]){
  assert.equal(agreementChange.safeParse({...review,gps:{...gps,...update}}).success,false);
 }
 assert.equal(agreementChange.safeParse({...review,action:'DECLINE'}).success,false);
 const item={...row,gpsEnabled:true,gpsReady:true,agreement:{...row.agreement,gps,gpsStatus:'RECOVERED',gpsCase:{id:uuid(6),state:'OPEN',recovered:true}}};
 assert.ok(agreementList.safeParse({...example,items:[item]}).success);
 assert.equal(agreementList.safeParse({...example,items:[{...item,agreement:{...item.agreement,deviceId:uuid(7)}}]}).success,false);
});

test('the phone source and a specific request for review are separate partner decisions',()=>{
 const gps={schedule:'DAILY',start:'08:00',end:'17:00',minutes:30,source:'PHONE'};
 const offer={action:'PROPOSE',vehicleId,days:7,gps};
 const report={action:'REPORT',agreementId:row.agreement.id,caseId:uuid(15)};
 assert.deepEqual(agreementChange.parse(offer),offer);
 assert.deepEqual(agreementChange.parse(report),report);
 for(const bad of [{...report,caseId:undefined},{...report,actor},{...report,note:'staff'},{...report,vehicleId},
  {...offer,gps:{...gps,source:'ANY'}},{...offer,gps:{...gps,phoneReady:true}}]){
  assert.equal(agreementChange.safeParse(bad).success,false);
 }
 const gpsCase={id:report.caseId,state:'RECORDED',recovered:true,deadline:'2026-12-31T10:30:00Z'};
 const agreement={...row.agreement,gps,gpsStatus:'STOPPED',gpsCase,status:'ACTIVE'};
 assert.ok(agreementList.safeParse({...example,items:[{...row,phoneReady:false,agreement}]}).success);
});


// Select a real agreement row through each UI. Stub only the host elements,
// account read and React runtime. The two views have opposite partner names.
function agreementScreen(file){
 const tree=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(tree,tree.statements.filter(line=>!ts.isImportDeclaration(line))));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
 return async({status,workspace,locale,messages})=>{
  const list={...example,items:[{...row,agreement:status?{...row.agreement,status}:null}]};
  const partner={id:connectionId,name:workspace?'Rift Transport':'Batu Logistics'};
  const t=(message,values)=>translateMessage(messages,message,values);
  const slots=[];let cursor=0;
  function useState(value){const index=cursor++;if(!(index in slots))slots[index]=value;return [slots[index],next=>{slots[index]=next;}];}
  const React={useState,useRef:current=>({current}),useEffect:effect=>{if(!slots[cursor++]){slots[cursor-1]=true;effect();}},
   createElement:(type,props,...children)=>({type,props:props||{},children})};
  const ports={React,useState,useRef:React.useRef,partnerApiPath,agreementCommand,readVehicles,agreementList,formatWeekdayDate,
   useTranslation:()=>({locale,t}),useLanguage:()=>({locale,t}),useAccount:()=>({}),useAccountQuery:()=>({data:list}),useForegroundRefresh(){},
   browserRequest:async()=>({data:list,response:{ok:true}}),setTimeout:fn=>fn(),StyleSheet:{create:value=>value},palette:{},styles:{},
   ...Object.fromEntries('Text TrackingDetailDialog LoadingIndicator Truck Check Clock3 ArrowLeft ChevronRight AgreementHours MapFilterSheet ScrollView View WorkspaceAction Choices Button Copy'.split(' ').map(key=>[key,key]))};
  const exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
  const render=()=>{cursor=0;return (exports.VehicleAgreements||exports.DedicatedVehicles)({partner,workspace,name:partner.name,connectionId});};
  const nodes=tree=>Array.isArray(tree)?tree.flatMap(nodes):!tree?[]:[tree,...nodes(tree.children)];
  const text=tree=>Array.isArray(tree)?tree.map(text).join(' '):typeof tree==='string'?tree:
   tree?.props?.message?t(tree.props.message,tree.props.values):tree?.children?text(tree.children):'';
  render();await Promise.resolve();
  const option=nodes(render()).find(node=>node.type==='WorkspaceAction'||node.type==='button'&&text(node).includes(row.number));
  (option.props.onClick||option.props.onPress)();
  return text(render());
 };
}

test('agreement details name the logistics team from either side and explain when exclusivity starts and stops',async()=>{
 const screens=['src/components/vehicle-agreements.tsx','apps/mobile/src/components/dedicated-vehicles.tsx'].map(agreementScreen);
 const exclusivity='Only {team} can plan shifts and assign new shipments during the reservation. Capacity sharing stays the same.';
 const release='Either partner can end it early. It also ends if you disconnect or the transporter stops sharing this vehicle with the team.';
 for(const locale of ['en','am','om','so']){
  const messages=locale==='en'?{}:JSON.parse(readFileSync('src/lib/i18n/messages/'+locale+'.json','utf8'));
  const t=(message,values)=>translateMessage(messages,message,values);
  for(const line of [exclusivity,release,'Starts on acceptance.','Offer expires {date}','Starts on acceptance. Offer expires after 48 hours.']){
   if(locale!=='en')assert.ok(messages[line]&&messages[line]!==line,locale+' '+line);
  }
  for(const screen of screens)for(const workspace of [undefined,{id:workspaceId,name:'Batu Logistics',membershipRevision:4}]){
   for(const status of [null,'INCOMING','OUTGOING','ACTIVE']){
    const text=await screen({status,workspace,locale,messages});
    assert.ok(text.includes(t(exclusivity,{team:'Batu Logistics'})));
    assert.ok(text.includes('Batu Logistics')&&text.includes(t(release)));
    if(status)assert.equal(text.includes(t('Starts on acceptance.')),status!=='ACTIVE');
    if(!status)assert.ok(text.includes(t('Starts on acceptance. Offer expires after 48 hours.')));
    else{
     const date=formatWeekdayDate(row.agreement.expiresAt,locale,{time:true,timeZone:'Africa/Addis_Ababa'})+' EAT';
     assert.ok(text.includes(t(status==='ACTIVE'?'Ends {date}':status==='INCOMING'?'Reply by {date}':'Offer expires {date}',{date})));
    }
   }
  }
 }
});
