import test from 'node:test';
import {allowedTrackingFrameRequest} from '../src/lib/tracking-sessions/embed.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import ts from 'typescript';
import {z} from 'zod';
import {createTrackingSessionCredentials,trackingSessionCredentialDigests,createSessionToken,providerTrackingRecipientDigest} from '../src/lib/security.js';
import {issueTrackingLinkGrant,parseTrackingLinkGrant,trackingBrowserGrantId,TRACKING_LINK_GRANT_COOKIE,TRACKING_LINK_GRANT_MS} from '../src/lib/tracking-sessions/grant.js';
import {trackingBrowserGrantHeader,guestTrackingSession} from '../src/lib/tracking-sessions/client.ts';
import {trackingMapLocation} from '../src/lib/tracking-map.js';
import {trackingLogisticsContact} from '../src/lib/tracking-sessions/logistics-contact.js';
import {mutationOriginAllowed} from '../src/lib/origin.js';
import {dateOnly} from '../src/lib/date-calendar.js';
import {privateFilePayload} from '../src/lib/mobile/file-contract.js';
import {trackingSessionApiPathAllowed} from '../src/lib/mobile/tracking-session-path.js';
import {customerLinkGuide} from '../src/lib/tracking-sessions/customer-links.ts';
import {privateDocumentHeaders} from '../src/lib/private-storage.js';

const id='00000000-0000-4000-8000-000000000001',workspace='00000000-0000-4000-8000-000000000002',actor='00000000-0000-4000-8000-000000000003',other='00000000-0000-4000-8000-000000000004';
const environment={NODE_ENV:'production',TRACKING_CODE_SECRET:'synthetic-tracking-code-key-abcdefghijklmnopqrstuvwxyz',SESSION_SECRET:'synthetic-distinct-session-key-abcdefghijklmnopqrstuvwxyz'};
const credentials=createTrackingSessionCredentials(environment),digest=(token,code)=>trackingSessionCredentialDigests(token,code,environment);
function compile(path,ports){
 const parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,exports={};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return exports;
}
const contracts=compile('src/lib/tracking-sessions/contracts.ts',{z,dateOnly});
const requestSchemas=compile('src/lib/tracking-sessions/requests.ts',{z,id:contracts.trackingSessionId,...contracts});
const {trackingSessionService,TrackingSessionError}=compile('src/lib/tracking-sessions/supabase.ts',{
 z,...contracts,...requestSchemas,...compile('src/lib/tracking-sessions/manifests.ts',{z}),trackingMapLocation,trackingLogisticsContact,createSupabaseAdminClient(){throw Error('Tests require an injected RPC port');}
});
const body=compile('src/lib/business-workspaces/http.ts',{});
const route=[{placeRef:'one',label:'Origin',coordinate:[38,9]},{placeRef:'two',label:'Via',coordinate:[39,10]},{placeRef:'three',label:'Destination',coordinate:[40,11]}];
const rawManager=()=>({id,revision:1,workspaceId:workspace,reference:'SYNTHETIC',state:'PENDING_PROVIDER',shipmentId:null,route,cargoSummary:'Synthetic cargo',pickupDate:'',deliveryDate:'',capabilities:{canIssueLink:true,canRevokeLink:true,canAcceptProvider:false},links:[],shipment:null});
const shipment=(shipmentId=other)=>({id:shipmentId,code:'SYNTHETIC-REFERENCE',operational_status:'LOADING',updated_at:new Date().toISOString(),tracking_mode:'LOCATION_AND_STATUS',can_view_location:true,current_location:{location_lat:9,location_lng:39,location_precision_km:20,location_area:'Approximate area',location_source:'DEVICE_OBSCURED',updated_at:new Date().toISOString()},events:[{id:actor,status:'LOADING',note:'Saved update',created_at:new Date().toISOString(),has_proof:true}]});
const rawGuest=()=>({...rawManager(),id,sessionId:id,expiresAt:new Date(Date.now()+600000).toISOString()});

test('Tracking link and code are independent random credentials with purpose-separated keyed digests',()=>{
 const second=createTrackingSessionCredentials(environment);
 assert.match(credentials.linkToken,/^[A-Za-z0-9_-]{43}$/);assert.match(credentials.code,/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
 assert.notEqual(second.linkToken,credentials.linkToken);assert.notEqual(second.code,credentials.code);
 assert.notEqual(credentials.linkDigest,credentials.codeDigest);
 assert.deepEqual(digest(credentials.linkToken,credentials.code.toLowerCase().replace('-','')),digest(credentials.linkToken,credentials.code));
 assert.deepEqual(trackingSessionCredentialDigests(credentials.linkToken,credentials.code,{...environment,SESSION_SECRET:'other-distinct-session-key-abcdefghijklmnopqrstuvwxyz'}),digest(credentials.linkToken,credentials.code));
 assert.notDeepEqual(trackingSessionCredentialDigests(credentials.linkToken,credentials.code,{...environment,TRACKING_CODE_SECRET:'other-tracking-code-key-abcdefghijklmnopqrstuvwxyz'}),digest(credentials.linkToken,credentials.code));
 assert.throws(()=>createTrackingSessionCredentials({...environment,TRACKING_CODE_SECRET:environment.SESSION_SECRET}),/TRACKING_CODE_SECRET_REQUIRED/);
 for(const [token,code]of[['short',credentials.code],[credentials.linkToken,'not-a-code'],[credentials.linkToken,'IIII-IIII']])assert.throws(()=>digest(token,code),/TRACKING_ACCESS_DENIED/);
});

test('Tracking grant is exact-session, signed, at most five minutes and bounded by link expiry',()=>{
 const now=Date.now(),expires=new Date(now+3600000).toISOString(),issued=issueTrackingLinkGrant(id,credentials,expires,now);
 assert.equal(Date.parse(issued.expiresAt),now+TRACKING_LINK_GRANT_MS);
 const grant=parseTrackingLinkGrant(issued.grant,now);
 assert.equal(grant.sessionId,id);assert.equal(grant.linkDigest,credentials.linkDigest);assert.equal(grant.codeDigest,credentials.codeDigest);
 assert.ok(grant.expiresAt<=now+TRACKING_LINK_GRANT_MS);assert.equal(parseTrackingLinkGrant(issued.grant,now+TRACKING_LINK_GRANT_MS),null);
 const short=issueTrackingLinkGrant(id,credentials,new Date(now+60000).toISOString(),now);
 assert.equal(parseTrackingLinkGrant(short.grant,now+60000),null);
 const delayedStart=now-1500,deadline=delayedStart+60000;
 const delayed=issueTrackingLinkGrant(id,credentials,new Date(deadline).toISOString(),delayedStart);
 assert.equal(parseTrackingLinkGrant(delayed.grant,deadline),null);
 const payload=Buffer.from(issued.grant.split('.')[0],'base64url').toString();
 assert.equal(payload.includes(credentials.linkToken),false);assert.equal(payload.includes(credentials.code),false);
 for(const token of[issued.grant+'.extra',issued.grant.slice(0,-1)+'!',createSessionToken(actor),'x'.repeat(2049),'malformed'])assert.equal(parseTrackingLinkGrant(token,now),null);
 assert.throws(()=>issueTrackingLinkGrant(id,credentials,new Date(now-1).toISOString(),now),/TRACKING_ACCESS_DENIED/);
 const future=issueTrackingLinkGrant(id,credentials,expires,now+60000);assert.equal(parseTrackingLinkGrant(future.grant,now),null);
});

test('Tracking creation/connect commands reject caller-selected authority and malformed credential/route inputs',()=>{
 const create={workspaceId:workspace,route:route.map(({placeRef})=>({placeRef})),cargoDescription:'Synthetic cargo',pickupDate:'',deliveryDate:'2026-11-19'};
 assert.equal(contracts.trackingSessionCreate.safeParse(create).success,true);
 for(const patch of[{dispatchOperation:'SCHEDULE'},{dispatchOperation:null},{dispatchGroup:'private group'},{actorId:actor},{canApprove:true},{shipmentId:id},{route:[{placeRef:'one'},{placeRef:'one'},{placeRef:'two'}]}])assert.equal(contracts.trackingSessionCreate.safeParse({...create,...patch}).success,false);
 const connect={linkToken:credentials.linkToken,code:credentials.code,vehicleId:other,trackingMode:'STATUS_ONLY'};
 assert.equal(contracts.trackingSessionConnect.safeParse(connect).success,true);
 for(const patch of[{actorId:actor},{provider_location_consent:true},{latitude:9},{trackingMode:'UNRESTRICTED'}])assert.equal(contracts.trackingSessionConnect.safeParse({...connect,...patch}).success,false);
});

test('malformed cargo/date/issue/connect inputs fail as400-class input errors before any RPC',async()=>{
 let calls=0;const service=trackingSessionService({rpc:async()=>{calls++;throw Error('MUST_NOT_OPEN_RPC');}});
 const create={workspaceId:workspace,route:route.map(({placeRef})=>({placeRef})),cargoDescription:'Synthetic cargo',pickupDate:'2026-11-18',deliveryDate:'2026-11-19'};
 for(const patch of[{cargoDescription:'  '},{cargoDescription:'x'.repeat(501)},{deliveryDate:''},{deliveryDate:'2026-02-30'},
  {pickupDate:'2026-13-01'},{deliveryDate:'2026-11-17'},{route:[{placeRef:'one'},{placeRef:'one'},{placeRef:'two'}]}]){
  assert.throws(()=>service.create(actor,{...create,...patch}),error=>error.code==='INVALID_TRACKING_INPUT');
 }
 for(const input of[{expiresInDays:31,allowLocation:false},{expiresInDays:7,allowLocation:'true'}])await assert.rejects(service.issue(actor,id,credentials,input),error=>error.code==='INVALID_TRACKING_INPUT');
 assert.equal(requestSchemas.requestCommand.safeParse({action:'ACCEPT',sessionId:id,revision:1,trackingMode:'UNRESTRICTED'}).success,false);
 assert.equal(calls,0);
});

test('Tracking issue port sends only keyed digests, authenticated actor and bounded command',async()=>{
 const calls=[],service=trackingSessionService({rpc:async(name,args)=>{calls.push({name,args});return{data:{id:other,sessionId:id,createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+600000).toISOString(),revokedAt:null,allowLocation:false},error:null};}});
 await service.issue(actor,id,credentials,{expiresInDays:7,allowLocation:false});
 assert.equal(calls[0].name,'issue_tracking_session_link');assert.equal(calls[0].args.actor_user_id,actor);assert.equal(calls[0].args.target_session_id,id);
 assert.equal(calls[0].args.link_digest,credentials.linkDigest);assert.equal(calls[0].args.code_digest,credentials.codeDigest);
 assert.deepEqual(calls[0].args.command,{expiresInDays:7,allowLocation:false});
 await service.issue(actor,id,credentials,{workspaceId:workspace,expiresInDays:1,allowLocation:false});
 assert.deepEqual(calls[1].args.command,{workspaceId:workspace,expiresInDays:1,allowLocation:false});
 assert.equal(JSON.stringify(calls).includes(credentials.linkToken),false);assert.equal(JSON.stringify(calls).includes(credentials.code),false);
});

