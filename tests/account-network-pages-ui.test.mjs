import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {transporterKindLabel} from '../src/lib/transporter-kind.js';
import {accountConnectionPageSchema} from '../src/lib/account-connection-contract.ts';
import {partnerApiPath} from '../src/lib/partner-workspace.js';
const uuid=n=>`20000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const item=n=>({id:uuid(n),status:n===17?'REVOKED':'ACCEPTED',direction:'INCOMING',canManage:false,account:{kind:'ORGANIZATION',id:uuid(n+100),name:'Fleet '+n,handle:'fleet-'+n,managerName:null,city:null},createdAt:'2026-12-06T12:00:00Z',updatedAt:'2026-12-06T12:00:00Z'});
const pageData=page=>({items:Array.from({length:page===3?1:8},(_,i)=>item((page-1)*8+i+1)),total:17,page,pageCount:3,pageSize:8});
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,predicate=()=>true)=>nodes(tree).find(node=>node.type===type&&predicate(node));
const button=(tree,label)=>find(tree,'button',node=>nodes(node).some(child=>child.type==='Text'&&child.props.message===label));
const settled=()=>new Promise(resolve=>setTimeout(resolve,12));
function harness(props={canShareVehicles:false,canViewPrivateCapacity:true,initialView:'CONNECTIONS'},initialUrl='http://127.0.0.1:3100/app/network'){
 let cursor=0,queue=[],url=new URL(initialUrl);const slots=[],calls=[],history=[],refreshes=[],port={read:async path=>({ok:true,status:200,json:async()=>pageData(Number(new URL(path,url).searchParams.get('page')||1))})};
 const react={useTransition:()=>[!!port.refreshing,work=>{port.refreshing=true;work();}],createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),useState:value=>{const i=cursor++;if(!(i in slots))slots[i]=value;return[slots[i],next=>slots[i]=typeof next==='function'?next(slots[i]):next];},useRef:value=>{const i=cursor++;return slots[i]||(slots[i]={current:value});},useEffect:(fn,deps)=>{const i=cursor++,old=slots[i];if(!old||deps.some((value,j)=>!Object.is(value,old.deps[j]))){slots[i]={deps};queue.push(()=>{old?.cleanup?.();slots[i].cleanup=fn();});}}};
 const sourceFile='src/components/account-network.tsx',parsed=ts.createSourceFile(sourceFile,readFileSync(sourceFile,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,exports={};
 const window={get location(){return {href:url.href}},history:{state:{__NA:true},replaceState:(data,_title,href)=>{history.push(data);url=new URL(href);}},addEventListener(){},removeEventListener(){}};
 const ports={VehicleAgreements:'VehicleAgreements',SharingPartnerContext:{Provider:'SharingPartner'},ProfileOriginLink:'ProfileOriginLink',ArrowUpRight:'ArrowUpRight',transporterKindLabel,SurfaceSkeleton:"SurfaceSkeleton",React:react,useRouter:()=>({refresh(){refreshes.push(true);}}),useSearchParams:()=>new URLSearchParams(url.search),useTranslation:()=>({t:value=>value}),BusinessDirectory:'BusinessDirectory',Text:'Text',FeedbackText:'FeedbackText',Localized:'Localized',DisclosureSummary:'DisclosureSummary',TrackingDetailDialog:'TrackingDetailDialog',Link:'Link',Building2:'Building2',Check:'Check',MapPinned:'MapPinned',Search:'Search',Truck:'Truck',UserRound:'UserRound',X:'X',partnerApiPath,accountConnectionPageSchema,networkTrackingHref:()=>'/app/business/tracking',styles:{},document:{visibilityState:'visible',addEventListener(){},removeEventListener(){},querySelector(selector){assert.equal(selector,'form[data-signing-out]');return port.signingOut?{}:null;}},window,fetch:async(path,options)=>{calls.push({path,options});return port.read(path,options);}};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 return {calls,history,refreshes,port,render(){cursor=0;const tree=exports.AccountNetwork(props);queue.splice(0).forEach(fn=>fn());return tree;},unmount(){for(const slot of slots)slot?.cleanup?.();},url:()=>url};
}
async function ready(h){h.render();await settled();return h.render();}
test('connections stay busy until the first read replaces the loading placeholders',async()=>{
 const h=harness();
 const connections=tree=>find(tree,'section',node=>node.props['aria-label']==='Connections');
 try{
  const loading=connections(h.render());
  assert.ok(find(loading,'SurfaceSkeleton'));
  assert.equal(loading.props['aria-busy'],true);
  await settled();
  const loaded=connections(h.render());
  assert.equal(loaded.props['aria-busy'],false);
  assert.equal(find(loaded,'SurfaceSkeleton'),undefined);
  assert.equal(nodes(loaded).filter(node=>node.type==='article').length,8);
 }finally{h.unmount();}
});
test('connections page through all active and past rows and initialize from their bookmarked page',async()=>{
 const h=harness();let tree=await ready(h);assert.equal(nodes(tree).filter(node=>node.type==='article').length,8);button(tree,'Next').props.onClick();tree=h.render();await settled();tree=h.render();assert.match(h.calls.at(-1).path,/page=2/);assert.equal(h.url().searchParams.get('page'),'2');assert.equal(h.history.at(-1),null);
 button(tree,'Next').props.onClick();h.render();await settled();tree=h.render();assert.equal(nodes(tree).filter(node=>node.type==='article').length,1);assert.equal(find(tree,'details').props.open,true);assert.equal(find(tree,'p',node=>nodes(node).some(child=>child.type==='Text'&&child.props.message==='No connections')),undefined);h.unmount();
 const restored=harness(undefined,'http://127.0.0.1:3100/app/network?page=2');await ready(restored);assert.match(restored.calls[0].path,/page=2/);restored.unmount();
});
test('provider discovery mounts its read-only business directory without the forbidden account-directory lookup',async()=>{
 const h=harness({canShareVehicles:true,canBrowseBusinesses:true,canViewPrivateCapacity:false,initialView:'FIND',initialQuery:'broker'});const tree=await ready(h);assert.equal(find(tree,'BusinessDirectory').props.initialQuery,'broker');assert.equal(h.calls.length,0);assert.equal(button(tree,'Request connection'),undefined);h.unmount();
});
test('connection pagination rejects truncated or wrong-sized readback rather than implying complete results',async()=>{
 const h=harness();h.port.read=async()=>({ok:true,status:200,json:async()=>({...pageData(1),items:[]})});const tree=await ready(h);assert.ok(find(tree,'div',node=>node.props.role==='alert'));assert.equal(nodes(tree).filter(node=>node.type==='article').length,0);assert.equal(button(tree,'Next'),undefined);h.unmount();
});
test('an authoritative permission denial clears the prior partner snapshot on retry',async()=>{
 const h=harness();let tree=await ready(h);assert.equal(nodes(tree).filter(node=>node.type==='article').length,8);h.port.read=async()=>({ok:false,status:403,json:async()=>({error:{message:'Denied'}})});button(tree,'Next').props.onClick();h.render();await settled();tree=h.render();assert.equal(nodes(tree).filter(node=>node.type==='article').length,0);assert.ok(button(tree,'Retry'));h.unmount();
});

test('a late denial clears private rows without competing with an already submitted logout',async()=>{
 const h=harness({canShareVehicles:true,canViewPrivateCapacity:false,initialView:'CONNECTIONS'});
 let tree=await ready(h);
 assert.equal(nodes(tree).filter(node=>node.type==='article').length,8);
 let finishRead;
 const pending=new Promise(resolve=>{finishRead=resolve;});
 h.port.read=()=>pending;
 button(tree,'Connections').props.onClick();
 h.render();await settled();
 assert.equal(h.calls.length,2);
 h.port.signingOut=true;
 finishRead({ok:false,status:401,json:async()=>({error:{message:'Sign in again.'}})});
 await settled();tree=h.render();
 assert.equal(nodes(tree).filter(node=>node.type==='article').length,0);
 assert.equal(h.refreshes.length,0);
 assert.ok(button(tree,'Retry'));

 h.port.signingOut=false;
 button(tree,'Retry').props.onClick();
 h.render();await settled();
 assert.equal(h.calls.length,3);
 assert.equal(h.refreshes.length,1);
 h.unmount();
});

test('uncertain provider acceptance refreshes server-owned sharing choices without resending',async()=>{
 const h=harness({canShareVehicles:true,canBrowseBusinesses:true,canViewPrivateCapacity:false,initialView:'CONNECTIONS'});let committed=false;
 h.port.read=async(path,options)=>{
  if(options?.method==='PATCH'){committed=true;throw Error('Response lost after commit');}
  return {ok:true,status:200,json:async()=>({...pageData(1),items:pageData(1).items.map((row,i)=>i===0?{...row,account:{...row.account,kind:'BUSINESS'},status:committed?'ACCEPTED':'PENDING',canManage:true}:row)})};
 };
 let tree=await ready(h);button(tree,'Accept').props.onClick();await settled();h.render();await settled();tree=h.render();
 assert.equal(h.calls.filter(call=>call.options?.method==='PATCH').length,1);assert.equal(h.refreshes.length,1);
 assert.equal(button(tree,'Accept'),undefined);assert.ok(find(tree,'div',node=>node.props.role==='alert'));
 for(const label of ['Vehicle sharing','Share vehicles'])assert.equal(button(tree,label).props.disabled,true);
 h.port.refreshing=false;tree=h.render();
 for(const label of ['Vehicle sharing','Share vehicles'])assert.equal(button(tree,label).props.disabled,false);
 h.unmount();
});

test('a logistics team opens a partner profile from its own connection row',async()=>{
 const workspace={id:uuid(42),membershipRevision:2,permissions:{capacity:true,team:true}};
 const h=harness({canShareVehicles:false,canViewPrivateCapacity:true,initialView:'CONNECTIONS',workspace});
 const tree=await ready(h);
 const link=find(tree,'ProfileOriginLink');
 assert.equal(link.props.origin,'partners');
 assert.equal(link.props.href,'/@fleet-1?from=partners');
 assert.equal(button(tree,'Share vehicles'),undefined);
 h.unmount();
});

test('a transporter carries only the selected accepted business into the sharing board',async()=>{
 const h=harness({canShareVehicles:true,canViewPrivateCapacity:false,initialView:'CONNECTIONS'});
 h.port.read=async()=>({ok:true,status:200,json:async()=>({...pageData(1),items:pageData(1).items.map((row,i)=>i===1?
  {...row,account:{...row.account,kind:'BUSINESS'}}:row)})});
 const tree=await ready(h);
 assert.equal(nodes(tree).filter(item=>item.type==='button'&&nodes(item).some(n=>n.props?.message==='Share vehicles')).length,1);
 button(tree,'Share vehicles').props.onClick();
 const sharing=h.render();
 assert.equal(find(sharing,'SharingPartner').props.value,uuid(2));
 button(sharing,'Vehicle sharing').props.onClick();
 assert.equal(find(h.render(),'SharingPartner').props.value,'');
 h.unmount();
});

test('only a managing partner opens the selected agreement, including a pending GPS review',async()=>{
 const workspace={id:uuid(42),membershipRevision:2,permissions:{capacity:true,team:true}};
 for(const [owner,scope,manage,show] of [[true,null,true,true],[false,null,true,false],[false,workspace,true,true],[false,workspace,false,false]]){
  const h=harness({canShareVehicles:!scope,canViewPrivateCapacity:!!scope,initialView:'CONNECTIONS',workspace:scope,ownsTransporter:owner});
  const partner=item(1);
  h.port.read=async()=>({ok:true,status:200,json:async()=>({page:1,pageCount:1,total:1,pageSize:8,
   items:[{...partner,account:{...partner.account,kind:scope?'ORGANIZATION':'BUSINESS'},canManage:manage,agreementStatus:'REVIEW'}]})});
  const tree=await ready(h);
  const open=button(tree,'Review request');
  assert.equal(!!open,show);
  if(show){
   open.props.onClick();
   const sheet=find(h.render(),'VehicleAgreements');
   assert.equal(sheet.props.connectionId,partner.id);
   assert.equal(sheet.props.workspace,scope);
   sheet.props.onClose(false);
   assert.equal(find(h.render(),'VehicleAgreements'),undefined);
  }
  h.unmount();
 }
});
