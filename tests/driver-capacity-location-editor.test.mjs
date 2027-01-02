import {localizedSavedUpdate} from '../src/lib/i18n/update-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {parseDriverLocationSelection} from '../src/lib/telematics-workspace.ts';
import {capacityPrivacyRadii,nextCapacityPrivacyRadius,nextEditorPrivacyRadius} from '../src/lib/location-privacy.js';

const savedPhone={lat:9.03,lng:38.76,radius:5,area:'Around Addis Ababa',updatedAt:'2026-10-18T12:01:00Z'};
const snapshot=(source='MOBILE')=>({vehicleId:'truck',source,precisionKm:5,revision:'2026-10-18T12:00:00Z',manualPoint:source==='MANUAL'?{latitude:40.015,longitude:-105.27}:null,canSetPhoneLocation:true});
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const button=(tree,message)=>nodes(tree).find(node=>node.type==='button'&&nodes(node.props.children).some(child=>child.props?.message===message));

function editorHarness(source,onDuty,capture=async()=>savedPhone,override={},failRequest=()=>false,location=null){
 let slots=[],cursor=0;const effects=[],calls=[],saved=[];
 const changed=(a,b)=>!a||a.length!==b.length||a.some((value,index)=>value!==b[index]);
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),
  useRef:initial=>{const i=cursor++;return slots[i]||(slots[i]={current:initial});},
  useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
  useEffect:(fn,deps)=>{const i=cursor++;if(!slots[i]||changed(slots[i].deps,deps)){const previous=slots[i];slots[i]={deps};effects.push(()=>{previous?.cleanup?.();slots[i].cleanup=fn();});}}};
 const file=readFileSync('src/components/driver-capacity-location-editor.tsx','utf8');
 const parsed=ts.createSourceFile('driver-capacity-location-editor.tsx',file,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const sourceCode=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(sourceCode,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
 const exports={},ports={React,DriverPhoneConsent:'DriverPhoneConsent',SurfaceSkeleton:"SurfaceSkeleton",localizedSavedUpdate,parseDriverLocationSelection,fetch:async(_url,options)=>{calls.push(options?.method||'GET');
   if(failRequest(calls.at(-1)))throw new DOMException('signal timed out','TimeoutError');
   return {ok:true,json:async()=>options?.method==='POST'?{ok:true,result:{revision:'2026-10-18T12:02:00Z'}}:{...snapshot(source),...override}};},
  readDriverLocation:async radius=>{calls.push('CAPTURE');return capture(radius);},saveDriverLocation:async()=>{calls.push('PHONE_REPORT');return savedPhone;},
  capacityPrivacyRadii,nextCapacityPrivacyRadius,nextEditorPrivacyRadius,locationSourceLabel:()=>'',
  useTranslation:()=>({t:value=>value}),Text:'Text',ManualTruckLocation:'ManualTruckLocation',
  MapPinned:'MapPinned',Save:'Save',Smartphone:'Smartphone',exports};
 new Function(...Object.keys(ports),code)(...Object.values(ports));
 const props={vehicleId:'truck',location,publishedSource:null,onDuty,onBusyChange:()=>{},onSaved:(...values)=>saved.push(values),onCancel:()=>{}};
 return {calls,saved,render(){cursor=0;const tree=exports.DriverCapacityLocationEditor(props);while(effects.length)effects.shift()();return tree;}};
}
async function settle(){for(let i=0;i<20;i++)await Promise.resolve();}

test('first source edit keeps report privacy while a deliberate source selection takes precedence',async()=>{
 const report={...savedPhone,radius:20};
 const first={revision:'1970-01-01T00:00:00+00:00',precisionKm:10};
 for(const [selection,location,expected] of [[first,report,20],[first,null,10],[{precisionKm:3},report,3]]){
  let captured;
  const h=editorHarness(null,true,async radius=>{captured=radius;return {...savedPhone,radius};},selection,undefined,location);
  h.render();await settle();let form=h.render();
  assert.equal(nodes(form).find(node=>node.type==='select').props.value,expected);
  assert.deepEqual(h.calls,['GET']);
  button(form,'Use my phone').props.onClick();form=h.render();
  await form.props.onSubmit({preventDefault(){}});
  assert.equal(captured,expected);
  assert.deepEqual(h.calls,['GET','CAPTURE','POST','PHONE_REPORT']);
 }
});

test('explicit Off Duty phone Save persists an obscured fix for first owner publication',async()=>{
 const h=editorHarness('MOBILE',false);h.render();await settle();const form=h.render();
 assert.equal(button(form,'Save location').props.disabled,false);
 await form.props.onSubmit({preventDefault(){}});
 assert.deepEqual(h.calls,['GET','CAPTURE','PHONE_REPORT']);
 assert.deepEqual(h.saved,[['MOBILE',savedPhone]]);
});

test('switching from manual to phone while Off Duty saves the choice and the new phone fix',async()=>{
 const h=editorHarness('MANUAL',false);h.render();await settle();let form=h.render();
 button(form,'Use my phone').props.onClick();form=h.render();await form.props.onSubmit({preventDefault(){}});
 assert.deepEqual(h.calls,['GET','CAPTURE','POST','PHONE_REPORT']);
 assert.deepEqual(h.saved,[['MOBILE',savedPhone]]);
});

test('an Available driver sends the chosen phone point to Capacity',async()=>{
 const h=editorHarness('MOBILE',true);h.render();await settle();const form=h.render();
 await form.props.onSubmit({preventDefault(){}});
 assert.deepEqual(h.calls,['GET','CAPTURE','PHONE_REPORT']);
 assert.deepEqual(h.saved,[['MOBILE',savedPhone]]);
});

test('GPS source awaits an explicit driver choice instead of preselecting Manual',async()=>{
 const h=editorHarness('GPS',true);h.render();await settle();const form=h.render();
 assert.equal(button(form,'Use my phone').props['aria-pressed'],false);
 assert.equal(button(form,'Choose on map'),undefined);
 assert.equal(button(form,'Save location').props.disabled,true);
 assert.deepEqual(h.calls,['GET']);
});


test('legacy selection remains unselected without auto-selecting or writing a new source',async()=>{
 const h=editorHarness('MANUAL',false);h.render();await settle();const form=h.render();
 assert.equal(button(form,'Use my phone').props['aria-pressed'],false);
 assert.ok(nodes(form).some(node=>node.props?.message==='Choose GPS or Phone'));
 assert.equal(button(form,'Choose on map'),undefined);
 assert.equal(nodes(form).some(node=>node.type==='ManualTruckLocation'),false);
 assert.equal(button(form,'Save location').props.disabled,true);
 await form.props.onSubmit({preventDefault(){}});
 assert.deepEqual(h.calls,['GET']);assert.deepEqual(h.saved,[]);
});


test('denied browser phone permission preserves legacy Manual before source or location writes',async()=>{
 const h=editorHarness('MANUAL',false,async()=>{throw Error('Location permission denied');});h.render();await settle();let form=h.render();
 button(form,'Use my phone').props.onClick();form=h.render();await form.props.onSubmit({preventDefault(){}});form=h.render();
 assert.deepEqual(h.calls,['GET','CAPTURE']);assert.deepEqual(h.saved,[]);
 assert.ok(nodes(form).some(node=>node.props?.role==='alert'&&node.props.children.includes('Location permission denied')));
});

test('a denied editing capability keeps controls and capture disabled',async()=>{
 const h=editorHarness('MOBILE',true,async()=>savedPhone,{canChangeLocationSource:false});h.render();await settle();const form=h.render();
 assert.equal(button(form,'Use my phone'),undefined);assert.equal(button(form,'Save location').props.disabled,true);
 await form.props.onSubmit({preventDefault(){}});assert.deepEqual(h.calls,['GET']);
});
test('a malformed selection retains Cancel and an explicit retry without source writes',async()=>{
 const h=editorHarness('INFERRED',false);let form=h.render();assert.ok(button(form,'Cancel'));await settle();form=h.render();
 assert.ok(button(form,'Try again'));assert.equal(button(form,'Save location').props.disabled,true);assert.equal(button(form,'Use my phone'),undefined);
 assert.deepEqual(h.calls,['GET']);
});

test('a timed-out location read can be retried without capturing or writing',async()=>{
 let slow=true;
 const h=editorHarness('MOBILE',true,undefined,{},()=>slow);
 h.render();await settle();let form=h.render();
 assert.ok(nodes(form).some(node=>node.props.role==='alert'&&node.props.children.includes('The connection took too long. Try again.')));
 assert.equal(button(form,'Save location').props.disabled,true);
 slow=false;button(form,'Try again').props.onClick();h.render();await settle();form=h.render();
 assert.equal(button(form,'Save location').props.disabled,false);
 assert.deepEqual(h.calls,['GET','GET']);
});

test('a location-source timeout asks for confirmation and never retries a write automatically',async()=>{
 const h=editorHarness('GPS',true,undefined,{},method=>method==='POST');
 h.render();await settle();let form=h.render();
 button(form,'Use my phone').props.onClick();form=h.render();await form.props.onSubmit({preventDefault(){}});form=h.render();
 assert.ok(nodes(form).some(node=>node.props.role==='alert'&&node.props.children.includes('Saving took too long. Refresh to check whether it saved before trying again.')));
 assert.deepEqual(h.calls,['GET','CAPTURE','POST']);assert.deepEqual(h.saved,[]);
});