test('guest port strips manager/proof capability fields and revalidates exact session, expiry and location authority',async()=>{
 let raw={...rawGuest(),state:'CONNECTED',shipmentId:other,shipment:shipment()},calls=0;
 raw.directLinkRequirements=['VEHICLE_AUTHORITY'];
 raw.teamLinkVerificationRequired=true;
 raw.shipment.events[0].proof_capture_verification='CAMERA_ONLY';
 const service=trackingSessionService({rpc:async()=>{calls++;return{data:raw,error:null};}});
 const shared=await service.guest(credentials,id);
 assert.equal(shared.session.workspaceId,null);assert.deepEqual(shared.session.links,[]);assert.equal(Object.values(shared.session.capabilities).some(Boolean),false);
 assert.equal(Object.hasOwn(shared.session.tracking.events[0],'hasProof'),false);assert.equal(shared.session.tracking.location.source,'MOBILE');assert.equal(shared.session.tracking.location.radiusKm,20);
 assert.equal(Object.hasOwn(shared.session.tracking.events[0],'proofCaptureVerification'),false);
 raw={...raw,shipment:{...shipment(),can_view_location:false}};assert.equal((await service.guest(credentials,id)).session.tracking.location,null);
 raw={...raw,id:actor};await assert.rejects(service.guest(credentials,id),/TRACKING_ACCESS_DENIED/);raw={...raw,id};
 await assert.rejects(service.guest(credentials,other),/TRACKING_ACCESS_DENIED/);
 raw={...raw,expiresAt:new Date(Date.now()-1).toISOString()};await assert.rejects(service.guest(credentials,id),/TRACKING_ACCESS_DENIED/);assert.equal(calls,5);
});

test('a dispatch brief accompanies a request without admitting pins, team group names or old-client fields',async()=>{
 const draft={workspaceId:workspace,route:route.map(({placeRef})=>({placeRef})),cargoDescription:'Parcel',pickupDate:'',deliveryDate:'2027-02-01'};
 for(const dispatchOperation of ['LOCAL','TERMINAL','FULL','SHARED','GENERAL']){
  assert.equal(contracts.trackingSessionCreate.parse({...draft,dispatchOperation}).dispatchOperation,dispatchOperation);
 }
 const brief={dispatchOperation:'LOCAL',pickupWindow:{start:'00:00',end:'08:00'},deliveryWindow:{start:'12:00',end:'13:30'}};
 const request={id,revision:1,reference:'Sample',cargo:'Parcel',broker:'Office',vehicle:'Car',route:route.map(({label})=>({label})),pickupDate:null,deliveryDate:'2027-02-01',...brief};
 const h=httpRuntime(),service=trackingSessionService({rpc:async name=>({error:null,data:name==='incoming_tracking_requests_with_terms'?[{...request,privatePin:'hidden',groupName:'internal'}]:
  name==='read_tracking_session_link'?{...rawGuest(),...brief}:{...rawManager(),...brief}})});
 h.state.actor=actor;h.service.detail=service.detail;h.service.request=service.request;
 const root='https://loadgistic.example/api/tracking/';
 const read=async suffix=>(await (await h.run(new Request(root+'sessions/'+id+'?view=manager'+suffix),'DETAIL',{sessionId:id})).json()).data;
 assert.equal((await read('&terms=2')).dispatchOperation,'LOCAL');
 assert.equal(Object.hasOwn(await read(''),'dispatchOperation'),false);
 assert.equal(Object.hasOwn((await service.guest(credentials)).session,'dispatchOperation'),false);
 const response=await h.run(new Request(root+'requests?terms=1',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'INBOX'})}),'REQUEST');
 assert.equal(response.status,200);
 assert.deepEqual((await response.json()).data,[request]);
 for(const pickupWindow of [{start:'09:15',end:'09:14'},{start:'21:00',end:'25:00'},{...brief.pickupWindow,label:'private'}])
  assert.equal(requestSchemas.incomingResult.safeParse([{...request,pickupWindow}]).success,false);
});

test('pending dispatch exposes only a neutral pause and keeps decline and withdrawal available',async()=>{
 const internal={reason:'Internal review',otherWorkspace:other,agreementId:workspace};
 const pending={revision:2,status:'REQUESTED',selected:'Vehicle',items:[],acceptancePaused:true};
 const incoming={id,revision:2,reference:'LGT-TEST',cargo:'Crates',broker:'Office',vehicle:'Vehicle',
  route:route.map(({label})=>({label})),pickupDate:null,deliveryDate:'2027-02-01',dispatchOperation:'SHARED',acceptancePaused:true};
 const service=trackingSessionService({rpc:async (name,fields)=>{
  if(name==='incoming_tracking_requests_with_terms')return {error:null,data:[{...incoming,...internal}]};
  if(name==='decline_tracking_request')return {error:null,data:true};
  assert.equal(name,'manage_tracking_request');
  if(fields.command.action==='WITHDRAW')return {error:null,data:{revision:3,status:'WITHDRAWN',selected:null,items:[]}};
  return {error:null,data:{...pending,...internal}};
 }});
 assert.deepEqual(await service.request(actor,{action:'INBOX'},true),[incoming]);
 assert.deepEqual(await service.request(actor,{action:'SEARCH',sessionId:id,query:''}),pending);
 assert.equal(await service.request(actor,{action:'DECLINE',sessionId:id,revision:2}),true);
 assert.deepEqual(await service.request(actor,{action:'WITHDRAW',sessionId:id,revision:2}),{revision:3,status:'WITHDRAWN',selected:null,items:[]});
 assert.equal(requestSchemas.incomingResult.safeParse([{...incoming,acceptancePaused:'hidden'}]).success,false);
 assert.equal(requestSchemas.targetResult.safeParse({...pending,acceptancePaused:1}).success,false);
});

test('only the negotiated transporter manager view receives direct link requirements and controls',async()=>{
 const raw={...rawManager(),state:'CONNECTED',workspaceId:null,shipmentId:other,shipment:shipment(),directLinkRequirements:[],
  links:[{id:actor,createdAt:'2026-12-23',expiresAt:'2026-12-30',revokedAt:null,allowLocation:false}]};
 const h=httpRuntime(),service=trackingSessionService({rpc:async()=>({data:raw,error:null})});
 h.state.actor=actor;
 h.service.detail=service.detail;
 const path='/api/tracking/sessions/'+id,query='?view=manager&directLinks=1';
 const read=async suffix=>{
  const response=await h.run(new Request('https://loadgistic.example'+path+suffix),'DETAIL',{sessionId:id});
  assert.equal(response.status,200);
  return (await response.json()).data;
 };
 for(const suffix of ['?view=manager','?directLinks=1']){
  const prior=await read(suffix);
  assert.equal(Object.hasOwn(prior.capabilities,'directLinkRequirements'),false);
  assert.equal(prior.capabilities.canIssueLink||prior.capabilities.canRevokeLink,false);
  assert.deepEqual(prior.links,[]);
 }
 const authorized=await read(query);
 assert.deepEqual(authorized.capabilities.directLinkRequirements,[]);
 assert.equal(authorized.capabilities.canIssueLink,true);
 assert.deepEqual(authorized.links,raw.links);
 raw.directLinkRequirements=['NATIONAL_ID','BUSINESS_LICENSE','BUSINESS_ADDRESS','VEHICLE_AUTHORITY','FLEET_MINIMUM'];
 await assert.rejects(service.detail(actor,id,false,false,false,true),/TRACKING_UNAVAILABLE/);
 raw.capabilities.canIssueLink=false;
 const pending=await read(query);
 assert.deepEqual(pending.capabilities.directLinkRequirements,raw.directLinkRequirements);
 assert.equal(pending.capabilities.canRevokeLink,true);
 raw.directLinkRequirements=['BAD_FIELD'];
 await assert.rejects(service.detail(actor,id,false,false,false,true),/TRACKING_UNAVAILABLE/);
 raw.directLinkRequirements=null;
 raw.workspaceId=workspace;raw.capabilities.canIssueLink=true;
 assert.deepEqual((await read(query)).capabilities,raw.capabilities);
 assert.equal(trackingSessionApiPathAllowed(path+query,'GET'),true);
 for(const suffix of ['?directLinks=1','?view=manager&directLinks=2',query+'&directLinks=1'])
  assert.equal(trackingSessionApiPathAllowed(path+suffix,'GET'),false);
 assert.equal(trackingSessionApiPathAllowed(path+query,'POST'),false);
});

test('only a current team-aware manager sees missing approval and existing links remain revocable',async()=>{
 const raw={...rawManager(),teamLinkVerificationRequired:true,
  links:[{id:actor,createdAt:'2026-12-23',expiresAt:'2026-12-30',revokedAt:null,allowLocation:false}]};
 raw.capabilities.canIssueLink=false;
 const h=httpRuntime(),service=trackingSessionService({rpc:async()=>({data:raw,error:null})});
 h.state.actor=actor;h.service.detail=service.detail;
 const path='/api/tracking/sessions/'+id;
 const read=async suffix=>{
  const response=await h.run(new Request('https://loadgistic.example'+path+suffix),'DETAIL',{sessionId:id});
  assert.equal(response.status,200);
  return (await response.json()).data;
 };
 for(const suffix of ['?view=manager','?teamLinks=1','?view=manager&directLinks=1']){
  const prior=await read(suffix);
  assert.equal(Object.hasOwn(prior.capabilities,'teamLinkVerificationRequired'),false);
  assert.equal(prior.capabilities.canIssueLink,false);
  assert.equal(prior.capabilities.canRevokeLink,true);
 }
 const query='?view=manager&teamLinks=1';
 assert.equal(trackingSessionApiPathAllowed(path+query,'GET'),true);
 for(const suffix of ['?teamLinks=1','?view=manager&teamLinks=2',query+'&teamLinks=1'])
  assert.equal(trackingSessionApiPathAllowed(path+suffix,'GET'),false);
 const current=await read(query);
 assert.equal(current.capabilities.teamLinkVerificationRequired,true);
 assert.equal(current.capabilities.canIssueLink,false);
 assert.equal(current.capabilities.canRevokeLink,true);
 assert.deepEqual(current.links,raw.links);
 raw.capabilities.canIssueLink=true;
 await assert.rejects(service.detail(actor,id),/TRACKING_UNAVAILABLE/);
});

test('a newly lapsed team receives an actionable denial without a delivered link or code',async()=>{
 const h=httpRuntime();h.state.actor=actor;
 h.service.issue=trackingSessionService({rpc:async()=>({data:null,error:{message:'TRACKING_TEAM_VERIFICATION_REQUIRED'}})}).issue;
 const response=await h.run(new Request('https://loadgistic.example/api/tracking/sessions/'+id+'/links',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({allowLocation:false,workspaceId:workspace})
 }),'ISSUE',{sessionId:id});
 assert.equal(response.status,403);
 const result=await response.json();
 assert.equal(result.data,undefined);
 assert.deepEqual(result.error,{code:'TRACKING_TEAM_VERIFICATION_REQUIRED',message:customerLinkGuide.team});
});

test('only opted-in Tracking managers with proof access see camera provenance for saved proofs',async()=>{
 const record=shipment(),event=record.events[0];
 record.events=[{...event,proof_capture_verification:'CAMERA_ONLY'},
  {...event,id:other,proof_capture_verification:null},{...event,id,has_proof:false,proof_capture_verification:'CAMERA_ONLY'}];
 const raw={...rawManager(),state:'CONNECTED',shipmentId:other,shipment:record};
 raw.capabilities.canReadProof=true;
 const h=httpRuntime(),service=trackingSessionService({rpc:async()=>({data:raw,error:null})});
 h.state.actor=actor;
 h.service.detail=service.detail;
 const read=async query=>{
  const response=await h.run(new Request('https://loadgistic.example/api/tracking/sessions/'+id+query),'DETAIL',{sessionId:id});
  assert.equal(response.status,200);
  return (await response.json()).data.tracking.events;
 };
 for(const query of ['?view=manager','?proofCapture=1']){
  const events=await read(query);
  assert.deepEqual(events.map(item=>item.hasProof),[true,true,false]);
  assert.ok(events.every(item=>!Object.hasOwn(item,'proofCaptureVerification')));
 }
 const query='?view=manager&proofCapture=1';
 const events=await read(query);
 assert.equal(events[0].proofCaptureVerification,'CAMERA_ONLY');
 assert.ok(events.slice(1).every(item=>!Object.hasOwn(item,'proofCaptureVerification')));
 raw.capabilities.canReadProof=false;
 assert.ok((await read(query)).every(item=>!Object.hasOwn(item,'hasProof')&&!Object.hasOwn(item,'proofCaptureVerification')));
});

