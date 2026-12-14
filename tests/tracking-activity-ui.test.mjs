import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {trackingOpenVisit} from '../src/lib/tracking-sessions/open-visit.js';
import {trackingActivityViewSchema} from '../src/lib/tracking-sessions/contracts.ts';
const id='16000000-0000-4000-8000-000000000001',other='16000000-0000-4000-8000-000000000002';
const event={id:other,kind:'GUEST_OPENED',occurredAt:'2026-12-06T16:42:00Z',linkId:id};
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
function harness(component='useTrackingOpen'){
 let cursor=0,props=[{sessionId:id},true],queue=[];const slots=[],effects=[],calls=[],listeners=new Map(),port={request:async()=>({response:{ok:true,status:200},data:{ok:true,data:{events:[event],nextCursor:null}}})};
 const document={visibilityState:'visible',addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type);}};
 const window={addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type);}};
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),useRef:value=>{const i=cursor++;return slots[i]||(slots[i]={current:value});},useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],value=>slots[i]=typeof value==='function'?value(slots[i]):value];},useEffect:(fn,deps)=>{const i=cursor++,old=slots[i];if(!old||deps.some((value,j)=>!Object.is(value,old.deps[j]))){slots[i]={deps};effects[i]=fn;queue.push(()=>{old?.cleanup?.();slots[i].cleanup=fn();});}}};
 const path='src/components/tracking-activity.tsx',parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,exports={};
 const ports={SurfaceSkeleton:"SurfaceSkeleton",React,trackingOpenVisit,trackingActivityViewSchema,document,window,Clock3:'Clock3',Eye:'Eye',Link2:'Link2',RefreshCw:'RefreshCw',Text:'Text',DisplayDate:'DisplayDate',TrackingDetailDialog:'Dialog',styles:{},browserRequest:async(path,options)=>{calls.push({path,options});return port.request(path,options);}};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 return {calls,port,render(next=props){props=next;cursor=0;const tree=component==='useTrackingOpen'?exports[component](...props):exports[component](props);queue.splice(0).forEach(fn=>fn());return tree;},strictReplay(){for(const [i,fn]of effects.entries())if(fn){slots[i]?.cleanup?.();slots[i].cleanup=fn();}},visibility(value){document.visibilityState=value;listeners.get('visibilitychange')?.();},unmount(){for(const slot of slots)slot?.cleanup?.();}};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,check=()=>true)=>nodes(tree).find(node=>node.type===type&&check(node));
const button=(tree,message)=>find(tree,'button',node=>nodes(node).some(child=>child.type==='Text'&&child.props.message===message));
test('one visit ID survives refresh, retries and Strict Mode; a visible revisit creates another',async()=>{
 const h=harness();h.render();await settle();assert.equal(h.calls.length,1);const first=JSON.parse(h.calls[0].options.body);assert.equal(first.action,'OPEN');
 h.render();h.strictReplay();await settle();assert.equal(h.calls.length,1);
 h.visibility('hidden');h.visibility('visible');await settle();assert.equal(h.calls.length,2);assert.notEqual(JSON.parse(h.calls[1].options.body).openId,first.openId);h.unmount();
});
test('failed recording can retry the same opening without duplicating an uncertain committed write',async()=>{
 const h=harness();h.port.request=async()=>{throw Error('timeout');};h.render();await settle();let result=h.render();assert.equal(result.failed,true);const first=JSON.parse(h.calls[0].options.body);
 h.port.request=async()=>({response:{ok:true},data:{ok:true,data:{recorded:true}}});result.retry();await settle();result=h.render();assert.equal(result.failed,false);assert.deepEqual(JSON.parse(h.calls[1].options.body),first);h.unmount();
});
test('guest unlock is already recorded; restored and foreground guest visits use exact bound grant',async()=>{
 const headers={'x-loadgistic-tracking-browser-grant':'b'.repeat(64)},h=harness();h.render([{sessionId:id},true,headers,true]);h.strictReplay();await settle();assert.equal(h.calls.length,0);
 h.visibility('hidden');h.visibility('visible');await settle();assert.equal(h.calls.length,1);assert.equal(JSON.parse(h.calls[0].options.body).action,'GUEST_OPEN');assert.equal(h.calls[0].options.headers['x-loadgistic-tracking-browser-grant'],headers['x-loadgistic-tracking-browser-grant']);h.unmount();
 const restored=harness();restored.render([{sessionId:id},false,headers,false]);assert.equal(restored.calls.length,0);restored.render([{sessionId:id},true,headers,false]);await settle();assert.equal(restored.calls.length,1);restored.unmount();
});
test('activity is a focused task and live permission denial clears prior private records',async()=>{
 const h=harness('TrackingActivity');let tree=h.render({sessionId:id,recordOpen:false});assert.equal(find(tree,'Dialog'),undefined);button(tree,'Tracking activity').props.onClick();await settle();tree=h.render();assert.equal(find(tree,'time').props.dateTime,event.occurredAt);assert.ok(find(tree,'Text',node=>node.props.message==='Opened by an external party'));
 h.port.request=async()=>({response:{ok:false,status:403},data:{ok:false}});button(tree,'Refresh activity').props.onClick();await settle();tree=h.render();assert.equal(find(tree,'time'),undefined);assert.ok(find(tree,'p',node=>node.props.role==='alert'));h.unmount();
});
test('changing records cannot render a previous record response',async()=>{
 const h=harness('TrackingActivity');let resolve;h.port.request=()=>new Promise(done=>resolve=done);let tree=h.render({sessionId:id,recordOpen:false});button(tree,'Tracking activity').props.onClick();assert.equal(find(h.render({sessionId:other,recordOpen:false}),'Dialog'),undefined);resolve({response:{ok:true,status:200},data:{ok:true,data:{events:[event],nextCursor:null}}});await settle();tree=h.render();assert.equal(find(tree,'Dialog'),undefined);assert.equal(find(tree,'time'),undefined);h.unmount();
});
