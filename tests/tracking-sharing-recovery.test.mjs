import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const nodes=x=>!x||typeof x!=='object'?[]:Array.isArray(x)?x.flatMap(nodes):[x,...nodes(x.props?.children)];
function harness(){
 let cursor=0,slots=[],pending=[],reads=0,writes=0,fail=false,denied=false;
 const React={createElement:(type,props,...children)=>({type,props:{...props,children}}),Fragment:'Fragment',useState(initial){const n=cursor++;if(!(n in slots))slots[n]=initial;return[slots[n],value=>slots[n]=typeof value==='function'?value(slots[n]):value];},useRef(initial){const n=cursor++;return slots[n]||(slots[n]={current:initial});},useCallback(fn){return fn;},useEffect(fn){const n=cursor++;if(!(n in slots)){slots[n]=true;pending.push(fn);}}};
 const shipmentId='20000000-0000-4000-8000-000000000001',viewerId='20000000-0000-4000-8000-000000000002';
 const data=()=>({shipmentId,revision:reads,viewers:[{id:viewerId,name:'Viewer',email:'viewer@example.test'}],business:null,staff:[],canInvite:false});
 const browserRequest=async(_path,init)=>{
  if(init.method){writes++;if(denied)return{response:{ok:false,status:403},data:{error:{message:'No access'}}};if(fail)throw Error('Connection lost');return{response:{ok:true,status:200},data:data()};}
  reads++;return denied?{response:{ok:false,status:403},data:{error:{message:'No access'}}}:{response:{ok:true,status:200},data:data()};
 };
 const parsed=ts.createSourceFile('sharing.tsx',readFileSync('src/components/tracking-sharing.tsx','utf8')+'\nexport {SharingDialog};',ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(n=>!ts.isImportDeclaration(n))));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
 const port={React,browserRequest,styles:{viewerRow:'viewer-row',identity:'identity',workspaceRow:'workspace-row',rowAction:'row-action'},ownerSharingSchema:{parse:x=>x},CapacityEditDialog:'Dialog',Text:'Text',FeedbackText:'FeedbackText',UserRound:'UserRound',X:'X',useTranslation:()=>({t:x=>x}),Share2:'Share2'};
 const exports={};new Function(...Object.keys(port),'exports',code)(...Object.values(port),exports);
 const render=()=>{cursor=0;const tree=exports.SharingDialog({shipmentId,businesses:[],endpoint:'/sharing',close(){},translate:x=>x});pending.splice(0).forEach(fn=>fn());return tree;};
 const button=(tree,message)=>nodes(tree).find(n=>n.type==='button'&&nodes(n).some(child=>child.type==='Text'&&child.props.message===message));
 return{render,button,fail:()=>fail=true,deny:()=>denied=true,counts:()=>({reads,writes})};
}
const settle=async()=>{for(let n=0;n<15;n++)await Promise.resolve();};
test('sharing pauses uncertain mutations until a read-only refresh and removes denied viewers',async()=>{
 const h=harness();h.render();await settle();let tree=h.render();
 h.fail();await h.button(tree,'Remove').props.onClick();await settle();tree=h.render();
 assert.equal(h.button(tree,'Remove').props.disabled,true);
 assert.equal(h.button(tree,'Refresh').props.disabled,false);
 await h.button(tree,'Refresh').props.onClick();await settle();tree=h.render();
 assert.equal(h.button(tree,'Remove').props.disabled,false);
 assert.deepEqual(h.counts(),{reads:2,writes:1});
 await h.button(tree,'Remove').props.onClick();await settle();tree=h.render();h.deny();
 await h.button(tree,'Refresh').props.onClick();await settle();tree=h.render();
 assert.equal(h.button(tree,'Remove'),undefined);
 assert.equal(h.button(tree,'Refresh').props.disabled,false);
 assert.equal(h.counts().writes,2);
});
test('a denied sharing write immediately removes the previous viewer snapshot',async()=>{
 const h=harness();h.render();await settle();let tree=h.render();
 h.deny();await h.button(tree,'Remove').props.onClick();await settle();tree=h.render();
 assert.equal(h.button(tree,'Remove'),undefined);
 assert.equal(h.button(tree,'Refresh').props.disabled,false);
 assert.deepEqual(h.counts(),{reads:1,writes:1});
});
