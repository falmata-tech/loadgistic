import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import * as domain from '../src/lib/business-directory/domain.js';
import {partnerApiPath} from '../src/lib/partner-workspace.js';

const actor='20000000-0000-4000-8000-000000000001',target='20000000-0000-4000-8000-000000000002',connectionId='20000000-0000-4000-8000-000000000003';
const baseAccount={kind:'BUSINESS',id:target,name:'Adama Cargo Desk',handle:'adama-cargo',managerName:'Hana',city:'Adama'};
const account={...baseAccount,connectionStatus:null,connectionDirection:null};
function load(path,imports){const exports={};new Function('require','exports',ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>{assert.ok(name in imports,'Unexpected import '+name);return imports[name];},exports);return exports;}
const connectionContract=load('src/lib/account-connection-contract.ts',{zod:{z}});
const portModule=load('src/lib/account-directory.ts',{zod:{z},'./supabase-adapter.js':{createSupabaseAdminClient(){throw Error('NO_IMPLICIT_DB');}},'./business-directory/domain.js':domain,'./account-connection-contract':connectionContract});
function port(reply,networkSize=null){const calls=[],client={rpc:async(name,args)=>{calls.push([name,args]);if(name==='account_directory_statuses')return{data:args.account_ids.map((id,index)=>({kind:args.account_kinds[index],id,status:null})),error:null};if(name==='account_directory_network_sizes')return{data:args.account_ids.map((id,index)=>({kind:args.account_kinds[index],id,network_size:networkSize})),error:null};return typeof reply==='function'?reply(name,args):{data:reply,error:null};}};
 return {port:portModule.accountDirectoryPort(client),calls};
}
test('account directory validates the server projection and rejects extra personal fields',async()=>{
 const valid=[{payload:account,total_count:'1'}];const h=port(valid),result=await h.port.search(actor,'  Adama  ',1);
 assert.equal(result.items[0].name,'Adama Cargo Desk');assert.equal(result.items[0].statusBadge,null);assert.equal(result.items[0].networkSize,null);assert.equal(result.total,1);
 assert.deepEqual(h.calls,[['account_directory_page',{actor_user_id:actor,search_text:'Adama',requested_offset:0,requested_limit:8}],['account_directory_statuses',{actor_user_id:actor,account_kinds:['BUSINESS'],account_ids:[target]}],['account_directory_network_sizes',{actor_user_id:actor,account_kinds:['BUSINESS'],account_ids:[target]}]]);
 const privateRow=structuredClone(valid);privateRow[0].payload.email='private@example.invalid';
 await assert.rejects(port(privateRow).port.search(actor,'',1),/DIRECTORY_UNAVAILABLE/);
 const badTotal=structuredClone(valid);badTotal[0].total_count='9007199254740993';
 await assert.rejects(port(badTotal).port.search(actor,'',1),/DIRECTORY_UNAVAILABLE/);
});
test('partner lookup sends an exact handle query without its display prefix',async()=>{
 const calls=[],scope={id:target,membershipRevision:7};
 const client={rpc:async(name,args)=>{calls.push([name,args]);return{data:[],error:null};}};
 const directory=portModule.accountDirectoryPort(client,{scope});
 for(const query of [' @adama-cargo ','Adama Cargo','@'])await directory.search(actor,query);
 assert.deepEqual(calls.map(([name,args])=>[name,args.search_text,args.requested_workspace_id,args.required_membership_revision]),[
  ['workspace_account_directory_page','adama-cargo',target,7],
  ['workspace_account_directory_page','Adama Cargo',target,7],
  ['workspace_account_directory_page','@',target,7],
 ]);
});
test('discovery reads the complete accepted handle projection with explicit workspace membership',async()=>{
 const scope={id:target,membershipRevision:7};
 const handles=Array.from({length:131},(_,index)=>`partner-${index}`);
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push([name,args]);return{data:{handles,pendingHandles:['waiting']},error:null};}};
 const directory=portModule.accountDirectoryPort(client,{scope});
 assert.deepEqual(await directory.discoveryRelationships(actor),{handles,pendingHandles:['waiting']});
 assert.deepEqual(calls,[['workspace_discovery_relationships',{
  actor_user_id:actor,requested_workspace_id:target,required_membership_revision:7
 }]]);
 await assert.rejects(portModule.accountDirectoryPort(client).discoveryRelationships(actor),/DIRECTORY_INVALID_INPUT/);
 await assert.rejects(portModule.accountDirectoryPort({rpc:async()=>({data:[{handle:'private-data'}],error:null})},{scope}).discoveryRelationships(actor),/DIRECTORY_UNAVAILABLE/);
});
test('Android can read the complete legacy partner list during staggered rollout',async()=>{
 const paths=[];
 const accepted={status:'ACCEPTED',account:{kind:'ORGANIZATION',handle:'connected-fleet'}};
 const pending={status:'PENDING',account:{kind:'PROVIDER_PROFILE',handle:'pending-provider'}};
 const {readMobileDiscoveryConnections,readTransporterDiscovery}=load('src/lib/transporter-discovery.ts',{
  './partner-workspace.js':{partnerApiPath},
  './transporter-directory':{readDirectory:(handle,read)=>read(handle||'public')}
 });
 const path=partnerApiPath('/api/account-connections?view=discovery',{id:target,membershipRevision:7});
 const legacy=async endpoint=>{
  paths.push(endpoint);
  if(endpoint===path)throw {status:400,code:'DIRECTORY_INVALID_INPUT'};
  return {items:[accepted,pending,{...accepted,account:{kind:'BUSINESS',handle:'business'}}]};
 };
 assert.deepEqual(await readMobileDiscoveryConnections(path,legacy),{handles:['connected-fleet'],pendingHandles:['pending-provider']});
 assert.deepEqual(paths,[path,partnerApiPath('/api/account-connections',{id:target,membershipRevision:7})]);
 await assert.rejects(readMobileDiscoveryConnections(path,endpoint=>endpoint===path?legacy(endpoint):{items:Array(100).fill(accepted)}),/Incomplete workspace/);
 await assert.rejects(readMobileDiscoveryConnections(path,async()=>{throw {status:409,code:'DIRECTORY_REVISION_CONFLICT'};}),{code:'DIRECTORY_REVISION_CONFLICT'});
 const provider={handle:'connected-fleet'};
 const read=async ()=>[provider,{handle:'pending-provider'}];
 assert.deepEqual(await readTransporterDiscovery('',read,{id:target,membershipRevision:7},()=>({handles:['connected-fleet'],pendingHandles:['pending-provider']})),[{handle:'pending-provider',pendingConnection:true}]);
 assert.deepEqual(await readTransporterDiscovery('',read,{id:target,membershipRevision:7},()=>({handles:['connected-fleet']})),[{handle:'pending-provider'}]);
 assert.deepEqual(await readTransporterDiscovery('connected-fleet',read,{id:target,membershipRevision:7},()=>{throw Error('Unexpected private request');}),await read());
 await assert.rejects(readTransporterDiscovery('',async()=>{throw {status:503};},{id:target,membershipRevision:7},async()=>{await Promise.resolve();throw {status:403};}),{status:403});
});
test('Discover keeps a refreshed copy of the same workspace in scope and invalidates reads on scope or actor changes',()=>{
 function syntax(path){return ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);}
 function find(node,match){return match(node)?node:ts.forEachChild(node,child=>find(child,match));}
 const mapKey=(source,tag)=>{
  const element=find(source,node=>ts.isJsxSelfClosingElement(node)&&node.tagName.getText(source)===tag);
  const attribute=element.attributes.properties.find(node=>ts.isJsxAttribute(node)&&node.name.getText(source)==='key');
  return attribute.initializer.expression.getText(source);
 };
 const {discoveryWorkspaceKey}=load('src/lib/transporter-discovery.ts',{
  './partner-workspace.js':{partnerApiPath},'./transporter-directory':{}
 });
 const market=syntax('src/app/(market)/page.tsx');
 for(const [path,web] of [['src/components/transporter-directory-map.tsx',true],['apps/mobile/src/components/transporter-directory.tsx',false]]){
  const source=syntax(path),component=source.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='DirectoryWorkspace');
  const workspace=component.body.statements.find(node=>ts.isVariableStatement(node)&&node.declarationList.declarations[0]?.name.getText(source)==='connectionWorkspaceId');
  const effect=find(component,node=>ts.isCallExpression(node)&&node.arguments.some(arg=>ts.isArrowFunction(arg)&&arg.getText(source).includes('boundedDiscoveryRead')));
  const dependencies=effect.arguments.find(ts.isArrayLiteralExpression);
  const key=mapKey(web?market:source,web?'TransporterDirectory':'DirectoryWorkspace');
  const derive=new Function('discoveryWorkspace','actor','discoveryWorkspaceKey','hideExamples',`
   const props={discoveryWorkspace},user=actor?{id:actor}:null,raw={};
   const handle='',retry=0,resume=null,request=null;
   const signedIn=Boolean(actor),member=signedIn,examples={hidden:Boolean(hideExamples)};
   ${workspace.getText(source)}
   return {key:${key},read:${dependencies.getText(source)}};
  `);
  const first=derive({id:target,membershipRevision:7},actor,discoveryWorkspaceKey);
  assert.deepEqual(derive({id:target,membershipRevision:7},actor,discoveryWorkspaceKey),first,path);
  assert.notDeepEqual(derive({id:target,membershipRevision:7},actor,discoveryWorkspaceKey,true).read,first.read,path);
  assert.notDeepEqual(derive({id:target,membershipRevision:7},null,discoveryWorkspaceKey).read,first.read,path);
  for(const scope of [{id:connectionId,membershipRevision:7},{id:target,membershipRevision:8},undefined]){
   const changed=derive(scope,actor,discoveryWorkspaceKey);
   assert.notDeepEqual(changed.read,first.read,path);
   assert.notEqual(changed.key,first.key,path);
  }
  assert.notEqual(derive({id:target,membershipRevision:7},connectionId,discoveryWorkspaceKey).key,first.key,path);
 }
});
test('directory timeouts release the pending request and keep only temporary failures displayable',async()=>{
 const {boundedDiscoveryRead,canKeepDiscoveryResults}=load('src/lib/transporter-discovery.ts',{
  './partner-workspace.js':{partnerApiPath},'./transporter-directory':{}
 });
 const stalled=new AbortController();
 await assert.rejects(boundedDiscoveryRead(stalled,()=>new Promise(()=>{}),5),{status:408});
 assert.equal(stalled.signal.aborted,true);
 const superseded=new AbortController();
 const pending=boundedDiscoveryRead(superseded,()=>new Promise(()=>{}));
 superseded.abort();
 await assert.rejects(pending,{status:0});
 await assert.rejects(boundedDiscoveryRead(superseded,()=>assert.fail('Aborted reads must not start')),{status:0});
 const denied=new AbortController();
 await assert.rejects(boundedDiscoveryRead(denied,async()=>{throw {status:403};}),{status:403});
 assert.equal(denied.signal.aborted,true);
 for(const status of [0,408,429,502,503])assert.equal(canKeepDiscoveryResults({status}),true);
 for(const status of [400,401,403,404,409])assert.equal(canKeepDiscoveryResults({status}),false);
 assert.equal(canKeepDiscoveryResults({status:503,code:'INVALID_RESPONSE'}),false);
});
test('network size is a bounded opt-in aggregate and owner preference uses server identity',async()=>{
 const rows=[{payload:account,total_count:1}];
 assert.equal((await port(rows,0).port.search(actor)).items[0].networkSize,0);
 assert.equal((await port(rows,'12').port.search(actor)).items[0].networkSize,12);
 await assert.rejects(port(rows,'9007199254740993').port.search(actor),/DIRECTORY_UNAVAILABLE/);
 const h=port((name)=>({data:name==='business_network_preference'?{visible:false,version:2}:{visible:true,version:3},error:null}));
 assert.deepEqual(await h.port.networkPreference(actor,target),{visible:false,version:2});
 assert.deepEqual(await h.port.setNetworkPreference(actor,target,true,2),{visible:true,version:3});
 assert.deepEqual(h.calls,[['business_network_preference',{actor_user_id:actor,target_workspace_id:target}],['set_business_network_visibility',{actor_user_id:actor,target_workspace_id:target,visible:true,expected_version:2}]]);
 await assert.rejects(h.port.setNetworkPreference(actor,target,'true',2),/NETWORK_INVALID_INPUT/);
 await assert.rejects(h.port.networkPreference(actor,'forged'),/NETWORK_INVALID_INPUT/);
});
test('connection commands bind the actor and exact target, with no client-supplied grants',async()=>{
 const h=port((name)=>({data:name==='request_account_connection'?{id:connectionId,status:'PENDING',created:true}:name==='decide_account_connection'?{id:connectionId,status:'ACCEPTED'}:name==='grant_account_capacity_access'?{id:target,vehicleId:target,connectionId,revision:1,created:true}:name==='revoke_account_capacity_access'?{id:target,revision:2,revoked:true}:[],error:null}));
 assert.deepEqual(await h.port.request(actor,'BUSINESS',target),{id:connectionId,status:'PENDING',created:true});
 assert.deepEqual(h.calls[0],['request_account_connection',{actor_user_id:actor,target_kind:'BUSINESS',target_id:target}]);
 await h.port.decide(actor,connectionId,'ACCEPT');
 assert.deepEqual(h.calls[1],['decide_account_connection',{actor_user_id:actor,target_connection_id:connectionId,decision:'ACCEPT'}]);
 for(const [kind,id] of [['STAFF',target],['BUSINESS','forged']])await assert.rejects(h.port.request(actor,kind,id),/DIRECTORY_INVALID_INPUT/);
 await assert.rejects(h.port.decide(actor,connectionId,'GRANT'),/DIRECTORY_INVALID_INPUT/);
 assert.deepEqual(await h.port.grantVehicle(actor,connectionId,target),{id:target,vehicleId:target,connectionId,revision:1,created:true});
 assert.deepEqual(h.calls[2],['grant_account_capacity_access',{actor_user_id:actor,target_connection_id:connectionId,target_vehicle_id:target}]);
 assert.deepEqual(await h.port.revokeVehicle(actor,target,1),{id:target,revision:2,revoked:true});
 assert.deepEqual(h.calls[3],['revoke_account_capacity_access',{actor_user_id:actor,target_grant_id:target,expected_revision:1}]);
 await assert.rejects(h.port.grantVehicle(actor,target,'forged'),/DIRECTORY_INVALID_INPUT/);
 await assert.rejects(h.port.revokeVehicle(actor,target,0),/DIRECTORY_INVALID_INPUT/);
 assert.equal(h.calls.length,4);
});
test('connection list rejects a hidden email or vehicle identifier from the database',async()=>{
 const payload={id:connectionId,status:'PENDING',direction:'INCOMING',canManage:true,account:baseAccount,createdAt:'2026-10-24T00:00:00Z',updatedAt:'2026-10-24T00:00:00Z'};
 assert.equal((await port([{payload}]).port.connections(actor)).length,1);
 for(const change of [row=>{row.email='private@example.invalid';},row=>{row.account.vehicleIds=[target];}]){
  const rows=[{payload:structuredClone(payload)}];change(rows[0].payload);await assert.rejects(port(rows).port.connections(actor),/DIRECTORY_UNAVAILABLE/);
 }
});
test('accepted partner selectors read all bounded pages and reject inconsistent or private data',async()=>{
 const items=Array.from({length:117},(_,index)=>({
  id:`20000000-0000-4000-8000-${String(index+20).padStart(12,'0')}`,
  status:'ACCEPTED',direction:'INCOMING',canManage:true,account:baseAccount,
  createdAt:'2026-10-24T00:00:00Z',updatedAt:'2026-10-24T00:00:00Z',
 }));
 const response=page=>({items:items.slice((page-1)*100,page*100),total:117,page,pageSize:100,pageCount:2});
 const calls=[],scope={id:target,membershipRevision:4};
 const directory=portModule.accountDirectoryPort({rpc:async(name,args)=>{
  calls.push([name,args]);return {data:response(args.requested_page),error:null};
 }},{scope});
 assert.deepEqual(await directory.acceptedConnections(actor),items);
 assert.deepEqual(calls,[1,2].map(page=>['workspace_account_connection_page',{
  actor_user_id:actor,requested_workspace_id:target,required_membership_revision:4,requested_page:page,accepted_only:true,
 }]));
 for(const update of [
  page=>{page.pageSize=50;},page=>{page.pageCount=3;},page=>{page.total=118;},
  page=>{page.items[0]=page.items[1];},page=>{page.items[0].status='PENDING';},
  page=>{page.items[0].account.email='private@example.invalid';},
 ]){
  const invalid=structuredClone(response(2));update(invalid);
  await assert.rejects(port(invalid).port.connectionPage(actor,2,true),/DIRECTORY_UNAVAILABLE/);
 }
 await assert.rejects(port(response(1)).port.connectionPage(actor,2,true),/DIRECTORY_UNAVAILABLE/);
});
test('vehicle sharing controls accept only explicit booleans and pass the exact current revision',async()=>{
 const exclusiveGrant={id:target,vehicleId:target,connectionId,revision:3,created:false,exclusive:true};
 const h=port(()=>({data:exclusiveGrant,error:null}));
 assert.deepEqual(await h.port.grantVehicle(actor,connectionId,target,true,2),exclusiveGrant);
 assert.deepEqual(h.calls[0],['grant_account_capacity_access',{actor_user_id:actor,target_connection_id:connectionId,target_vehicle_id:target,requested_exclusive:true,expected_revision:2}]);
 for(const [flag,revision] of [['true',undefined],[null,2],[true,0],[true,2147483648],[undefined,2]])
  await assert.rejects(h.port.grantVehicle(actor,connectionId,target,flag,revision),/DIRECTORY_INVALID_INPUT/);
 assert.equal(h.calls.length,1);
 await assert.rejects(h.port.grantVehicle(actor,connectionId,target,false,2),/DIRECTORY_UNAVAILABLE/);
 const conflicted=port(()=>({data:null,error:{message:'CAPACITY_EXCLUSIVE_CONFLICT'}}));
 await assert.rejects(conflicted.port.grantVehicle(actor,connectionId,target),/CAPACITY_EXCLUSIVE_CONFLICT/);
});
function http(){const calls=[],auth={actor},json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}}),deps={
  '@/lib/business-workspaces/http':{
   BusinessHttpError:class BusinessHttpError extends Error{constructor(status,code){super(code);this.status=status;this.code=code;}},
   businessActor:async()=>{if(!auth.actor)throw new deps['@/lib/business-workspaces/http'].BusinessHttpError(401,'SIGN_IN_REQUIRED');return auth.actor;},
   businessBody:async(request)=>{const value=await request.json();if(!value||typeof value!=='object'||Array.isArray(value))throw Error('INVALID');return value;},
   businessJson:json,businessLimit:async()=>{}
  },
  '@/lib/business-directory/domain.js':domain,
  '@/lib/account-directory':{
   AccountDirectoryError:portModule.AccountDirectoryError,partnerScope:portModule.partnerScope,
   accountDirectoryPort:(_client,{scope}={})=>({search:async(...args)=>{calls.push(['search',...args]);return{items:[],total:0,page:1,pageSize:8,pageCount:1};},connections:async(...args)=>{calls.push(['list',...args]);return[];},connectionPage:async(id,page,accepted)=>{calls.push(['page',scope,id,page,accepted]);return{items:[],total:0,page:1,pageSize:accepted?100:8,pageCount:1};},discoveryRelationships:async id=>{calls.push(['handles',scope,id]);return{handles:[],pendingHandles:[]};},request:async(...args)=>{calls.push(['request',...args]);return{id:connectionId,status:'PENDING',created:true};},decide:async(...args)=>{calls.push(['decide',...args]);return{id:connectionId,status:'ACCEPTED'};},grantVehicle:async(...args)=>{calls.push(['grantVehicle',...args]);return{id:target,vehicleId:target,connectionId,revision:1,created:true};},revokeVehicle:async(...args)=>{calls.push(['revokeVehicle',...args]);return{id:target,revision:2,revoked:true};}})
  }
 };
 const routes=[load('src/app/api/account-directory/route.ts',deps),load('src/app/api/account-connections/route.ts',deps),load('src/app/api/account-vehicle-shares/route.ts',deps)];
 return{routes,calls,auth};
}
test('directory and connection HTTP reject caller identity, unknown fields and signed-out requests before database calls',async()=>{
 const h=http(),[directory,connections]=h.routes,base='https://loadgistic.example';
 for(const query of ['?actorId='+target,'?q=a&q=b','?page=0','?workspaceId='+target,'?membershipRevision=1','?workspaceId='+target+'&membershipRevision=1&membershipRevision=2'])assert.equal((await directory.GET(new Request(base+'/api/account-directory'+query))).status,400);
 assert.equal((await directory.GET(new Request(base+'/api/account-directory?q=Adama&page=1'))).status,200);
 assert.deepEqual(h.calls.at(-1),['search',actor,'Adama',1]);
 assert.equal((await connections.POST(new Request(base+'/api/account-connections',{method:'POST',body:JSON.stringify({kind:'BUSINESS',targetId:target,actorId:target})}))).status,400);
 assert.equal((await connections.POST(new Request(base+'/api/account-connections',{method:'POST',body:JSON.stringify({kind:'BUSINESS',targetId:target})}))).status,200);
 assert.deepEqual(h.calls.at(-1),['request',actor,'BUSINESS',target]);
 assert.equal((await connections.PATCH(new Request(base+'/api/account-connections',{method:'PATCH',body:JSON.stringify({id:connectionId,decision:'ACCEPT',vehicleIds:[target]})}))).status,400);
 assert.equal((await connections.GET(new Request(base+'/api/account-connections'))).headers.get('cache-control'),'private, no-store');
 assert.equal((await connections.POST(new Request(base+'/api/account-connections',{method:'POST',body:JSON.stringify({action:'DECIDE',id:connectionId,decision:'ACCEPT'})}))).status,200);
 assert.deepEqual(h.calls.at(-1),['decide',actor,connectionId,'ACCEPT']);
 const before=h.calls.length;h.auth.actor=null;
 assert.equal((await directory.GET(new Request(base+'/api/account-directory'))).status,401);
 assert.equal((await connections.GET(new Request(base+'/api/account-connections'))).status,401);
 assert.equal(h.calls.length,before);
});
test('connection HTTP pagination is opt-in, private, and bound to exact workspace and page',async()=>{
 const h=http(),connections=h.routes[1],base='https://loadgistic.example/api/account-connections';
 const scope={id:target,membershipRevision:4},query=`workspaceId=${scope.id}&membershipRevision=${scope.membershipRevision}`;
 assert.deepEqual(await (await connections.GET(new Request(base))).json(),{items:[]});
 const page=await connections.GET(new Request(`${base}?page=3&${query}`));
 assert.equal(page.status,200);
 assert.equal(page.headers.get('cache-control'),'private, no-store');
 assert.deepEqual(await page.json(),{items:[],total:0,page:1,pageSize:8,pageCount:1});
 assert.deepEqual(h.calls.at(-1),['page',scope,actor,3,false]);
 assert.equal((await (await connections.GET(new Request(`${base}?view=accepted&page=2`))).json()).pageSize,100);
 assert.deepEqual(h.calls.at(-1),['page',null,actor,2,true]);
 assert.deepEqual(await (await connections.GET(new Request(`${base}?view=discovery&${query}`))).json(),{handles:[],pendingHandles:[]});
 const before=h.calls.length;
 for(const invalid of ['page=0','page=1.5','page=01','page=abc','page=1&page=2','view=accepted','view=discovery&page=1&'+query,'page=1&actorId='+target])
  assert.equal((await connections.GET(new Request(`${base}?${invalid}`))).status,400,invalid);
 h.auth.actor=null;
 assert.equal((await connections.GET(new Request(`${base}?page=1`))).status,401);
 assert.equal(h.calls.length,before);
});
test('vehicle-share HTTP accepts exact vehicle commands only for the signed-in actor',async()=>{
 const h=http(),shares=h.routes[2],base='https://loadgistic.example/api/account-vehicle-shares';
 for(const body of [{action:'GRANT',connectionId,vehicleId:target,actorId:target},{action:'GRANT',connectionId,vehicleId:target,vehicles:[target]},{action:'REVOKE',grantId:target,revision:1,actorId:target}])
  assert.equal((await shares.POST(new Request(base,{method:'POST',body:JSON.stringify(body)}))).status,400);
 assert.equal((await shares.POST(new Request(base,{method:'POST',body:JSON.stringify({action:'GRANT',connectionId,vehicleId:target})}))).status,200);
 assert.deepEqual(h.calls.at(-1),['grantVehicle',actor,connectionId,target]);
 assert.equal((await shares.POST(new Request(base,{method:'POST',body:JSON.stringify({action:'GRANT',connectionId,vehicleId:target,exclusive:false,revision:2})}))).status,200);
 assert.deepEqual(h.calls.at(-1),['grantVehicle',actor,connectionId,target,false,2]);
 assert.equal((await shares.POST(new Request(base,{method:'POST',body:JSON.stringify({action:'REVOKE',grantId:target,revision:1})}))).status,200);
 assert.deepEqual(h.calls.at(-1),['revokeVehicle',actor,target,1]);
 const before=h.calls.length;h.auth.actor=null;
 assert.equal((await shares.POST(new Request(base,{method:'POST',body:JSON.stringify({action:'GRANT',connectionId,vehicleId:target})}))).status,401);
 assert.equal(h.calls.length,before);
});
test('network visibility HTTP accepts only the selected owner setting and never a caller identity',async()=>{
 const calls=[],auth={actor},BusinessHttpError=class BusinessHttpError extends Error{constructor(status,code){super(code);this.status=status;this.code=code;}};
 const deps={
  '@/lib/business-workspaces/http':{BusinessHttpError,businessActor:async()=>{if(!auth.actor)throw new BusinessHttpError(401,'SIGN_IN_REQUIRED');return auth.actor;},businessBody:async request=>await request.json(),businessJson:(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}}),businessLimit:async()=>{}},
  '@/lib/business-workspaces/domain.js':{businessId:domain.directoryIdentity,BusinessWorkspaceError:domain.BusinessDirectoryError},
  '@/lib/account-directory':{AccountDirectoryError:class AccountDirectoryError extends Error{constructor(code){super(code);this.code=code;}},accountDirectoryPort:()=>({networkPreference:async(...args)=>{calls.push(['get',...args]);return{visible:false,version:2};},setNetworkPreference:async(...args)=>{calls.push(['set',...args]);return{visible:true,version:3};}})}
 };
 const route=load('src/app/api/business-workspaces/[workspaceId]/network-visibility/route.ts',deps),context={params:Promise.resolve({workspaceId:target})},url=`https://loadgistic.example/api/business-workspaces/${target}/network-visibility`;
 assert.equal((await route.GET(new Request(url),context)).status,200);
 assert.deepEqual(calls.at(-1),['get',actor,target]);
 for(const body of [{visible:true,expectedVersion:2,actorId:target},{visible:'true',expectedVersion:2},{visible:true}])assert.equal((await route.POST(new Request(url,{method:'POST',body:JSON.stringify(body)}),context)).status,400);
 assert.equal((await route.POST(new Request(url,{method:'POST',body:JSON.stringify({visible:true,expectedVersion:2})}),context)).status,200);
 assert.deepEqual(calls.at(-1),['set',actor,target,true,2]);
 const before=calls.length;auth.actor=null;
 assert.equal((await route.GET(new Request(url),context)).status,401);
 assert.equal(calls.length,before);
});

