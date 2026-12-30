import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as handover from '../src/lib/handover-alerts.js';
import * as chatPolicy from '../src/lib/chat-read-policy.js';
import * as chatDelivery from '../src/lib/chat-alert-delivery.js';
import * as workAlerts from '../src/lib/workspace-alerts.ts';

// Run the actual hook and bounded transport with a clock and controllable I/O.
// A transport may ignore abort; the UI must still leave its pending state.
function runtime(initial={unreadCount:0,items:[],reminderEmail:false}){
 const states=[],refs=[],effects=[],callbacks=[];let si=0,ri=0,ei=0,ci=0,now=0,next=0;
 const timers=new Map(),writes=[],events=[];
 const later=(fn,ms)=>{const id=++next;timers.set(id,{at:now+ms,fn});return id;};
 const clear=id=>timers.delete(id);
 const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
 const baseline=initial;let handoverResponse=null,chatResponse=null;
 const alerts=[],scopes=[];
 const fetch=async(url,init={})=>{
  if(init.method==='POST')return new Promise(resolve=>writes.push({url,init,resolve}));
  if(url.includes('handover')&&handoverResponse)return handoverResponse;
  if(url.includes('chat/alerts')&&chatResponse)return chatResponse;
  return{ok:true,status:200,headers:{get:()=>null},json:async()=>url.includes('handover')?baseline:{unreadCount:0,waitingCount:0,items:[]}};
 };
 const load=(path,ports)=>{
  const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const exports={};new Function('require','exports','fetch','setTimeout','clearTimeout','window','document',code)(key=>{assert.ok(key in ports,`Unexpected import: ${key}`);return ports[key];},exports,fetch,later,clear,{dispatchEvent(event){events.push(event);},addEventListener(){},removeEventListener(){}},{visibilityState:'visible',hasFocus:()=>true,addEventListener(){},removeEventListener(){},querySelectorAll:()=>[]});return exports;
 };
 const react={
  useState(value){const i=si++;if(!(i in states))states[i]=value;return[states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},
  useRef(value){const i=ri++;return refs[i]??=( {current:value});},
  useEffect(fn,deps){const i=ei++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps,fn};}},
  useCallback(fn,deps){const i=ci++,old=callbacks[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j])))callbacks[i]={deps,fn};return callbacks[i].fn;},
 };
 const t=value=>value;
 const adapter=()=>({prepare:async()=> 'UNSUPPORTED',dispose:async()=>{},status:()=> 'UNSUPPORTED',enabled:()=>false,reconcile:async(kind,hrefs)=>scopes.push({kind,hrefs}),deliver:async alert=>alerts.push(alert)});
 const request=load('../src/lib/browser-request.ts',{});
 const module=load('../src/components/chat-alerts.tsx',{
  react:{__esModule:true,default:react,...react},'react/jsx-runtime':{jsx(){},jsxs(){}},'next/link':{default:()=>null},'lucide-react':{},
  './display-date':{},'./loading-state':{},'./localization':{useTranslation:()=>({t})},'@/lib/chat-read-policy.js':chatPolicy,'@/lib/chat-alert-delivery.js':chatDelivery,
  '@/lib/browser-alert-delivery.js':{createBrowserAlertDelivery:adapter},'@/lib/handover-alerts.js':handover,'@/lib/browser-request':request,'@/lib/workspace-alerts':workAlerts,
 });
 const render=(identity='provider-a',enabled=true)=>{si=ri=ei=ci=0;const value=module.useChatAlerts('/api/chat/alerts?continuity=1',identity,enabled);for(const effect of effects)if(effect.fn){const fn=effect.fn;delete effect.fn;effect.cleanup=fn();}return value;};
 return{render,flush,writes,events,alerts,scopes,
  respondChat(items,status=200){
   chatResponse={ok:status===200,status,headers:{get:()=>null},json:async()=>({
    unreadCount:0,waitingCount:0,items:[],continuity:{unreadCount:items.length,items},
   })};
  },respondHandover(status){handoverResponse={ok:false,status,json:async()=>({error:'Unavailable'})};},async advance(ms){const target=now+ms;for(;;){const entry=[...timers.entries()].filter(([,v])=>v.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!entry)break;now=entry[1].at;timers.delete(entry[0]);entry[1].fn();await flush();}now=target;await flush();},close(){for(const effect of effects)effect.cleanup?.();timers.clear();}};
}

test('an unresponsive reminder preference write releases the control without repeating the mutation',async()=>{
 const app=runtime();try{
  app.render();await app.flush();let current=app.render();assert.equal(current.handover.snapshot.reminderEmail,false);
  const pending=current.handover.toggleEmail();void current.handover.toggleEmail();await app.flush();assert.equal(app.render().handover.savingEmail,true);
  await app.advance(15001);current=app.render();assert.equal(current.handover.savingEmail,false,'A stalled request must not disable the preference forever');
  assert.equal(app.writes.length,1);assert.deepEqual(JSON.parse(app.writes[0].init.body),{reminderEmail:true});await pending;
 }finally{app.close();}
});

