import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as progress from '../src/lib/tracking-progress.js';
import * as location from '../src/lib/tracking-location-controls.js';
import * as refreshPolicy from '../src/lib/tracking-refresh-policy.js';
import {foregroundTrackingDue} from '../apps/mobile/src/location/tracking-area.ts';

const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...(['WorkspaceTaskPane','TrackingDetailTask'].includes(value.type)&&!value.props.active?[]:nodes(value.props?.children))];
const labels=tree=>nodes(tree).map(n=>n.props.message);
const jsx=(type,props)=>({type,props});
const text=(key,values)=>values?.status?key.replace('{status}',values.status):key;
function component(name,imports,extraExport='') {
 const src=readFileSync(new URL('../'+name,import.meta.url),'utf8')+extraExport;
 const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const exports={};
 const ui=new Proxy({},{get:(_,key)=>key==='__esModule'?true:key});
 new Function('exports','require','setInterval',code)(exports,key=>imports[key]||(key==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:ui),()=>0);
 return exports;
}
function rendering() {
 const slots=[];let index=0;
 const hooks={useState(v){const i=index++;if(!(i in slots))slots[i]=v;return[slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},
  useRef(v){const i=index++;return slots[i]||(slots[i]={current:v});},useCallback:f=>f,useMemo:f=>f(),useEffect(){}};
 return{hooks,render:(view,props)=>{index=0;return view(props);}};
}
test('web GPS travel form uses normal status submission without requesting a browser position',async()=>{
 for(const status of ['TO_PICKUP','IN_TRANSIT']) {
  const {hooks,render}=rendering();
  const {ProviderTrackingControls}=component('src/components/provider-tracking-controls.tsx',{
  react:hooks,'@/components/localization':{Text:'Text',Localized:'Localized',useTranslation:()=>({t:text})},
  '@/lib/tracking-progress.js':progress,'@/lib/tracking-location-controls.js':location
  });
  const props={trackingId:'fixture',trackingMode:'LOCATION_AND_STATUS',trackingSource:'GPS',operationalStatus:status==='TO_PICKUP'?'CREATED':'LOADING',
   nextStatuses:[status],allowDeviceLocation:true};
  const view=render(ProviderTrackingControls,props);
  assert.ok(labels(view).includes('This shipment uses the vehicle’s GPS device for location.'));
  assert.ok(!labels(view).includes('Location privacy radius'));
  const form=nodes(view).find(n=>n.type==='form');
  assert.match(form.props.action,/fixture\/status$/);
  await form.props.onSubmit({preventDefault(){assert.fail('GPS does not request geolocation before submission');}});
  assert.ok(nodes(view).some(n=>n.type==='input'&&n.props.value===status&&n.props.checked));
  const manager=render(ProviderTrackingControls,{...props,allowDeviceLocation:false});
  assert.ok(!nodes(manager).some(n=>n.type==='input'&&n.props.value===status));
  assert.ok(labels(manager).includes('Assigned Driver only'));
 }
});
test('web loading and unloading stage a camera photo before Save while problem reports keep file attachments',()=>{
 for(const status of ['LOADING','UNLOADING']){
  const {hooks,render}=rendering();
  const {ProviderTrackingControls}=component('src/components/provider-tracking-controls.tsx',{
   react:{...hooks,useEffect(effect,deps){if(deps.length===0)effect();}},
   '@/components/localization':{Text:'Text',Localized:'Localized',useTranslation:()=>({t:text})},
   '@/lib/tracking-progress.js':progress,'@/lib/tracking-location-controls.js':location,'./proof-camera':{ProofCamera:'ProofCamera'}
  });
  const props={trackingId:'fixture',trackingMode:'STATUS_ONLY',operationalStatus:status==='LOADING'?'TO_PICKUP':'IN_TRANSIT',nextStatuses:[status,'ISSUE'],allowDeviceLocation:false,canCaptureProof:true};
  const draw=()=>nodes(render(ProviderTrackingControls,props));
  const save=elements=>elements.find(node=>node.type==='button'&&node.props.type===undefined);
  draw();
  const initial=draw();
  assert.ok(save(initial).props.disabled);
  assert.ok(initial.some(node=>node.props.message==='Photo proof required'));
  assert.equal(initial.some(node=>node.props.message==='Ready to save: {status}'),false);
  assert.equal(initial.some(node=>node.type==='input'&&node.props.type==='file'),false);
  assert.equal(initial.some(node=>node.type==='ProofCamera'),false);
  initial.find(node=>node.type==='button'&&labels(node).includes('Open camera')).props.onClick();
  const camera=draw().find(node=>node.type==='ProofCamera');
  assert.equal(camera.props.purpose,'SHIPMENT');
  assert.equal(camera.props.status,status);
  camera.props.onUsePhoto({file:new File(['photo'],'proof.jpg',{type:'image/jpeg'}),captureId:'shot'});
  const staged=draw();
  assert.equal(save(staged).props.disabled,false);
  assert.ok(staged.some(node=>node.props.message==='Ready to save: {status}'));
  assert.ok(staged.some(node=>node.props.message==='Photo ready'));
  assert.equal(staged.some(node=>node.props.message==='Photo proof required'),false);
  staged.find(node=>node.type==='input'&&node.props.value==='ISSUE').props.onChange();
  const issue=draw();
  assert.ok(issue.some(node=>node.type==='input'&&node.props.type==='file'&&node.props.name==='proof'));
  issue.find(node=>node.type==='input'&&node.props.value===status).props.onChange();
  const switchedBack=draw();
  assert.ok(save(switchedBack).props.disabled);
  assert.equal(switchedBack.some(node=>node.props.message==='Ready to save: {status}'),false);
  const manager=render(ProviderTrackingControls,{...props,canCaptureProof:false});
  assert.ok(labels(manager).includes('Assigned Driver only'));
  assert.equal(labels(manager).includes('Open camera'),false);
  assert.ok(nodes(manager).some(node=>node.type==='input'&&node.props.value==='ISSUE'));
 }
});
test('the Expo screen saves GPS travel with no foreground phone capture or manual location controls',async()=>{
 for(const nextStatus of ['TO_PICKUP','IN_TRANSIT']) {
  const {hooks,render}=rendering(),requests=[],observations=[],dueChecks=[],foregroundReads=[];
  const refresh=async()=>{assert.fail('This status-submit harness must not start the independent foreground-read timer');};
  const source=component('apps/mobile/src/screens/shipment-detail.tsx',{
   '../hooks/tracking-activity-open':{useTrackingActivityOpen:()=>{}},
   '../hooks/foreground-refresh':{useForegroundRefresh:(callback,enabled,interval)=>{foregroundReads.push({callback,enabled,interval});}},
   react:{...hooks,useEffect:f=>f()},'expo-router':{useFocusEffect:f=>f()},'react-native':{View:'View',Modal:'Modal',AppState:{currentState:'active',addEventListener:()=>({remove(){}})},Pressable:'Pressable',Text:'Text'},
   '../localization/provider':{useLanguage:()=>({t:text,locale:'en'})},'../api/tracking':{statusLabel:x=>x,currentTrackingLocation:x=>x},
   '../components/private-file':{useFileSelection:()=>({file:null,setFile(){}})},'../session/provider':{useAccount:()=>({request:async(path,body)=>{requests.push({path,body});return{ok:true};}})},
   '../location/capture':{captureCapacityLocation:async()=>{observations.push('phone');return{};}},
   '../location/tracking-area':{foregroundTrackingDue:input=>{dueChecks.push(input);return foregroundTrackingDue(input);}},
   '../../../../src/lib/tracking-progress.js':progress,'../../../../src/lib/tracking-location-controls.js':location,
   '../../../../src/lib/tracking-refresh-policy.js':refreshPolicy,
   '../../../../src/lib/demo-tracking-identity.js':{isDemoTrackingShipment:()=>false},
  },'\nexport {Shipment as TravelTestView};');
  const data={id:'fixture',code:'LGX-ABCDEF12',status:nextStatus==='TO_PICKUP'?'CREATED':'LOADING',mode:'LOCATION_AND_STATUS',locationSource:'GPS',canLocate:true,
   location:null,nextStatuses:[nextStatus],cargo:'Test',route:[],events:[],recipients:[],deliveries:[],appeals:[]};
  const draw=()=>render(source.TravelTestView,{data,reload:async()=>{},confirmRefresh:async()=>true,refresh});
  let workspace=nodes(draw()).find(n=>n.type==='TrackingWorkspace');
  assert.ok(!labels(workspace).includes('Share current location'));
  nodes(workspace.props.overviewActions).find(n=>n.props.message==='Shipment details').props.onPress();
  const details=nodes(draw()).find(n=>n.type==='TrackingDetailTask'&&n.props.active);
  nodes(details).find(n=>n.props.message==='Approximate location').props.onPress();
  const position=nodes(draw()).find(n=>n.type==='TrackingDetailTask'&&n.props.active);
  assert.ok(labels(position).includes('This shipment uses the vehicle’s GPS device for location.'));
  assert.ok(!labels(position).includes('Share current location'));
  position.props.onBack();nodes(draw()).find(n=>n.type==='TrackingDetailTask'&&n.props.active).props.onBack();
  workspace=nodes(draw()).find(n=>n.type==='TrackingWorkspace');
  const open=nodes(workspace.props.providerControls).find(n=>n.props.message==='Tracking update'&&n.props.onPress);assert.ok(open);open.props.onPress();
  const choice=nodes(draw()).find(n=>n.props.accessibilityRole==='radio'&&n.props.accessibilityLabel===nextStatus);choice.props.onPress();
  const editor=nodes(draw()).find(n=>n.type==='Modal');assert.ok(editor);
  assert.ok(!labels(editor).includes('Share current location'));
  const save=nodes(editor).find(n=>n.props.label==='Save: '+nextStatus);assert.ok(save&&!save.props.disabled);
  save.props.onPress();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(observations,[]);assert.ok(dueChecks.length>0&&dueChecks.every(input=>input.canLocate===false));
  assert.ok(foregroundReads.some(input=>input.enabled===true));
  assert.ok(foregroundReads.some(input=>input.enabled===false),'opening the status editor pauses the separate foreground read');
  assert.ok(foregroundReads.every(input=>input.callback===refresh&&input.interval===refreshPolicy.TRACKING_SESSION_REFRESH_INTERVAL_MS));
  assert.deepEqual(requests,[{path:'/api/mobile/shipments/fixture',body:{action:'STATUS',nextStatus,note:''}}]);
 }
});