test('manager ports reject changed session/workspace identity in the RPC response',async()=>{
 const service=trackingSessionService({rpc:async()=>({data:{...rawManager(),id:other},error:null})});
 await assert.rejects(service.detail(actor,id),/TRACKING_UNAVAILABLE/);
 const wrongList=trackingSessionService({rpc:async()=>({data:{workspaceId:other,total:1,page:1,pageCount:1,sessions:[rawManager()]},error:null})});
 await assert.rejects(wrongList.list(actor,workspace),/TRACKING_UNAVAILABLE/);
});

test('Tracking reads respect the team selected by the web or mobile manager',async()=>{
 const h=httpRuntime();h.state.actor=actor;
 const path='/api/tracking/sessions/'+id+'?view=manager&terms=1&proofCapture=1&activity=1';
 const read=suffix=>h.run(new Request('https://loadgistic.example'+path+suffix),'DETAIL',{sessionId:id});
 assert.equal(trackingSessionApiPathAllowed(path+'&workspaceId='+workspace,'GET'),true);
 assert.equal((await read('&workspaceId='+workspace)).status,200);
 assert.equal((await read('')).status,200);
 const stale=await read('&workspaceId='+other);
 assert.equal(stale.status,404);
 assert.equal((await stale.json()).data,undefined);
 h.service.detail=async()=>({...rawManager(),workspaceId:null});
 assert.equal((await read('&workspaceId='+workspace)).status,404);
 assert.equal((await read('')).status,200);
});

test('ambiguous team scopes fail before loading Tracking records',async()=>{
 const h=httpRuntime();h.state.actor=actor;
 h.service.list=async()=>{h.calls.push(['list']);return {sessions:[]};};
 for(const operation of ['LIST','DETAIL']){
  const path='/api/tracking/sessions'+(operation==='DETAIL'?'/'+id+'?view=manager&':'?');
  for(const scope of ['workspaceId=', 'workspaceId=unknown','workspaceId='+workspace+'&workspaceId='+other]){
   assert.equal(trackingSessionApiPathAllowed(path+scope,'GET'),false);
   const response=await h.run(new Request('https://loadgistic.example'+path+scope),operation,operation==='DETAIL'?{sessionId:id}:{});
   assert.equal(response.status,400);
  }
 }
 assert.equal(h.calls.some(([name])=>name==='detail'||name==='list'),false);
});

test('link creation keeps the native workspace query and refuses conflicting team selections',async()=>{
 const h=httpRuntime();h.state.actor=actor;
 const commands=[];
 h.service.issue=async(_actor,_session,_credentials,command)=>{
  commands.push(command);
  return {id:other,expiresAt:new Date(Date.now()+600000).toISOString(),allowLocation:false};
 };
 const path='/api/tracking/sessions/'+id+'/links?workspaceId='+workspace;
 assert.equal(trackingSessionApiPathAllowed(path,'POST'),true);
 const issue=scope=>h.run(new Request('https://loadgistic.example'+path,{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...scope,allowLocation:false})
 }),'ISSUE',{sessionId:id});
 assert.equal((await issue({workspaceId:other})).status,400);
 assert.equal((await issue({})).status,201);
 assert.deepEqual(commands,[{workspaceId:workspace,expiresInDays:7,allowLocation:false}]);
});

test('a staff recipient resolves to the team owner without returning private data to the sender',async()=>{
 const email='team-member@example.invalid',ownerEmail='owner@example.invalid',calls=[];
 let contact={workspaceId:workspace,ownerId:other,ownerEmail};
 const service=trackingSessionService({rpc:async(name,args)=>{
  calls.push([name,args]);return{data:name==='resolve_tracking_logistics_partner'?contact:true,error:null};
 }});
 assert.equal(await service.attachPartner(actor,id,email),true);
 assert.deepEqual(calls,[
  ['resolve_tracking_logistics_partner',{actor_user_id:actor,contact_email:email}],
  ['attach_tracking_partner',{actor_user_id:actor,target_shipment_id:id,contact_email:email,
   recipient_workspace_id:workspace,partner_email:ownerEmail,recipient_digest:providerTrackingRecipientDigest(ownerEmail)}]
 ]);
 contact=null;
 await assert.rejects(service.attachPartner(actor,id,email),/TRACKING_UNAVAILABLE/);
 assert.equal(calls.length,3);
});

test('the captured owner can list a connected personal shipment also shared with a workspace',async()=>{
 const owned={...rawManager(),state:'CONNECTED',shipmentId:other,shipment:shipment()};
 let rows=[owned];
 const service=trackingSessionService({rpc:async(name,args)=>{
  assert.equal(name,'tracking_session_workspace');
  assert.equal(args.actor_user_id,actor);
  return {data:{workspaceId:args.target_workspace_id,total:1,page:1,pageCount:1,sessions:rows},error:null};
 }});
 assert.equal((await service.list(actor,null)).sessions[0].shipmentId,other);
 await assert.rejects(service.list(actor,other),/TRACKING_UNAVAILABLE/);
 rows=[rawManager()];
 await assert.rejects(service.list(actor,null),/TRACKING_UNAVAILABLE/);
});

test('connected reads retain the saved update time and reject an incomplete shipment wire projection',async()=>{
 let raw={...rawManager(),state:'CONNECTED',shipmentId:other,shipment:shipment()};
 const service=trackingSessionService({rpc:async()=>({data:raw,error:null})});
 const connected=await service.detail(actor,id);
 assert.equal(connected.tracking.updatedAt,raw.shipment.updated_at);
 delete raw.shipment.updated_at;
 await assert.rejects(service.detail(actor,id),/TRACKING_UNAVAILABLE/);
 raw={...rawGuest(),state:'CONNECTED',shipmentId:other,shipment:raw.shipment};
 await assert.rejects(service.guest(credentials,id),/TRACKING_UNAVAILABLE/);
});

function accountSharingRoutes(){
 const calls=[],state={canManageTeam:false,recipientRole:'OWNER'},email='registered-owner@example.test';
 const domain=compile('src/lib/tracking-sharing/domain.ts',{z});
 const {accountOwnerVerification}=compile('src/lib/tracking-sharing/account-owner.ts',{providerTrackingRecipientDigest,TrackingSharingError:domain.TrackingSharingError});
 const ports={
  businessActorIdentity:async()=>{calls.push(['actor']);return{id:actor,email};},businessBody:body.businessBody,BusinessHttpError:body.BusinessHttpError,
  businessJson:body.businessJson,businessFailure:error=>Response.json({error:{code:error.code||'UNCLASSIFIED'}},{status:error.status||503}),businessLimit:async(...args)=>calls.push(['limit',...args]),
  trackingSessionId:contracts.trackingSessionId,trackingSharingId:value=>contracts.trackingSessionId.parse(value),attachTrackingBusiness:domain.attachTrackingBusiness,
  trackingSessionService:()=>({detail:async(...args)=>{calls.push(['detail',...args]);return{...rawManager(),shipmentId:other,capabilities:{canManageTeam:state.canManageTeam}};},fromShipment:async(...args)=>{calls.push(['fromShipment',...args]);return{...rawManager(),shipmentId:other,capabilities:{canManageTeam:state.canManageTeam}};}}),
  getProviderGuestTracking:async(...args)=>{calls.push(['legacyOwner',...args]);return{recipient_role:state.recipientRole};},providerTrackingRecipientDigest,accountOwnerVerification,
  trackingSharingService:()=>({owner:async(...args)=>{calls.push(['owner',...args]);return{shipmentId:other};},command:async(...args)=>{calls.push(['command',...args]);return{shipmentId:other};},attach:async(...args)=>{calls.push(['attach',...args]);return{shipmentId:other};}}),
  trackingSharingFailure:()=>null
 };
 const session=compile('src/app/api/tracking/sessions/[sessionId]/sharing/route.ts',ports);
 const attach=compile('src/app/api/business-workspaces/[workspaceId]/tracking/[shipmentId]/attach/route.ts',ports);
 const request=(input={expectedRevision:0})=>new Request('https://loadgistic.example/api/test',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});
 return {calls,state,email,session,attach,request,sessionContext:{params:Promise.resolve({sessionId:id})},attachContext:{params:Promise.resolve({workspaceId:workspace,shipmentId:other})}};
}

test('NR87 readable teammates with a recycled owner email cannot reach owner verification or Team attachment',async()=>{
 const h=accountSharingRoutes();
 for(const response of[
  await h.session.GET(new Request('https://loadgistic.example/api/test'),h.sessionContext),
  await h.session.POST(h.request({action:'DETACH_BUSINESS',expectedRevision:0}),h.sessionContext),
  await h.attach.POST(h.request(),h.attachContext)
 ]){assert.equal(response.status,403);assert.equal((await response.json()).error.code,'BUSINESS_FORBIDDEN');}
 assert.equal(h.calls.filter(call=>call[0]==='detail').length,2);assert.equal(h.calls.filter(call=>call[0]==='fromShipment').length,1);
 assert.equal(h.calls.some(call=>['legacyOwner','owner','command','attach'].includes(call[0])),false,'captured account capability must deny before legacy email matching or normal owner commands');
});

test('NR87 captured owner capability still requires the verified account OWNER match before normal Team attachment',async()=>{
 const h=accountSharingRoutes();h.state.canManageTeam=true;h.state.recipientRole='VIEWER';
 assert.equal((await h.session.POST(h.request({action:'DETACH_BUSINESS',expectedRevision:0}),h.sessionContext)).status,403);
 assert.equal((await h.attach.POST(h.request(),h.attachContext)).status,403);
 assert.equal(h.calls.some(call=>['command','attach'].includes(call[0])),false);
 h.calls.length=0;h.state.recipientRole='OWNER';
 assert.equal((await h.session.GET(new Request('https://loadgistic.example/api/test'),h.sessionContext)).status,200);
 assert.equal((await h.session.POST(h.request({action:'DETACH_BUSINESS',expectedRevision:0}),h.sessionContext)).status,200);
 assert.equal((await h.attach.POST(h.request(),h.attachContext)).status,200);
 for(const call of h.calls.filter(call=>call[0]==='legacyOwner'))assert.deepEqual(call.slice(1),[other,providerTrackingRecipientDigest(h.email)]);
 const attached=h.calls.find(call=>call[0]==='attach');
 assert.deepEqual(attached.slice(1,4),[actor,workspace,other]);assert.equal(attached[4].digest,providerTrackingRecipientDigest(h.email));assert.equal(attached[5],0);
 h.calls.length=0;
 assert.equal((await h.attach.POST(h.request({expectedRevision:0,ownerVerification:'caller-supplied-proof'}),h.attachContext)).status,400);
 assert.equal(h.calls.some(call=>['fromShipment','legacyOwner','owner','command','attach'].includes(call[0])),false);
});

test('new SQL sessions begin at revision0 and remain readable after their first committed create',async()=>{
 const service=trackingSessionService({rpc:async()=>({data:{...rawManager(),revision:0},error:null})});
 const created=await service.create(actor,{workspaceId:workspace,route:route.map(({placeRef})=>({placeRef})),cargoDescription:'Synthetic new session',pickupDate:'',deliveryDate:'2026-11-19'});
 assert.equal(created.revision,0);assert.equal((await service.detail(actor,id)).revision,0);
});

