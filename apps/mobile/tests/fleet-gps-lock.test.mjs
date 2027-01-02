import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {telematicsAlarmLabel} from '../../../src/lib/telematics-copy.js';

// Run the real editing handlers against a vehicle workspace that can change
// while a draft is open. No commands are sent to a tracker.
function fixture(locked) {
 const source=readFileSync(new URL('../src/components/fleet-devices.tsx',import.meta.url),'utf8');
 const file=ts.createSourceFile('fleet-devices.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const component=file.statements.find(item=>ts.isFunctionDeclaration(item)&&item.name.text==='DeviceDetails');
 const code=ts.transpileModule(component.getText(file),{compilerOptions:{
  target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,
 }}).outputText;
 let cursor=0;
 const writes=[],slots=[];
 const ports={
  React:{createElement:(type,props,...children)=>({type,props:{...props,children}}),Fragment:'Fragment'},
  useState(initial){
   const index=cursor++;
   if(!(index in slots))slots[index]=initial;
   return [slots[index],next=>{slots[index]=typeof next==='function'?next(slots[index]):next;}];
  },
  useRef(value){return slots[cursor++]??={current:value};},
  useEffect(){},useFormFocus:()=>()=>({}),useLanguage:()=>({t:key=>key,locale:'en'}),
  telematicsAlarmLabel,randomUUID,isDemoAdminSpare:()=>false,palette:{},
 };
 for(const name of ['WorkspaceTabs','WorkspaceTaskPane','View','Copy','Text','WorkspaceFact',
  'SourceSummary','Button','ConfirmationButton','Choice'])ports[name]=name;
 const render=new Function(...Object.keys(ports),code+'; return DeviceDetails;')(...Object.values(ports));
 const device={id:'gps1',revision:'r1',tripGpsLocked:locked,vehicleId:'a',capabilities:['REBOOT','LOCATE','REPORT_INTERVAL']};
 const other={id:'gps2',vehicleId:'b',tripGpsLocked:true};
 const data={commands:[],devices:[device,other],vehicles:[{id:'a',label:'A',selection:{}},{id:'b',label:'B',selection:{}}]};
 function nodes(tree){
  if(Array.isArray(tree))return tree.flatMap(nodes);
  return tree?.type?[tree,...nodes(tree.props.children)]:[];
 }
 function find(key,label){
  cursor=0;
  const rows=nodes(render({device,data,onEditing(){},save:async(...args)=>{writes.push(args);return true;}}));
  return rows.find(({type,props})=>(type===key||props.message===key)&&(!label||props.label===label))?.props;
 }
 return {find,writes,device,other};
}

test('an active GPS trip keeps location requests but blocks reassignment, restart and interval controls',async()=>{
 const {find,writes,device}=fixture(true);
 assert.equal(find('Assigned vehicle').value,'A');
 assert.equal(find('Button','A'),undefined);
 assert.equal(find('Restart GPS device'),undefined);
 assert.equal(find('Save interval'),undefined);
 find('Request location').onPress();
 await Promise.resolve();
 assert.equal(writes.length,1);
 assert.equal(writes[0][1].command,'LOCATE');
 device.tripGpsLocked=false;
 assert.ok(find('Button','A'));
 assert.ok(find('Restart GPS device'));
 assert.ok(find('Save interval'));
});

test('a replacement GPS cannot displace an active tracker, including after selection',()=>{
 const {find,writes,other}=fixture(false);
 find('Button','A').onPress();
 const locked=find('Choice','B · GPS assigned to active trips');
 assert.ok(locked.disabled);
 locked.onPress();
 assert.equal(find('Save assignment'),undefined);
 other.tripGpsLocked=false;
 find('Choice','B').onPress();
 assert.equal(find('Save assignment').disabled,false);
 other.tripGpsLocked=true;
 assert.equal(find('Save assignment').disabled,true);
 find('Save assignment').onPress();
 assert.deepEqual(writes,[]);
});
