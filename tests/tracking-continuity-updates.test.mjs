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
 assert.ok(html.includes('Tracking interruption under review')&&html.includes('Open Tracking'));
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