function httpRuntime(embeddedOrigins=''){
 const calls=[],state={actor:null,originAllowed:true,scopeAllowed:true,revoked:false,proofAllowed:true,afterProofRead:null};
 const consume=async(key,limit,windowMs)=>{calls.push(['limit',key,limit,windowMs]);return{allowed:key==='origin'?state.originAllowed:state.scopeAllowed,retryAfterSeconds:60};};
 const {checkOriginBeforeScopedLimit}=compile('src/lib/guest-rate-limit.js',{checkRateLimit:consume});
 const service={guest:async(...args)=>{calls.push(['guest',...args]);if(state.revoked)throw new TrackingSessionError('TRACKING_ACCESS_DENIED');return{session:{...rawManager(),workspaceId:null,capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false},links:[],tracking:null},expiresAt:new Date(Date.now()+600000).toISOString()};},detail:async(...args)=>{calls.push(['detail',...args]);return rawManager();},approve:async(...args)=>{calls.push(['approve',...args]);return rawManager();}};
 service.activity=async(...args)=>{calls.push(['activity',...args]);return {events:[],nextCursor:null};};
 service.recordOpen=async(...args)=>{calls.push(['recordOpen',...args]);return true;};
 service.recordShare=async(...args)=>{calls.push(['recordShare',...args]);return true;};
 const proofBytes=Buffer.from('Synthetic proof transport bytes');
 service.proof=async(...args)=>{calls.push(['proof',...args]);if(!state.proofAllowed)throw new TrackingSessionError('FORBIDDEN');return{storage_path:'supabase://shipment-proof/synthetic-proof.png',mime_type:'image/png',original_name:'synthetic-proof.png'};};
 const {trackingSessionHttp}=compile('src/lib/tracking-sessions/http.ts',{
  z,...contracts,customerLinkGuide,randomUUID,TrackingSessionError,mutationOriginAllowed,checkOriginBeforeScopedLimit,requestKey:()=> 'origin',
  businessBody:body.businessBody,BusinessHttpError:body.BusinessHttpError,businessActorIdentity:async()=>{calls.push(['actor']);if(!state.actor)throw new body.BusinessHttpError(401,'SIGN_IN_REQUIRED');return{id:state.actor};},businessLimit:async(...args)=>calls.push(['actorLimit',...args]),
  createTrackingSessionCredentials:()=>createTrackingSessionCredentials(environment),trackingSessionCredentialDigests:digest,
  ...requestSchemas,issueTrackingLinkGrant,parseTrackingLinkGrant,trackingBrowserGrantHeader,trackingBrowserGrantId,TRACKING_LINK_GRANT_COOKIE,trackingSessionService:()=>service,
  privateFilePayload,privateDocumentHeaders,readPrivateUpload:async reference=>{calls.push(['privateFile',reference]);state.afterProofRead?.();return proofBytes;},
  allowedTrackingFrameRequest,process:{env:{NODE_ENV:'production',APP_URL:'https://loadgistic.example',LOADGISTIC_TRACKING_EMBED_ORIGINS:embeddedOrigins}}
 });
 const access=(value={linkToken:credentials.linkToken,code:credentials.code},headers={})=>new Request('https://loadgistic.example/api/tracking-sessions/access',{method:'POST',headers:{'content-type':'application/json',...headers},body:typeof value==='string'?value:JSON.stringify(value)});
 return{calls,state,service,proofBytes,run:trackingSessionHttp,access};
}

test('account proof binary and native base64 use the same exact-session authorization and private file port',async()=>{
 const h=httpRuntime();h.state.actor=actor;
 for(const format of['','?format=base64']){
  const response=await h.run(new Request('https://loadgistic.example/api/tracking/sessions/'+id+'/proof/'+other+format),'PROOF',{sessionId:id,eventId:other});
  assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);assert.equal(response.headers.get('referrer-policy'),'no-referrer');
  if(format){assert.deepEqual(await response.json(),{ok:true,data:{mimeType:'image/png',base64:h.proofBytes.toString('base64')}});}
  else{assert.equal(response.headers.get('content-type'),'image/png');assert.equal(response.headers.get('x-content-type-options'),'nosniff');assert.deepEqual(Buffer.from(await response.arrayBuffer()),h.proofBytes);}
 }
 assert.deepEqual(h.calls.filter(call=>call[0]==='proof'),Array.from({length:4},()=>['proof',actor,id,other]));
 assert.equal(h.calls.filter(call=>call[0]==='privateFile').length,2);
});

test('proof transfer releases no binary or base64 bytes when access or the file changes during Storage read',async()=>{
 for(const format of ['', '?format=base64']){
  for(const changed of ['access','reference']){
   const h=httpRuntime();h.state.actor=actor;
   h.state.afterProofRead=()=>{
    if(changed==='access'){h.state.proofAllowed=false;return;}
    const original=h.service.proof;
    h.service.proof=async(...args)=>({...await original(...args),storage_path:'supabase://shipment-proof/moved.png'});
   };
   const response=await h.run(new Request('https://loadgistic.example/api/tracking/sessions/'+id+'/proof/'+other+format),'PROOF',{sessionId:id,eventId:other});
   assert.equal(response.status,changed==='access'?403:404);
   assert.match(response.headers.get('cache-control'),/private, no-store/);
   assert.equal((await response.json()).data,undefined);
   assert.deepEqual(h.calls.map(call=>call[0]),['actor','proof','privateFile','proof']);
  }
 }
});

test('guest grants, denied accounts and malformed proof formats cannot reach private file bytes',async()=>{
 const grant=issueTrackingLinkGrant(id,credentials,new Date(Date.now()+600000).toISOString()).grant;
 for(const format of['','?format=base64']){
  const h=httpRuntime(),response=await h.run(new Request('https://loadgistic.example/api/tracking/sessions/'+id+'/proof/'+other+format,{headers:{'x-loadgistic-tracking-grant':grant}}),'PROOF',{sessionId:id,eventId:other});
  assert.equal(response.status,401);assert.deepEqual(h.calls,[['actor']]);
 }
 const denied=httpRuntime();denied.state.actor=actor;denied.state.proofAllowed=false;
 assert.equal((await denied.run(new Request('https://loadgistic.example/api/test?format=base64'),'PROOF',{sessionId:id,eventId:other})).status,403);
 assert.equal(denied.calls.some(call=>call[0]==='privateFile'),false);
 for(const params of[{sessionId:id,eventId:other,query:'?format=raw'},{sessionId:id,eventId:'invalid',query:'?format=base64'}]){
  const h=httpRuntime();h.state.actor=actor;
  assert.equal((await h.run(new Request('https://loadgistic.example/api/test'+params.query),'PROOF',params)).status,400);
  assert.equal(h.calls.some(call=>['proof','privateFile'].includes(call[0])),false);
 }
});

test('guest access origin and IP budget precede body parsing, scoped budget and credential lookup',async()=>{
 const h=httpRuntime();
 assert.equal((await h.run(h.access(undefined,{origin:'https://other.invalid'}),'ACCESS')).status,403);assert.deepEqual(h.calls,[]);
 h.state.originAllowed=false;
 assert.equal((await h.run(h.access('not-json'),'ACCESS')).status,429);assert.equal(h.calls.length,1);assert.equal(h.calls[0][1],'origin');
 h.calls.length=0;h.state.originAllowed=true;h.state.scopeAllowed=false;
 assert.equal((await h.run(h.access(),'ACCESS')).status,429);
 assert.deepEqual(h.calls.map(call=>call[0]),['limit','limit']);assert.equal(h.calls[0][2],12);assert.equal(h.calls[1][2],5);
 assert.equal(h.calls[1][1],'tracking-unlock-link:'+credentials.linkDigest);assert.equal(h.calls[0][3],600000);
});

test('malformed credentials/body never reach saved-link lookup and unavailable services retain a generic503',async()=>{
 for(const input of['not-json',{linkToken:'short',code:credentials.code},{linkToken:credentials.linkToken,code:credentials.code,canApprove:true}]){
  const h=httpRuntime(),response=await h.run(h.access(input),'ACCESS');assert.equal(response.status>=400,true);assert.equal(h.calls.some(call=>call[0]==='guest'),false);
 }
 const h=httpRuntime();h.service.guest=async()=>{throw Error('private contact and database detail');};
 const response=await h.run(h.access(),'ACCESS');assert.equal(response.status,503);assert.equal((await response.text()).includes('private contact'),false);
});

test('missing or expired saved links deny401 while RPC/projection outages stay503 without clearing a valid grant',async()=>{
 const port=async value=>({rpc:async()=>value}),cases=[
  [{data:null,error:null},401],
  [{data:rawGuest(),error:{message:'Synthetic transport outage private detail'}},503],
  [{data:{malformed:true},error:null},503]
 ];
 for(const [result,status]of cases){
  const h=httpRuntime(),service=trackingSessionService(await port(result));
  const initial=await h.run(h.access(),'ACCESS');assert.equal(initial.status,200);const grant=(await initial.json()).data.grant;
  h.service.guest=service.guest;
  const access=await h.run(h.access(),'ACCESS');assert.equal(access.status,status);assert.equal(access.headers.get('set-cookie'),null);
  const read=await h.run(new Request('https://loadgistic.example/api/test',{headers:{'x-loadgistic-tracking-grant':grant}}),'DETAIL',{sessionId:id});
  assert.equal(read.status,status);assert.equal(read.headers.get('set-cookie'),null);assert.ok(parseTrackingLinkGrant(grant));
  assert.equal((await read.text()).includes('private detail'),false);
 }
 const expired=httpRuntime();expired.service.guest=trackingSessionService(await port({data:{...rawGuest(),expiresAt:new Date(Date.now()-1).toISOString()},error:null})).guest;
 assert.equal((await expired.run(expired.access(),'ACCESS')).status,401);
});

test('every grant read revalidates revocation and cannot switch to another session',async()=>{
 const h=httpRuntime(),access=await h.run(h.access(),'ACCESS');assert.equal(access.status,200);
 const data=await access.json(),grant=data.data.grant;
 assert.match(access.headers.get('set-cookie'),/HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/);
 assert.match(access.headers.get('cache-control'),/no-store/);assert.equal(access.headers.get('referrer-policy'),'no-referrer');
 const read=sessionId=>h.run(new Request('https://loadgistic.example/api/tracking-sessions/'+sessionId,{headers:{'x-loadgistic-tracking-grant':grant}}),'DETAIL',{sessionId});
 assert.equal((await read(id)).status,200);const before=h.calls.filter(call=>call[0]==='guest').length;
 assert.equal((await read(other)).status,401);assert.equal(h.calls.filter(call=>call[0]==='guest').length,before);
 h.state.revoked=true;assert.equal((await read(id)).status,401);assert.equal(h.calls.filter(call=>call[0]==='guest').length,before+1);
});

