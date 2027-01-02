import {localizedSavedUpdate} from '../../../src/lib/i18n/update-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {parseDriverLocationSelection} from '../../../src/lib/telematics-workspace.ts';
import {locationSourceKind} from '../../../src/lib/location-source.js';
import {nextEditorPrivacyRadius} from '../../../src/lib/location-privacy.js';
import {phoneCapacityRadius} from '../src/location/foreground-capacity.ts';
import {ApiError} from '../src/api/response.ts';

const vehicleId='11111111-1111-4111-8111-111111111111';
function harness({selection,permissionError,platform='android',enroll=async()=>{},capture=async()=>({approximateLat:9.1,approximateLng:38.8,locationPrecisionKm:10,phoneInstallation:{installationId:'local-phone',reportId:'report',observedAt:1000}}),request=async()=>({}),refresh=async()=>{}}={}){
 let slots=[],cursor=0,saved=0,actorId='assigned-driver';
 const calls=[],requestPort=async(path,body)=>{calls.push({path,body});return request(path,body);};
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const useState=initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];};
 const useRef=initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});};
 const input={vehicleId,source:'MOBILE',precisionKm:10,revision:'2026-10-18T12:00:00Z',manualPoint:null,canSetPhoneLocation:true,...selection};
 const ports={React,localizedSavedUpdate,parseDriverLocationSelection,locationSourceKind,ApiError,Platform:{OS:platform},LoadingSpinner:'LoadingSpinner',useState,useRef,useCallback:callback=>callback,AppState:{currentState:'active'},ActivityIndicator:'ActivityIndicator',Pressable:'Pressable',Text:'Text',View:'View',Map:'Map',Camera:'Camera',Marker:'Marker',mapStyle:{},AppIcon:'AppIcon',Button:'Button',Card:'Card',Copy:'Copy',ErrorText:'ErrorText',palette:{blue:'#155eef',ink:'#0b1d3a',muted:'#526375',border:'#cbd5e1'},useLanguage:()=>({t:value=>value}),useAccountQuery:()=>({data:input,error:'',loading:false,reload:async()=>{}}),useAccount:()=>({session:{user:{id:actorId}},request:requestPort}),privacyRadii:[1,3,5,10,20],captureCapacityLocation:capture};
 ports.PhoneCheckPermission='PhoneCheckPermission';
 ports.nextEditorPrivacyRadius=nextEditorPrivacyRadius;
 ports.useLanguage=()=>({t:(message,values={})=>message.replace(/\{(\w+)\}/g,(_,key)=>String(values[key]))});
 const path=new URL('../src/components/driver-location-editor.tsx',import.meta.url),parsed=ts.createSourceFile(path.pathname,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))))+'\nexport {LocationForm};';
 const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};
 ports.captureCapacityLocation=async(radius,mayRequest,ready,reconnect)=>{
  await enroll(reconnect);
  if(permissionError)throw new Error(permissionError);
  reconnect?.onConnected();
  await ready();
  return capture(radius,mayRequest);
 };
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 const truck={id:vehicleId,label:'Local vehicle',location:{coordinate:[38.7,9],updatedAt:'2026-10-18T10:00:00Z'}};
 return {truck,render:()=>{cursor=0;return exports.LocationForm({truck,selection:parseDriverLocationSelection(input,vehicleId),onSaved:()=>saved++,onBusy(){},reload:()=>refresh(input)});},calls,saved:()=>saved,switchAccount:next=>{actorId=next;}};
}
function nodes(tree){if(Array.isArray(tree))return tree.flatMap(nodes);if(!tree||typeof tree!=='object')return[];return[tree,...nodes(tree.props?.children)];}
function find(tree,type,check=()=>true){const value=nodes(tree).find(node=>(node.type===type||node.type?.name===type)&&check(node));assert.ok(value,`${type} missing`);return value;}
async function settle(){await new Promise(resolve=>setImmediate(resolve));}

