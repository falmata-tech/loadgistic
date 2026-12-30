import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {routeReportTime} from '../../../src/lib/capacity-space-estimate.js';

const vehicleId='aa3b1729-2761-4ff8-9988-2bb7a46741e1';
const actorId='1c3a2187-8a94-4ed4-b13c-a41eb4b9be9b';
const captureId='893b1729-2761-4ff8-9988-2bb7a46741e1';
const activeRoute={id:'11111111-1111-4111-8111-111111111111',label:'A → B'};
const capturePath='/api/capacity/cargo-space-photos/capture';
function compile(name){
 const source=readFileSync(new URL('../src/components/'+name+'.tsx',import.meta.url),'utf8');
 const parsed=ts.createSourceFile(name+'.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const withoutImports=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 return ts.transpileModule(withoutImports,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
}
const code=compile('cargo-space-photo'),businessCode=compile('business-cargo-space-photo');

function cameraScreen(platform,{granted=true,summary={currentRoute:activeRoute,photo:null,requests:[]},asset,location,locate=true,uploadError,expectedRouteId,business=false}={}){
 const stores=new Map(),calls=[],paths=[];let slots=[],cursor=0;
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}})};
 const hooks={
  useState:initial=>{const state=slots,index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},
  useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},
  useCallback:callback=>callback,useEffect(){},
 };
 const ImagePicker={
  requestCameraPermissionsAsync:async()=>{calls.push('permission');return{granted};},
  launchCameraAsync:async options=>{assert.equal(options.exif,false);calls.push('camera');return asset?{assets:[asset],canceled:false}:{canceled:true};},
  launchImageLibraryAsync:async()=>{throw Error('Capacity must not open the gallery');},
 };
 const account={session:{user:{id:actorId,role:'DRIVER'}},request:async(path,body)=>{
  calls.push({path,body});
  if(path===capturePath)return {captureId};
  if(path==='/api/capacity/cargo-space-photos'){if(uploadError)throw uploadError;return {};}
  throw Error('Unexpected API request');
 }};
 const hosts=Object.fromEntries(['Card','PrivateFile','AppIcon','AppState','Image','Modal','SafeAreaView','View','Text','Button','Copy','ErrorText','LoadingSpinner','LoadingSkeleton','Page','Title','WorkspaceSection','CargoPhotoBrowserCamera'].map(name=>[name,name]));
 const args={routeReportTime,React,StyleSheet:{create:styles=>styles},...hooks,...hosts,AppState:{currentState:'active'},Platform:{OS:platform},
  requestNativeCameraPermission:async()=>{if(!(await ImagePicker.requestCameraPermissionsAsync()).granted)throw Error('Allow camera access to take a photo.');},
  takeNativeCameraPhoto:async()=>{const result=await ImagePicker.launchCameraAsync({exif:false});return result.canceled?null:{uri:result.assets[0].uri,name:'camera-photo.jpg',type:'image/jpeg',size:1024};},
  useFocusEffect:callback=>callback(),useAccount:()=>account,useAccountQuery:path=>{paths.push(path);return {data:summary,loading:false,error:'',reload:async()=>{}};},
  useLanguage:()=>({t:value=>value,locale:'en'}),blockChatReading(){},cargoPhotoCollectionPath:(vehicle,route)=>route?vehicle+'/'+route:vehicle,
  requestPhotoLocationPermission:async()=>{calls.push('location-permission');return locate;},
  capturePhotoObservation:async()=>{calls.push('observation');return location;},
  cargoPhotoCapturePath:capturePath,cargoPhotoCaptureId:reply=>reply.captureId,cargoPhotoCaptureScope:(vehicleId,routeId)=>({vehicleId,...routeId?{routeId}:{}}),
  cargoPhotoReadPath:value=>value,cargoPhotoUploadCommand:(vehicleId,captureId,routeId,location)=>({vehicleId,captureId,...routeId?{routeId}:{},...location?{location}:{}}),
  ApiError,uploadBody:(command,file)=>({command,file}),uploadLimit:4*1024*1024,palette:{border:'#abc'},
 };
 const exports={};new Function(...Object.keys(args),'exports',business?businessCode:code)(...Object.values(args),exports);
 function resolve(node,path='root'){
  if(Array.isArray(node))return node.map((child,index)=>resolve(child,`${path}/${index}`));
  if(!node||typeof node!=='object')return node;
  if(typeof node.type==='function'){
   const key=`${path}:${node.type.name}`;slots=stores.get(key)||[];stores.set(key,slots);cursor=0;
   return resolve(node.type(node.props),`${key}/content`);
  }
  return{...node,props:{...node.props,children:resolve(node.props.children,`${path}/children`)}};
 }
 const render=()=>resolve(business?React.createElement(exports.BusinessCargoSpacePhoto,{workspaceId:actorId,vehicleId,routeId:activeRoute.id}):React.createElement(exports.CargoSpacePhoto,{vehicleId,assignedDriverId:actorId,expectedRouteId}));
 const find=(node,type,match=()=>true)=>{
  if(Array.isArray(node))return node.map(child=>find(child,type,match)).find(Boolean)||null;
  if(!node||typeof node!=='object')return null;
  return node.type===type&&match(node)?node:find(node.props?.children,type,match);
 };
 return{render,find,calls,paths};
}