test('customer access has an exact single-record native boundary and authenticated server scope',async()=>{
 const h=httpRuntime(),path='/api/tracking/customer-access',url='https://loadgistic.example'+path;
 const get=(query,headers)=>h.run(new Request(url+query,{headers}),'CUSTOMER_ACCESS');
 const post=(input,headers={},query='')=>h.run(new Request(url+query,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(input)}),'CUSTOMER_ACCESS');
 h.service.customerAccess=async(...args)=>{h.calls.push(['customerAccess',...args]);return {canEnd:!args[2],ended:args[2]};};
 assert.equal((await get('?sessionId='+id)).status,401);
 assert.equal((await post({shipmentId:other})).status,401);
 h.state.actor=actor;
 for(const query of ['','?sessionId='+id+'&shipmentId='+other,'?shipmentId='+other+'&shipmentId='+other,'?sessionId=invalid','?actorId='+actor]){
  assert.equal((await get(query)).status,400);
  assert.equal(trackingSessionApiPathAllowed(path+query,'GET'),false);
 }
 for(const body of [{},{sessionId:id,shipmentId:other},{sessionId:id,actorId:actor},{shipmentId:other,endAccess:false}]){
  assert.equal((await post(body)).status,400);
 }
 assert.equal((await post({sessionId:id},{},'?sessionId='+id)).status,400);
 assert.equal((await get('?sessionId='+id,{'x-loadgistic-tracking-grant':'not-an-actor'})).status,403);
 assert.equal((await post({shipmentId:other},{[trackingBrowserGrantHeader]:'not-an-actor'})).status,403);
 assert.equal((await post({shipmentId:other},{origin:'https://cross-site.example'})).status,403);
 assert.equal(h.calls.some(([action])=>action==='customerAccess'),false);
 assert.equal(trackingSessionApiPathAllowed(path,'POST'),true);
 for(const scope of [{sessionId:id},{shipmentId:other}]){
  const query='?'+new URLSearchParams(scope);
  assert.equal(trackingSessionApiPathAllowed(path+query,'GET'),true);
  assert.equal(trackingSessionApiPathAllowed(path+query,'POST'),false);
  const response=await get(query);
  assert.equal(response.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await response.json(),{ok:true,data:{canEnd:true,ended:false}});
  assert.deepEqual(h.calls.at(-1),['customerAccess',actor,scope,false]);
  assert.deepEqual(await (await post(scope)).json(),{ok:true,data:{canEnd:false,ended:true}});
  assert.deepEqual(h.calls.at(-1),['customerAccess',actor,scope,true]);
 }
});

test('customer access RPC rejects caller authority, ambiguous records and false successful cutoffs',async()=>{
 let data={canEnd:false,ended:true};
 const calls=[],service=trackingSessionService({rpc:async(name,args)=>{calls.push({name,args});return {data,error:null};}});
 await assert.rejects(service.customerAccess(actor,{sessionId:id,shipmentId:other},true),/INVALID_TRACKING_INPUT/);
 assert.equal(calls.length,0);
 assert.deepEqual(await service.customerAccess(actor,{shipmentId:other},true),data);
 assert.deepEqual(calls[0],{name:'tracking_customer_access',args:{actor_user_id:actor,target_session_id:null,target_shipment_id:other,end_access:true}});
 for(data of [{canEnd:true,ended:true},{canEnd:false,ended:false},{canEnd:false,ended:true,identity:actor}]){
  await assert.rejects(service.customerAccess(actor,{sessionId:id},true),/TRACKING_UNAVAILABLE/);
 }
});

test('activity reads and deliberate writes require the current authenticated record scope',async()=>{
 const h=httpRuntime(),url='https://loadgistic.example/api/tracking/activity',openId=randomUUID();
 const get=query=>h.run(new Request(url+query),'ACTIVITY');
 const post=(input,headers={})=>h.run(new Request(url,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(input)}),'ACTIVITY');
 assert.equal((await get('?sessionId='+id)).status,401);
 assert.equal((await post({action:'OPEN',shipmentId:id,openId})).status,401);
 h.state.actor=actor;
 for(const query of ['?sessionId='+id+'&shipmentId='+other,'?shipmentId='+id+'&shipmentId='+other,'?shipmentId='+id+'&cursor=bad','?sessionId='+id+'&actorId='+actor]){
  assert.equal((await get(query)).status,400);
 }
 assert.equal((await post({action:'OPEN',shipmentId:id,openId,actorId:other})).status,400);
 assert.equal((await post({action:'OPEN',shipmentId:id,openId},{origin:'https://cross-site.example'})).status,403);
 assert.equal(h.calls.some(call=>['activity','recordOpen','recordShare'].includes(call[0])),false);
 const page=await get('?shipmentId='+id+'&cursor='+other);
 assert.equal(page.headers.get('cache-control'),'private, no-store');
 assert.deepEqual(await page.json(),{ok:true,data:{events:[],nextCursor:null}});
 assert.deepEqual(h.calls.at(-1),['activity',actor,{shipmentId:id},other]);
 assert.deepEqual((await (await post({action:'OPEN',shipmentId:id,openId})).json()).data,{recorded:true});
 assert.deepEqual(h.calls.at(-1),['recordOpen',actor,{shipmentId:id},openId]);
 assert.deepEqual((await (await post({action:'SHARE',sessionId:id,linkId:other,openId})).json()).data,{recorded:true});
 assert.deepEqual(h.calls.at(-1),['recordShare',actor,id,other,openId]);
 h.service.recordOpen=async()=>false;
 assert.deepEqual((await (await post({action:'OPEN',shipmentId:id,openId})).json()).data,{recorded:false});
 h.service.activity=async()=>{throw new TrackingSessionError('NOT_FOUND');};
 assert.equal((await get('?shipmentId='+other)).status,404);
});

test('successful code unlock and explicit restored-grant entry record visits while refresh never records one',async()=>{
 const h=httpRuntime(),openId=randomUUID();
 const access=await h.run(h.access({linkToken:credentials.linkToken,code:credentials.code,openId}),'ACCESS');
 assert.equal(access.status,200);
 const {grant}= (await access.json()).data;
 const headers={'x-loadgistic-tracking-grant':grant};
 assert.equal(h.calls.find(call=>call[0]==='guest').at(-1),openId);
 const get=await h.run(new Request('https://loadgistic.example/api/test',{headers}),'DETAIL',{sessionId:id});
 assert.equal(get.status,200);assert.equal(h.calls.at(-1).length,3);
 const enter=(sessionId,entryId=openId)=>h.run(new Request('https://loadgistic.example/api/tracking/activity',{
  method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({action:'GUEST_OPEN',sessionId,openId:entryId})
 }),'ACTIVITY');
 const resumeId=randomUUID();
 assert.deepEqual((await (await enter(id,resumeId)).json()).data,{recorded:true});
 assert.equal(h.calls.at(-1).at(-1),resumeId);
 const before=h.calls.filter(call=>call[0]==='guest').length;
 assert.equal((await enter(other)).status,401);
 assert.equal(h.calls.filter(call=>call[0]==='guest').length,before);
 h.state.revoked=true;
 assert.equal((await enter(id)).status,401);
});

test('activity service validates the bounded cursor projection and separates opens from ordinary detail reads',async()=>{
 const calls=[],event={id:other,kind:'GUEST_OPENED',linkId:workspace,occurredAt:new Date().toISOString()};
 let activity={events:[event],nextCursor:null};
 const service=trackingSessionService({rpc:async(name,args)=>{
  calls.push([name,args]);
  if(name==='tracking_access_activity')return {data:activity,error:null};
  if(name==='tracking_session_detail')return {data:{...rawManager(),capabilities:{...rawManager().capabilities,canManageRequest:true}},error:null};
  if(name==='record_tracking_access_open'||name==='record_tracking_customer_share')return {data:false,error:null};
  return {data:rawGuest(),error:null};
 }});
 assert.deepEqual(await service.activity(actor,{sessionId:id},other),activity);
 assert.deepEqual(calls.at(-1),['tracking_access_activity',{actor_user_id:actor,target_session_id:id,target_shipment_id:null,page_cursor:other}]);
 assert.equal(await service.recordOpen(actor,{shipmentId:other},workspace),false);
 assert.deepEqual(calls.at(-1),['record_tracking_access_open',{actor_user_id:actor,target_session_id:null,target_shipment_id:other,open_id:workspace}]);
 assert.equal(await service.recordShare(actor,id,other,workspace),false);
 await service.guest(credentials,id);assert.equal(calls.at(-1)[0],'read_tracking_session_link');
 await service.guest(credentials,id,workspace);assert.deepEqual(calls.at(-1),['open_tracking_customer_link',{link_digest:credentials.linkDigest,code_digest:credentials.codeDigest,target_session_id:id,open_id:workspace}]);
 assert.equal((await service.detail(actor,id)).capabilities.canManageRequest,undefined);
 assert.equal((await service.detail(actor,id,false,false,true)).capabilities.canManageRequest,true);
 for(const bad of [{events:[{...event,device:'sensitive'}],nextCursor:null},{events:[event],nextCursor:id},{events:[{...event,linkId:null}],nextCursor:null}]){
  activity=bad;await assert.rejects(service.activity(actor,{sessionId:id}),error=>error.code==='TRACKING_UNAVAILABLE');
 }
});

test('browser Tracking checks the exact tab grant before reading or clearing a replacement cookie',async()=>{
 const h=httpRuntime(),first=await h.run(h.access(),'ACCESS');
 const otherCredentials=createTrackingSessionCredentials(environment);
 const second=await h.run(h.access({linkToken:otherCredentials.linkToken,code:otherCredentials.code}),'ACCESS');
 const token=(await second.json()).data.grant,expected=second.headers.get(trackingBrowserGrantHeader);
 assert.equal(expected,trackingBrowserGrantId(token));
 const old=first.headers.get(trackingBrowserGrantHeader);assert.notEqual(old,expected);
 const headers={cookie:`${TRACKING_LINK_GRANT_COOKIE}=${token}`};
 const read=(browserGrant,options={})=>h.run(new Request('https://loadgistic.example/api/tracking/sessions/'+id,{headers:{...headers,[trackingBrowserGrantHeader]:browserGrant,...options}}),'DETAIL',{sessionId:id});
 const before=h.calls.filter(call=>call[0]==='guest').length;
 assert.equal((await read(old)).status,401);
 assert.equal((await read(old,{authorization:'Bearer signed-in-fallback'})).status,401);
 assert.equal(h.calls.filter(call=>call[0]==='guest').length,before);
 assert.equal((await read(expected)).status,200);
 const staleClose=await h.run(new Request('https://loadgistic.example/api/tracking/access',{method:'DELETE',headers:{...headers,[trackingBrowserGrantHeader]:old}}),'LOGOUT');
 assert.equal(staleClose.headers.get('set-cookie'),null);
 assert.deepEqual((await staleClose.json()).data,{cleared:false});
 const close=await h.run(new Request('https://loadgistic.example/api/tracking/access',{method:'DELETE',headers:{...headers,[trackingBrowserGrantHeader]:expected}}),'LOGOUT');
 assert.match(close.headers.get('set-cookie'),/Max-Age=0/);
 assert.deepEqual((await close.json()).data,{cleared:true});
});

test('guest grants never authorize manager commands or turn into an owner session',async()=>{
 const h=httpRuntime(),grant=issueTrackingLinkGrant(id,credentials,new Date(Date.now()+600000).toISOString()).grant;
 for(const operation of['APPROVE','ISSUE','CONNECT','REVOKE','CREATE']){
  const response=await h.run(new Request('https://loadgistic.example/api/tracking-sessions/'+id,{method:'POST',headers:{'x-loadgistic-tracking-grant':grant,'content-type':'application/json'},body:'{}'}),operation,{sessionId:id});
  assert.equal(response.status,401);
 }
 assert.equal(h.calls.some(call=>['approve','actorLimit','detail'].includes(call[0])),false);
});

