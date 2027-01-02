import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {z} from 'zod';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {chatAlertSnapshot,continuityUpdateSnapshot,chatAlertChanges} from '../src/lib/chat-read-policy.js';
import {activeGpsReporting} from '../src/lib/tracking-sessions/continuity-view.ts';

const caseId='348f01cc-204f-4206-8e9c-198fe2b650ad',sessionId='6019a7d1-058d-424b-a263-66841b354851';
const item={caseId,sessionId,reference:'LGT-AB2813FC',openedAt:'2026-12-03T11:00:00+00:00'};
const feed={items:[item],unreadCount:1};
const chat={items:[],waitingCount:0,unreadCount:0};

test('active agreements offer tracking help before a case and show only the shared physical GPS report',()=>{
 const terms={accepted:{revision:1}};
 const gps={source:'GPS',updatedAt:item.openedAt};
 const shipment={status:'IN_TRANSIT',trackingMode:'LOCATION_AND_STATUS',location:gps,events:[{status:'IN_TRANSIT'}]};
 const display=(changes,continuityTerms=terms)=>activeGpsReporting({continuityTerms,tracking:{...shipment,...changes}});
 assert.deepEqual(display({}),{lastReport:item.openedAt});
 assert.deepEqual(display({status:'ISSUE'}),{lastReport:item.openedAt});
 assert.deepEqual(display({location:{...gps,demo:true}}),{lastReport:null});
 assert.deepEqual(display({location:{...gps,source:'MOBILE'}}),{lastReport:null});
 for(const state of ['CREATED','TO_PICKUP','COMPLETED','CANCELLED'])assert.equal(display({status:state}),null);
 assert.equal(display({status:'ISSUE',events:[]}),null);
 assert.equal(display({trackingMode:'STATUS_ONLY'}),null);
 assert.equal(display({},{accepted:null}),null);
});