test('the HTTP port binds private partner commands and rejects ambiguous scope',async()=>{
 const calls=[],client={rpc:async(name,args)=>{calls.push({name,args});return {data:{id:connectionId,status:'PENDING',created:true},error:null};}};
 const scope={id:target,membershipRevision:4};
 const parsed=portModule.partnerScope(new URLSearchParams({workspaceId:target,membershipRevision:'4'}));
 assert.deepEqual(parsed,scope);
 await portModule.accountDirectoryPort(client,{scope}).request(actor,'PROVIDER_PROFILE',target);
 assert.deepEqual(calls[0],{name:'workspace_request_account_connection',args:{actor_user_id:actor,target_kind:'PROVIDER_PROFILE',target_id:target,requested_workspace_id:target,required_membership_revision:4}});
 await portModule.accountDirectoryPort(client,{scope:null}).request(actor,'PROVIDER_PROFILE',target);
 assert.equal(calls[1].args.requested_workspace_id,null);
});

test('a transient directory read retries only its page once and respects the caller deadline',async()=>{
 const {readTransporterDiscovery,DiscoveryReadError}=load('src/lib/transporter-discovery.ts',{
  './partner-workspace.js':{partnerApiPath},
  './transporter-directory':{readDirectory:async(handle,read)=>[...await read('first'),...await read('second')]}
 });
 const requests=[];
 let failed=false;
 const result=await readTransporterDiscovery('',async path=>{
  requests.push(path);
  if(path==='second'&&!failed){failed=true;throw new DiscoveryReadError(503);}
  return [path];
 },undefined,undefined,new AbortController().signal);
 assert.deepEqual(requests,['first','second','second']);
 assert.deepEqual(result,['first','second']);
 for(const status of [401,403,429,503]){
  let calls=0;
  const controller=new AbortController();
  await assert.rejects(readTransporterDiscovery('',async()=>{
   calls++;throw new DiscoveryReadError(status);
  },undefined,undefined,controller.signal),{status});
  assert.equal(calls,status===503?2:1);
 }
 const controller=new AbortController();
 let calls=0;
 await assert.rejects(readTransporterDiscovery('',async()=>{
  calls++;queueMicrotask(()=>controller.abort());throw new DiscoveryReadError(503);
 },undefined,undefined,controller.signal),{status:503});
 assert.equal(calls,1);
});
test('profile connection lookup accepts only the exact transporter and selected workspace',async()=>{
 const scope={id:target,membershipRevision:7};
 let payload={kind:'ORGANIZATION',id:actor,name:'Sample fleet',handle:'sample-fleet',city:null,
  managerName:null,connectionStatus:null,connectionDirection:null};
 const client={rpc:async(name,args)=>{
  assert.equal(name,'workspace_account_directory_page');
  assert.deepEqual(args,{actor_user_id:actor,requested_workspace_id:target,required_membership_revision:7,
   search_text:'sample-fleet',requested_offset:0,requested_limit:1});
  return {data:[{payload,total_count:2}],error:null};
 }};
 const directory=portModule.accountDirectoryPort(client,{scope});
 const read=()=>directory.transporterRelationship(actor,'sample-fleet');
 assert.equal(await read(),'NEW');
 for(const status of ['PENDING','ACCEPTED']){
  payload={...payload,connectionDirection:'INCOMING',connectionStatus:status};
  assert.equal(await read(),status);
 }
 payload={...payload,handle:'sample-fleet-extra'};
 assert.equal(await read(),'UNAVAILABLE');
 payload={...payload,kind:'BUSINESS',handle:'sample-fleet'};
 assert.equal(await read(),'UNAVAILABLE');
 await assert.rejects(portModule.accountDirectoryPort(client).transporterRelationship(actor,'sample-fleet'),/DIRECTORY_INVALID_INPUT/);
});