test('declared Tracking RPC denial/conflict/input codes retain safe HTTP404/409/400 semantics',async()=>{
 for(const [message,operation,method,status]of[
  ['NOT_FOUND','DETAIL','GET',404],['TRACKING_SESSION_NOT_FOUND','DETAIL','GET',404],
  ['TRACKING_SESSION_ALREADY_CONNECTED','REQUEST','POST',409],['INVALID_TRACKING_INPUT','REQUEST','POST',400],
  ['INVALID_TRACKING_MODE','REQUEST','POST',400]
 ]){
  const h=httpRuntime(),service=trackingSessionService({rpc:async()=>({data:null,error:{message}})});h.state.actor=actor;
  h.service.detail=service.detail;h.service.request=service.request;
  const request=new Request('https://loadgistic.example/api/tracking-sessions/'+id,{method,
   ...(method==='POST'?{headers:{'content-type':'application/json'},body:JSON.stringify({action:'ACCEPT',sessionId:id,revision:1,trackingMode:'STATUS_ONLY'})}:{})});
  const response=await h.run(request,operation,{sessionId:id});
  assert.equal(response.status,status,message+' must not be presented as a transient503');
 }
});

test('signed-in providers cannot claim a load with a guest link and code',async()=>{
 const h=httpRuntime();h.state.actor=actor;
 const response=await h.run(h.access(),'CONNECT',{sessionId:id});
 assert.equal(response.status,410);
 assert.equal((await response.json()).error.code,'TRACKING_REQUEST_REQUIRED');
});

test('GPS reporting proposal input preserves civil selection and requires an exact decision revision',()=>{
 const create={workspaceId:workspace,route:[{placeRef:'A'},{placeRef:'B'}],cargoDescription:'Local cargo',pickupDate:'2026-12-10',deliveryDate:'2026-12-11'};
 const propose={action:'PROPOSE_TERMS',sessionId:id,revision:2,continuityTerms:{reportingWindowMinutes:30,handlingNote:'  Check the seal  '}};
 assert.deepEqual(requestSchemas.requestCommand.parse(propose).continuityTerms,{reportingWindowMinutes:30,handlingNote:'Check the seal'});
 assert.equal(contracts.trackingSessionCreate.safeParse({...create,continuityTerms:propose.continuityTerms}).success,true);
 assert.equal(contracts.trackingSessionCreate.safeParse(create).success,true);
 for(const continuityTerms of [{reportingWindowMinutes:29},{reportingWindowMinutes:30.5},{reportingWindowMinutes:'30'},
  {reportingWindowMinutes:2**31},{reportingWindowMinutes:90,handlingNote:'x'.repeat(501)},
  {reportingWindowMinutes:90,handlingNote:'left\nright'},{reportingWindowMinutes:90,acceptedAt:'2026-12-01'}]){
  assert.equal(requestSchemas.requestCommand.safeParse({...propose,continuityTerms}).success,false);
  assert.equal(contracts.trackingSessionCreate.safeParse({...create,continuityTerms}).success,false);
 }
 for(const action of ['ACCEPT_TERMS','DECLINE_TERMS']){
  for(const termsRevision of [undefined,0,-1,1.1,'1'])assert.equal(requestSchemas.requestCommand.safeParse({action,sessionId:id,revision:3,termsRevision}).success,false);
  assert.equal(requestSchemas.requestCommand.safeParse({action,sessionId:id,revision:3,termsRevision:1}).success,true);
 }
});

test('negotiated manager, inbox and mutation DTOs carry the stored party and revision while guest drops them',async()=>{
 const stamp='2026-12-03T17:00:00Z';
 const terms={proposed:{revision:2,reportingWindowMinutes:65,handlingNote:'Check seal',agreementText:'Fixture terms',proposedAt:stamp,acceptedAt:null,proposedBySide:'PROVIDER'},
  accepted:null,canPropose:true,canDecide:true,lastDecline:{revision:1,decidedAt:stamp}};
 const row={id,revision:5,reference:'Private',cargo:'Fixture van',broker:'Registered business',vehicle:'Van',route:route.map(point=>({label:point.label})),pickupDate:null,deliveryDate:null};
 const calls=[],service=trackingSessionService({rpc:async(name,args)=>{
  calls.push([name,args]);
  if(name==='incoming_tracking_requests')return {data:[row],error:null};
  if(name==='incoming_tracking_requests_with_terms')return {data:[{...row,continuityTerms:terms}],error:null};
  if(name==='read_tracking_session_link')return {data:{...rawGuest(),continuityTerms:terms},error:null};
  return {data:{...rawManager(),...(name==='tracking_session_detail'?{}:{continuityTerms:terms})},error:null};
 }},true);
 assert.equal(Object.hasOwn(await service.detail(actor,id),'continuityTerms'),false);
 assert.deepEqual((await service.detail(actor,id,true)).continuityTerms,{...terms,continuityAvailable:true});
 assert.equal(Object.hasOwn((await service.request(actor,{action:'INBOX'}))[0],'continuityTerms'),false);
 assert.deepEqual((await service.request(actor,{action:'INBOX'},true))[0].continuityTerms,{...terms,continuityAvailable:true});
 assert.equal(Object.hasOwn((await service.guest(credentials)).session,'continuityTerms'),false);
 const command={action:'DECLINE_TERMS',sessionId:id,revision:5,termsRevision:2};
 assert.equal((await service.request(actor,command)).id,id);
 assert.deepEqual(calls.at(-1),['manage_tracking_continuity_terms',{actor_user_id:actor,target_session_id:id,command:{action:'DECLINE_TERMS',revision:5,termsRevision:2}}]);
});

test('HTTP negotiates private terms only after account authentication; stale acceptance and unavailable GPS are actionable conflicts',async()=>{
 const h=httpRuntime();
 const path='https://loadgistic.example/api/tracking/requests?terms=1';
 const body={action:'ACCEPT',sessionId:id,revision:7,trackingMode:'LOCATION_AND_STATUS',termsRevision:3};
 const post=value=>new Request(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(value)});
 h.service.request=async(...args)=>{h.calls.push(['request',...args]);return true;};
 assert.equal((await h.run(post(body),'REQUEST')).status,401);
 h.state.actor=actor;
 assert.equal((await h.run(post(body),'REQUEST')).status,200);
 assert.deepEqual(h.calls.at(-1),['request',actor,body,true]);
 assert.equal((await h.run(new Request('https://loadgistic.example/api/tracking/sessions/'+id+'?terms=1'),'DETAIL',{sessionId:id})).status,200);
 assert.deepEqual(h.calls.at(-1),['detail',actor,id,true,false,false,'legacy',false]);
 for(const code of ['TRACKING_TERMS_ACCEPTANCE_REQUIRED','TRACKING_GPS_REQUIRED','VEHICLE_TRACKING_REVIEW_HOLD',
  'TRACKING_USE_CONFLICT','TRACKING_USE_CONFIRMATION_REQUIRED','TRACKING_RELATED_CHANGED','TRACKING_HANDOVER_REQUIRED','TRACKING_HANDOVER_CHANGED']){
  h.service.request=async()=>{throw new TrackingSessionError(code);};
  const res=await h.run(post(body),'REQUEST');assert.equal(res.status,409);const denial=(await res.json()).error;assert.equal(denial.code,code);
  if(code==='VEHICLE_TRACKING_REVIEW_HOLD'){assert.match(denial.message,/continue active shipments/);assert.match(denial.message,/Contact Loadgistic Support/);}
  const service=trackingSessionService({rpc:async()=>({data:null,error:{message:code}})},true);
  await assert.rejects(service.request(actor,body),error=>error.code===code);
 }
});

test('pausing new agreements keeps existing reads, legacy Tracking and affirmative decline available',async()=>{
 const stamp='2026-12-03T16:00:00Z';
 const term={revision:2,reportingWindowMinutes:60,handlingNote:'Handle with care',agreementText:'Private fixture term',proposedAt:stamp,acceptedAt:null,proposedBySide:'PROVIDER'};
 const terms={accepted:{...term,revision:1,acceptedAt:stamp},proposed:term,canPropose:true,canDecide:true};
 const create={workspaceId:workspace,route:[{placeRef:'A'},{placeRef:'B'}],cargoDescription:'Test cargo',pickupDate:'',deliveryDate:'2026-12-19'};
 const calls=[],service=trackingSessionService({rpc:async(name,args)=>{
  calls.push(name);
  if(name==='decline_tracking_request')return {data:true,error:null};
  if(name==='accept_tracking_request')return {data:{...rawManager(),state:'CONNECTED',shipmentId:other,shipment:shipment()},error:null};
  return {data:{...rawManager(),continuityTerms:terms},error:null};
 }},false);
 const isPaused=error=>error.code==='TRACKING_TERMS_UNAVAILABLE';
 assert.throws(()=>service.create(actor,{...create,continuityTerms:{reportingWindowMinutes:60}}),isPaused);
 for(const command of [{action:'ACCEPT',sessionId:id,revision:5,termsRevision:2,trackingMode:'LOCATION_AND_STATUS'},
  {action:'ACCEPT_TERMS',sessionId:id,revision:5,termsRevision:2},
  {action:'PROPOSE_TERMS',sessionId:id,revision:5,continuityTerms:{reportingWindowMinutes:45}}])await assert.rejects(service.request(actor,command),isPaused);
 assert.deepEqual(calls,[]);
 const status=(await service.detail(actor,id,true)).continuityTerms;
 assert.deepEqual(status,{...terms,canPropose:false,continuityAvailable:false});
 assert.deepEqual((await service.request(actor,{action:'DECLINE_TERMS',sessionId:id,revision:5,termsRevision:2})).continuityTerms,status);
 assert.equal(await service.request(actor,{action:'DECLINE',sessionId:id,revision:5}),true);
 assert.equal((await service.create(actor,create)).id,id);
 assert.deepEqual(await service.request(actor,{action:'ACCEPT',sessionId:id,revision:5,trackingMode:'STATUS_ONLY'}),{shipmentId:other});
 assert.deepEqual(calls,['tracking_session_terms_detail','manage_tracking_continuity_terms','decline_tracking_request','create_tracking_session','accept_tracking_request']);
});

