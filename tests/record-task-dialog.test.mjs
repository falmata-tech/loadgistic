import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function runtime(props={}){
 const states=[],refs=[],effects=[];let si=0,ri=0,ei=0,busy=false,observer,focus=0;
 const element={open:false,showModal(){this.open=true;},close(){this.open=false;},querySelector(){return busy?{}:null;}};
 const react={useId:()=> 'task-title',useRef(value){return refs[ri++]??={current:value};},useState(value){const i=si++;if(!(i in states))states[i]=value;return[states[i],value=>states[i]=value];},useEffect(fn,deps){const i=ei++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps,fn};}}};
 const node=(type,props)=>({type,props:props||{}}),ports={react:{__esModule:true,default:react},'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},'lucide-react':{ArrowLeft:'ArrowLeft',X:'X'},'./localization':{Text:'Text',useTranslation:()=>({t:value=>value})},'./record-task-dialog.module.css':{default:{dialog:'dialog',header:'header',breadcrumb:'breadcrumb',title:'title',body:'body'}}};
 const code=ts.transpileModule(readFileSync('src/components/record-task-dialog.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,exports={};new Function('require','exports','MutationObserver',code)(key=>{assert.ok(key in ports,key);return ports[key];},exports,class{constructor(fn){observer=fn;}observe(){}disconnect(){observer=null;}});
 const children={type:'PersistentProofEditor',props:{staged:'retained-capture',checkpoint:'unknown'}},all=value=>value==null||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(all):[value,...all(value.props?.children)];
 function render(){si=ri=ei=0;const tree=exports.RecordTaskDialog({title:'Tracking update',reference:'LGT-TEST',children,...props});const dialog=all(tree).find(n=>n.type==='dialog'),button=all(tree).find(n=>n.type==='button');dialog.props.ref.current=element;button.props.ref.current={isConnected:true,focus(){focus++;}};for(const effect of effects)if(effect.fn){const fn=effect.fn;delete effect.fn;effect.cleanup=fn();}return{tree,dialog,trigger:button,close:all(dialog).find(n=>n.type==='button'&&n.props['aria-label']==='Close'),back:all(dialog).find(n=>n.type==='button'&&!n.props['aria-label']),child:all(dialog).find(n=>n.type==='PersistentProofEditor')};}
 return{render,element,focus:()=>focus,busy(value){busy=value;observer?.();},cleanup(){for(const effect of effects)effect.cleanup?.();}};
}
test('record task opens with its context, retains proof/checkpoint children through Close and Overview, and restores focus',()=>{
 const app=runtime();try{let view=app.render();const editor=view.child;assert.ok(editor);assert.equal(app.element.open,false);view.trigger.props.onClick();view=app.render();assert.equal(app.element.open,true);assert.equal(view.dialog.props['aria-labelledby'],'task-title');view.close.props.onClick();view=app.render();assert.equal(app.element.open,false);assert.strictEqual(view.child,editor);assert.equal(app.focus(),1);view.trigger.props.onClick();view=app.render();view.back.props.onClick();view=app.render();assert.equal(app.element.open,false);assert.strictEqual(view.child,editor);}finally{app.cleanup();}
});
test('pending writes block Close, Overview and Escape; child dialog Escape cannot close its parent',()=>{
 const app=runtime();try{let view=app.render();view.trigger.props.onClick();view=app.render();app.busy(true);view=app.render();assert.equal(view.close.props.disabled,true);view.close.props.onClick();view.back.props.onClick();view.dialog.props.onCancel({target:app.element,currentTarget:app.element,preventDefault(){},stopPropagation(){}});app.render();assert.equal(app.element.open,true);app.busy(false);view=app.render();let prevented=false;view.dialog.props.onCancel({target:{},currentTarget:app.element,preventDefault(){prevented=true;},stopPropagation(){}});app.render();assert.equal(app.element.open,true);assert.equal(prevented,false);view.close.props.onClick();app.render();assert.equal(app.element.open,false);}finally{app.cleanup();}
});
test('enhanced forms retain their own recovery while an actual native-navigation submission guards exit',()=>{
 const app=runtime();try{let view=app.render();view.trigger.props.onClick();view=app.render();view.dialog.props.onSubmit({defaultPrevented:true,target:{closest:()=>app.element},currentTarget:app.element});view.close.props.onClick();app.render();assert.equal(app.element.open,false);view=app.render();view.trigger.props.onClick();view=app.render();view.dialog.props.onSubmit({defaultPrevented:false,target:{closest:()=>app.element},currentTarget:app.element});view=app.render();assert.equal(view.close.props.disabled,true);view.close.props.onClick();app.render();assert.equal(app.element.open,true);}finally{app.cleanup();}
});

test('an explicit media preview releases its mounted player on Close while ordinary record tasks retain drafts',()=>{
 const app=runtime({keepMounted:false});try{let view=app.render();assert.equal(view.child,undefined);view.trigger.props.onClick();view=app.render();assert.ok(view.child);view.close.props.onClick();view=app.render();assert.equal(view.child,undefined);assert.equal(app.element.open,false);assert.equal(app.focus(),1);}finally{app.cleanup();}
});

test('a server-rendered task trigger waits for client readiness before it becomes actionable',()=>{const app=runtime();try{let view=app.render();assert.equal(view.trigger.props.disabled,true);view=app.render();assert.equal(view.trigger.props.disabled,false);view.trigger.props.onClick();app.render();assert.equal(app.element.open,true);}finally{app.cleanup();}});
