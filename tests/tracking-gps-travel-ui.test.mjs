import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as progress from '../src/lib/tracking-progress.js';
import * as location from '../src/lib/tracking-location-controls.js';
import {foregroundTrackingDue} from '../apps/mobile/src/location/tracking-area.ts';

const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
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
test('the Expo screen saves GPS travel with no foreground phone capture or manual location controls',async()=>{
 for(const nextStatus of ['TO_PICKUP','IN_TRANSIT']) {
  const {hooks,render}=rendering(),requests=[],observations=[],dueChecks=[];
  const source=component('apps/mobile/src/screens/shipment-detail.tsx',{
   react:{...hooks,useEffect:f=>f()},'expo-router':{useFocusEffect:f=>f()},'react-native':{View:'View',AppState:{currentState:'active',addEventListener:()=>({remove(){}})},Pressable:'Pressable',Text:'Text'},
   '../localization/provider':{useLanguage:()=>({t:text,locale:'en'})},'../api/tracking':{statusLabel:x=>x,currentTrackingLocation:x=>x},
   '../components/private-file':{useFileSelection:()=>({file:null,setFile(){}})},'../session/provider':{useAccount:()=>({request:async(path,body)=>{requests.push({path,body});return{ok:true};}})},
   '../location/capture':{captureCapacityLocation:async()=>{observations.push('phone');return{};}},
   '../location/tracking-area':{foregroundTrackingDue:input=>{dueChecks.push(input);return foregroundTrackingDue(input);}},
   '../../../../src/lib/tracking-progress.js':progress,'../../../../src/lib/tracking-location-controls.js':location,
   '../../../../src/lib/demo-tracking-identity.js':{isDemoTrackingShipment:()=>false},
  },'\nexport {Shipment as TravelTestView};');
  const data={id:'fixture',code:'LGX-ABCDEF12',status:nextStatus==='TO_PICKUP'?'CREATED':'LOADING',mode:'LOCATION_AND_STATUS',locationSource:'GPS',canLocate:true,
   location:null,nextStatuses:[nextStatus],cargo:'Test',route:[],events:[],recipients:[],deliveries:[],appeals:[]};
  const draw=()=>render(source.TravelTestView,{data,reload:async()=>{}});
  const open=nodes(draw()).find(n=>n.props.message==='Tracking update'&&n.props.onPress);open.props.onPress();
  const choice=nodes(draw()).find(n=>n.props.accessibilityRole==='radio'&&n.props.accessibilityLabel===nextStatus);choice.props.onPress();
  const screen=draw();assert.ok(!labels(screen).includes('Share current location'));assert.ok(labels(screen).includes('This shipment uses the vehicle’s GPS device for location.'));
  const save=nodes(screen).find(n=>n.props.label==='Save: '+nextStatus);assert.ok(save&&!save.props.disabled);
  save.props.onPress();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(observations,[]);assert.ok(dueChecks.length>0&&dueChecks.every(input=>input.canLocate===false));
  assert.deepEqual(requests,[{path:'/api/mobile/shipments/fixture',body:{action:'STATUS',nextStatus,note:''}}]);
 }
});