class ApiError extends Error{constructor(code,message){super(message);this.code=code;}}
const tick=()=>new Promise(setImmediate);
const image={uri:'file:///cache/photo.jpg',type:'image',mimeType:'image/jpeg',fileSize:1024};
const press=(view,message)=>view.find(view.render(),'Button',node=>node.props.message===message).props.onPress();

test('Expo web opens a live browser camera after starting the capture, without a gallery control',async()=>{
 const view=cameraScreen('web'),tree=view.render();
 view.find(tree,'Button',node=>node.props.message==='Take photo').props.onPress();
 await tick();
 assert.deepEqual(view.calls,[{path:capturePath,body:{vehicleId,routeId:activeRoute.id}}]);
 const live=view.find(view.render(),'CargoPhotoBrowserCamera');
 assert.ok(live);
 assert.equal(view.find(view.render(),'Button',node=>node.props.message==='Choose photo'),null);
 live.props.onClose();
 assert.equal(view.find(view.render(),'CargoPhotoBrowserCamera'),null);
});

test('native camera asks permission and never opens after denial',async()=>{
 const allowed=cameraScreen('android');
 press(allowed,'Take photo');
 assert.deepEqual(allowed.calls,['permission']);
 await tick();
 assert.deepEqual(allowed.calls,['permission','location-permission',{path:capturePath,body:{vehicleId,routeId:activeRoute.id}},'camera']);

 const denied=cameraScreen('android',{granted:false});
 press(denied,'Take photo');
 await tick();
 assert.deepEqual(denied.calls,['permission']);
 assert.ok(denied.find(denied.render(),'ErrorText',node=>node.props.message==='Allow camera access to take a photo.'));
});

test('a driver can still save a fresh capture after declining location permission',async()=>{
 const view=cameraScreen('android',{asset:image,locate:false});
 press(view,'Take photo');await tick();
 assert.equal(view.calls.includes('observation'),false);
 press(view,'Save photo');await tick();
 assert.deepEqual(view.calls.at(-1).body.command,{vehicleId,captureId,routeId:activeRoute.id});
 assert.equal(view.calls.at(-1).body.file.uri,image.uri);
 assert.ok(view.find(view.render(),'Text',node=>node.props.children.includes('Photo saved.')));
});

test('the photo card displays only the saved proximity outcome and leaves legacy photos neutral',()=>{
 for(const [captureVerification,expected] of [['NEAR_REPORTED_LOCATION','Near reported location'],['CAMERA_ONLY','Location not checked'],[null,null]]){
  const view=cameraScreen('android',{summary:{currentRoute:activeRoute,photo:{id:vehicleId,receivedAt:'2026-12-04T14:30Z',captureVerification},requests:[]}});
  const visible=view.find(view.render(),'Copy',node=>node.props.children.includes('Taken in app'));
  if(expected)assert.ok(visible.props.children.includes(expected));else assert.equal(visible,null);
 }
});

