import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import ts from 'typescript';
import {z} from 'zod';
import * as draft from '../../../src/lib/tracking-sessions/agreement-draft.ts';
import * as continuity from '../../../src/lib/tracking-sessions/continuity-view.ts';
import * as telematics from '../../../src/lib/telematics-copy.js';

const id=randomUUID(),caseId=randomUUID(),timestamp='2026-12-31T14:05:00Z';
const session={id,state:'CONNECTED',revision:4,cargoSummary:'Two boxes',route:[{label:'A'},{label:'B'}]};
const phone={canPropose:true,phoneReady:true,reportingSource:'PHONE',canDecide:false,continuityAvailable:true};
const recorded={id:caseId,deadlineAt:timestamp,openedAt:timestamp,lastUsableFixAt:null,recoveredAt:null,
 trackingEndedAt:null,reviewState:'NEEDS_REVIEW',reviewPolicy:'PARTNER_REPORT',reportedAt:null,canReport:true,termsRevision:1};

// Run the actual handlers without location services, native rendering or an account.
function component(name,props,extra={}){
 let cursor=0;
 const slots=[];
 const node=(type,props)=>({type,props});
 const hooks={
  useState(value){const index=cursor++;if(!(index in slots))slots[index]=value;return [slots[index],next=>{slots[index]=next;}];},
  useRef(value){const index=cursor++;return slots[index]??={current:value};},
 };
 const modules={
  react:hooks,'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},'react-native':{View:'View'},zod:{z},
  '../../../../src/lib/tracking-sessions/agreement-draft':draft,'../../../../src/lib/tracking-sessions/continuity-view':continuity,
  '../../../../src/lib/telematics-copy.js':telematics,
  '../localization/provider':{useLanguage:()=>({t:key=>key,locale:'en'})},'../localization/device-date':{formatDeviceDate:value=>value},
  '../hooks/foreground-refresh':{useForegroundRefresh(){}},'./route-stops':{RouteStops:'RouteStops'},'./app-link':{AppLink:'AppLink'},
  './tracking-agreement-fields':{TrackingAgreementFields:'Fields'},
  './ui':{Card:'Card',Title:'Title',Copy:'Copy',Button:'Button',ErrorText:'ErrorText'},...extra,
 };
 const path=new URL('../src/components/'+name+'.tsx',import.meta.url);
 const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,
  module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const exports={};new Function('require','exports',code)(key=>{assert.ok(key in modules,key);return modules[key];},exports);
 function nodes(tree){
  if(Array.isArray(tree))return tree.flatMap(nodes);
  if(!tree?.props)return [];
  return [tree,...nodes(tree.props.children)];
 }
 return ()=>{cursor=0;const tree=nodes(Object.values(exports)[0](props));return (key,index=0)=>tree.filter(row=>row.props.message===key||row.type===key)[index]?.props;};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('connected phone proposals name their source, pending proposals retain the hardware contract',async()=>{
 for(const connected of [true,false]){
  const sent=[];
  const render=component('tracking-agreement-details',{session:{...session,state:connected?'CONNECTED':'PENDING_PROVIDER',
   continuityTerms:connected?phone:{canPropose:true}},disabled:false,onChange:async body=>{sent.push(body);return true;}});
  render()(connected?'Propose phone reporting':'Propose a GPS reporting window').onPress();
  const form=render()('Fields');assert.equal(form.phone,connected);
  form.changeWindow('5');
  render()('Send proposal').onPress();await settle();
  assert.equal(sent.length,0);
  render()('Fields').changeWindow('45');
  render()('Send proposal').onPress();await settle();
  assert.deepEqual(sent,[{action:'PROPOSE_TERMS',sessionId:id,revision:4,continuityTerms:{
   reportingWindowMinutes:45,handlingNote:'',...(connected?{reportingSource:'PHONE'}:{})}}]);
 }
});

test('a missing phone report blocks acceptance while letting the assigned driver decline a stale offer',()=>{
 const sent=[];
 const proposed={revision:2,reportingSource:'PHONE',reportingWindowMinutes:60,agreementText:'Agreed phone terms'};
 const render=component('tracking-agreement-details',{session:{...session,
  continuityTerms:{...phone,canPropose:false,phoneReady:false,canDecline:true,proposed}},disabled:false,onChange:value=>sent.push(value)});
 assert.equal(render()('Agree to these terms').disabled,true);
 assert.equal(render()('Decline these terms').disabled,false);
 render()('Decline these terms').onPress();
 assert.deepEqual(sent,[{action:'DECLINE_TERMS',sessionId:id,revision:4,termsRevision:2}]);
});

test('a first report hint is visible even before the server allows proposals',()=>{
 const render=component('tracking-agreement-details',{session:{...session,
  continuityTerms:{...phone,canPropose:false,phoneReady:false}},disabled:false});
 assert.ok(render()('Phone reporting requires a recent update from the assigned driver’s phone.'));
 assert.equal(render()('Propose phone reporting'),undefined);
});

test('a newly active phone does not authorize a proposal tied to the previous phone',()=>{
 const proposed={revision:2,reportingSource:'PHONE',reportingWindowMinutes:60,agreementText:'Agreed phone terms'};
 const render=component('tracking-agreement-details',{session:{...session,
  continuityTerms:{...phone,canDecline:true,proposed}},disabled:false});
 assert.ok(render()('The driver’s phone changed. Send a new proposal.'));
 assert.equal(render()('Agree to these terms').disabled,true);
 assert.equal(render()('Decline these terms').disabled,false);
});

test('unreported shipment interruptions hide Support details and reserve escalation for the authorized owner',async()=>{
 for(const canReport of [true,false]){
  const sent=[];
  const query={data:{ok:true,data:{...recorded,canReport}},replaceConfirmed(next){this.data=next;}};
  const render=component('tracking-continuity-status',{session},{
   '../hooks/account-query':{useAccountQuery:path=>{assert.equal(path,'/api/tracking/sessions/'+id+'/continuity?v=2');return query;}},
   '../session/provider':{useAccount:()=>({request:async (path,body)=>{sent.push({path,body});return {ok:true,data:{caseId,reportedAt:timestamp}};}})},
  });
  assert.ok(render()('Interruption recorded'));
  assert.deepEqual(render()('Copy').children,['Reporting deadline',' · ',timestamp]);
  assert.equal(render()('Contact Support'),undefined);
  const button=render()('Request review');assert.equal(!!button,canReport);
  assert.equal(!!render()('The shipment owner can request a review.'),!canReport);
  if(canReport){
   button.onPress();button.onPress();await settle();
   assert.deepEqual(sent,[{path:'/api/tracking/sessions/'+id+'/continuity',body:{caseId}}]);
   assert.equal(render()('Request review'),undefined);
   assert.ok(render()('Tracking interruption under review'));
   assert.ok(render()('Contact Support'));
  }else assert.equal(sent.length,0);
 }
});

test('GPS alerts use event time, preserve optional review and never claim recovery from a later fix',()=>{
 const openedAt='2026-12-31T14:06:00Z',recoveredAt='2026-12-31T14:07:00Z';
 const alarms={powerCut:'GPS power disconnected',tampering:'GPS tamper alert',powerOff:'GPS power off',
  gpsAntennaCut:'GPS antenna alert',removing:'GPS removal alert'};
 for(const [deviceAlert,heading] of Object.entries(alarms)){
  const alarm={...recorded,deviceAlert,openedAt,recoveredAt};
  const render=component('tracking-continuity-status',{session},{
   '../hooks/account-query':{useAccountQuery:()=>({data:{ok:true,data:alarm}})},
   '../session/provider':{useAccount:()=>({})},
  });
  assert.equal(render()('Title').children,heading);
  assert.deepEqual(render()('Copy').children,['Reported',' · ',openedAt]);
  assert.deepEqual(render()('Copy',1).children,['GPS update received',' · ',recoveredAt]);
  assert.ok(render()('Request review'));
  assert.equal(render()('Contact Support'),undefined);
  assert.equal(render()('Device alert under review'),undefined);
  alarm.reportedAt=recoveredAt;alarm.canReport=false;
  assert.ok(render()('Device alert under review'));
  assert.equal(render()('Request review'),undefined);
  assert.ok(render()('Contact Support'));
 }
});

test('an expired phone permission never uses the vehicle GPS report as evidence',()=>{
 const value={...session,continuityTerms:{...phone,accepted:{reportingSource:'PHONE'},phoneReportingActive:false,lastPhoneReportAt:timestamp},
  tracking:{trackingMode:'LOCATION_AND_STATUS',status:'IN_TRANSIT',location:{source:'GPS',updatedAt:timestamp}}};
 const render=component('tracking-continuity-status',{session:value,compact:true},{
  '../hooks/account-query':{useAccountQuery:()=>({data:{ok:true,data:null}})},'../session/provider':{useAccount:()=>({})},
 });
 assert.ok(render()('Phone reporting paused'));
 assert.equal(continuity.activeGpsReporting(value).lastReport,null);
});