test('only an authenticated GET can read the deployment capability, and a disabled mutation explains the pause',async()=>{
 const h=httpRuntime(),path='https://loadgistic.example/api/tracking/terms-availability';
 assert.equal((await h.run(new Request(path),'TERMS_AVAILABILITY')).status,401);
 h.state.actor=actor;
 for(const available of [false,true]){
  h.service.termsAvailable=available;
  const response=await h.run(new Request(path),'TERMS_AVAILABILITY');
  assert.equal(response.status,200);assert.match(response.headers.get('Cache-Control'),/private, no-store/);
  assert.deepEqual(await response.json(),{ok:true,data:{available}});
 }
 for(const [url,init,status] of [[path+'?terms=1',{},400],[path,{headers:{'x-loadgistic-tracking-grant':'visitor-grant'}},400],[path,{method:'POST'},405]]){
  assert.equal((await h.run(new Request(url,init),'TERMS_AVAILABILITY')).status,status);
 }
 h.service.request=async()=>{throw new TrackingSessionError('TRACKING_TERMS_UNAVAILABLE');};
 const blocked=await h.run(new Request('https://loadgistic.example/api/tracking/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'ACCEPT_TERMS',sessionId:id,termsRevision:2,revision:5})}),'REQUEST');
 assert.equal(blocked.status,409);const denial=(await blocked.json()).error;
 assert.equal(denial.code,'TRACKING_TERMS_UNAVAILABLE');assert.match(denial.message,/continue existing shipments/);
});

test('private stops support two doors in one locality, return trips and legacy city pairs',()=>{
 const parse=route=>contracts.trackingSessionCreate.safeParse({workspaceId:workspace,clientRequestId:id,
  cargoDescription:'Spare belts',pickupDate:'2027-01-01',deliveryDate:'2027-01-01',route}).success;
 const a={placeRef:'builtin:addis ababa'},b={placeRef:'builtin:adama'};
 const dock={...a,pin:{latitude:9.01,longitude:38.76,label:'Loading bay',saveAs:'CONSOLIDATION'},instructions:'Ring at the blue door',windowStart:'00:00',windowEnd:'12:00'};
 const gate={...a,pin:{latitude:9.02,longitude:38.77,label:'Warehouse'}};
 for(const route of [[a,b],[a,b,a],[dock,gate],[{...a,savedStopId:id},gate],[dock,b,gate]])assert.ok(parse(route));
 for(const route of [[a,a],[a,gate],[dock,a],[dock,{...gate,pin:{...dock.pin,label:'Duplicate'}}],
  [{...a,savedStopId:id},{...a,savedStopId:id}],[{...dock,savedStopId:id},b],
  [{...dock,windowStart:'12:00'},b],[{...dock,windowStart:'9:00'},b],[{...dock,windowEnd:undefined},b],
  [{...dock,pin:{...dock.pin,latitude:91}},b],[{...dock,pin:{...dock.pin,longitude:-190}},b],
  [{...dock,pin:{...dock.pin,label:'  '}},b],[{...dock,pin:{...dock.pin,saveAs:'OWN'}},b],
  [{...dock,instructions:'x'.repeat(301)},b],[{...a,workspaceId:other},b]])assert.equal(parse(route),false);
});

test('stop reads have distinct database scopes and reject malformed projections',async()=>{
 const calls=[];
 const row={placeRef:'builtin:addis ababa',placeLabel:'Addis Ababa',latitude:9,longitude:38.7,label:'Counter 2'};
 const trip={...row,instructions:null,windowStart:'12:00',windowEnd:'13:30'};
 const saved={...row,id,saveAs:'PICKUP'};
 let data=[saved];
 const service=trackingSessionService({rpc:async(name,args)=>{calls.push({name,args});return{data,error:null};}});
 assert.deepEqual(await service.stops(actor,{workspaceId:workspace}),{stops:[saved]});
 data=[trip,{...trip,label:null,latitude:null,longitude:null}];
 assert.deepEqual(await service.stops(actor,{workspaceId:workspace,sessionId:id}),{stops:data});
 assert.deepEqual(await service.stops(actor,{shipmentId:other}),{stops:data});
 data=true;
 assert.deepEqual(await service.removeStop(actor,{workspaceId:workspace,stopId:id}),{removed:true});
 assert.deepEqual(calls,[
  {name:'tracking_saved_stops',args:{actor_user_id:actor,target_workspace_id:workspace}},
  {name:'tracking_session_stops',args:{actor_user_id:actor,target_workspace_id:workspace,target_session_id:id}},
  {name:'tracking_shipment_stops',args:{actor_user_id:actor,target_shipment_id:other}},
  {name:'remove_tracking_saved_stop',args:{actor_user_id:actor,target_workspace_id:workspace,target_stop_id:id}}
 ]);
 for(const bad of [{},{sessionId:id},{workspaceId:workspace,shipmentId:id},{shipmentId:id,actorId:actor}])
  await assert.rejects(service.stops(actor,bad),/INVALID_TRACKING_INPUT/);
 await assert.rejects(service.removeStop(actor,{workspaceId:workspace,stopId:id,actor}),/INVALID_TRACKING_INPUT/);
 assert.equal(calls.length,4);
 for(const bad of [{...trip,actor},{...trip,longitude:null},{...trip,windowEnd:null}]){
  data=[bad];await assert.rejects(service.stops(actor,{shipmentId:other}),/TRACKING_UNAVAILABLE/);
 }
 data=false;
 await assert.rejects(service.removeStop(actor,{workspaceId:workspace,stopId:id}),/TRACKING_UNAVAILABLE/);
});

test('stop API requires a signed-in account, unique scope, private caching and exact native routes',async()=>{
 const h=httpRuntime(),path='/api/tracking/stops',base='https://loadgistic.example'+path;
 const get=(query,headers)=>h.run(new Request(base+query,{headers}),'STOPS');
 const team='?workspaceId='+workspace,session=team+'&sessionId='+id;
 assert.equal((await get(team)).status,401);
 h.state.actor=actor;
 h.service.stops=async(who,scope)=>{assert.equal(who,actor);assert.deepEqual(scope,{sessionId:id,workspaceId:workspace});return {stops:[]};};
 for(const header of [trackingBrowserGrantHeader,'x-loadgistic-tracking-grant']){
  assert.equal((await get(session,{[header]:'guest'})).status,403);
 }
 assert.equal((await get(session+'&workspaceId='+other)).status,400);
 const response=await get(session);
 assert.equal(response.status,200);
 assert.match(response.headers.get('cache-control'),/private, no-store/);
 assert.deepEqual(await response.json(),{ok:true,data:{stops:[]}});
 assert.equal((await h.run(new Request(base,{method:'DELETE',headers:{origin:'https://unrelated.example'}}),'STOPS')).status,403);
 for(const suffix of [team,session,'?shipmentId='+id])assert.ok(trackingSessionApiPathAllowed(path+suffix,'GET'));
 for(const suffix of ['',team+'&workspaceId='+other,team+'&shipmentId='+id,'?sessionId='+id,'?shipmentId='+id+'&anything=true'])
  assert.equal(trackingSessionApiPathAllowed(path+suffix,'GET'),false);
 assert.ok(trackingSessionApiPathAllowed(path,'DELETE'));
 assert.equal(trackingSessionApiPathAllowed(path,'POST'),false);
 assert.equal(trackingSessionApiPathAllowed(path+team,'DELETE'),false);
});

test('impossible same-day windows are rejected without forbidding overlap or overnight deliveries',()=>{
 const pickup={placeRef:'builtin:adama',windowStart:'10:00',windowEnd:'12:00'};
 const via={placeRef:'builtin:batu'};
 const delivery={placeRef:'builtin:hawassa',windowStart:'09:00',windowEnd:'10:00'};
 const valid=(end,dates={})=>contracts.trackingSessionCreate.safeParse({
  workspaceId:workspace,cargoDescription:'Machine parts',pickupDate:'2027-01-01',deliveryDate:'2027-01-01',
  route:[pickup,via,{...delivery,windowEnd:end}],...dates
 }).success;
 assert.equal(valid('09:30'),false);
 assert.equal(valid('10:00'),false);
 assert.equal(valid('10:01'),true);
 assert.equal(valid('09:30',{pickupDate:''}),false);
 // An open pickup day still works if no specific pickup hours were promised.
 assert.equal(valid('09:30',{pickupDate:'',route:[{placeRef:pickup.placeRef},delivery]}),true);
 assert.equal(valid('11:00',{pickupDate:'',route:[{...pickup,windowStart:'00:00'},delivery]}),false);
 assert.equal(valid('09:30',{deliveryDate:'2027-01-02'}),true);
});

test('dispatch delegation checks the actor, workspace, revision and previous permission without trusting client flags',async()=>{
 const calls=[],grant={userId:other,revision:4,enabled:true},command={...grant,expectedEnabled:false};
 const view={canDispatch:true,members:[grant]};
 const rpc=async(name,args)=>{calls.push({name,args});return {data:view,error:null};};
 const service=trackingSessionService({rpc});
 assert.deepEqual(await service.dispatchAccess(actor,workspace),view);
 assert.deepEqual(await service.setDispatchAccess(actor,{workspaceId:workspace,...command}),view);
 assert.deepEqual(calls,[{},command].map(value=>({name:'tracking_dispatch_access',args:{
  actor_user_id:actor,target_workspace_id:workspace,command:value
 }})));
 for(const bad of [{actorId:id},{expectedEnabled:true},{revision:0},{revision:1.25},{enabled:1},{userId:''}]){
  await assert.rejects(service.setDispatchAccess(actor,{workspaceId:workspace,...command,...bad}),/INVALID_TRACKING_INPUT/);
 }
 assert.equal(calls.length,2);
 const h=httpRuntime(),path='/api/tracking/dispatch-access',url='https://loadgistic.example'+path,scope='?workspaceId='+workspace;
 const read=(suffix,headers)=>h.run(new Request(url+suffix,{headers}),'DISPATCH_ACCESS');
 assert.equal((await read(scope)).status,401);
 h.state.actor=actor;
 h.service.dispatchAccess=service.dispatchAccess;
 h.service.setDispatchAccess=service.setDispatchAccess;
 const response=await read(scope);
 assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
 assert.equal((await read(scope+'&workspaceId='+other)).status,400);
 for(const header of [trackingBrowserGrantHeader,'x-loadgistic-tracking-grant'])assert.equal((await read(scope,{[header]:'guest'})).status,403);
 const update=origin=>h.run(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},
  body:JSON.stringify({workspaceId:workspace,...command})}),'DISPATCH_ACCESS');
 assert.equal((await update('https://unrelated.example')).status,403);
 assert.equal((await update('https://loadgistic.example')).status,200);
 assert.ok(trackingSessionApiPathAllowed(path+scope,'GET'));
 assert.ok(trackingSessionApiPathAllowed(path,'POST'));
 assert.equal(trackingSessionApiPathAllowed(path+scope,'POST'),false);
 assert.equal(trackingSessionApiPathAllowed(path+scope+'&workspaceId='+id,'GET'),false);
 assert.equal(trackingSessionApiPathAllowed(path,'GET'),false);
});

test('delivery runs require a signed-in actor and exactly one read scope, never customer links',async()=>{
 const h=httpRuntime(),base='https://loadgistic.example/api/tracking/manifests',calls=[];
 const data={canManage:true,candidates:[],manifests:[],page:1,candidatePage:1,hasMore:false,hasMoreCandidates:false};
 const api=trackingSessionService({rpc:async(name,args)=>{calls.push({name,args});return {data,error:null};}});
 Object.assign(h.service,{manifests:api.manifests,changeManifest:api.changeManifest});
 const read=(query,headers)=>h.run(new Request(base+'?'+query,{headers}),'MANIFESTS');
 const write=(command,extra={},query='')=>h.run(new Request(base+query,{method:'POST',headers:{'content-type':'application/json',origin:'https://loadgistic.example',...extra},body:JSON.stringify(command)}),'MANIFESTS');
 const query='workspaceId='+workspace;
 assert.equal((await read(query)).status,401);
 h.state.actor=actor;
 for(const bad of ['','shipmentId='+id+'&page=2',query+'&shipmentId='+id,query+'&'+query,query+'&actor='+other,query+'&page=0',query+'&candidatePage=50000',query+'&page=1&page=2',query+'&action=DISSOLVE']){
  assert.equal((await read(bad)).status,400);
 }
 for(const header of [trackingBrowserGrantHeader,'x-loadgistic-tracking-grant'])assert.equal((await read(query,{[header]:'secret'})).status,403);
 const run={action:'CREATE',workspaceId:workspace,title:'North docks',stops:[{sessionId:id,recipient:'Bay 1'},{sessionId:other,recipient:'Bay 2'}]};
 for(const bad of [{...run,actorId:actor},{...run,stops:run.stops.slice(1)},{...run,stops:[run.stops[0],run.stops[0]]},
  {...run,stops:Array.from({length:13},()=>({sessionId:randomUUID(),recipient:'a'}))},
  {...run,title:' '},{...run,stops:[run.stops[0],{...run.stops[1],recipient:'Bad\nname'}]},
  {action:'PLAN',workspaceId:workspace,manifestId:id,revision:2,sessionId:other,plan:'COMPLETE'},
  {action:'DISSOLVE',workspaceId:workspace,manifestId:id,revision:0}]){
  assert.equal((await write(bad)).status,400);
 }
 assert.equal((await write(run,{origin:'https://unrelated.example'})).status,403);
 assert.equal((await write(run,{},'?'+query)).status,400);
 assert.equal(calls.length,0);
 const response=await read(query+'&page=2&candidatePage=1');
 assert.equal(response.status,200);
 assert.match(response.headers.get('cache-control'),/private, no-store/);
 assert.equal((await write(run)).status,200);
 assert.deepEqual(calls,[{name:'tracking_manifests',args:{actor_user_id:actor,scope:{workspaceId:workspace,page:2,candidatePage:1},command:{}}},
  {name:'tracking_manifests',args:{actor_user_id:actor,scope:{workspaceId:workspace},command:{action:'CREATE',title:run.title,stops:run.stops}}}]);
 assert.equal((await read('shipmentId='+other)).status,503,'a team projection cannot reach a driver');
 data.canManage=false;
 assert.equal((await read('shipmentId='+other)).status,200);
 data.internalNote='hidden';
 assert.equal((await read(query)).status,503,'undocumented fields must fail closed');
});

