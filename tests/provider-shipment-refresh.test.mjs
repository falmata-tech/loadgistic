import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as alerts from '../src/lib/handover-alerts.js';
const actor='10000000-0000-4000-8000-000000000001',shipment='20000000-0000-4000-8000-000000000002',other='30000000-0000-4000-8000-000000000003';
const approval={id:shipment,approvalKind:'OWNER',approvedAt:'2026-12-06T19:00:00Z',unread:true};
function runtime(){
 const states=[],refs=[],effects=[],listeners=new Map();let si=0,ri=0,ei=0,refreshes=0,throws=false,dialog=false,checkpoint=false,editing=false,staged=false,busy=false,field={value:'',defaultValue:''},observer,transitionPending=false;
 const events=(where)=>({addEventListener(name,fn){listeners.set(where+name,fn);},removeEventListener(name,fn){if(listeners.get(where+name)===fn)listeners.delete(where+name);}});
 const root={contains:target=>target===root,querySelector:selector=>selector==='[aria-busy="true"], [data-tracking-write-pending]'?busy?{}:null:checkpoint||editing||staged||busy?{}:null,querySelectorAll:selector=>selector==='textarea'?[field]:[]};
 const document={...events('d'),visibilityState:'visible',body:{},querySelector:()=>dialog?{}:null};
 const window={...events('w')};
 const refresh=()=>{refreshes++;if(throws)throw Error('RSC unavailable');};const router={refresh};
 const start=fn=>{transitionPending=true;fn();};
 const react={useRef(value){return refs[ri++]??={current:value};},useState(value){const i=si++;if(!(i in states))states[i]=value;return[states[i],value=>states[i]=value];},useTransition(){return[transitionPending,start];},useEffect(fn,deps){const i=ei++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps,fn};}}};
 const code=ts.transpileModule(readFileSync('src/components/provider-shipment-refresh.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const node=(type,props)=>({type,props:props||{}}),ports={react:{__esModule:true,default:react},'react/jsx-runtime':{jsx:node,jsxs:node},'next/navigation':{useRouter:()=>router},'lucide-react':{RefreshCw:'RefreshCw'},'./localization':{Text:'Text'},'@/lib/handover-alerts.js':alerts},exports={};
 const Observer=class{constructor(fn){observer=fn;}observe(){}disconnect(){observer=null;}};
 new Function('require','exports','document','window','MutationObserver',code)(key=>{assert.ok(key in ports,key);return ports[key];},exports,document,window,Observer);
 const render=(a=actor,s=shipment)=>{si=ri=ei=0;const tree=exports.ProviderShipmentRefresh({actorId:a,shipmentId:s});tree.props.ref.current={closest:()=>root};for(const effect of effects)if(effect.fn){const fn=effect.fn;delete effect.fn;effect.cleanup=fn();}return tree;};
 return{render,document,root,refreshes:()=>refreshes,emit:(value)=>listeners.get('w'+alerts.SHIPMENT_APPROVAL_REFRESH_EVENT)?.({detail:value}),focus:()=>listeners.get('wfocus')?.(),visible:()=>listeners.get('dvisibilitychange')?.(),mutate:()=>observer?.(),submit:()=>{busy=true;},block(options){({dialog=dialog,checkpoint=checkpoint,editing=editing,staged=staged,busy=busy}=options);},draft(value){field.value=value;},fail(value){throws=value;},settle(){render();transitionPending=false;render();},close(){for(const effect of effects)effect.cleanup?.();}};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,5));
test('approval publisher invalidates initial and later exact shipment facts once, never capacity or directory hints',()=>{
 const emitted=[],publish=alerts.createShipmentApprovalPublisher(actor,value=>emitted.push(value));
 const snapshot={unreadCount:1,items:[approval,{...approval,id:other,approvalKind:'CAPACITY'}]};publish(snapshot);publish(snapshot);
 assert.deepEqual(emitted,[{actorId:actor,shipmentId:shipment,approvedAt:approval.approvedAt}]);
 assert.equal(alerts.shipmentApprovalRefreshMatches(emitted[0],actor,shipment),true);
 for(const value of [{...emitted[0],actorId:other},{...emitted[0],shipmentId:other},{...emitted[0],approvedAt:'invalid'},{...emitted[0],permission:true}])assert.equal(alerts.shipmentApprovalRefreshMatches(value,actor,shipment),false);
});
test('provider record refreshes only its exact actor/shipment, keeps terminal focus refresh and manual recovery',()=>{
 const app=runtime();try{let button=app.render();app.emit({actorId:other,shipmentId:shipment,approvedAt:approval.approvedAt});assert.equal(app.refreshes(),0);app.emit({actorId:actor,shipmentId:shipment,approvedAt:approval.approvedAt});assert.equal(app.refreshes(),1);app.settle();app.focus();assert.equal(app.refreshes(),2);app.settle();button=app.render();button.props.onClick();assert.equal(app.refreshes(),3);}finally{app.close();}
});
for(const reason of ['dialog','checkpoint','editing','staged','busy'])test('automatic approval refresh defers '+reason+' and resumes only when safe',async()=>{
 const app=runtime();try{app.render();app.block({[reason]:true});app.emit({actorId:actor,shipmentId:shipment,approvedAt:approval.approvedAt});assert.equal(app.refreshes(),0);assert.match(app.render().props.className,/button small/);app.block({[reason]:false});app.mutate();await tick();assert.equal(app.refreshes(),1);}finally{app.close();}
});
test('draft, hidden tab and actual submit do not lose work or replay mutations; scope changes cancel queued work',async()=>{
 const app=runtime();try{app.render();app.draft('Unsent appeal');app.focus();assert.equal(app.refreshes(),0);app.draft('');app.mutate();await tick();assert.equal(app.refreshes(),1);app.settle();app.document.visibilityState='hidden';app.focus();assert.equal(app.refreshes(),1);app.document.visibilityState='visible';app.visible();assert.equal(app.refreshes(),2);app.settle();app.block({dialog:true});app.focus();app.render(other,other);app.block({dialog:false});app.mutate();await tick();assert.equal(app.refreshes(),2);app.submit();app.focus();app.render(other,other).props.onClick();assert.equal(app.refreshes(),2);}finally{app.close();}
});
test('failed refresh stays recoverable and does not invoke any mutation or retired endpoint',()=>{
 const app=runtime();try{app.render();app.fail(true);app.focus();assert.equal(app.refreshes(),1);app.fail(false);app.render().props.onClick();assert.equal(app.refreshes(),2);}finally{app.close();}
 const page=readFileSync('src/app/app/provider-shipments/[id]/page.tsx','utf8');assert.match(page,/<ProviderShipmentRefresh actorId=\{user.id\} shipmentId=\{shipment.id\}/);
 const controls=readFileSync('src/components/provider-tracking-controls.tsx','utf8');assert.ok(controls.includes('data-tracking-write-checkpoint={needsProofReadback||undefined}'));assert.ok(controls.includes('data-tracking-proof-staged'));
 const client=readFileSync('src/components/provider-shipment-refresh.tsx','utf8');assert.equal(/fetch\(|\/api\/tracking\/|setInterval/.test(client),false);
});
