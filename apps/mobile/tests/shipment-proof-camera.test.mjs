import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {readPhotoCaptureId} from '../src/api/photo-capture.ts';

const captureId='a190e683-e20c-4110-8d7d-1dd27e2bfe72';
const shipmentId='c190e683-e20c-4110-8d7d-1dd27e2bfe72';
const asset={uri:'file:///cache/proof.jpg',type:'image',mimeType:'image/jpeg',fileSize:1024};
const tick=()=>new Promise(setImmediate);

function load(source,dependencies){
 const code=ts.transpileModule(readFileSync(new URL(source,import.meta.url),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}
 }).outputText;
 const exports={};
 new Function('require','exports',code)(path=>{assert.ok(path in dependencies,path);return dependencies[path];},exports);
 return exports;
}

function camera(platform,{permitted=true,cancelled=false}={}){
 const calls=[],slots=[];
 let cursor=0,proof=null,blur;
 const node=(type,props)=>({type,props});
 const react={
  useState(initial){const slot=cursor++;if(!(slot in slots))slots[slot]=initial;return [slots[slot],value=>{slots[slot]=value;}];},
  useRef(initial){const slot=cursor++;return slots[slot]??(slots[slot]={current:initial});},
  useEffect(){},useCallback:callback=>callback,
 };
 const picker={
  async requestCameraPermissionsAsync(){calls.push('camera permission');return {granted:permitted};},
  async launchCameraAsync(options){
   calls.push('system camera');
   assert.deepEqual(options,{mediaTypes:['images'],allowsEditing:false,quality:0.75,exif:false,base64:false});
   return cancelled?{canceled:true}:{canceled:false,assets:[asset]};
  },
  launchImageLibraryAsync(){throw Error('Milestone proof must not open the gallery');},
 };
 const native=load('../src/components/native-camera-photo.ts',{'expo-image-picker':picker,'../api/upload':{uploadLimit:4*1024*1024}});
 let initialized=false;
 const {ShipmentProofCamera}=load('../src/components/shipment-proof-camera.tsx',{
  'react/jsx-runtime':{jsx:node,jsxs:node},react,
  'react-native':{AppState:{},Image:'Image',View:'View',Platform:{OS:platform}},
  'expo-router':{useFocusEffect(callback){if(!initialized){initialized=true;blur=callback();}}},
  '../api/photo-capture':{readPhotoCaptureId},'../localization/provider':{useLanguage:()=>({t:value=>value})},
  '../session/chat-visibility':{blockChatReading(){}},
  '../session/provider':{useAccount:()=>({async request(path,command){calls.push({path,command});return {captureId};}})},
  './cargo-photo-browser-camera':{CargoPhotoBrowserCamera:'BrowserCamera'},'./native-camera-photo':native,
  './ui':{Button:'Button',ErrorText:'ErrorText',palette:{}},
 });
 function render(){cursor=0;return ShipmentProofCamera({shipmentId,status:'LOADING',proof,onChange(value){proof=value;},disabled:false});}
 function find(child,type,props){
  if(Array.isArray(child))return child.map(value=>find(value,type,props)).find(Boolean);
  if(!child||typeof child!=='object')return undefined;
  return child.type===type&&(!props||props(child.props))?child.props:find(child.props.children,type,props);
 }
 return {calls,render,find,get proof(){return proof;},blur:()=>blur()};
}

test('Android opens its system camera after permission and a scoped shipment challenge',async()=>{
 const view=camera('android');
 view.find(view.render(),'Button',props=>props.message==='Take photo').onPress();
 await tick();
 assert.deepEqual(view.calls,['camera permission',{path:'/api/tracking/shipment-proof/capture',command:{shipmentId,status:'LOADING'}},'system camera']);
 assert.equal(view.proof.id,captureId);
 assert.equal(view.proof.file.uri,asset.uri);
 assert.equal(view.find(view.render(),'Image').accessibilityLabel,'Selected proof photo');
 view.find(view.render(),'Button',props=>props.message==='Retake photo').onPress();
 assert.equal(view.proof,null);
});

test('cancel and camera permission denial leave the shipment unsaved',async()=>{
 const canceled=camera('android',{cancelled:true}),denied=camera('android',{permitted:false});
 for(const view of [canceled,denied])view.find(view.render(),'Button').onPress();
 await tick();
 assert.equal(canceled.proof,null);
 assert.equal(denied.proof,null);
 assert.deepEqual(denied.calls,['camera permission']);
 assert.equal(denied.find(denied.render(),'ErrorText').message,'Allow camera access to take a photo.');
});

test('Expo web opens a camera-only overlay without checking GPS or recording a status',async()=>{
 const view=camera('web');
 view.find(view.render(),'Button').onPress();await tick();
 const live=view.find(view.render(),'BrowserCamera');
 assert.ok(live);
 assert.equal(live.checkLocation,false);
 assert.deepEqual(view.calls,[{path:'/api/tracking/shipment-proof/capture',command:{shipmentId,status:'LOADING'}}]);
 live.onClose();
 assert.equal(view.find(view.render(),'BrowserCamera'),undefined);
 assert.equal(view.proof,null);
});