test('late preference and acknowledgement replies cannot restore alerts after eligibility changes',async()=>{
 const app=runtime();try{
  app.render();await app.flush();let current=app.render();const pending=current.handover.toggleEmail();await app.flush();
  app.render('provider-a',false);await app.flush();assert.equal(app.render('provider-a',false).handover.snapshot,null);
  app.writes[0].resolve({ok:true,status:200,json:async()=>({unreadCount:0,items:[],reminderEmail:true})});await pending;await app.flush();
  assert.equal(app.render('provider-a',false).handover.snapshot,null,'A revoked/disabled scope must stay empty');
  app.render('provider-a',true);await app.flush();current=app.render();
  const acknowledged=current.handover.acknowledge({id:'10000000-0000-0000-0000-000000000001',approvedAt:'2026-12-06T12:00:00Z',approvalKind:'OWNER',unread:true});await app.flush();
  app.render('provider-b',true);await app.flush();app.writes[1].resolve({ok:true,status:200,json:async()=>({unreadCount:1,items:[{id:'10000000-0000-0000-0000-000000000001',approvedAt:'2026-12-06T12:00:00Z',approvalKind:'OWNER',unread:true}],reminderEmail:true})});await acknowledged;
  assert.deepEqual(app.render('provider-b',true).handover.snapshot,{unreadCount:0,items:[],reminderEmail:false});
 }finally{app.close();}
});

for(const status of [401,403,503])test(`handover read ${status} clears denied scope but preserves transient recovery`,async()=>{
 const initial={unreadCount:1,items:[{id:'10000000-0000-0000-0000-000000000001',approvedAt:'2026-12-06T12:00:00Z',approvalKind:'OWNER',unread:true}],reminderEmail:false};
 const app=runtime(initial);try{
  app.render();await app.flush();let current=app.render();assert.deepEqual(current.handover.snapshot,initial);
  const pending=current.handover.toggleEmail();await app.flush();app.respondHandover(status);await app.advance(5001);
  current=app.render();assert.deepEqual(current.handover.snapshot,status===503?initial:null);
  app.writes[0].resolve({ok:true,status:200,json:async()=>({...initial,reminderEmail:true})});await pending;await app.flush();
  assert.deepEqual(app.render().handover.snapshot,status===503?{...initial,reminderEmail:true}:null,'An old write cannot repopulate a denied feed');
 }finally{app.close();}
});

for(const status of [401,403,503])test(`handover ${status} cannot publish a shipment approval hint`,async()=>{
 const app=runtime();try{app.render('10000000-0000-4000-8000-000000000001');await app.flush();app.respondHandover(status);await app.advance(5001);assert.equal(app.events.filter(event=>event.type===handover.SHIPMENT_APPROVAL_REFRESH_EVENT).length,0);assert.equal(app.writes.length,0);}finally{app.close();}
});

test('web sends only newly opened Tracking interruptions to the browser adapter and retires revoked cases',async()=>{
 const app=runtime();
 const incident={caseId:'10000000-0000-0000-0000-000000000001',sessionId:'10000000-0000-0000-0000-000000000002',
  openedAt:'2026-12-27T12:00:00Z',reference:'LGT-PRIVATE'};
 const current={...incident,caseId:'10000000-0000-0000-0000-000000000003',openedAt:'2026-12-27T13:00:00Z'};
 try{
  app.respondChat([incident]);app.render();await app.flush();
  assert.deepEqual(app.alerts,[]);
  app.respondChat([current,incident]);await app.advance(10001);
  assert.deepEqual(app.alerts,[{eventKey:'continuity:'+current.caseId,body:'Tracking interruption under review',href:'/app/tracking/'+current.sessionId}]);
  app.respondChat([{...incident,caseId:'10000000-0000-0000-0000-000000000004'}]);
  await app.advance(5001);assert.equal(app.alerts.length,1,'older cases paged into the feed are silent');
  app.respondChat([],403);await app.advance(5001);
  assert.deepEqual(app.scopes.filter(s=>s.kind==='continuity').at(-1).hrefs,[]);
  app.respondChat([{...incident,caseId:'10000000-0000-0000-0000-000000000005',openedAt:'2026-12-27T14:00:00Z'}]);await app.advance(5001);
  assert.equal(app.alerts.length,1,'regaining access re-establishes a baseline');
  assert.equal(app.writes.length,0,'notification delivery never acknowledges a case');
 }finally{app.close();}
});
