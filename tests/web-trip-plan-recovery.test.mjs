import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import ts from'typescript';import*as trip from'../src/lib/trip-plan.ts';
import {plannedSpaceSummary} from '../src/lib/capacity-space-estimate.js';
import {capacityTripSummary} from '../src/lib/capacity-trip-summary.js';
import {CAPACITY_LOAD_CHOICES} from '../src/lib/capacity-load-preferences.js';
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const labelled=(tree,type,message)=>nodes(tree).find(node=>node.type===type&&nodes(node).some(child=>child.type==='Text'&&child.props.message===message));
const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
const saved={assignment:'assignment',revision:4,current_id:'current',primary:[],legs:[{route_id:'future',reserved:30,inquiries:true,starts:null,ends:null,route_points:[{place_ref:'A',label:'Private A',lat:9,lng:38},{place_ref:'B',label:'Private B',lat:10,lng:39}]}]};
function harness(replayEffects=false){
 let slots=[],cursor=0,queued=[];const calls=[],refreshes=[],router={refresh(){refreshes.push(true);}},port={reply:async()=>({response:{ok:true,status:200},data:saved})};
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>slots[i]=typeof value==='function'?value(slots[i]):value];},useRef:initial=>{const i=cursor++;return slots[i]||(slots[i]={current:initial});},useCallback:(fn,deps)=>{const i=cursor++,old=slots[i];if(!old||deps.some((value,n)=>!Object.is(value,old.deps[n])))slots[i]={deps,fn};return slots[i].fn;},useEffect:(fn,deps)=>{const i=cursor++,old=slots[i];if(!old||deps.some((value,n)=>!Object.is(value,old[n]))){slots[i]=deps;queued.push(fn);}},useLayoutEffect(){}};
 const path='src/components/trip-plan.tsx',parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 const ports={SurfaceSkeleton:"SurfaceSkeleton",React,...trip,plannedSpaceSummary,capacityTripSummary,CAPACITY_LOAD_CHOICES,Text:'Text',DateTimePicker:'DateTimePicker',EthiopiaPlaceInput:'EthiopiaPlaceInput',RouteStops:'RouteStops',CalendarDays:'CalendarDays',MapPin:'MapPin',Route:'Route',useRouter:()=>router,useTranslation:()=>({t:value=>value}),useTripTimeReached:()=>false,routeReportTime:value=>value,capacityJourneyInput:value=>value||'',browserRequest:async(...args)=>{calls.push(args);return port.reply(...args);}};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 return{calls,refreshes,port,render(){
  cursor=0;
  const tree=exports.TripPlanEditor({vehicle:'vehicle',embedded:true,onStart(){}});
  for(const effect of queued.splice(0)){
   const cleanup=effect();
   if(replayEffects){cleanup?.();effect();}
  }
  return tree;
 }};
}

test('replayed editor effects share one request and one authorized planned route',async()=>{
 const h=harness(true);
 h.render();
 assert.equal(h.calls.length,1);
 await settle();
 const tree=h.render();
 assert.ok(labelled(tree,'button','Start planned route'));
 assert.equal(labelled(tree,'button','Add planned route'),undefined);
});
for(const status of[401,403,404,409,410])test(`web planned route ${status} clears retained edit/start and private route details`,async()=>{
 for(const mode of['edit','start']){
  const h=harness();h.render();await settle();let tree=h.render();labelled(tree,'button',mode==='edit'?'Edit':'Start planned route').props.onClick();tree=h.render();assert.ok(nodes(tree).some(node=>node.type==='fieldset'));
  if(mode==='start'){const number=nodes(tree).find(node=>node.type==='input');number.props.onChange({target:{value:'40'}});tree=h.render();}
  const action=labelled(tree,'button',mode==='edit'?'Save planned route':'Confirm and start route');
  h.port.reply=async(_url,options)=>options?.method?Promise.reject(Error('lost response')):{response:{ok:false,status},data:{}};
  await action.props.onClick();await settle();tree=h.render();await labelled(tree,'button','Refresh').props.onClick();await settle();tree=h.render();
  assert.equal(nodes(tree).some(node=>node.type==='RouteStops'),false);assert.equal(nodes(tree).some(node=>node.type==='fieldset'),false);assert.equal(labelled(tree,'button','Edit'),undefined);assert.equal(labelled(tree,'button','Start planned route'),undefined);assert.equal(h.refreshes.length,1);assert.equal(h.calls.filter(([,options])=>options?.method==='POST').length,1);
 }
});