test('the customer widget needs a separate grant and cookie, rechecks each read and never falls back to an actor',async()=>{
 const h=httpRuntime('https://partners.example'),frame={'x-loadgistic-tracking-widget':'1','sec-fetch-site':'same-origin'};
 const url='https://loadgistic.example/api/tracking/';
 h.state.actor=actor;
 const disabled=httpRuntime();
 assert.equal((await disabled.run(disabled.access(undefined,frame),'ACCESS')).status,401);
 assert.deepEqual(disabled.calls,[]);
 const unlock=await h.run(h.access(undefined,frame),'ACCESS');
 assert.equal(unlock.status,200);
 const reply=await unlock.json();
 assert.deepEqual(Object.keys(reply.data).sort(),['expiresAt','id']);
 assert.equal(reply.data.id,id);
 assert.equal(h.calls.find(call=>call[0]==='guest')[3],undefined);
 const setCookie=unlock.headers.get('set-cookie');
 assert.match(setCookie,/^__Host-lg_tracking_widget=.+; Path=\/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=\d+$/);
 const cookie=setCookie.split(';')[0],tag=unlock.headers.get(trackingBrowserGrantHeader);
 assert.equal(tag,trackingBrowserGrantId(cookie.slice(cookie.indexOf('=')+1)));
 const valid={...frame,[trackingBrowserGrantHeader]:tag,cookie};
 const detail=(headers,sessionId=id,query='')=>h.run(new Request(url+'sessions/'+sessionId+query,{headers}),'DETAIL',{sessionId});
 for(const headers of [frame,{...valid,cookie:''},{...valid,cookie:cookie.replace('__Host-lg_tracking_widget',TRACKING_LINK_GRANT_COOKIE)},
  {...valid,'sec-fetch-site':'cross-site'},{...valid,[trackingBrowserGrantHeader]:'stale'},{...valid,authorization:'Bearer account'},
  {...valid,'x-loadgistic-tracking-grant':'native'}]){
   assert.equal((await detail(headers)).status,401);
 }
 assert.equal((await detail(valid,other)).status,401);
 assert.equal((await detail(valid,id,'?view=manager')).status,401);
 assert.equal((await detail(valid)).status,200);
 const record=action=>h.run(new Request(url+'activity',{method:'POST',headers:{...valid,'content-type':'application/json'},
  body:JSON.stringify({action,sessionId:id,openId:other})}),'ACTIVITY');
 assert.equal((await record('OPEN')).status,401);
 assert.equal((await record('GUEST_OPEN')).status,200);
 assert.equal(h.calls.filter(call=>call[0]==='guest').at(-1)[3],other);
 h.state.revoked=true;
 assert.equal((await detail(valid)).status,401);
 assert.equal((await record('GUEST_OPEN')).status,401);
 const logout=await h.run(new Request(url+'access',{method:'DELETE',headers:valid}),'LOGOUT');
 assert.match(logout.headers.get('set-cookie'),/^__Host-lg_tracking_widget=; .+Partitioned; Max-Age=0$/);
 assert.equal(h.calls.some(call=>['actor','detail','recordOpen','recordShare'].includes(call[0])),false);
});

test('phone terms require a source-aware client, legacy inbox and GPS receipts keep their strict shape',async()=>{
 const h=httpRuntime();h.state.actor=actor;
 const endpoint='https://loadgistic.example/api/tracking/';
 const detail=async version=>(await (await h.run(new Request(endpoint+'sessions/'+id+'?view=manager&terms='+version),'DETAIL',{sessionId:id})).json()).data;
 const inbox=async ()=>(await (await h.run(new Request(endpoint+'requests?terms=1',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'INBOX'})}),'REQUEST')).json()).data;
 const old={accepted:{revision:1},proposed:{revision:2},canPropose:true,canDecide:false};
 for(const reportingSource of ['GPS','PHONE']){
  const terms={...old,reportingSource,accepted:{...old.accepted,reportingSource},proposed:{...old.proposed,reportingSource},phoneReady:false,phoneReportingActive:false,canDecline:false,lastPhoneReportAt:null};
  const record={id,continuityTerms:terms};
  h.service.detail=async(_actor,_id,enabled)=>{assert.equal(enabled,true);return record;};
  h.service.request=async()=>[record];
  assert.deepEqual(await detail(2),record);
  const legacy=reportingSource==='GPS'?{id,continuityTerms:old}:{id};
  assert.deepEqual(await detail(1),legacy);
  assert.deepEqual(await inbox(),[legacy]);
 }
});

test('only authenticated office actions can acknowledge a handover and retrieve its private context',async()=>{
 const h=httpRuntime(),calls=[];
 const path='/api/tracking/handovers',session='/api/tracking/sessions/'+id;
 const dispatch={vehicleUse:'EXCLUSIVE',handoverFromId:other,priorReference:'Previous leg',priorCargo:'Private contents',handoverState:'ISSUE',handoverNote:'Missing package',canRecordHandover:true};
 const command={workspaceId:workspace,sessionId:id,state:'RECEIVED',note:'All four bags received'};
 const service=trackingSessionService({rpc:async(name,args)=>{
  calls.push([name,args]);
  if(name==='record_dispatch_handover')return {data:args.command,error:null};
  if(name==='read_tracking_session_link')return {data:{...rawGuest(),...dispatch,onwardSessionId:other,relatedSessionId:other},error:null};
  return {data:{...rawManager(),...(name==='tracking_session_dispatch_detail'?dispatch:{})},error:null};
 }});
 h.service.handover=service.handover;
 h.service.detail=service.detail;
 const submit=(value,headers={})=>h.run(new Request('https://loadgistic.example'+path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(value)}),'HANDOVER');
 assert.equal((await submit(command)).status,401);
 h.state.actor=actor;
 for(const key of ['x-loadgistic-tracking-grant',trackingBrowserGrantHeader])assert.equal((await submit(command,{[key]:'customer'})).status,403);
 for(const change of [{state:'WAITING'},{note:' '},{note:'bad\nnote'},{actor_user_id:actor},{note:'a'.repeat(301)}]){
  assert.equal((await submit({...command,...change})).status,400);
 }
 assert.deepEqual(calls,[]);
 const res=await submit(command);
 assert.equal(res.status,200);
 assert.match(res.headers.get('cache-control'),/private, no-store/);
 assert.deepEqual(await res.json(),{ok:true,data:{state:command.state,note:command.note}});
 assert.deepEqual(calls.at(-1),['record_dispatch_handover',{actor_user_id:actor,target_workspace_id:workspace,target_session_id:id,command:{state:command.state,note:command.note}}]);
 const read=async query=>(await (await h.run(new Request('https://loadgistic.example'+session+query),'DETAIL',{sessionId:id})).json()).data;
 const query='?view=manager&terms=2&proofCapture=1&activity=1&dispatch=1&teamLinks=1';
 assert.equal((await read(query)).priorCargo,dispatch.priorCargo);
 assert.equal(calls.at(-1)[0],'tracking_session_dispatch_detail');
 for(const suffix of ['?terms=2&dispatch=1','?view=manager&terms=1&dispatch=1','?view=manager&terms=2']){
  assert.equal(Object.hasOwn(await read(suffix),'priorCargo'),false);
 }
 const guest=(await service.guest(credentials)).session;
 assert.equal(guestTrackingSession(guest),guest);
 for(const key of Object.keys({...dispatch,onwardSessionId:other,relatedSessionId:other})){
  assert.equal(Object.hasOwn(guest,key),false);
  assert.throws(()=>guestTrackingSession({...guest,[key]:dispatch[key]??other}));
 }
 assert.equal(trackingSessionApiPathAllowed(session+query,'GET'),true);
 assert.equal(trackingSessionApiPathAllowed(session+'?dispatch=1','GET'),false);
 assert.equal(trackingSessionApiPathAllowed(path,'POST'),true);
 assert.equal(trackingSessionApiPathAllowed(path+'?workspaceId='+id,'POST'),false);
 assert.equal(trackingSessionApiPathAllowed(path,'GET'),false);
});

test('parcel cargo preserves each leg operation and exact stop on the way to the dispatch RPC',async()=>{
 const calls=[];
 const service=trackingSessionService({rpc:async(name,args)=>{
  calls.push([name,args]);
  return {data:{...rawManager(),revision:0},error:null};
 }},true);
 const city={placeRef:'builtin:adama'};
 const depot={placeRef:'builtin:dire dawa',pin:{label:'Depot',latitude:9.6,longitude:41.86}};
 const shop={placeRef:depot.placeRef,pin:{...depot.pin,label:'Shop',longitude:41.87}};
 for(const leg of [
  {dispatchOperation:'GENERAL',vehicleUse:'SHARED',route:[{placeRef:'builtin:addis ababa'},city]},
  {dispatchOperation:'TERMINAL',handoverFromId:id,route:[city,depot]},
  {dispatchOperation:'LOCAL',handoverFromId:other,route:[depot,shop]},
 ]){
  const command={workspaceId:workspace,pickupDate:'2027-01-31',deliveryDate:'2027-02-01',cargoDescription:'Four parcels',...leg};
  await service.create(actor,command);
  assert.deepEqual(calls.at(-1),['create_tracking_session',{actor_user_id:actor,command}]);
 }
});

test('vehicle use proposals do not inherit group labels and acceptance echoes the proposed term alongside continuity terms',async()=>{
 const base={workspaceId:workspace,pickupDate:'',deliveryDate:'2027-02-01',route:route.map(({placeRef})=>({placeRef})),cargoDescription:'Four parcels'};
 assert.deepEqual(contracts.trackingSessionCreate.parse({...base,dispatchOperation:'FULL'}),{...base,dispatchOperation:'FULL'});
 const exclusive={...base,pickupDate:'2027-01-30',vehicleUse:'EXCLUSIVE',relatedSessionId:other};
 assert.deepEqual(contracts.trackingSessionCreate.parse(exclusive),exclusive);
 for(const change of [{vehicleUse:'SHARED'},{vehicleUse:undefined},{vehicleUse:'FULL'},{pickupDate:''},{handoverFromId:id}]){
  assert.equal(contracts.trackingSessionCreate.safeParse({...exclusive,...change}).success,false);
 }
 const calls=[],service=trackingSessionService({rpc:async(name,args)=>{
  calls.push([name,args]);
  return {data:{...rawManager(),state:'CONNECTED',shipmentId:other,shipment:shipment()},error:null};
 }},true);
 const command={action:'ACCEPT',sessionId:id,revision:8,trackingMode:'LOCATION_AND_STATUS',termsRevision:3,vehicleUse:'EXCLUSIVE'};
 assert.deepEqual(await service.request(actor,requestSchemas.requestCommand.parse(command)),{shipmentId:other});
 assert.deepEqual(calls,[['accept_tracking_request',{actor_user_id:actor,target_session_id:id,requested_revision:8,
    command:{trackingMode:'LOCATION_AND_STATUS',termsRevision:3,vehicleUse:'EXCLUSIVE'}}]]);
});