test('the phone editor uses the quick-update radius and labels the actual last source',async()=>{
 const epoch='1970-01-01T00:00:00+00:00';
 for(const [saved,reported,source,expected] of [
  [undefined,20,'GPS',20],[undefined,20,'MOBILE',20],[undefined,null,null,10],
  [40,40,'GPS',20],[3,20,'GPS',3],[20,3,'MOBILE',20]
 ]){
  const h=harness({selection:saved===undefined?{revision:epoch}:{precisionKm:saved},
   capture:async radius=>({locationPrecisionKm:radius})});
  h.truck.selectedLocationPrecisionKm=saved;
  h.truck.publishedLocationSource=source;
  h.truck.location=reported?{updatedAt:'2026-10-18T10:00:00Z',radius:reported}:null;
  const view=h.render();
  const checked=find(view,'Pressable',node=>node.props.accessibilityState?.checked);
  assert.equal(checked.props.accessibilityLabel,expected+' km');
  assert.equal(phoneCapacityRadius(h.truck),expected);
  if(source){
   const label=source==='GPS'?'GPS device':'Driver’s phone';
   assert.ok(find(view,'Text',node=>node.props.children.includes(label+' · '+reported+' km radius')));
   assert.equal(find(view,'SourceChoice').props.selected,true);
  }
  find(view,'Button',node=>node.props.message==='Use phone location').props.onPress();
  await settle();
  assert.equal(h.calls[0].body.input.precisionKm,expected);
  assert.equal(h.calls[1].body.locationPrecisionKm,expected);
 }
});

test('a refreshed default follows the report until the driver explicitly chooses a radius',()=>{
 const h=harness({selection:{revision:'1970-01-01T00:00:00Z'}});
 const checked=()=>find(h.render(),'Pressable',node=>node.props.accessibilityState?.checked).props.accessibilityLabel;
 assert.equal(checked(),'10 km');
 h.truck.location.radius=20;
 assert.equal(checked(),'20 km');
 find(h.render(),'Pressable',node=>node.props.accessibilityLabel==='5 km').props.onPress();
 h.truck.location.radius=1;
 assert.equal(checked(),'5 km');
});

test('legacy Manual is read-only and requires a deliberate phone choice before any capture or write',async()=>{
 let captures=0;const h=harness({selection:{source:'MANUAL',manualPoint:{latitude:9,longitude:38}},capture:async()=>{captures++;return {};}});const view=h.render();
 assert.equal(nodes(view).some(node=>node.type?.name==='SourceChoice'&&node.props.label==='Manual capacity location'),false);
 assert.equal(nodes(view).some(node=>['Map','Marker'].includes(node.type)),false);
 assert.equal(find(view,'SourceChoice',node=>node.props.label==='Driver’s phone').props.selected,false);
 const save=find(view,'Button',node=>node.props.message==='Use phone location');assert.equal(save.props.disabled,true);
 save.props.onPress();await settle();assert.equal(captures,0);assert.deepEqual(h.calls,[]);assert.equal(h.saved(),0);
 assert.ok(nodes(view).some(node=>node.type==='Text'&&node.props.children.includes('Choose GPS or Phone')));
});