test('a temporary trip-plan read failure retains the scoped draft and a later successful empty read clears it',async()=>{
 const h=harness();h.render();await settle();let tree=h.render();labelled(tree,'button','Edit').props.onClick();tree=h.render();
 h.port.reply=async()=>{throw Error('lost response');};await labelled(tree,'button','Save planned route').props.onClick();await settle();tree=h.render();
 h.port.reply=async()=>({response:{ok:false,status:503},data:{}});await labelled(tree,'button','Refresh').props.onClick();await settle();tree=h.render();assert.ok(nodes(tree).some(node=>node.type==='fieldset'));assert.ok(nodes(tree).some(node=>node.type==='EthiopiaPlaceInput'&&node.props.defaultValue==='Private A'));assert.equal(h.refreshes.length,0);
 h.port.reply=async()=>({response:{ok:true,status:200},data:{...saved,legs:[]}});await labelled(tree,'button','Refresh').props.onClick();await settle();tree=h.render();assert.equal(nodes(tree).some(node=>node.type==='fieldset'),false);assert.ok(labelled(tree,'button','Add planned route'));assert.equal(h.calls.filter(([,options])=>options?.method==='POST').length,1,'read retries never repeat the write');
});

for(const status of[408,503,504])test(`web planned route unknown ${status} holds another write until authorized readback`,async()=>{
 const h=harness();h.render();await settle();let tree=h.render();labelled(tree,'button','Edit').props.onClick();tree=h.render();
 h.port.reply=async()=>({response:{ok:false,status},data:{}});await labelled(tree,'button','Save planned route').props.onClick();await settle();tree=h.render();
 const save=labelled(tree,'button','Save planned route');assert.equal(save.props.disabled,true);await save.props.onClick();await settle();assert.equal(h.calls.filter(([,options])=>options?.method==='POST').length,1);assert.ok(labelled(tree,'button','Refresh'));
 h.port.reply=async()=>({response:{ok:true,status:200},data:saved});await labelled(tree,'button','Refresh').props.onClick();await settle();tree=h.render();assert.ok(labelled(tree,'button','Edit'));assert.equal(h.calls.filter(([,options])=>options?.method==='POST').length,1);
});

for(const status of[401,403,404,410])test(`web planned route write denial ${status} removes its retained draft`,async()=>{
 const h=harness();h.render();await settle();let tree=h.render();labelled(tree,'button','Edit').props.onClick();tree=h.render();h.port.reply=async()=>({response:{ok:false,status},data:{}});await labelled(tree,'button','Save planned route').props.onClick();await settle();tree=h.render();assert.equal(nodes(tree).some(node=>node.type==='fieldset'||node.type==='RouteStops'),false);assert.equal(h.refreshes.length,1);
});

test('starting a fully empty route requires an explicit shared shipment preference and preserves its command value',async()=>{
 const h=harness();h.render();await settle();let tree=h.render();labelled(tree,'button','Start planned route').props.onClick();tree=h.render();
 nodes(tree).find(node=>node.type==='input'&&node.props.type==='number').props.onChange({target:{value:'100'}});tree=h.render();
 assert.equal(labelled(tree,'button','Confirm and start route').props.disabled,true);
 const choices=nodes(tree).filter(node=>node.type==='input'&&node.props.type==='radio');assert.deepEqual(choices.map(node=>node.props.value),['FTL','PTL','BOTH']);
 choices.find(node=>node.props.value==='BOTH').props.onChange();tree=h.render();assert.equal(labelled(tree,'button','Confirm and start route').props.disabled,false);
 await labelled(tree,'button','Confirm and start route').props.onClick();await settle();
 const writes=h.calls.filter(([,options])=>options?.method==='POST');assert.equal(writes.length,1);assert.deepEqual(JSON.parse(writes[0][1].body),{action:'START',assignment:saved.assignment,revision:saved.revision,current_id:saved.current_id,route_id:'future',available_percent:100,accepted_loads:'BOTH'});
});

test('one planned route can be removed after confirmation, without changing the current assignment',async()=>{
 const h=harness();
 h.render();
 await settle();
 let tree=h.render();
 assert.equal(labelled(tree,'button','Add planned route'),undefined);
 labelled(tree,'button','Edit').props.onClick();
 labelled(h.render(),'button','Remove').props.onClick();
 assert.equal(h.calls.length,1);
 h.port.reply=async()=>({response:{ok:true,status:200},data:{...saved,legs:[]}});
 await labelled(h.render(),'button','Confirm removal').props.onClick();
 await settle();
 const submitted=JSON.parse(h.calls.at(-1)[1].body);
 assert.deepEqual(submitted,{assignment:saved.assignment,revision:saved.revision,legs:[]});
 tree=h.render();
 assert.ok(labelled(tree,'button','Add planned route'));
 assert.equal(labelled(tree,'button','Start planned route'),undefined);
});
