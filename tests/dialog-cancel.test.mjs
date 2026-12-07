import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

function mount(component,file){
 const state=[],refs=[];
 let stateIndex=0,refIndex=0;
 const react={
  Fragment:'fragment',createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
  useRef(value){const index=refIndex++;return refs[index]??={current:value};},
  useState(initial){const index=stateIndex++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=value;}];},
  useEffect(){},useId(){return 'dialog-title';},
 };
 const localization={Localized:'localized',Text:'text',useTranslation:()=>({t:message=>message})};
 const imports={react:{__esModule:true,default:react},'lucide-react':{X:'x',Pencil:'pencil'},'@/components/localization':localization,'./localization':localization,'./workspace-task-dialog.module.css':{__esModule:true,default:{}}};
 const source=readFileSync(`src/components/${file}.tsx`,'utf8');
 const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
 const exports={};
 new Function('require','exports',outputText)(name=>imports[name],exports);
 return props=>{stateIndex=0;refIndex=0;return exports[component]({title:'Example dialog',triggerLabel:'Edit',...props});};
}

function cancel(dialog,target=dialog){
 const effects=[];
 dialog.props.onCancel({target,currentTarget:dialog,preventDefault:()=>effects.push('prevent'),stopPropagation:()=>effects.push('stop')});
 return effects;
}

test('Tracking and capacity dialogs ignore nested cancel and stop their own cancel',()=>{
 for(const [component,file] of [['TrackingDetailDialog','tracking-detail-dialog'],['CapacityEditDialog','capacity-edit-dialog']]){
  const render=mount(component,file);
  let closed=0;
  const dialog=render({closeLabel:'Close',onClose:()=>{closed++;}});
  assert.deepEqual(cancel(dialog,{}),[]);
  assert.equal(closed,0);
  assert.deepEqual(cancel(dialog),['prevent','stop']);
  assert.equal(closed,1);
  if(component==='CapacityEditDialog'){
   const busy=render({busy:true,onClose:()=>{closed++;}});
   assert.deepEqual(cancel(busy),['prevent','stop']);
   assert.equal(closed,1);
  }
 }
});

test('workspace editor keeps a nested or busy dialog open when Escape is pressed',()=>{
 const render=mount('WorkspaceTaskDialog','workspace-task-dialog');
 const getDialog=()=>render().children.find(element=>element?.type==='dialog');
 render().children[0].props.onClick();
 const dialog=getDialog();
 assert.deepEqual(cancel(dialog,{}),[]);
 assert.ok(getDialog());
 dialog.props.onSubmit({defaultPrevented:false});
 const pending=getDialog();
 assert.equal(pending.props['aria-busy'],true);
 assert.equal(pending.children.find(element=>element?.type==='header').children.at(-1).props.disabled,true);
 assert.equal(pending.children.find(element=>element?.type==='footer').children[0].props.disabled,true);
 assert.deepEqual(cancel(dialog),['prevent','stop']);
 assert.ok(getDialog());
 const newWorkspace=mount('WorkspaceTaskDialog','workspace-task-dialog');
 newWorkspace().children[0].props.onClick();
 assert.deepEqual(cancel(newWorkspace().children[1]),['prevent','stop']);
 assert.equal(newWorkspace().children.some(element=>element?.type==='dialog'),false);
});