function load(file,imports) {
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const result={};
 new Function('require','exports',code)(name=>imports[name]||{},result);
 return result;
}
test('old chat snapshots remain unchanged; opted-in Updates expose only bounded navigation fields',()=>{
 assert.deepEqual(chatAlertSnapshot(chat),chat);
 const snapshot=chatAlertSnapshot({...chat,continuity:{...feed,items:[{...item,email:'private',reviewReason:'private',latitude:10}]}});
 assert.deepEqual(snapshot.continuity,feed);
 assert.equal(continuityUpdateSnapshot({...feed,items:[{...item,reference:'private unbounded note'}]}).items[0].reference,null);
 assert.deepEqual(chatAlertChanges(chat,snapshot),[]);
 for(const invalid of [{...feed,unreadCount:0},{...feed,items:Array(26).fill(item)},{...feed,items:[{...item,sessionId:'bad'}]},
  {...feed,items:[{...item,openedAt:'unknown'}]}])assert.throws(()=>continuityUpdateSnapshot(invalid));
});
test('web Updates links open the exact private tracking session and disclose no extra case data',()=>{
 const {ContinuityUpdateLinks}=load('src/components/chat-alerts.tsx',{
  react:React,'next/link':'a','./localization':{Text:({message})=>message},'./display-date':{DisplayDate:({value})=>value}
 });
 const html=renderToStaticMarkup(React.createElement(ContinuityUpdateLinks,{feed,onOpen(){},documentNavigation:true}));
 assert.ok(html.includes('Tracking interruption')&&html.includes('Open Tracking'));
 assert.ok(html.includes('/app/tracking/'+sessionId)&&html.includes(item.openedAt));
 assert.ok(html.includes(item.reference)&&!html.includes(caseId));
 assert.equal(renderToStaticMarkup(React.createElement(ContinuityUpdateLinks,{feed:{items:[],unreadCount:0},onOpen(){}})),'');
});
test('acknowledgement binds the authenticated actor, session and case on web and bearer routes',async()=>{
 const calls=[];
 class BusinessHttpError extends Error {constructor(status,code){super(code);this.status=status;}}
 const helpers={businessActor:async r=>{if(!r.headers.has('authorization'))throw new BusinessHttpError(401,'SIGN_IN_REQUIRED');return 'real-actor';},businessBody:async r=>r.json(),businessLimit:async()=>{},
  businessJson:data=>Response.json(data),businessFailure:error=>Response.json({},{status:error.status||503}),BusinessHttpError};
 const {POST}=load('src/app/api/notifications/tracking-continuity/route.ts',{zod:{z},'@/lib/business-workspaces/http':helpers,
  '@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(name,input)=>{calls.push([name,input]);return input.target_session_id===sessionId?{data:true}:{error:{message:'NOT_FOUND'}};}})}});
 const {POST:mobile}=load('src/app/api/mobile/notifications/tracking-continuity/route.ts',{'@/app/api/notifications/tracking-continuity/route':{POST}});
 const request=(body,authenticated=true)=>new Request('http://localhost/api/notifications/tracking-continuity',{method:'POST',
  headers:authenticated?{authorization:'Bearer test','Content-Type':'application/json'}:{},body:JSON.stringify(body)});
 assert.equal((await POST(request({caseId,sessionId},false))).status,401);
 assert.equal((await POST(request({caseId,sessionId,actor_user_id:'other'}))).status,400);
 assert.equal(calls.length,0);
 assert.equal((await mobile(request({caseId,sessionId}))).status,200);
 assert.deepEqual(calls[0],['acknowledge_tracking_continuity_update',{actor_user_id:'real-actor',target_case_id:caseId,target_session_id:sessionId}]);
 assert.equal((await POST(request({caseId,sessionId:caseId}))).status,404);
});
test('web and bearer polling preserve legacy responses and omit the case query for guests and older clients',async()=>{
 const next='next/server.js';
 const calls=[];
 const NextResponse=Object.assign(class extends Response {},{json:Response.json.bind(Response)});
 const readContinuityUpdates=async actor=>{calls.push(actor);return feed;};
 const readChatAlerts=async actor=>{assert.equal(actor,'verified-member');return chat;};
 const shared={'@/lib/chat-read-server':{readChatAlerts},'@/lib/tracking-sessions/continuity-updates':{readContinuityUpdates}};
 const web=load('src/app/api/chat/alerts/route.ts',{...shared,[next]:{NextResponse},
  'node:crypto':await import('node:crypto'),'@/lib/auth':{getCurrentUser:async()=>({id:'verified-member'})},
  '@/lib/rate-limit':{checkRateLimit:async()=>({allowed:true}),requestKey:()=>''},
  '@/lib/retired-brokerage':{retiredBrokerageResponse:()=>new Response(null,{status:410})}});
 const mobile=load('src/app/api/mobile/chat-alerts/route.ts',{...shared,
  '@/lib/mobile/server':{mobileActor:async()=>({id:'verified-member'}),mobileJson:Response.json.bind(Response)},
  '@/lib/mobile/chat-read-server':{limitMobileChatAlerts:async()=>{}}});
 const request=(query='',etag='')=>{const req=new Request('http://localhost/api/chat/alerts'+query,{headers:etag?{'if-none-match':etag}:{}});req.nextUrl=new URL(req.url);return req;};
 assert.deepEqual(await (await web.GET(request())).json(),chat);
 assert.deepEqual(await (await mobile.GET(request())).json(),chat);
 assert.equal((await web.GET(request('?scope=VISITOR&continuity=1'))).status,410);
 assert.deepEqual(calls,[]);
 const response=await web.GET(request('?continuity=1'));
 assert.deepEqual(await response.json(),{...chat,continuity:feed});
 assert.match(response.headers.get('Cache-Control'),/private.*no-store/);
 assert.equal((await web.GET(request('?continuity=1',response.headers.get('etag')))).status,304);
 assert.deepEqual(await (await mobile.GET(request('?continuity=1'))).json(),{...chat,continuity:feed});
 assert.deepEqual(calls,['verified-member','verified-member','verified-member']);
});

test('TRUST reviewer binds the observed closure and recovery times exactly, then fails closed on a stale hold',async()=>{
 const calls=[];
 class BusinessHttpError extends Error {constructor(status,code){super(code);this.status=status;}}
 const {POST}=load('src/app/api/admin/tracking-continuity/route.ts',{
  zod:{z},
  '@/lib/business-workspaces/http':{
   BusinessHttpError,businessLimit:async()=>{},businessActor:async()=> 'staff',businessBody:async r=>r.json(),
   businessJson:data=>Response.json(data),businessFailure:error=>Response.json({code:error.message},{status:error.status||503})
  },
  '@/lib/tracking-sessions/continuity-view':await import('../src/lib/tracking-sessions/continuity-view.ts'),
  '@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(name,input)=>{
   calls.push([name,input]);
   return input.expected_recovered_at?{data:'ON_HOLD'}:{error:{message:'TRACKING_CONTINUITY_CASE_CHANGED'}};
  }})}
 });
 const post=body=>POST(new Request('http://localhost/api/admin/tracking-continuity',{method:'POST',
  headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
 const prior={caseId,expectedState:'NEEDS_REVIEW',decision:'HOLD',reason:'Verified independent evidence.'};
 const observed={...prior,expectedRecoveredAt:null,expectedTrackingEndedAt:null};
 for(const malformed of [prior,{...prior,expectedRecoveredAt:null},{...observed,actor_user_id:'other'},{...observed,expectedTrackingEndedAt:'invalid'}])
  assert.equal((await post(malformed)).status,400);
 assert.equal(calls.length,0);
 const stale=await post(observed);
 assert.equal(stale.status,409);
 assert.equal((await stale.json()).code,'TRACKING_CONTINUITY_CASE_CHANGED');
 const instant='2026-12-30T06:24:53.687254+03:00';
 assert.equal((await post({...observed,expectedRecoveredAt:instant})).status,200);
 assert.deepEqual(calls[1],['review_tracking_continuity_case',{actor_user_id:'staff',case_id:caseId,
  expected_state:prior.expectedState,decision:prior.decision,reason:prior.reason,
  expected_recovered_at:instant,expected_tracking_ended_at:null}]);
});

test('phone status never substitutes a vehicle GPS fix for an assigned phone report',()=>{
 const tracking={status:'IN_TRANSIT',trackingMode:'LOCATION_AND_STATUS',location:{source:'GPS',updatedAt:item.openedAt}};
 const phone={reportingSource:'PHONE',accepted:{revision:2},phoneReportingActive:true,lastPhoneReportAt:'2026-12-03T11:30:00Z'};
 const report=change=>activeGpsReporting({tracking,continuityTerms:{...phone,...change}});
 assert.deepEqual(report({}),{lastReport:phone.lastPhoneReportAt});
 assert.deepEqual(report({lastPhoneReportAt:null}),{lastReport:null});
 assert.deepEqual(report({phoneReportingActive:false}),{lastReport:null});
});

async function privateApi(file){
 class HttpError extends Error{constructor(status,code){super(code);this.status=status;}}
 const calls=[],result={data:null,error:null};
 const handlers=load('src/app/api/tracking/'+file+'/route.ts',{
  zod:{z},'@/lib/business-workspaces/http':{
   BusinessHttpError:HttpError,businessBody:req=>req.json(),businessLimit:async()=>{},
   businessActor:async req=>{if(!req.headers.get('authorization'))throw new HttpError(401,'UNAUTHORIZED');return 'assigned-user';},
   businessJson:value=>Response.json(value),businessFailure:error=>Response.json({ok:false},{status:error.status||500}),
  },
  '@/lib/supabase-adapter.js':{createSupabaseAdminClient:()=>({rpc:async(...args)=>{calls.push(args);return result;}})},
  '@/lib/tracking-sessions/continuity-view':await import('../src/lib/tracking-sessions/continuity-view.ts'),
 });
 const call=(query='',body,auth=true)=>{
  const method=body?'POST':'GET';
  return handlers[method](new Request('http://localhost/api/tracking/'+file+query,{method,headers:auth?{authorization:'session'}:{},body:body?JSON.stringify(body):undefined}),{params:Promise.resolve({sessionId})});
 };
 return {result,call,calls};
}

test('only requested reviews reach legacy GPS clients and requesting a review binds the actor, session and case',async()=>{
 const {result,call,calls}=await privateApi('sessions/[sessionId]/continuity');
 const old={id:caseId,termsRevision:1,reviewState:'NEEDS_REVIEW',openedAt:item.openedAt,deadlineAt:item.openedAt,
  recoveredAt:null,lastUsableFixAt:null,trackingEndedAt:null};
 result.data={...old,reviewPolicy:'PARTNER_REPORT',reportingSource:'GPS',reportedAt:null,canReport:true};
 assert.equal((await call('?v=2',undefined,false)).status,401);
 assert.equal((await call('?v=2&v=2')).status,400);
 assert.equal((await call('',{caseId,actor:'other'})).status,400);
 assert.equal((await call('?v=2',{caseId})).status,400);
 assert.equal(calls.length,0);
 assert.deepEqual((await (await call('?v=2')).json()).data,result.data);
 assert.equal((await (await call()).json()).data,null);
 result.data.reportedAt=item.openedAt;
 assert.deepEqual((await (await call()).json()).data,old);
 result.data.deviceAlert='removing';
 assert.equal((await (await call()).json()).data,null);
 assert.deepEqual((await (await call('?v=2')).json()).data,result.data);
 delete result.data.deviceAlert;
 result.data.reportingSource='PHONE';
 assert.equal((await (await call()).json()).data,null);
 assert.deepEqual((await (await call('?v=2')).json()).data,result.data);
 result.data={caseId,reportedAt:item.openedAt};
 assert.deepEqual((await (await call('',{caseId})).json()).data,result.data);
 assert.deepEqual(calls.at(-1),['report_tracking_interruption',{actor_user_id:'assigned-user',target_session_id:sessionId,target_case_id:caseId}]);
 for(const [message,status] of [['FORBIDDEN',403],['NOT_FOUND',404],['TRACKING_CONTINUITY_CASE_CHANGED',409]]){
  result.error={message};assert.equal((await call('',{caseId})).status,status);
 }
});

test('pausing checks blocks fresh phone permission while the driver can still revoke',async t=>{
 const key='LOADGISTIC_TRACKING_CONTINUITY_ENABLED',saved=process.env[key];
 t.after(()=>{if(saved===undefined)delete process.env[key];else process.env[key]=saved;});
 process.env[key]='false';
 const {result,call,calls}=await privateApi('phone-consent');
 const path='?vehicleId='+sessionId,permission={enabled:true,revision:caseId};
 assert.equal((await call(path,undefined,false)).status,401);
 assert.equal((await call(path+'&extra=x')).status,400);
 assert.equal((await call(path,{enabled:true})).status,400);
 assert.equal((await call(path,{...permission,actor:'other'})).status,400);
 assert.equal((await call(path,permission)).status,409);
 assert.equal(calls.length,0);
 result.data={...permission,available:true};
 assert.deepEqual(await (await call(path)).json(),{...permission,available:false});
 result.data.enabled=false;
 const revoked={...permission,enabled:false};
 assert.equal((await call(path,revoked)).status,200);
 assert.deepEqual(calls.at(-1),['agreement_phone_consent',{actor_user_id:'assigned-user',target_vehicle_id:sessionId,command:revoked}]);
 process.env[key]='true';
 result.error={message:'AGREEMENT_CONFLICT'};
 assert.equal((await call(path,permission)).status,409);
 result.error={message:'FORBIDDEN'};
 assert.equal((await call(path,permission)).status,403);
});

test('native source-aware reads keep mutations and mobile consent narrowly scoped',async()=>{
 const {trackingSessionApiPathAllowed:allows}=await import('../src/lib/mobile/tracking-session-path.js');
 const path='/api/tracking/sessions/'+sessionId;
 assert.ok(allows(path+'?view=manager&terms=2','GET'));
 assert.ok(allows(path+'/continuity?v=2','GET'));
 assert.ok(allows(path+'/continuity','POST'));
 assert.ok(!allows(path+'/continuity?v=2','POST'));
 assert.ok(!allows(path+'/continuity?v=2&actor=me','GET'));
 assert.ok(!allows(path+'?view=manager&terms=3','GET'));
 const phone='/api/tracking/phone-consent?vehicleId='+sessionId;
 assert.ok(allows(phone,'POST'));assert.ok(!allows(phone+'&vehicleId='+sessionId,'GET'));
});

test('connected phone terms disclose readiness, a changed device can only decline, and consent is never inferred from a receipt',async()=>{
 const {TrackingAgreementDetails}=load('src/components/tracking-agreement-details.tsx',{
  react:React,'@/lib/tracking-sessions/continuity-view':await import('../src/lib/tracking-sessions/continuity-view.ts'),
  './localization':{Text:({message})=>message},'./display-date':{DisplayDate:()=>null},'./route-stops':{RouteStops:()=>null},
 });
 const base={reportingSource:'PHONE',accepted:null,proposed:null,canPropose:false,canDecide:false,phoneReady:false};
 const render=(changes,state='CONNECTED')=>renderToStaticMarkup(React.createElement(TrackingAgreementDetails,{
  session:{id:sessionId,state,revision:3,route:[],continuityTerms:{...base,...changes}},disabled:false,onChange:async()=>false,
 }));
 assert.equal(render({},'CANCELLED'),'');
 assert.match(render({}),/recent update from the assigned driver/);
 assert.doesNotMatch(render({}),/Propose phone reporting/);
 assert.match(render({phoneReady:true,canPropose:true}),/Propose phone reporting/);
 assert.match(render({continuityAvailable:false}),/temporarily unavailable/);
 const proposed={reportingSource:'PHONE',revision:2,reportingWindowMinutes:45,agreementText:'Private terms'};
 const stale=render({proposed,phoneReady:true,canDecline:true,canPropose:true});
 assert.match(stale,/phone changed/);
 assert.match(stale,/<button[^>]*disabled=""[^>]*>Agree to these terms/);
 assert.match(stale,/<button(?![^>]*disabled)[^>]*>Decline these terms/);
 const restored=render({proposed,phoneReady:true,canDecide:true});
 assert.match(restored,/<button(?![^>]*disabled)[^>]*>Agree to these terms/);
 const changed=render({accepted:{...proposed,reportingSource:'GPS'},proposed});
 assert.match(changed,/Agreed GPS reporting terms/);
 assert.match(changed,/Proposed phone reporting terms/);
});
