import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {ApiError} from '../src/api/response.ts';
import {MAX_UPCOMING_ROUTES,ROUTE_LIMIT_MESSAGE,tripPlanPath,startTripCommand,validSpaceEstimate,plannedTripScheduleError} from '../../../src/lib/trip-plan.ts';
import {capacityJourneyInput} from '../../../src/lib/capacity-journey.js';
import {plannedSpaceSummary} from '../../../src/lib/capacity-space-estimate.js';
import {CAPACITY_LOAD_CHOICES} from '../../../src/lib/capacity-load-preferences.js';

const points=[{place_ref:'place-one',label:'Holeta',lat:9.1,lng:38.5},{place_ref:'place-two',label:'Sebeta',lat:8.92,lng:38.62}];
const plan={assignment:'driver-one',revision:4,primary:points,legs:[{route_id:'future-one',route_points:points,reserved:25,starts:null,ends:null,inquiries:true}]};
function fixture(){
 const slots=[],effects=[],requests=[];
 let cursor=0,handler=async()=>plan,saved=0;
 const slot=value=>{const index=cursor++;if(!(index in slots))slots[index]=value;return index;};
 const element=(type,props,...children)=>({type,props:{...props,children},children:children.flat(Infinity)});
 const host={
  exports:{},React:{createElement:element,Fragment:'Fragment'},
  useState:initial=>{const index=slot(typeof initial==='function'?initial():initial);return[slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},
  useRef:initial=>slots[slot({current:initial})],useEffectEvent:callback=>callback,
  useEffect:callback=>{const index=slot(false);if(!slots[index]){slots[index]=true;effects.push(callback);}},
  useTripTimeReached:()=>false,useLanguage:()=>({locale:'en',t:(text,args={})=>text.replace(/\{(\w+)\}/g,(_,key)=>String(args[key]))}),
  useAccount:()=>({request:async(path,command)=>{requests.push({path,command});return handler(command);}}),
  ApiError,MAX_UPCOMING_ROUTES,ROUTE_LIMIT_MESSAGE,tripPlanPath,startTripCommand,validSpaceEstimate,plannedTripScheduleError,capacityJourneyInput,
  plannedSpaceSummary,CAPACITY_LOAD_CHOICES,routeReportTime:value=>value||'',capacityTripSummary:()=>({when:'Future journey'}),emptyPlace:()=>({placeRef:'',label:'',coordinate:null}),StyleSheet:{create:value=>value},palette:{},
  ...Object.fromEntries(['AppIcon','RouteStops','Cities','JourneyTimeFields','Switch','Button','Copy','ErrorText','Field','LoadingSpinner','LoadingSkeleton','Text','Title','View'].map(name=>[name,name]))
 };
 const source=ts.createSourceFile('trip-plan.tsx',readFileSync(new URL('../src/components/trip-plan.tsx',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const stripped=ts.factory.updateSourceFile(source,source.statements.filter(node=>!ts.isImportDeclaration(node)));
 const code=ts.transpileModule(ts.createPrinter().printFile(stripped),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
 new Function(...Object.keys(host),code)(...Object.values(host));
 const render=()=>{cursor=0;return host.exports.TripPlanEditor({vehicle:'vehicle-one',open:true,onOpenChange(){},onStart(){saved++;}});};
 const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...(value.children||[]).flatMap(nodes)];
 const find=(type,message)=>nodes(render()).find(node=>node.type===type&&(!message||(node.props.message??node.props.label)===message));
 async function load(){render();for(const effect of effects.splice(0))effect();await new Promise(resolve=>setTimeout(resolve,10));}
 return{render,nodes,find,load,requests,handler:value=>{handler=value;},saved:()=>saved};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

for(const status of [401,403,404,409,410])test(`planned-route recovery removes stale private route and editor after ${status}`,async()=>{
 const f=fixture();await f.load();
 f.find('Button','Edit').props.onPress();f.find('Field','Estimated space taken (%)').props.onChangeText('60');
 f.handler(async command=>{if(command)throw new ApiError(503,'UPSTREAM_UNAVAILABLE','Try again.');throw new ApiError(status,'FORBIDDEN','Route access ended.');});
 f.find('Button','Save planned route').props.onPress();await settle();
 assert.equal(f.find('Button','Save planned route').props.disabled,true);
 f.find('Button','Refresh').props.onPress();await settle();
 assert.equal(f.find('Cities'),undefined);
 assert.equal(f.find('Button','Save planned route'),undefined);
 assert.equal(f.find('Button','Start planned route'),undefined);
 assert.equal(f.requests.filter(row=>row.command).length,1);
 assert.equal(f.saved(),0);
 f.handler(async()=>({...plan,revision:0,legs:[]}));
 f.find('Button','Refresh').props.onPress();await settle();
 assert.ok(f.find('Button','Add planned route'));
 assert.equal(f.find('Button','Start planned route'),undefined);
 f.find('Button','Add planned route').props.onPress();
 assert.equal(f.find('Field','Estimated space taken (%)').props.value,'');
});

for(const status of [408,409])test(`planned-route ${status} requires readback before another write`,async()=>{
 const f=fixture();await f.load();f.find('Button','Edit').props.onPress();
 f.handler(async command=>{if(command)throw new ApiError(status,'UNAVAILABLE',status===409?'The vehicle or trip plan changed. Refresh and try again.':'Request timed out.');throw new ApiError(503,'UNAVAILABLE','Read unavailable.');});
 f.find('Button','Save planned route').props.onPress();await settle();
 assert.equal(f.find('Button','Save planned route').props.disabled,true);
 f.find('Button','Save planned route').props.onPress();await settle();
 assert.equal(f.requests.filter(row=>row.command).length,1);
 f.find('Button','Refresh').props.onPress();await settle();
 assert.equal(f.find('Button','Save planned route').props.disabled,true);
 f.handler(async()=>({...plan,revision:5,legs:[{...plan.legs[0],reserved:60}]}));
 f.find('Button','Refresh').props.onPress();await settle();
 assert.equal(f.find('Cities'),undefined);
 assert.ok(f.find('Button','Edit'));
 assert.equal(f.requests.filter(row=>row.command).length,1);
});

for(const status of [400,409])test(`known planned-route validation ${status} preserves the same editable draft`,async()=>{
 const f=fixture();await f.load();f.find('Button','Edit').props.onPress();
 f.find('Field','Estimated space taken (%)').props.onChangeText('60');
 f.handler(async()=>{throw new ApiError(status,'INVALID_PLAN',status===409?'Set the planned departure at or after the current route’s expected arrival.':'Check the selected cities.');});
 f.find('Button','Save planned route').props.onPress();await settle();
 assert.equal(f.find('Field','Estimated space taken (%)').props.value,'60');
 assert.equal(f.find('Button','Save planned route').props.disabled,false);
 assert.equal(f.requests.filter(row=>row.command).length,1);
});

test('starting an empty planned route uses the same shipment preference values as current capacity',async()=>{
 const f=fixture();await f.load();f.find('Button','Start planned route').props.onPress();f.find('Field','Space available now (%)').props.onChangeText('100');
 for(const [,label]of CAPACITY_LOAD_CHOICES)assert.ok(f.find('Button',label),label);
 assert.equal(f.find('Button','Confirm and start route').props.disabled,true);
 f.find('Button','Partial or full vehicle shipments').props.onPress();assert.equal(f.find('Button','Confirm and start route').props.disabled,false);
 f.find('Button','Confirm and start route').props.onPress();await settle();
 const writes=f.requests.filter(row=>row.command);assert.equal(writes.length,1);assert.deepEqual(writes[0].command,{action:'START',assignment:plan.assignment,revision:plan.revision,current_id:null,route_id:'future-one',available_percent:100,accepted_loads:'BOTH'});
});

test('removing the only planned route requires confirmation and leaves the current trip alone',async()=>{
 const f=fixture();
 await f.load();
 assert.equal(f.find('Button','Add planned route'),undefined);
 f.find('Button','Edit').props.onPress();
 f.find('Button','Remove').props.onPress();
 assert.equal(f.requests.filter(row=>row.command).length,0);
 f.handler(async()=>({...plan,legs:[]}));
 f.find('Button','Confirm removal').props.onPress();
 await settle();
 assert.deepEqual(f.requests.filter(row=>row.command).map(row=>row.command),[
   {assignment:plan.assignment,revision:plan.revision,legs:[]},
 ]);
 assert.ok(f.find('Button','Add planned route'));
 assert.equal(f.find('Button','Start planned route'),undefined);
});
