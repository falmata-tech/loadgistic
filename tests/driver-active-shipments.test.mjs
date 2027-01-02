import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {dispatchOperationLabels} from '../src/lib/business-workspaces/dispatch-groups.ts';
import * as calendar from '../src/lib/date-calendar.js';
import * as demo from '../src/lib/demo-tracking-identity.js';
import * as contract from '../src/lib/driver-tracking-summary.ts';
import {statusLabel} from '../src/lib/domain.js';

const scope={actorId:randomUUID(),vehicleId:randomUUID()};
const work={id:randomUUID(),code:'LGX-417',status:'TO_PICKUP',origin:'Addis Ababa',destination:'Adama',
 pickupDate:'2027-01-05',deliveryDate:'2027-01-07',updatedAt:'2026-12-30T12:00:00Z'};
const snapshot=items=>({...scope,page:1,pageCount:1,activeCount:items.length,items});
const code=ts.transpileModule(readFileSync('src/components/driver-active-shipments.tsx','utf8'),{
 compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props.children)];

// Run the actual effect and chooser with a browser-request port. Re-render
// explicitly after a request or a user action, with no real timers or sessions.
function driver(){
 const state=[],events=new EventTarget(),result={},calls=[];
 let cursor=0,reply,cleanup,previousDeps,rendered;
 const node=(type,props)=>({type,props});
 const ports={
  react:{default:{
   useState(initial){
    const index=cursor++;
    if(!(index in state))state[index]=initial;
    return [state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];
   },
   useEffect(effect,deps){
    if(!previousDeps||deps.some((value,index)=>!Object.is(value,previousDeps[index]))){
     cleanup?.();cleanup=effect();previousDeps=deps;
    }
   }
  }},
  'next/link':{default:'Link'},'react/jsx-runtime':{jsx:node,jsxs:node},'lucide-react':{},
  '@/lib/browser-request':{browserRequest:async (url,init)=>{calls.push({url,init});return reply;}},
  '@/lib/business-workspaces/dispatch-groups':{dispatchOperationLabels},
  '@/lib/driver-tracking-summary':{...contract,driverSchedule:item=>contract.driverSchedule(item,new Date('2027-01-04T10:00:00.000Z'))},'@/lib/tracking-refresh-policy.js':{},
  '@/lib/date-calendar.js':calendar,'@/lib/demo-tracking-identity.js':demo,
  '@/lib/ui':{displayStatus:statusLabel},'./localization':{Text:'Text',useTranslation:()=>({t:key=>key,locale:'en'})},
  './loading-state':{SurfaceSkeleton:'Skeleton'},'./route-stops':{RouteStops:'RouteStops'},
  './demo-tracking-label':{DemoTrackingLabel:'Example'},'./status-pill':{StatusPill:'StatusPill'},
  './tracking-detail-dialog':{TrackingDetailDialog:'Dialog'},'./driver-active-shipments.module.css':{default:{}}
 };
 new Function('require','exports','document','window','setTimeout','clearTimeout',code)(
  name=>{assert.ok(name in ports,name);return ports[name];},result,events,events,()=>1,()=>{});
 const render=()=>{cursor=0;rendered=nodes(result.DriverActiveShipments(scope));};
 return {
  calls,render,all:type=>rendered.filter(node=>node.type===type).map(node=>node.props),
  async load(data,status=200){
   reply={data,response:{ok:status===200,status}};
   if(!calls.length)render();else events.dispatchEvent(new Event('online'));
   await Promise.resolve();render();
  },
  hide(){events.visibilityState='hidden';events.dispatchEvent(new Event('visibilitychange'));render();}
 };
}

test('one assigned shipment opens its own authorized route without a capacity signal or GPS report',async()=>{
 const home=driver();
 await home.load(snapshot([work]));
 assert.equal(home.calls[0].url,'/api/provider-shipments/active?page=1&brief=2');
 assert.equal(home.calls[0].init.cache,'no-store');
 const [link]=home.all('Link');
 assert.equal(link.href,'/app/provider-shipments/'+work.id+'?from=driver-home');
 assert.equal(link.prefetch,false);
 assert.match(link['aria-label'],/Going to pickup · Addis Ababa · Adama · Expected pickup · Tuesday, January 5/);
 assert.deepEqual(home.all('RouteStops')[0].labels,['Addis Ababa','Adama']);
 home.hide();
 assert.equal(home.all('Link').length,0);
});