test('denied phone capture preserves the manual source before any source write',async()=>{
 const h=harness({selection:{source:'MANUAL',manualPoint:{latitude:9,longitude:38}},permissionError:'Location permission denied'});
 let view=h.render();find(view,'SourceChoice',node=>node.props.label==='Driver’s phone').props.onPress();view=h.render();
 find(view,'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();view=h.render();
 assert.deepEqual(h.calls,[]);assert.equal(h.saved(),0);assert.equal(find(view,'ErrorText',node=>Boolean(node.props.message)).props.message,'Location permission denied');
});

test('switching back to phone shares an obscured fix after selecting the phone source',async()=>{
 const fix={approximateLat:9.1,approximateLng:38.8,locationPrecisionKm:10,phoneInstallation:{installationId:'local-phone',reportId:'report',observedAt:1000}};
 const h=harness({selection:{source:'MANUAL',manualPoint:{latitude:9,longitude:38}},capture:async()=>{
  assert.equal(h.calls.at(-1)?.body.action,'SOURCE','the phone observes a fix after the server saves the source');
  return fix;
 }});
 let view=h.render();find(view,'SourceChoice',node=>node.props.label==='Driver’s phone').props.onPress();view=h.render();
 find(view,'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();
 assert.equal(h.saved(),1);assert.deepEqual(h.calls,[{path:'/api/mobile/fleet/devices',body:{action:'SOURCE',input:{vehicleId,source:'MOBILE',expectedRevision:'2026-10-18T12:00:00Z',precisionKm:10}}},{path:'/api/mobile/capacity',body:{action:'LOCATION',vehicleId,...fix}}]);
 assert.equal(h.calls.some(call=>call.body?.manualLatitude!=null),false,'raw coordinates never accompany the phone report');
});

test('a failed phone report can retry without replaying the completed source change',async()=>{
 let reports=0;
 const h=harness({selection:{source:'MANUAL',manualPoint:{latitude:9,longitude:38}},request:async(path)=>{if(path==='/api/mobile/capacity'&&++reports===1)throw new Error('Temporary network failure');return {ok:true};}});
 let view=h.render();find(view,'SourceChoice',node=>node.props.label==='Driver’s phone').props.onPress();view=h.render();
 find(view,'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();view=h.render();
 assert.equal(h.saved(),0);
 assert.equal(find(view,'ErrorText',node=>Boolean(node.props.message)).props.message,'Phone source saved, but the location was not shared. Try again.');
 find(view,'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();
 assert.equal(h.saved(),1);
 assert.deepEqual(h.calls.map(call=>call.path),['/api/mobile/fleet/devices','/api/mobile/capacity','/api/mobile/capacity']);
});

test('driver choice is not offered when current assignment permission is absent',()=>{
 const h=harness({selection:{source:'GPS',canSetPhoneLocation:false}}),view=h.render();
 assert.equal(nodes(view).some(node=>node.type?.name==='SourceChoice'),false);
 assert.equal(nodes(view).some(node=>node.type==='Button'&&['Update location','Use phone location'].includes(node.props.message)),false);
});

test('a denied source-change capability cannot capture or write a phone location',()=>{
 const h=harness({selection:{source:null,canChangeLocationSource:false}}),view=h.render();
 assert.equal(nodes(view).some(node=>node.type?.name==='SourceChoice'),false);assert.equal(nodes(view).some(node=>node.type==='Button'&&node.props.message==='Use phone location'),false);assert.deepEqual(h.calls,[]);
});

test('a verified phone conflict requires explicit confirmation to reconnect the selected vehicle',async()=>{
 for(const code of ['PHONE_LOCATION_SUPERSEDED','PHONE_LOCATION_IN_USE']){
  const enrollments=[];
  const h=harness({selection:{source:'GPS'},enroll:async reconnect=>{
   enrollments.push(reconnect);
   if(!reconnect)throw new ApiError(409,code,'Phone conflict');
  }});
  find(h.render(),'SourceChoice',node=>node.props.label==='Driver’s phone').props.onPress();
  find(h.render(),'Pressable',node=>node.props.accessibilityLabel==='5 km').props.onPress();
  const usePhone=()=>find(h.render(),'Button',node=>node.props.message==='Use phone location').props.onPress();
  usePhone();await settle();
  let view=h.render();assert.equal(enrollments.length,1);assert.deepEqual(h.calls,[]);
  assert.ok(find(view,'Copy',node=>node.props.message.includes('replaces the previous phone')&&node.props.message.includes('active shipments in Tracking')));
  assert.equal(nodes(view).some(node=>node.type?.name==='SourceChoice'||node.props.accessibilityLabel==='5 km'),false);
  find(view,'Button',node=>node.props.message==='Cancel').props.onPress();
  view=h.render();assert.equal(nodes(view).some(node=>node.props.message==='Connect this phone'),false);
  assert.equal(find(view,'SourceChoice').props.selected,true);
  assert.equal(find(view,'Pressable',node=>node.props.accessibilityLabel==='5 km').props['aria-checked'],true);
  assert.equal(enrollments.length,1);assert.deepEqual(h.calls,[]);
  usePhone();await settle();
  const confirm=find(h.render(),'Button',node=>node.props.message==='Connect this phone');
  confirm.props.onPress();confirm.props.onPress();await settle();
  assert.equal(enrollments.length,3);
  assert.deepEqual({vehicleId:enrollments[2].vehicleId,actorId:enrollments[2].actorId},{vehicleId,actorId:'assigned-driver'});
  assert.equal(typeof enrollments[2].assertForeground,'function');
  assert.equal(h.saved(),1);
  assert.deepEqual(h.calls.map(call=>call.body.action),['SOURCE','LOCATION']);
  assert.equal(h.calls[0].body.input.precisionKm,5);
 }
});

test('a connected phone reports partial success when saving the source or obtaining the fix fails',async()=>{
 const message='Phone connected, but the location was not shared. Refresh and try again.';
 for(const failure of ['source','capture']){
  const reenrollments=[];let connected=false,failureTriggered=false,refreshes=0;
  const h=harness({enroll:async reconnect=>{
   reenrollments.push(Boolean(reconnect));
   if(reconnect)connected=true;
   else if(!connected)throw new ApiError(409,'PHONE_LOCATION_SUPERSEDED','Phone conflict');
  },request:async(path)=>{
   if(failure==='source'&&path==='/api/mobile/fleet/devices'&&!failureTriggered){
    failureTriggered=true;throw new ApiError(409,'TELEMATICS_CHANGED','Refresh source settings');
   }
  },capture:async()=>{
   if(failure==='capture'&&!failureTriggered){failureTriggered=true;throw Error('GPS fix unavailable');}
   return {approximateLat:9.1,approximateLng:38.8,locationPrecisionKm:10};
  },refresh:async(input)=>{refreshes++;if(failure==='source')input.revision='2026-10-18T12:01:00Z';}});
  const press=label=>find(h.render(),'Button',node=>node.props.message===label).props.onPress();
  press('Use phone location');await settle();press('Connect this phone');await settle();
  assert.equal(h.saved(),0);
  assert.ok(find(h.render(),'ErrorText',node=>node.props.message===message));
  assert.deepEqual(h.calls.map(call=>call.body.action),['SOURCE']);
  press('Refresh location settings');await settle();assert.equal(refreshes,1);
  press('Use phone location');await settle();
  assert.deepEqual(reenrollments,[false,true,false]);
  assert.equal(h.saved(),1);
  assert.deepEqual(h.calls.map(call=>call.body.action),failure==='source'?['SOURCE','SOURCE','LOCATION']:['SOURCE','LOCATION']);
  if(failure==='source')assert.equal(h.calls[1].body.input.expectedRevision,'2026-10-18T12:01:00Z');
 }
});

test('a rejected reconnect cannot display partial success or change location settings',async()=>{
 const h=harness({enroll:async reconnect=>{
  if(reconnect)throw new ApiError(403,'PHONE_LOCATION_UNAVAILABLE','Could not connect this phone');
  throw new ApiError(409,'PHONE_LOCATION_SUPERSEDED','Phone conflict');
 }});
 find(h.render(),'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();
 find(h.render(),'Button',node=>node.props.message==='Connect this phone').props.onPress();await settle();
 assert.ok(find(h.render(),'ErrorText',node=>node.props.message==='Could not connect this phone'));
 assert.deepEqual(h.calls,[]);assert.equal(h.saved(),0);
});

test('another signed-in actor cannot inherit an open reconnect confirmation',async()=>{
 const h=harness({enroll:async()=>{throw new ApiError(409,'PHONE_LOCATION_SUPERSEDED','Phone conflict');}});
 find(h.render(),'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();
 assert.ok(find(h.render(),'Button',node=>node.props.message==='Connect this phone'));
 h.switchAccount('another-driver');
 assert.equal(nodes(h.render()).some(node=>node.props.message==='Connect this phone'),false);
 assert.deepEqual(h.calls,[]);
});

test('a driver cannot replace a locked GPS or be directed to end a partner agreement',async()=>{
 const h=harness({request:async()=>{throw new ApiError(409,'AGREEMENT_GPS_LOCKED','Device reserved');}});
 find(h.render(),'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();
 const view=h.render();
 assert.ok(find(view,'ErrorText',node=>node.props.message==='GPS stays assigned during agreed hours.'));
 assert.equal(nodes(view).some(node=>node.props.message==='Connect this phone'),false);
 assert.equal(h.saved(),0);
});

test('generic location denial or web traffic never offers to replace a phone',async()=>{
 for(const [platform,status,code] of [['android',403,'PHONE_LOCATION_UNAVAILABLE'],['android',403,'FORBIDDEN'],['android',403,'PHONE_LOCATION_SUPERSEDED'],['web',409,'PHONE_LOCATION_IN_USE']]){
  const h=harness({platform,enroll:async()=>{throw new ApiError(status,code,'Could not connect');}});
  find(h.render(),'Button',node=>node.props.message==='Use phone location').props.onPress();await settle();
  const view=h.render();
  assert.ok(find(view,'ErrorText',node=>node.props.message==='Could not connect'));
  assert.equal(nodes(view).some(node=>node.props.message==='Connect this phone'),false);
  assert.deepEqual(h.calls,[]);
 }
});