test('only Save sends a fresh location and scoped photo, and an out-of-area response requires a retake',async()=>{
 const routeId='11111111-1111-4111-8111-111111111111';
 const location={lat:9.12340,lng:38.12340,accuracyMeters:12,observedAt:'2026-12-05T14:02:00.000Z'};
 const view=cameraScreen('android',{
  asset:image,location,uploadError:new ApiError('CARGO_PHOTO_OUTSIDE_LOCATION','Take the photo near the reported location.'),
  summary:{currentRoute:activeRoute,photo:null,requests:[{id:'requested'}]},
 });
 press(view,'Take photo');await tick();
 assert.deepEqual(view.calls.at(-1),'observation');
 press(view,'Cancel');
 assert.equal(view.calls.filter(call=>call.path==='/api/capacity/cargo-space-photos').length,0);
 press(view,'Take photo');await tick();
 press(view,'Save photo');await tick();
 assert.deepEqual(view.calls.at(-1).body.command,{vehicleId,captureId,routeId,location});
 assert.equal(view.find(view.render(),'Button',node=>node.props.message==='Save photo'),null);
 assert.ok(view.find(view.render(),'Button',node=>node.props.message==='Take photo'));
 assert.ok(view.find(view.render(),'ErrorText',node=>node.props.message==='Take the photo near the reported location.'));
});

test('native photos read the current trip and its requests with one summary query',()=>{
 const view=cameraScreen('android',{summary:{currentRoute:activeRoute,photo:null,requests:[{id:'pending'}]}}),tree=view.render();
 assert.deepEqual(view.paths,[vehicleId]);
 assert.ok(view.find(tree,'Copy',item=>item.props.message==='New photo requested'));
 assert.ok(view.find(tree,'Button',item=>item.props.message==='Take photo'));
});

for(const business of [true,false])test((business?'logistics team':'driver')+' cannot access cargo photos without the expected current route',()=>{
 const oldSummary={photo:{id:captureId},requests:[{id:'request'}],routes:[{...activeRoute,current:true,pending:true}]};
 for(const currentRoute of [undefined,null,{id:'changed-route'}]){
  const view=cameraScreen('android',{business,expectedRouteId:activeRoute.id,summary:{...oldSummary,currentRoute}});
  const tree=view.render();
  assert.equal(view.paths.length,1);
  assert.ok(view.find(tree,'Copy',item=>item.props.message==='No current route reported.'));
  assert.equal(view.find(tree,'Button'),null);
  assert.equal(view.find(tree,'PrivateFile'),null);
  assert.deepEqual(view.calls,[]);
 }
});

test('a matching current route allows logistics teams to request or read its photo',()=>{
 const summary={currentRoute:activeRoute,photo:null,request:null};
 const view=cameraScreen('android',{business:true,summary});
 assert.ok(view.find(view.render(),'Button',node=>node.props.message==='Request photo'));
 summary.photo={id:captureId,vehicleId,contentPath:'/api/business-workspaces/'+actorId+'/capacity/photos/'+captureId};
 assert.ok(view.find(view.render(),'PrivateFile'));
 summary.currentRoute=null;
 assert.equal(view.find(view.render(),'PrivateFile'),null);
});

test('a legacy future-only photo request cannot open the camera for a planned route',()=>{
 const next='22222222-2222-4222-8222-222222222222';
 const view=cameraScreen('android',{summary:{photo:null,requests:[],routes:[
  {id:next,label:'B → C',starts:'2026-12-02T23:30:00Z',current:false,pending:true}
 ]}});
 const tree=view.render();
 assert.deepEqual(view.paths,[vehicleId]);
 assert.equal(view.find(tree,'Button',node=>node.props.message==='Take photo'),null);
 assert.ok(view.find(tree,'Copy',node=>node.props.message==='No current route reported.'));
});
