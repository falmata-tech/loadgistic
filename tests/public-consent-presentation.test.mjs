import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {contentConsentForActor} from '../src/lib/privacy/content-policy-intent.js';
const actorId='11111111-1111-4111-8111-111111111111';
const all=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(all):[value,...all(value.props?.children)];
function consent(initialAccepted){
 let index=0,reply='LOAD_FAIL';const state=[],effects=[],requests=[];
 const react={useState(initial){const at=index++;if(!(at in state))state[at]=initial;return[state[at],value=>state[at]=typeof value==='function'?value(state[at]):value];},useRef(initial){const at=index++;if(!(at in state))state[at]={current:initial};return state[at];},useEffect(effect){effects.push(effect);}};
 const node=(type,props)=>({type,props:props||{}}),ports={react:{__esModule:true,default:react},'react/jsx-runtime':{jsx:node,jsxs:node},'next/link':{__esModule:true,default:'Link'},'./loading-state':{SurfaceSkeleton:'SurfaceSkeleton'},'./localization':{Text:'Text',Localized:'Localized'},'./content-policy-consent.module.css':{__esModule:true,default:{dialog:'dialog'}},'@/lib/privacy/content-policy-intent.js':{contentConsentForActor}};
 const code=ts.transpileModule(readFileSync('src/components/content-policy-consent.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,exports={};new Function('require','exports',code)(key=>{assert.ok(key in ports,key);return ports[key];},exports);
 const prior=globalThis.fetch;globalThis.fetch=async(path,options)=>{requests.push({path,options});if(reply.endsWith('FAIL'))throw Error('Private upstream details');return {ok:true,json:async()=>({actorId,accepted:reply==='ACCEPTED'})};};
 return {requests,effects,reply(value){reply=value;},render(){index=0;effects.length=0;return all(exports.ContentPolicyConsent({actorId,initialAccepted,children:{type:'workspace-actions',props:{}}}));},restore(){globalThis.fetch=prior;}};
}
const has=(node,message)=>all(node).some(child=>child.type==='Text'&&child.props.message===message);
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
test('consent loading and save failures keep the task recoverable with localizable feedback and no false acceptance',async()=>{
 const h=consent();try{
  let tree=h.render();assert.equal(tree.some(node=>node.type==='workspace-actions'),false);h.effects[0]();await settle();tree=h.render();
  const loadError=tree.find(node=>node.props.role==='alert');assert.ok(has(loadError,'The terms could not be loaded. Try again.'));assert.equal(JSON.stringify(tree).includes('Private upstream details'),false);
  h.reply('REQUIRED');await tree.find(node=>node.type==='button'&&has(node,'Try again')).props.onClick();await settle();tree=h.render();
  const dialog=tree.find(node=>node.type==='dialog');assert.equal(dialog.props['aria-labelledby'],'content-policy-title-'+actorId);assert.ok(tree.some(node=>node.type==='h2'&&node.props.id===dialog.props['aria-labelledby']&&has(node,'Before you share')));
  for(const label of ['Terms (opens in a new tab)','Privacy (opens in a new tab)']){const link=tree.find(node=>node.type==='Localized'&&node.props['aria-label']===label);assert.ok(link);assert.deepEqual(link.props.copy,['aria-label']);assert.equal(link.props.target,'_blank');}
  const back=tree.find(node=>node.type==='Link'&&has(node,'Back to Transport Network'));assert.equal(back.props.href,'/');
  assert.equal(tree.find(node=>node.type==='button'&&has(node,'Accept and continue')).props.disabled,true);
  tree.find(node=>node.type==='input'&&node.props.type==='checkbox').props.onChange({target:{checked:true}});tree=h.render();
  h.reply('SAVE_FAIL');await tree.find(node=>node.type==='button'&&has(node,'Accept and continue')).props.onClick();await settle();tree=h.render();
  assert.ok(tree.some(node=>node.props.role==='alert'&&has(node,'The terms could not be accepted. Try again.')));assert.equal(tree.some(node=>node.type==='workspace-actions'),false);assert.equal(tree.find(node=>node.type==='input').props.checked,true);
  const write=h.requests.find(row=>row.options?.method==='POST');assert.deepEqual(JSON.parse(write.options.body),{version:'2026-10-09',accepted:true,actorId});
  h.reply('ACCEPTED');await tree.find(node=>node.type==='button'&&has(node,'Accept and continue')).props.onClick();await settle();tree=h.render();assert.ok(tree.some(node=>node.type==='workspace-actions'));assert.equal(tree.some(node=>node.type==='dialog'),false);
 }finally{h.restore();}
});

test('an obsolete policy read cannot override a newer response or add a stale retry banner',async()=>{
 const h=consent();
 try{
  const pending=[];
  globalThis.fetch=(_,options)=>new Promise(resolve=>pending.push({resolve,signal:options.signal}));
  h.render();
  const dispose=h.effects[0]();
  dispose();
  h.effects[0]();
  assert.equal(pending[0].signal.aborted,true);
  pending[1].resolve({ok:true,json:async()=>({actorId,accepted:true})});
  await settle();
  pending[0].resolve({ok:false,json:async()=>({})});
  await settle();
  const tree=h.render();
  assert.ok(tree.some(node=>node.type==='workspace-actions'));
  assert.equal(tree.some(node=>node.props.role==='alert'),false);
 }finally{h.restore();}
});

test('server-checked workspace consent avoids a second identity lookup and still gates unaccepted terms',()=>{
 for(const initial of [true,false,null]){
  const h=consent(initial);try{
   const tree=h.render();
   assert.equal(tree.some(node=>node.type==='workspace-actions'),initial===true);
   assert.equal(tree.some(node=>node.type==='dialog'),initial===false);
   assert.equal(tree.some(node=>node.type==='SurfaceSkeleton'),initial===null);
   if(initial!==null){h.effects[0]();assert.deepEqual(h.requests,[]);}
  }finally{h.restore();}
 }
});