test('the chooser retains independent routes and dates, omits absent dates and drops stale work on revocation',async()=>{
 const home=driver();
 const inTransit={...work,id:demo.DEMO_TRACKING_LIVE_SHIPMENT_ID,status:'IN_TRANSIT',origin:'Mojo',destination:'Awash'};
 const noDelivery={...work,id:randomUUID(),status:'ISSUE',pickupDate:null,deliveryDate:null};
 await home.load(snapshot([work,inTransit,noDelivery]));
 assert.equal(home.all('Link').length,0);
 home.all('button')[0].onClick();home.render();
 assert.deepEqual(home.all('RouteStops').map(row=>row.labels),[['Addis Ababa','Adama'],['Mojo','Awash'],['Addis Ababa','Adama']]);
 assert.deepEqual(home.all('time').map(row=>row.dateTime),['2027-01-05','2027-01-07']);
 assert.equal(home.all('Example').length,1);
 assert.equal(home.all('Link').length,3);
 await home.load(null,403);
 assert.equal(home.all('Link').length+home.all('button').length+home.all('Dialog').length,0);
});

test('a failure offers a retry while a valid empty result and pending requests never masquerade as assigned work',async()=>{
 const home=driver();
 await home.load(snapshot([work]));
 await home.load(null,503);
 assert.equal(home.all('Link').length,0);
 assert.equal(home.all('Text')[0].message,'Refresh shipments');
 await home.load(snapshot([]));
 assert.equal(home.all('Link').length+home.all('button').length,0);
 await home.load(snapshot([{...work,status:'PENDING_PROVIDER'}]));
 assert.equal(home.all('Link').length,0);
});

test('a job keeps the agreed shipment type and the relevant stop window without changing its stage',async()=>{
 const pickupWindow={start:'07:30',end:'08:30'},deliveryWindow={start:'12:30',end:'13:30'};
 const shared={...work,dispatchOperation:'SHARED',pickupWindow,deliveryWindow};
 const onward={...shared,id:randomUUID(),status:'IN_TRANSIT',dispatchOperation:'TERMINAL'};
 const home=driver();
 await home.load(snapshot([shared,onward]));
 home.all('button')[0].onClick();home.render();
 const [first,next]=home.all('Link').map(link=>JSON.stringify(link));
 assert.match(first,/Shared truckload/);assert.match(first,/7:30 AM – 8:30 AM EAT/);assert.doesNotMatch(first,/12:30 PM/);
 assert.match(next,/Terminal transfer/);assert.match(next,/12:30 PM – 1:30 PM EAT/);assert.doesNotMatch(next,/7:30 AM/);
 const before=new Date('2027-01-05T20:59:59Z'),midnight=new Date('2027-01-05T21:00:00Z');
 assert.deepEqual(contract.expectedDriverStop({...shared,status:'LOADING'},before),{label:'Expected pickup',date:work.pickupDate,window:pickupWindow});
 assert.equal(contract.expectedDriverStop(shared,midnight).label,'Pickup date passed');
 assert.equal(contract.expectedDriverStop(onward,new Date('2027-01-07T21:00:00Z')).label,'Delivery date passed');
 assert.equal(contract.expectedDriverStop({...onward,deliveryDate:null},before),null);
 const incident={...shared,status:'ISSUE'};
 assert.equal(contract.expectedDriverStop(incident,before),null);
 assert.deepEqual(contract.driverSchedule(incident,before),[
  {label:'Pickup',date:shared.pickupDate,window:pickupWindow},
  {label:'Delivery',date:shared.deliveryDate,window:deliveryWindow}
 ]);
 const undated={...shared,id:randomUUID(),pickupDate:null};
 assert.deepEqual(contract.driverSchedule(undated,before),[{label:'Expected pickup',date:null,window:pickupWindow}]);
 await home.load(snapshot([incident,undated]));
 const [blocked,prior]=home.all('Link').map(link=>JSON.stringify(link));
 assert.match(blocked,/7:30 AM/);assert.match(blocked,/12:30 PM/);
 assert.doesNotMatch(blocked,/Expected delivery/);
 assert.match(prior,/Date not set/);assert.match(prior,/7:30 AM/);assert.doesNotMatch(prior,/12:30 PM/);
 await home.load(snapshot([{...incident,pickupDate:incident.deliveryDate},undated]));
 assert.match(JSON.stringify(home.all('Link')[0]),/Pickup and delivery/);
 assert.equal(home.all('time').length,1);
 assert.equal(shared.status,'TO_PICKUP');
 for(const untrusted of [{start:'10:00',end:'09:00'},{start:'24:00',end:'25:00'},{...pickupWindow,contact:'hidden'}]){
  assert.throws(()=>contract.parseDriverTrackingSummary(snapshot([{...shared,pickupWindow:untrusted}]),scope),/INVALID_DRIVER_TRACKING_SUMMARY/);
 }
});
