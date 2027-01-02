import {customerLinkUuid} from '../src/navigation/customer-app-link.ts';
import {LOCAL_OFFER_HOURS,LOCAL_WORK_RADII} from '../../../src/lib/local-availability.js';
import {dispatchUpdateInput} from '../src/api/dispatch-updates.ts';
import {operationSignals,DEPOT_STAGE_LABELS,DEPOT_STAGES} from '../../../src/lib/capacity-operations.js';
import {CAPACITY_LOAD_CHOICES} from '../../../src/lib/capacity-load-preferences.js';
import {canRequestPlannedTrip} from '../../../src/lib/tracking-sessions/network-origin.js';
import {vehicleConfigurationImage} from '../../../src/lib/vehicle-configurations.ts';
import {focusBounds,signalFocus} from '../src/map/signal-focus.ts';
import {locationWarning,dispatchLocationWarning} from '../src/location/freshness.ts';
import {phoneCapacityRadius} from '../src/location/foreground-capacity.ts';
import {dateOnly} from '../../../src/lib/date-calendar.js';
import {canonicalVehicleNumber} from '../../../src/lib/vehicle-number.js';
import {capacityRouteStyle} from '../../../src/lib/capacity-route-style.js';
import {currentRouteSchedule,routeReportTime,plannedSpaceSummary,availableSpacePercent,emptyShipmentPreferenceLabel} from '../../../src/lib/capacity-space-estimate.js';
import {capacityTripSummary} from '../../../src/lib/capacity-trip-summary.js';
import {capacitySetupSteps,nextCapacitySetup} from '../../../src/lib/capacity-setup.js';
import {capacityMatchMessages} from '../../../src/lib/capacity-offer-decision.js';
import {capacityJourneyInput,capacityJourneyTime,capacityJourneyWindow} from '../../../src/lib/capacity-journey.js';
import {capacityCoverageLabel,preferredCoverageGroupLabel} from '../../../src/lib/capacity-coverage-label.js';
import {localizedSavedUpdate,localizedUpdateLabel} from '../../../src/lib/i18n/update-label.js';
import {vehicleAuthorityUnverified} from '../../../src/lib/public-truck-authority.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {coverageGeometry} from '../src/map/coverage-preview.ts';
import {currentCapacityLocation,currentStopLabel} from '../src/api/capacity.ts';
import {ApiError} from '../src/api/response.ts';
import {workspaceCapabilities,workspaceRoleLabel} from '../src/navigation/destinations.ts';
import {currentDrivingTruck} from '../src/navigation/current-driving-pair.ts';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '../../../src/lib/map-initial-camera.js';
import {markerLocation,signalBounds,signalPaths} from '../src/map/capacity-geometry.ts';
import {focusedMarkers} from '../src/map/focused-markers.ts';
import {capacityMapData,sameCapacityProjection,capacityStatuses,capacityColors,capacitySourceIds,capacityLayerIds,capacityMarkerOffsets} from '../src/map/capacity-clusters.ts';
import {capacityDetailFrame} from '../src/map/capacity-detail-frame.ts';
import {capacityMapColors,capacityStatusPresentation,capacityLocationAreaPaint,markerSpacePlate,markerSpaceText} from '../src/theme/capacity-status-presentation.ts';
import {cargoPhotoCollectionPath} from '../src/api/cargo-space-photo-path.ts';
import {capacityLoadExplanation} from '../../../src/lib/capacity-load-preferences.js';
import {translateMessage} from '../../../src/lib/i18n/core.js';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,locationSourceKind,locationSourceLabel} from '../../../src/lib/location-source.js';

// Real screen state/handlers with native views and transport substituted. This
// proves caller scope, not SQL authorization or native pixels.
function renderer({effects=false}={}){
 const stores=new Map(),cleanups=[];let slots=[],cursor=0;
 const React={createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const hooks={useState:initial=>{const state=slots,index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useMemo:compute=>compute(),useCallback:value=>value,useEffect(effect){if(effects){const index=cursor++;if(!(index in slots)){slots[index]=true;const cleanup=effect();if(cleanup)cleanups.push(cleanup);}}}};
 hooks.useLayoutEffect=hooks.useEffect;
 function compile(path,values,expose=[]){const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};const args={React,...hooks,...values};new Function(...Object.keys(args),'exports',code+'\n'+expose.map(name=>'exports.'+name+'='+name+';').join('\n'))(...Object.values(args),exports);return exports;}
 function resolve(tree,path='root'){if(Array.isArray(tree))return tree.map((child,index)=>resolve(child,`${path}/${index}`));if(!tree||typeof tree!=='object')return tree;if(typeof tree.type==='function'){const id=`${path}:${tree.type.name}:${tree.key||''}`;slots=stores.get(id)||[];stores.set(id,slots);cursor=0;return resolve(tree.type(tree.props),`${id}/content`);}return{...tree,props:{...tree.props,children:resolve(tree.props.children,`${path}/children`)}};}
 return{compile,unmount:()=>{cleanups.splice(0).forEach(cleanup=>cleanup());},render:(component,props={})=>resolve(React.createElement(component,props))};
}
function compileCapacity(view,values){
 const {DriverSignalRail}=view.compile('../src/components/driver-signal-rail.tsx',{...values,useWindowDimensions:()=>({fontScale:1})});
 const updates=view.compile('../src/components/dispatch-updates.tsx',{...values,operationSignals,DEPOT_STAGE_LABELS,DEPOT_STAGES});
 return view.compile('../src/screens/manage-capacity.tsx',{...values,...updates,dispatchUpdateInput,DriverSignalRail,LOCAL_OFFER_HOURS,LOCAL_WORK_RADII,phoneCapacityRadius});
}
function compileDriverHome(view,{useAccountQuery,photoSummary={currentRoute:null,photo:null,requests:[]},...values}){
 const {DriverSignalRail}=view.compile('../src/components/driver-signal-rail.tsx',{useWindowDimensions:()=>({fontScale:1}),...values});
 return view.compile('../src/screens/driver-home.tsx',{FleetShifts:'FleetShifts',DriverActiveTracking:'DriverActiveTracking',useSheetViewport:()=>({maxHeight:550,wide:false}),DriverSignalRail,capacityRouteStyle,phoneCapacityRadius,PracticeEntry:'PracticeEntry',...values,useAccountQuery:path=>{
  const result=useAccountQuery(path);
  return path.startsWith('/api/capacity/cargo-space-photos?')
   ?{...result,data:photoSummary}:result;
 }}).DriverHome;
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,match=()=>true)=>nodes(tree).find(node=>node.type===type&&match(node));
const settle=async()=>{for(let index=0;index<8;index++)await Promise.resolve();};
const vehicleA='11111111-1111-4111-8111-111111111111',vehicleB='22222222-2222-4222-8222-222222222222',driverA='33333333-3333-4333-8333-333333333333',driverB='44444444-4444-4444-8444-444444444444';
const place=label=>({placeRef:label,label,coordinate:[38.7,9.0]});
const service=(vehicleId=vehicleA,driverId=driverA)=>({id:vehicleId,vehicleId,driverId,geometry:'ROUTE',route:[place('Adama'),place('Addis Ababa')],center:place('Adama'),boundary:[]});
const native=Object.fromEntries(['ActivityIndicator','LoadingSpinner','LoadingSkeleton','Redirect','Page','Title','Copy','Card','Button','ErrorText','Choices','Cities','PlacePicker','View','Text','Pressable','ScrollView','KeyboardAvoidingView','Modal','SafeAreaView','Switch','Image','Field','WorkspaceSection','WorkspaceAction','WorkspaceTaskHeader','WorkspaceFact','TrackingMap','Map','Camera','AppIcon','AppLink','TruckLocationSource','CargoSpacePhoto'].map(name=>[name,name]));
const t=(message,values={})=>message.replace(/\{(\w+)\}/g,(match,key)=>String(values[key]??match));
const common={VehicleMarkerImage:'VehicleMarkerImage',RouteStops:'RouteStops',markerSpacePlate,markerSpaceText,locationWarning,dispatchLocationWarning,workspaceRoleLabel,PracticeEntry:'PracticeEntry',PracticeLink:'PracticeLink',TripPlanEditor:'TripPlanEditor',ProviderCorridors:'ProviderCorridors',PartialLoadWarning:'PartialLoadWarning',capacitySetupSteps,nextCapacitySetup,useLocalSearchParams:()=>({}),capacityMatchMessages,capacityJourneyInput,capacityJourneyTime,capacityJourneyWindow,currentRouteSchedule,JourneyTimeFields:'JourneyTimeFields',capacityCoverageLabel,localizedSavedUpdate,CapacityCoverageIndicators:'CoverageIndicators',...native,coverageGeometry,cargoPhotoCollectionPath,availableSpacePercent,emptyShipmentPreferenceLabel,plannedSpaceSummary,routeReportTime,capacityMapColors,canRequestPlannedTrip,currentCapacityLocation,currentStopLabel,locationSourceKind,locationSourceLabel,capacityStatusPresentation,WorkspaceTaskPane:({active,children})=>active?{type:'View',props:{children}}:null,workspaceCapabilities,currentDrivingTruck,PublicImage:'PublicImage',useLanguage:()=>({t,locale:'en'}),StyleSheet:{create:value=>value,absoluteFill:{}},emptyPlace:()=>({placeRef:'',label:'',coordinate:null}),CoveragePreview:'CoveragePreview',palette:{blue:'#155eef',ink:'#0b1d3a',muted:'#526375',border:'#cbd5e1'},useFocusEffect(){},useForegroundRefresh(){},useTripTimeReached:value=>Boolean(value&&Date.parse(value)<Date.now()),locationAreaLabel:area=>area,capacitySharingLabel:value=>value,capacitySharingMode:value=>value,capacityLoadLabel:value=>value,capacityLoadExplanation:value=>value,Platform:{OS:'android'},AppState:{currentState:'active',addEventListener:()=>({remove(){}})},mapStyle:{}};

function regular(options={}){
 const view=renderer({effects:options.effects}),requests=[],paths=[];let data={services:[service(),service(vehicleB,driverB),{...service(),vehicleId:'',driverId:'',id:'legacy'}]},saved=0;
 const account={session:{user:{id:driverA,role:'DRIVER',operatingModel:'OWNER_OPERATOR'}},request:async(path,body)=>{requests.push({path,body});return{ok:true};}};
 const realQuery=options.actualQuery?view.compile('../src/hooks/account-query.ts',{useAccount:()=>account,ApiError,useFocusEffect(){}}).useAccountQuery:null;
 const screen=view.compile('../src/screens/regular-service.tsx',{...common,ApiError,useAccount:()=>account,useAccountQuery:path=>{paths.push(path);const query=realQuery?realQuery(path):null;return{...query,data,error:'',loading:false,reload:async()=>{},reloadConfirmed:options.readback||query?.reloadConfirmed||(()=>Promise.resolve(true))};},Alert:{alert:(_title,_copy,buttons)=>buttons.find(button=>button.style==='destructive').onPress()}}).default;
 return{unmount:view.unmount,render:props=>view.render(screen,{vehicleId:vehicleA,expectedDriverId:driverA,onSaved:()=>saved++,...props}),requests,paths,data:value=>{data=value;},request:handler=>{account.request=handler;},saved:()=>saved};
}

test('native regular editor sends the selected truck and current driver on save and remove',async()=>{
 const view=regular();let tree=view.render();assert.equal(view.paths[0],`/api/mobile/regular-service?vehicleId=${vehicleA}&expectedDriverId=${driverA}`);
 find(tree,'Button',node=>node.props.message==='Edit preferred route').props.onPress();tree=view.render();find(tree,'Cities').props.onChange([place('Bahir Dar'),place('Gondar')]);tree=view.render();find(tree,'Button',node=>node.props.message==='Save preferred route').props.onPress();await settle();
 assert.equal(view.requests.length,1);assert.deepEqual(view.requests[0].body,{action:'SAVE',vehicleId:vehicleA,expectedDriverId:driverA,replaceId:vehicleA,geometry:'ROUTE',routePlaces:[{placeRef:'Bahir Dar'},{placeRef:'Gondar'}],areaCenterPlaceRef:'Adama',areaBoundaryPlaces:[]});
 tree=view.render();find(tree,'Button',node=>node.props.message==='Remove preferred route').props.onPress();tree=view.render();assert.equal(view.requests.length,1,'opening confirmation must not remove the route');find(tree,'Button',node=>node.props.message==='Cancel').props.onPress();tree=view.render();assert.equal(find(tree,'Button',node=>node.props.message==='Remove'),undefined);assert.ok(find(tree,'Button',node=>node.props.message==='Edit preferred route'));
 find(tree,'Button',node=>node.props.message==='Remove preferred route').props.onPress();tree=view.render();find(tree,'Button',node=>node.props.message==='Remove').props.onPress();await settle();assert.deepEqual(view.requests[1].body,{action:'REMOVE',vehicleId:vehicleA,expectedDriverId:driverA,id:vehicleA,confirm:true});assert.equal(view.saved(),2);
});

test('native regular removal failure retains the confirmed route and requires a successful refresh',async()=>{
 const view=regular();view.request(async()=>{throw new ApiError(409,'TRUCK_DRIVER_CHANGED','Truck assignment changed.');});let tree=view.render();find(tree,'Button',node=>node.props.message==='Remove preferred route').props.onPress();tree=view.render();find(tree,'Button',node=>node.props.message==='Remove').props.onPress();await settle();tree=view.render();assert.equal(view.saved(),0);assert.ok(find(tree,'CoveragePreview'),'a failed command must not optimistically remove saved geometry');assert.equal(find(tree,'ErrorText',node=>Boolean(node.props.message)).props.message,'Truck assignment changed.');assert.ok(find(tree,'Copy',node=>node.props.message==='Refresh to check your saved preferred route before trying again.'));assert.ok(find(tree,'Button',node=>node.props.message==='Cancel'));assert.equal(find(tree,'Button',node=>node.props.message==='Remove').props.busy,false);
});

test('native regular editor never guesses an unscoped route and resets draft state per pair',()=>{
 const view=regular();let tree=view.render({vehicleId:'',expectedDriverId:''});assert.equal(view.paths.length,0,'a missing pair cannot fetch a provider-global route');assert.equal(find(tree,'Redirect').props.href,'/fleet');
 tree=view.render();find(tree,'Button',node=>node.props.message==='Edit preferred route').props.onPress();tree=view.render();find(tree,'Cities').props.onChange([place('Unsaved A'),place('Unsaved B')]);
 tree=view.render({vehicleId:vehicleB,expectedDriverId:driverB});find(tree,'Button',node=>node.props.message==='Edit preferred route').props.onPress();tree=view.render({vehicleId:vehicleB,expectedDriverId:driverB});assert.deepEqual(find(tree,'Cities').props.items,service(vehicleB,driverB).route,'another pair does not inherit the draft');
 view.data({services:[{...service(),vehicleId:'',driverId:'',id:'legacy'},service(vehicleA,driverB)]});tree=view.render();assert.equal(find(tree,'Button',node=>node.props.message==='Remove preferred route'),undefined,'ambiguous or other-driver routes cannot be edited as this pair');
});

function sizeToolbar(tree,width){
 const map=find(tree,'View',node=>node.props.testID==='driver-home-map');
 const position=find(map,'View',node=>node.props.onLayout&&find(node,'View',part=>part.props.testID==='driver-signal-toolbar'));
 assert.equal(position.props.pointerEvents,'box-none');
 position.props.onLayout({nativeEvent:{layout:{width}}});
}

test('driver toolbar keeps one row of direct targets and reveals short and full names as space allows',()=>{
 const view=renderer(),opened=[];
 let fontScale=1,language={locale:'en',t};
 const {DriverSignalRail}=view.compile('../src/components/driver-signal-rail.tsx',{...common,useLanguage:()=>language,useWindowDimensions:()=>({fontScale})});
 const props={open:signal=>opened.push(signal),capacityLabel:'Current capacity',plannedLabel:'Planned route',showLocation:true,preferredLabel:'Preferred route',photoLabel:'Current trip photo',showSharing:true};
 const render=()=>view.render(DriverSignalRail,props);
 const measure=width=>render().props.onLayout({nativeEvent:{layout:{width}}});
 const controls=()=>nodes(render()).filter(node=>node.type==='Pressable');
 const text=()=>nodes(render()).filter(node=>node.type==='Text').flatMap(node=>node.props.children);
 const names=['Current capacity','Planned route','Location','Preferred route','Current trip photo','Who can see it?'];
 measure(306);
 assert.equal(render().props.pointerEvents,'box-none');
 const toolbar=find(render(),'View',node=>node.props.testID==='driver-signal-toolbar');
 assert.equal(toolbar.props.style.flexDirection,'row');
 assert.equal(controls().length,6);
 assert.deepEqual(controls().map(node=>node.props.accessibilityLabel),names);
 assert.equal(new Set(controls().map(node=>find(node,'AppIcon').props.name)).size,6);
 assert.deepEqual(text(),[]);
 for(const control of controls()){
  const style=Object.assign({},...control.props.style({pressed:false}));
  assert.ok(style.minWidth>=44&&style.height>=44);
  control.props.onLongPress();assert.deepEqual(text(),[control.props.accessibilityLabel]);
  control.props.onPressOut();assert.deepEqual(text(),[]);
  control.props.onPress();
 }
 assert.deepEqual(opened,['CAPACITY','PLANNED','LOCATION','REGULAR','PHOTO','SHARING']);
 measure(390);
 assert.deepEqual(text(),['Capacity','Plan','Location','Preferred','Photo','Sharing']);
 measure(1200);
 assert.deepEqual(text(),names);
 fontScale=2;
 assert.deepEqual(text(),[]);
 assert.deepEqual(controls().map(node=>node.props.accessibilityLabel),names);
 fontScale=1;
 const catalog=JSON.parse(readFileSync(new URL('../../../src/lib/i18n/messages/am.json',import.meta.url),'utf8'));
 language={locale:'am',t:message=>translateMessage(catalog,message)};
 measure(320);
 assert.deepEqual(text(),[]);
 assert.deepEqual(controls().map(node=>node.props.accessibilityLabel),names.map(language.t));
 measure(390);
 assert.deepEqual(text(),['Capacity','Plan','Location','Preferred','Photo','Sharing'].map(language.t));
});

test('compact toolbar retains translated alerts, keyboard and hover labels, and disabled state',()=>{
 const view=renderer(),catalog=JSON.parse(readFileSync(new URL('../../../src/lib/i18n/messages/so.json',import.meta.url),'utf8'));
 const translate=message=>translateMessage(catalog,message);
 const {DriverSignalRail}=view.compile('../src/components/driver-signal-rail.tsx',{...common,useLanguage:()=>({t:translate}),useWindowDimensions:()=>({fontScale:1})});
 const props={open:()=>assert.fail('hints must not open a signal'),capacityLabel:'Duty status',plannedLabel:'Review route timing',showLocation:true,locationError:true,preferredLabel:'Preferred coverage',photoLabel:'Photo requested',showSharing:true};
 const render=()=>view.render(DriverSignalRail,props);
 render().props.onLayout({nativeEvent:{layout:{width:390}}});
 const controls=()=>nodes(render()).filter(node=>node.type==='Pressable');
 const alerts=()=>controls().filter(node=>find(node,'Text',text=>text.props.children.includes('!'))).map(node=>node.props.accessibilityLabel);
 assert.deepEqual(alerts(),['Review route timing','Location','Photo requested'].map(translate));
 const location=controls()[2],failure=translate('Could not save vehicle location. Please try again.');
 assert.equal(location.props.accessibilityHint,failure);
 location.props.onFocus();
 assert.ok(find(render(),'Text',node=>node.props.children.includes(failure)));
 location.props.onBlur();
 assert.equal(find(render(),'Text',node=>node.props.children.includes(failure)),undefined);
 const preferred=controls()[3],label=translate('Preferred coverage');
 preferred.props.onHoverIn();
 assert.ok(find(render(),'Text',node=>node.props.children.includes(label)));
 preferred.props.onHoverOut();
 assert.equal(find(render(),'Text',node=>node.props.children.includes(label)),undefined);
 Object.assign(props,{disabled:true,plannedLabel:'Planned route',photoLabel:'Current trip photo',locationError:false});
 assert.deepEqual(alerts(),[]);
 assert.ok(controls().every(node=>node.props.disabled&&node.props.accessibilityState.disabled));
});

test('company-driver Home displays only its authorized pair regular overlay and keeps owner-only editing',()=>{
 const view=renderer(),paths=[],truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Assigned truck',plate:'LOCAL',canLocate:false,publishedLocationSource:'GPS',selectedLocationSource:'GPS',location:{coordinate:[38.7,9],radius:20,area:'Adama',updatedAt:'2026-10-13'},current:null,regularServices:[service(),service(vehicleB,driverB),{...service(),driverId:driverB}]};
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:path=>{paths.push(path);return{data:{vehicles:[truck],canPublish:false},error:'',reload:async()=>{}};},useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
 let tree=view.render(screen);assert.equal(find(tree,'TrackingMap').props.regular.length,1);assert.deepEqual(find(tree,'TrackingMap').props.regular[0].places,service().route);assert.ok(!nodes(tree).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Update preferred coverage'),'a fleet driver cannot open the owner-only corridor editor');assert.deepEqual(paths,['/api/mobile/capacity',cargoPhotoCollectionPath(vehicleA)]);
 sizeToolbar(tree,390);tree=view.render(screen);
 assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Current capacity'),undefined);
 const duty=find(tree,'Pressable',node=>node.props.accessibilityLabel==='Duty status');
 assert.ok(nodes(duty).some(node=>node.type==='Text'&&node.props.children.includes(duty.props.accessibilityLabel)));
 duty.props.onPress();
 const dutyReview=view.render(screen);
 assert.equal(find(dutyReview,'CapacityEditor'),undefined,'inspection does not enter the editor');
 find(dutyReview,'Button',node=>node.props.message==='Update duty status').props.onPress();
 assert.equal(find(view.render(screen),'CapacityEditor').props.canPublish,false);
});

test('driver Home offers only the relevant next step for an empty driving assignment',()=>{
 for(const model of ['OWNER_OPERATOR','SELF_MANAGED_DRIVER','FLEET_TRANSPORTER','COMPANY_DRIVER']){
  for(const hasVehicle of [false,true]){
   const view=renderer(),company=model==='COMPANY_DRIVER';
   const session={state:'ACTIVE',user:{id:driverA,role:model==='FLEET_TRANSPORTER'?'TRANSPORTER':'DRIVER',operatingModel:model,drivesTruck:true}};
   const vehicles=hasVehicle?[{id:vehicleA,driverId:''}]:[];
   const screen=compileDriverHome(view,{...common,useAccount:()=>({session}),useAccountQuery:()=>({data:{vehicles},error:''})});
   const tree=view.render(screen),link=find(tree,'AppLink');
   assert.ok(find(tree,'Copy',node=>node.props.message===(company?'Ask your fleet owner to assign your vehicle.':hasVehicle?'Choose the vehicle you drive to report available space.':'Add your vehicle to start reporting available space.')));
   if(company)assert.equal(link,undefined);
   else{
    assert.equal(link.props.message,hasVehicle?'Choose a vehicle':'Add vehicle');
    assert.equal(link.props.href,hasVehicle?'/account?tab=vehicles&setup=assign-self':'/account?tab=vehicles&setup=add-vehicle');
   }
  }
 }
});

test('driver Home clears the pending photo indicator if the current route ends or the request is fulfilled',()=>{
 const view=renderer();
 const truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Assigned vehicle',current:{status:'EMPTY',availabilityGeometry:'ROUTE',route:[place('Adama'),place('Addis Ababa')]}};
 const photoSummary={currentRoute:{id:'current'},requests:[{id:'pending'}],routes:[{current:true,pending:true}]};
 const screen=compileDriverHome(view,{...common,photoSummary,
  useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),
  useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),
  useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),
 });
 const label=()=>find(view.render(screen),'Pressable',node=>['Photo requested','Current trip photo'].includes(node.props.accessibilityLabel))?.props.accessibilityLabel;
 assert.equal(label(),'Photo requested');
 photoSummary.currentRoute=null;
 assert.equal(label(),'Current trip photo');
 photoSummary.currentRoute={id:'current'};
 photoSummary.requests=[];
 assert.equal(label(),'Current trip photo');
});

test('read-only assigned drivers can review the exact load and stop preferences set by the fleet',()=>{
 const view=renderer(),now=new Date().toISOString();
 const current={status:'EMPTY',acceptedLoads:'PTL',acceptsMultiPick:true,acceptsMultiDrop:false,updatedAt:now};
 const truck={id:vehicleA,driverId:driverA,configuration:'Cargo van',current};
 const screen=compileDriverHome(view,{...common,
  useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),
  useAccountQuery:()=>({data:{vehicles:[truck],canPublish:false},error:'',reload:async()=>{}}),
  useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),
 });
 find(view.render(screen),'Pressable',node=>node.props.accessibilityLabel==='Duty status').props.onPress();
 const present=message=>find(view.render(screen),'Copy',node=>[node.props.children].flat().includes(message));
 assert.ok(present('Partial shipments only'));
 assert.ok(present('Accepts multiple pickups'));
 current.acceptsMultiDrop=true;
 assert.ok(present('Accepts multiple pickups and drops'));
 current.acceptsMultiPick=false;
 assert.ok(present('Accepts multiple drops'));
 current.acceptsMultiDrop=false;
 assert.ok(present('No additional stops'));
 assert.equal(find(view.render(screen),'Button',node=>node.props.message==='Edit current capacity'),undefined);
 current.status='OFF_DUTY';
 assert.equal(present('No additional stops'),undefined);
});

test('Driver Home removes the duplicate status strip only for a saved map estimate and keeps its update time in the detail',()=>{
 const view=renderer(),now=new Date().toISOString();
 const current={status:'PARTIAL',availablePercent:60,availablePercentReportedAt:now,updatedAt:now,availabilityGeometry:'ROUTE',route:[place('Adama'),place('Addis Ababa')]};
 const truck={id:vehicleA,driverId:driverA,configuration:'Cargo van',current,publishedLocationSource:'MOBILE',location:{coordinate:[39,9],radius:5,updatedAt:now}};
 const screen=compileDriverHome(view,{...common,
  useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'SELF_MANAGED_DRIVER'}}}),
  useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),
  useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),
 });
 const strip=tree=>find(tree,'Text',node=>node.props.accessibilityLiveRegion==='polite');
 let tree=view.render(screen);
 assert.equal(strip(tree),undefined);
 assert.deepEqual(find(tree,'TrackingMap').props.driverSpace,{percent:60,updated:'Capacity updated: Today'});
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Current capacity').props.onPress();
 tree=view.render(screen);
 assert.ok(find(find(tree,'Modal'),'Text',node=>node.props.children.includes('Capacity updated: Today')));
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close').props.onPress();
 current.availablePercentReportedAt=null;
 tree=view.render(screen);
 assert.equal(strip(tree).props.children[0],'Available space not reported');
 assert.equal(find(tree,'TrackingMap').props.driverSpace,undefined);
 current.status='FULL';
 assert.equal(find(view.render(screen),'TrackingMap').props.driverSpace.percent,0);
 truck.location=null;
 tree=view.render(screen);
 assert.equal(strip(tree).props.children[0],'Available space: 0%');
 assert.equal(find(tree,'TrackingMap').props.driverSpace,undefined);
 current.status='OFF_DUTY';
 assert.equal(strip(view.render(screen)).props.children[0],'Off Duty');
});

test('driver Home shows saved Planned and Preferred coverage without inventing reported location',()=>{
 for(const location of [null,{coordinate:null,radius:20,area:'',updatedAt:''}]){
  const view=renderer(),current={id:'plan',status:'PARTIAL',acceptedLoads:'PTL',sharingMode:'PRIVATE',availabilityGeometry:'ROUTE',route:[place('Adama'),place('Addis Ababa')],boundary:[]};
  const truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Assigned truck',plate:'LOCAL',canLocate:false,canSetManualLocation:false,canSetPhoneLocation:true,publishedLocationSource:'GPS',location,current,regularServices:[service(),service(vehicleB,driverB)]};
  const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
  const tree=view.render(screen),map=find(tree,'TrackingMap');assert.ok(map,'saved coverage must not depend on reported coordinates');assert.equal(map.props.location,null);assert.equal(map.props.coverage.kind,'ROUTE');assert.deepEqual(map.props.coverage.places,current.route);assert.equal(map.props.regular.length,1);assert.deepEqual(map.props.regular[0].places,service().route);
  assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Vehicle location'),undefined);
  find(tree,'Pressable',node=>node.props.accessibilityLabel==='Location').props.onPress();
  const locationReview=view.render(screen);
  const text=nodes(locationReview).filter(node=>node.type==='Text').flatMap(node=>node.props.children||[]).filter(value=>typeof value==='string').join(' ');assert.ok(!text.includes('GPS device'));assert.ok(text.includes('No driver location shared yet'));
  find(locationReview,'Pressable',node=>node.props.accessibilityLabel==='Close').props.onPress();
  truck.current=null;const preferredOnly=view.render(screen);assert.ok(find(preferredOnly,'TrackingMap'));assert.equal(find(preferredOnly,'TrackingMap').props.coverage,undefined);
  truck.regularServices=[];const empty=view.render(screen);assert.equal(find(empty,'TrackingMap'),undefined);assert.ok(find(empty,'Pressable',node=>node.props.accessibilityLabel==='Location'));
 }
});

test('driver Home links to the assigned vehicle sharing record only for account owners',()=>{
 for(const operatingModel of ['OWNER_OPERATOR','SELF_MANAGED_DRIVER','COMPANY_DRIVER']){
  const view=renderer();
  const truck={id:vehicleB,driverId:driverA,label:'Assigned vehicle',location:null,regularServices:[],current:{status:'EMPTY',sharingMode:'PRIVATE',availabilityGeometry:null,route:[],mapRoutes:[]}};
  const user={id:driverA,role:'DRIVER',operatingModel,currentDriverId:driverA,currentDrivenVehicleId:vehicleB};
  const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}})});
  find(view.render(screen),'Pressable',node=>node.props.accessibilityLabel==='Who can see it?').props.onPress();
  const link=find(view.render(screen),'AppLink',node=>node.props.message==='Manage vehicle sharing');
  if(operatingModel==='COMPANY_DRIVER')assert.equal(link,undefined);
  else assert.equal(link.props.href,`/network?view=vehicles&vehicle=${vehicleB}`);
 }
});

test('Home discards an open regular editor when the active driver assignment changes',()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Assigned truck',plate:'LOCAL',canLocate:false,publishedLocationSource:'GPS',selectedLocationSource:'GPS',location:{coordinate:[38.7,9],radius:20,area:'Adama',updatedAt:'2026-10-13'},current:null,regularServices:[service()]};
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'OWNER_OPERATOR',currentDriverId:driverA,currentDrivenVehicleId:vehicleA}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
 let tree=view.render(screen);find(tree,'Pressable',node=>node.props.accessibilityLabel==='Preferred route').props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'RegularService'),undefined);
 find(tree,'Button',node=>node.props.message==='Edit preferred route').props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'RegularService').props.expectedDriverId,driverA);assert.equal(find(tree,'RegularService').props.startEditing,true);assert.equal(find(tree,'Modal').props.visible,true);
 truck.driverId=driverB;tree=view.render(screen);assert.equal(find(tree,'RegularService'),undefined,'a new active pair must not inherit the previous open editor');assert.equal(find(tree,'Modal'),undefined);assert.equal(find(tree,'TrackingMap'),undefined,'a stale session cannot display the new driver’s job as the owner’s own');assert.ok(find(tree,'Copy',node=>node.props.message==='Choose the vehicle you drive to report available space.'));
});

test('driver Home keeps a planned-only map and opens its planner from the itinerary signal',()=>{
 const view=renderer(),mapRoutes=[{kind:'leg',places:[place('Adama'),place('Addis Ababa')]}];
 const truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',location:null,regularServices:[],current:{status:'EMPTY',availabilityGeometry:null,route:[],mapRoutes}};
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
 const map=find(view.render(screen),'TrackingMap');assert.deepEqual(map.props.additionalRoutes,mapRoutes);
 assert.equal(map.props.location,null);assert.equal(map.props.coverage,undefined);
 map.props.onPlannedPress();
 const planning=view.render(screen);
 assert.equal(find(planning,'Modal').props.visible,true);
 assert.equal(find(planning,'TripPlanEditor').props.vehicle,vehicleA);
});

test('driver Home lists every authorized preference and focuses just the chosen route or area',()=>{
 const own=service(),inherited={id:'inherited',kind:'preferred',places:[place('Sebeta'),place('Holeta')]};
 const area={id:'boundary',kind:'preferred',geometry:'RADIUS',places:[place('Adama'),place('Bishoftu'),place('Mojo')]};
 for(const operatingModel of ['COMPANY_DRIVER','OWNER_OPERATOR','SELF_MANAGED_DRIVER']){
  const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',location:null,
   regularServices:[own,service(vehicleB,driverB)],current:{status:'EMPTY',route:[],mapRoutes:[inherited,area,{kind:'preferred',places:own.route.toReversed()}]}};
  const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel}}}),
   useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),
   useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),RegularService:'RegularService'});
  const draw=()=>view.render(screen);
  const press=label=>find(draw(),'Pressable',node=>node.props.accessibilityLabel===label).props.onPress();
  const map=()=>find(draw(),'TrackingMap').props;
  const edit=()=>find(draw(),'Button',node=>node.props.message.startsWith('Edit preferred'));
  press('Preferred coverage');
  const sheet=find(draw(),'Modal');
  const rows=nodes(sheet).filter(node=>node.type==='Pressable'&&node.props.accessibilityLabel.startsWith('Preferred'));
  assert.deepEqual(rows.map(node=>node.props.accessibilityLabel),[
   'Preferred route · Adama ↔ Addis Ababa','Preferred route · Sebeta ↔ Holeta','Preferred area · Adama · Bishoftu · Mojo',
  ]);
  assert.deepEqual(rows.map(node=>node.props.style[1].borderLeftColor),[capacityRouteStyle('regular').color,capacityRouteStyle('regular',1).color,capacityRouteStyle('area').color]);
  assert.equal(map().focus,undefined);
  assert.equal(edit(),undefined);
  press('Preferred area · Adama · Bishoftu · Mojo');
  assert.equal(map().focus,'REGULAR');assert.equal(map().preferredIndex,2);
  assert.ok(find(draw(),'Copy',node=>node.props.children.includes('Adama · Bishoftu · Mojo')));
  assert.equal(edit(),undefined);
  find(draw(),'Modal').props.onRequestClose();
  assert.equal(map().focus,undefined);
  press('Preferred route · Adama ↔ Addis Ababa');
  assert.equal(map().preferredIndex,0);
  assert.equal(Boolean(edit()),operatingModel!=='COMPANY_DRIVER');
  press('Back');
  press('Preferred route · Sebeta ↔ Holeta');
  assert.equal(edit(),undefined);
  truck.current.mapRoutes=[area,inherited];
  assert.equal(map().preferredIndex,2,'the same inherited route stays selected after reordering');
  assert.deepEqual(find(draw(),'RouteStops',n=>n.props.kind==='regular'&&n.props.routeIndex===1).props.stops,['Sebeta','Holeta']);
  truck.current.mapRoutes=[];
  draw();
  assert.equal(find(draw(),'Modal').props.visible,false,'removing the chosen route must not substitute the editable one');
  assert.equal(map().focus,undefined);
  press('Preferred route');
  assert.equal(map().focus,'REGULAR','a single preference still opens immediately');
  press('Close');
  truck.current.mapRoutes=[inherited];
  press('Preferred routes');
  press('Preferred route · Sebeta ↔ Holeta');
  assert.equal(map().preferredIndex,1);assert.equal(edit(),undefined);
  press('Close');
  assert.equal(map().focus,undefined);
 }
});

test('driver Home reads inherited fleet corridors from the map and only an authorized pair can edit its own preference',()=>{
 const own=service(),inherited=[place('Sebeta'),place('Holeta')],area=[...inherited,place('Burayu')];
 for(const operatingModel of ['COMPANY_DRIVER','OWNER_OPERATOR']){
  const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',location:null,regularServices:[own],current:{status:'EMPTY',route:[],mapRoutes:[
   {kind:'preferred',places:[...own.route].reverse()}, {kind:'preferred',places:inherited},
  ]}};
  const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel,currentDriverId:driverA,currentDrivenVehicleId:vehicleA}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
  const map=find(view.render(screen),'TrackingMap');assert.deepEqual(map.props.additionalRoutes,[]);
  assert.deepEqual(map.props.regular.map(entry=>entry.places),[own.route,inherited]);
  map.props.onPreferredPress(1);
  const read=view.render(screen);
  assert.deepEqual(find(read,'RouteStops',n=>n.props.kind==='regular').props.stops,['Sebeta','Holeta']);
  assert.equal(find(read,'Button',node=>node.props.message==='Edit preferred route'),undefined);
  find(read,'Pressable',node=>node.props.accessibilityLabel==='Close').props.onPress();
  find(view.render(screen),'TrackingMap').props.onPreferredPress(0);
  const edit=find(view.render(screen),'Button',node=>node.props.message==='Edit preferred route');
  assert.equal(Boolean(edit),operatingModel==='OWNER_OPERATOR');
  find(view.render(screen),'Pressable',node=>node.props.accessibilityLabel==='Close').props.onPress();
  truck.regularServices=[{...own,geometry:'RADIUS',boundary:area}];
  find(view.render(screen),'TrackingMap').props.onPreferredPress(0);
  const areaRead=view.render(screen);
  assert.ok(find(areaRead,'Copy',node=>node.props.children.includes('Sebeta · Holeta · Burayu')));
  assert.equal(Boolean(find(areaRead,'Button',node=>node.props.message==='Edit preferred area')),operatingModel==='OWNER_OPERATOR');
 }
});

test('returning to driver Home keeps the map visible while the cached assignment cannot open a signal',()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Cargo van',canLocate:false,publishedLocationSource:'GPS',location:{coordinate:[38.7,9],radius:20,area:'Adama',updatedAt:'2026-10-13'},current:null,regularServices:[service()]};
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'OWNER_OPERATOR'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:''}),RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
 view.render(screen,{active:false});
 const checking=view.render(screen,{active:true});
 assert.ok(find(checking,'TrackingMap'));
 assert.equal(find(checking,'TrackingMap').props.onPreferredPress,undefined);
 const capacity=find(checking,'Pressable',node=>node.props.accessibilityLabel==='Current capacity');
 assert.equal(capacity.props.accessibilityState.disabled,true);
 capacity.props.onPress();
 assert.equal(find(view.render(screen,{active:true}),'Modal').props.visible,false);
});

test('same-assignment parent read failure preserves the open driver draft while cleared authority removes it',()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Cargo van',canLocate:false,selectedLocationSource:'GPS',publishedLocationSource:'GPS',location:{coordinate:[38.7,9],radius:10,area:'Saved area'},current:{status:'PARTIAL',availabilityGeometry:'ROUTE',route:[place('Adama'),place('Addis Ababa')],availablePercent:40},regularServices:[]};
 let error='',vehicles=[truck];
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'OWNER_OPERATOR'}}}),useAccountQuery:()=>({data:{vehicles,canPublish:true},error,reload:async()=>{},reloadConfirmed:async()=>false}),useCapacityLocation:()=>({busy:false,error:''}),CapacityEditor:'CapacityEditor'});
 let tree=view.render(screen);find(tree,'Pressable',node=>node.props.accessibilityLabel==='Current capacity').props.onPress();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit current capacity').props.onPress();
 error='Parent read unavailable.';tree=view.render(screen);assert.equal(find(tree,'Modal').props.visible,true);assert.ok(find(tree,'CapacityEditor'));
 assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Current capacity').props.disabled,true);
 vehicles=[];tree=view.render(screen);assert.equal(find(tree,'CapacityEditor'),undefined);assert.equal(find(tree,'Modal'),undefined);
});

test('driver Home distinguishes the next phone radius from an old report without repeating identical settings',()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Cargo van',canLocate:true,selectedLocationSource:'MOBILE',current:null,regularServices:[]};
 let shares=0;
 const screen=compileDriverHome(view,{...common,
  useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),
  useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),
  useCapacityLocation:()=>({busy:false,error:'',shareLocation(){shares++;}})});
 find(view.render(screen),'Pressable',node=>node.props.accessibilityLabel==='Location').props.onPress();
 function inspect(source,radius,selected){
  truck.publishedLocationSource=source;truck.selectedLocationPrecisionKm=selected;
  truck.location=radius?{coordinate:[38.7,9],radius,area:'Adama',updatedAt:'2027-01-01T00:00:00Z'}:null;
  const modal=find(view.render(screen),'Modal',node=>node.props.visible);
  const copy=nodes(modal).filter(node=>['Text','Copy'].includes(node.type)).map(node=>node.props.children.join(''));
  return {copy,button:find(modal,'Button')};
 }
 let state=inspect(null,null,undefined);
 assert.ok(state.copy.includes('Location privacy radius · 10 km'));
 assert.ok(!state.copy.includes('Last reported area'));
 assert.equal(state.button.props.message,'Share vehicle location');
 state=inspect('MOBILE',40,undefined);
 assert.ok(state.copy.includes('Last reported area'));
 assert.ok(state.copy.includes('Driver’s phone · 40 km radius'));
 assert.ok(state.copy.includes('Location privacy radius · 20 km'));
 assert.equal(state.button.props.message,'Refresh vehicle location');
 state=inspect('MOBILE',20,3);
 assert.ok(state.copy.includes('Location privacy radius · 3 km'));
 state=inspect('MOBILE',3,3);
 assert.ok(!state.copy.some(text=>/Last reported area|Location privacy radius/.test(text)));
 assert.ok(state.copy.includes('Driver’s phone · 3 km radius'));
 state=inspect('GPS',20,5);
 assert.ok(state.copy.includes('GPS device · 20 km radius'));
 assert.ok(state.copy.includes('Location source · Driver’s phone · 5 km radius'));
 assert.equal(state.button.props.message,'Update from this phone');
 assert.equal(shares,0);
 state.button.props.onPress();assert.equal(shares,1);
 truck.selectedLocationSource='GPS';
 state=inspect('GPS',20,5);
 assert.equal(state.button,undefined);
 assert.ok(!state.copy.some(text=>text.includes('Location privacy radius')));
});

test('driver Home reserves vehicle identity for the assigned vehicle editor',()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Cargo van',platformNumber:'LG-VEH-D0026',plate:'LOCAL',canLocate:false,canSetManualLocation:false,canSetPhoneLocation:true,location:null,current:null,regularServices:[]};
 const screen=compileDriverHome(view,{...common,DriverLocationEditor:'DriverLocationEditor',useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
 sizeToolbar(view.render(screen),390);
 let tree=view.render(screen);
 const capacity=find(tree,'Pressable',node=>node.props.accessibilityLabel==='Current capacity');
 const location=find(tree,'Pressable',node=>node.props.accessibilityLabel==='Location');
 const vehicleNumberNode=node=>node.type==='Text'&&node.props.children.includes('LG-VEH-D0026');
 const hiddenEditor=find(tree,'Modal',node=>!node.props.visible);
 assert.deepEqual(nodes(tree).filter(vehicleNumberNode),nodes(hiddenEditor).filter(vehicleNumberNode));
 assert.equal(find(tree,'Text',node=>node.props.children.includes('LOCAL')),undefined);
 assert.ok(nodes(capacity).some(node=>node.type==='Text'&&node.props.children.includes(capacity.props.accessibilityLabel)));
 assert.ok(nodes(location).some(node=>node.type==='Text'&&node.props.children.includes('Location')));
 assert.ok(!nodes(tree).some(node=>node.type==='Text'&&node.props.children.some(value=>['Available space','Truck location'].includes(value))));
 location.props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'Modal').props.visible,true);
 assert.equal(find(tree,'DriverLocationEditor'),undefined);
 assert.ok(!nodes(find(tree,'Modal',node=>node.props.visible)).some(vehicleNumberNode));
 find(tree,'Button',node=>node.props.message==='Edit location source').props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'DriverLocationEditor').props.truck.id,vehicleA);
 assert.ok(nodes(find(tree,'Modal',node=>node.props.visible)).some(vehicleNumberNode));
 truck.platformNumber='';tree=view.render(screen);
 assert.ok(find(tree,'Text',node=>node.props.children.includes('LOCAL')));
});

test('selected fleet capacity exposes Usual routes only for the selected assigned pair and an owner',()=>{
 const view=renderer();let operatingModel='FLEET_OWNER';
 const truck=(id,driverId)=>({id,driverId,driver:driverId?'Assigned driver':'',label:'Fleet truck',plate:'LOCAL',canLocate:false,current:null,location:null,regularServices:[service(id,driverId)]});
 let vehicles=[truck(vehicleA,driverA),truck(vehicleB,driverB)];
 const screen=compileCapacity(view,{...common,RegularService:'RegularService',ProfileSetup:'ProfileSetup',useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:operatingModel==='COMPANY_DRIVER'?'DRIVER':'TRANSPORTER',operatingModel,ownsProviderAccount:operatingModel!=='COMPANY_DRIVER',canManageFleet:operatingModel!=='COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles,canPublish:false,profilePublished:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:''}),capacitySharingMode:()=> 'PUBLIC',CAPACITY_SHARING_CHOICES:[],CAPACITY_LOAD_CHOICES:[],privacyRadii:[20]}).default;
 let tree=view.render(screen,{embedded:true,vehicleId:vehicleB});
 assert.equal(find(tree,'RegularService'),undefined,'opening a vehicle does not expose a second, duplicate route editor');
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Update preferred coverage').props.onPress();tree=view.render(screen,{embedded:true,vehicleId:vehicleB});
 assert.equal(find(tree,'Modal').props.visible,true);const routeEditor=find(tree,'RegularService');assert.equal(routeEditor.props.vehicleId,vehicleB);assert.equal(routeEditor.props.expectedDriverId,driverB);
 assert.equal(find(tree,'AppLink',node=>node.props.href==='/regular-service'),undefined,'the fleet entry cannot open an unscoped editor');
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close capacity editor').props.onPress();tree=view.render(screen,{embedded:true,vehicleId:vehicleB});operatingModel='COMPANY_DRIVER';tree=view.render(screen,{embedded:true,vehicleId:vehicleB});assert.equal(find(tree,'RegularService'),undefined,'assigned company drivers retain location/duty controls without regular mutations');assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Update preferred coverage'),undefined);find(tree,'Pressable',node=>node.props.accessibilityLabel==='Update duty status').props.onPress();tree=view.render(screen,{embedded:true,vehicleId:vehicleB});assert.equal(find(tree,'Modal').props.visible,true);assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close capacity editor'));
 operatingModel='FLEET_OWNER';vehicles=[truck(vehicleB,'')];tree=view.render(screen,{embedded:true,vehicleId:vehicleB});assert.equal(find(tree,'RegularService'),undefined,'an unassigned truck cannot own a new regular route');
});

test('Account settings has no provider-wide regular editor while preserving the profile and documents',()=>{
 const view=renderer(),screen=view.compile('../src/screens/account-settings.tsx',{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'TRANSPORTER',name:'Local provider'},access:{granted:true}},busy:false}),hasWorkspace:()=>true,accountSections:()=>['PROFILE'],Profile:'Profile',RegularService:'RegularService',Documents:'Documents',AccountDetails:'AccountDetails',ExampleVisibilitySetting:'ExampleVisibilitySetting',Security:'Security',DriverPhoto:'DriverPhoto'}).default;
 let tree=view.render(screen);assert.equal(find(tree,'RegularService'),undefined);assert.equal(find(tree,'Profile'),undefined);find(tree,'WorkspaceAction',node=>node.props.message==='Transporter profile').props.onPress();tree=view.render(screen);assert.ok(find(tree,'Profile'));find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(screen);find(tree,'WorkspaceAction',node=>node.props.message==='Transporter documents').props.onPress();tree=view.render(screen);assert.ok(find(tree,'Documents'));
});

test('profile editor omits stale Services from the UI and from its saved command',async()=>{
 const view=renderer(),requests=[],profile={headline:'Local headline',about:'Authored About',services:'Legacy services must stay stored',basePlaceRef:'Adama',basePlaceLabel:'Adama',baseRegionCode:'AMHARA',contactPhone:'',contactWhatsapp:'',contactEmail:'',contactWebsite:'',showContactPhone:false,showContactWhatsapp:false,showContactEmail:false,showContactWebsite:false,published:true},workspace={profile,regions:[],name:'Local provider',handle:'local-provider',imageUrl:'',customImage:false};
 const screen=view.compile('../src/screens/profile.tsx',{...common,WorkspaceTabs:'WorkspaceTabs',WorkspaceTaskPane:({active,children})=>active?children:null,apiOrigin:'https://local.test',useAccount:()=>({session:{user:{id:driverA}},request:async(path,body)=>{requests.push({path,body});return workspace;}}),useAccountQuery:()=>({data:workspace,error:'',loading:false}),useFileSelection:()=>({file:null,setFile(){}}),PrivateFile:'PrivateFile',FilePicker:'FilePicker',uploadBody(){},Alert:{alert(){}}}).default;
 let tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='Transport services'),undefined);find(tree,'Button',node=>node.props.message==='Edit transporter profile').props.onPress();tree=view.render(screen);find(tree,'Field',node=>node.props.message==='About your business').props.onChangeText('Updated authored About');tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Save transporter profile').props.onPress();await settle();assert.equal(requests[0].body.about,'Updated authored About');assert.equal(Object.hasOwn(requests[0].body,'services'),false);assert.equal(Object.hasOwn(requests[0].body,'basePlaceLabel'),false);
});


test('selected Fleet capacity keeps its map in first use and provides four focused owner tasks',()=>{
 const view=renderer(),pauses=[],truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Fleet truck',plate:'LOCAL',configuration:'Box truck',canLocate:true,canSetManualLocation:false,canSetPhoneLocation:true,location:null,current:null,regularServices:[]};
 const screen=compileCapacity(view,{...common,RegularService:'RegularService',ProfileSetup:'ProfileSetup',useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true,profilePublished:false},error:'',reload:async()=>{}}),useCapacityLocation:(_truck,paused)=>{pauses.push(paused);return{busy:false,error:''};},capacitySharingMode:()=> 'PUBLIC',CAPACITY_SHARING_CHOICES:[],CAPACITY_LOAD_CHOICES:[],privacyRadii:[20]}).default;
 let tree=view.render(screen,{embedded:true,vehicleId:vehicleA,active:false});assert.equal(pauses.at(-1),true);
 let map=find(tree,'TrackingMap');assert.ok(map,'first use still renders the map');assert.equal(map.props.fill,true);assert.equal(map.props.location,null,'no device fix is invented');assert.equal(map.props.vehicleConfiguration,'Box truck');assert.equal(map.props.regular.length,0);assert.ok(find(tree,'Text',node=>node.props.children?.includes?.('No signal on the map yet')));assert.equal(find(tree,'ProfileSetup'),undefined,'account setup does not leak into a vehicle task');
 for(const label of ['Update current capacity','Update sharing settings','Update preferred coverage','Set vehicle location'])assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel===label),`${label} is reachable from the map`);
 assert.equal(find(tree,'Field'),undefined,'opening Fleet does not start editing');
 tree=view.render(screen,{embedded:true,vehicleId:vehicleA,active:true});assert.equal(pauses.at(-1),false);
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Update current capacity').props.onPress();tree=view.render(screen,{embedded:true,vehicleId:vehicleA,active:true});assert.equal(find(tree,'Modal').props.visible,true);assert.ok(find(tree,'TrackingMap'),'the selected map stays mounted underneath the editor');assert.ok(find(tree,'Button',node=>node.props.message==='Save current capacity'));assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close capacity editor'));
 for(const heading of ['Current capacity','Shipments accepted','Current route'])assert.ok(find(tree,'Text',node=>node.props.children===heading||(Array.isArray(node.props.children)&&node.props.children.includes(heading))),`${heading} gives the capacity task a clear place in the workflow`);
 for(const icon of ['truck','boxes','route'])assert.ok(find(tree,'AppIcon',node=>node.props.name===icon),`${icon} identifies a capacity section`);
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close capacity editor').props.onPress();tree=view.render(screen,{embedded:true,vehicleId:vehicleA,active:true});assert.equal(find(tree,'Modal').props.visible,false);assert.ok(find(tree,'TrackingMap'));
});

test('owner map preserves the route and keeps the plan shortcut for an ended journey',()=>{
 const view=renderer(),route=[place('Adama'),place('Addis Ababa')],current={status:'EMPTY',journeyEndAt:'2025-01-01T12:00:00Z',visibility:'PRIVATE',sharingMode:'PRIVATE',exclusiveEmail:'',exclusiveName:'',updatedAt:'2026-10-20T12:00:00Z',acceptedLoads:'FTL',availabilityGeometry:'ROUTE',route,boundary:[],areaCenter:place('Adama'),acceptsMultiPick:false,acceptsMultiDrop:false};
 const truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Fleet truck',plate:'LOCAL',configuration:'Box truck',canLocate:false,location:null,current,regularServices:[]};
 const screen=compileCapacity(view,{...common,RegularService:'RegularService',ProfileSetup:'ProfileSetup',useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true,profilePublished:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:''}),capacitySharingMode:()=> 'PRIVATE',CAPACITY_SHARING_CHOICES:[['PRIVATE','Private']],CAPACITY_LOAD_CHOICES:[],privacyRadii:[20]}).default;
 let tree=view.render(screen,{embedded:true,vehicleId:vehicleA,active:true});let map=find(tree,'TrackingMap');assert.deepEqual(map.props.coverage.places,route);assert.equal(map.props.coverage.partial,false);assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Update sharing settings').props.disabled===false);
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Update sharing settings').props.onPress();tree=view.render(screen,{embedded:true,vehicleId:vehicleA,active:true});assert.equal(find(tree,'Modal').props.visible,true);assert.ok(find(tree,'AppLink',node=>node.props.message==='Manage vehicle sharing'));assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity'||node.props.message==='Save sharing settings'),undefined,'sharing grants must not reset the active report');assert.equal(find(find(tree,'Modal'),'Text',node=>node.props.children==='Current capacity'||(Array.isArray(node.props.children)&&node.props.children.includes('Current capacity'))),undefined,'the Sharing editor does not repeat Current capacity controls');assert.ok(find(tree,'TrackingMap'),'saved geometry stays mounted beneath the focused task');
 const props={embedded:true,vehicleId:vehicleA,active:true};
 const title=message=>find(find(tree,'Modal'),'Text',node=>node.props.accessibilityRole==='header'&&node.props.children.includes(message));
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close capacity editor').props.onPress();tree=view.render(screen,props);
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Update current capacity').props.onPress();tree=view.render(screen,props);
 assert.ok(title('Update current capacity'));
 find(tree,'TripPlanEditor').props.onOpenChange(true);tree=view.render(screen,props);
 assert.ok(title('Planned route'));assert.equal(find(tree,'TripPlanEditor').props.showHeading,false);
 assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity'),undefined);
 find(tree,'TripPlanEditor').props.onOpenChange(false);tree=view.render(screen,props);
 assert.ok(title('Update current capacity'));assert.ok(find(tree,'Button',node=>node.props.message==='Save current capacity'));
});

const currentArea=status=>({status,visibility:'PRIVATE',sharingMode:'PRIVATE',updatedAt:'2026-10-26',acceptedLoads:'BOTH',availabilityGeometry:'RADIUS',route:[place('Addis Ababa'),place('Adama')],boundary:[place('Sululta'),place('Bishoftu'),place('Sebeta')],areaCenter:place('Addis Ababa'),acceptsMultiPick:true,acceptsMultiDrop:false});
function capacityEditor(current,locale='en',changes={},request=async()=>({ok:true})){
 const view=renderer(),requests=[],truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',canLocate:false,publishedLocationSource:'GPS',selectedLocationSource:'GPS',location:{coordinate:[38.7,9],radius:10,area:'Saved reported point',updatedAt:'2026-10-26'},current,...changes};
 const catalog=locale==='en'?{}:JSON.parse(readFileSync(new URL(`../../../src/lib/i18n/messages/${locale}.json`,import.meta.url),'utf8'));
 const component=compileCapacity(view,{...common,ApiError,capacityLoadExplanation,useLanguage:()=>({locale,t:(message,values)=>translateMessage(catalog,message,values)}),RegularService:'RegularService',ProfileSetup:'ProfileSetup',useAccount:()=>({request:async(path,body)=>{requests.push({path,body});return request(path,body);}}),capacitySharingMode:()=> 'PRIVATE',CAPACITY_SHARING_CHOICES:[['PRIVATE','Private']],CAPACITY_LOAD_CHOICES,privacyRadii:[1,3,5,10,20]}).CapacityEditor;
 const props={truck,canPublish:true,section:'CAPACITY',confirmRefresh:async()=>true,onSaved(){},onCancel(){}};
 return{render:(next={})=>view.render(component,{...props,...next}),requests};
}
const currentChoice=(tree,label)=>find(tree,'Pressable',node=>node.props.accessibilityRole==='radio'&&node.props.accessibilityLabel===label);

test('an assigned driver can distinguish a full truck from a driver who is off duty in My vehicle',()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Fleet truck',current:{status:'FULL'}};
 const listing=compileCapacity(view,{...common,Documents:'Documents',
  useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',ownsProviderAccount:false}}}),
  useAccountQuery:()=>({data:{vehicles:[truck]},error:''})
 }).default;
 assert.ok(find(view.render(listing),'Copy',node=>node.props.children.includes('Full')));
 truck.current.status='OFF_DUTY';
 assert.ok(find(view.render(listing),'Copy',node=>node.props.children.includes('Off Duty')));
});

test('opening planned routes focuses that task and returning preserves the current estimate draft',()=>{
 const editor=capacityEditor({...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',availablePercent:40,availablePercentReportedAt:'2026-10-26'});
 let tree=editor.render();
 const draft=find(tree,'Field',node=>node.props.keyboardType==='number-pad');
 assert.ok(draft);draft.props.onChangeText('32');
 find(tree,'TripPlanEditor').props.onOpenChange(true);tree=editor.render();
 assert.equal(find(tree,'TripPlanEditor').props.open,true);
 assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity'),undefined);
 find(tree,'TripPlanEditor').props.onOpenChange(false);tree=editor.render();
 assert.equal(find(tree,'Field',node=>node.props.keyboardType==='number-pad').props.value,'32');
 assert.equal(editor.requests.length,0);
});

test('an open native capacity form submits only the review that the transporter actually saw',async()=>{
 for(const opened of [undefined,'first-loading-event']){
  const editor=capacityEditor({...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',availablePercent:40,availablePercentReportedAt:'2026-10-26'});
  const tree=editor.render({reviewEvent:opened});
  find(tree,'Switch',node=>node.props.accessibilityLabel==='I confirmed the available space').props.onValueChange(true);
  const refreshed=editor.render({reviewEvent:'second-loading-event'});
  find(refreshed,'Button',node=>node.props.message==='Save current capacity').props.onPress();
  await settle();
  assert.equal(editor.requests[0].body.confirmSpace,true);
  assert.equal(editor.requests[0].body.capacityReviewEvent,opened);
 }
});

test('a timed-out current capacity save reviews the latest report without claiming a matching update',async()=>{
 const opened={...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',id:'opened-report',availablePercent:40,availablePercentReportedAt:'2026-10-26'};
 const latest={...opened,id:'another-report',availablePercent:62};
 let saved=0;
 const editor=capacityEditor(opened,'en',{},async(_path,body)=>{
  if(body)throw new ApiError(0,'REQUEST_TIMEOUT','The request took too long.');
  return {canPublish:true,vehicles:[{id:vehicleA,driverId:driverA,current:latest}]};
 });
 const render=()=>editor.render({onSaved:()=>saved++});
 const save=tree=>find(tree,'Button',node=>node.props.message==='Save current capacity');
 find(render(),'Field',node=>node.props.message==='Available space').props.onChangeText('62');
 save(render()).props.onPress();await settle();
 const tree=render();
 assert.equal(saved,0);
 assert.equal(save(tree).props.disabled,true);
 assert.ok(find(tree,'ErrorText',node=>node.props.message.startsWith('Check the latest report')));
 assert.ok(find(tree,'Copy',node=>node.props.children.includes('Available space: 62%')));
 assert.equal(find(tree,'Field',node=>node.props.message==='Available space').props.value,'62');
 assert.equal(find(tree,'Button',node=>node.props.message==='Continue editing'),undefined);
 save(tree).props.onPress();await settle();
 assert.deepEqual(editor.requests.map(({path,body})=>[path,body?.expectedReportId]),[
  ['/api/mobile/capacity','opened-report'],['/api/mobile/capacity',undefined],
 ]);
});

for(const status of [408,503,504])test(`current capacity ${status} requires authoritative readback before a repeated save`,async()=>{
 const opened={...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',id:'opened-report',availablePercent:40,availablePercentReportedAt:'2026-10-26'};
 let saved=0,parentRefreshes=0;
 const editor=capacityEditor(opened,'en',{},async(_path,body)=>{
  if(body)throw new ApiError(status,'UNAVAILABLE','The service could not confirm this update.');
  return {canPublish:true,vehicles:[{id:vehicleA,driverId:driverA,current:{...opened,id:'committed-report',availablePercent:62}}]};
 });
 const render=()=>editor.render({onSaved:()=>saved++,confirmRefresh:async()=>{parentRefreshes++;return true;}});
 const save=tree=>find(tree,'Button',node=>node.props.message==='Save current capacity');
 find(render(),'Field',node=>node.props.message==='Available space').props.onChangeText('62');
 save(render()).props.onPress();await settle();
 assert.equal(save(render()).props.disabled,true);
 assert.equal(parentRefreshes,1);
 assert.equal(saved,0);
 assert.ok(find(render(),'Copy',node=>node.props.children.includes('Available space: 62%')));
 save(render()).props.onPress();await settle();
 assert.equal(editor.requests.filter(row=>row.body).length,1);
});

test('unknown current-capacity outcome remains busy until its parent workspace refresh finishes',async()=>{
 const opened={...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',id:'opened-report',availablePercent:40,availablePercentReportedAt:'2026-10-26'};
 let release;const parent=new Promise(resolve=>{release=resolve;}),busy=[];
 const editor=capacityEditor(opened,'en',{},async(_path,body)=>{if(body)throw new ApiError(503,'UNAVAILABLE','Try again.');return {canPublish:true,vehicles:[{id:vehicleA,driverId:driverA,current:{...opened,id:'new-report',availablePercent:62}}]};});
 const render=()=>editor.render({onBusy:value=>busy.push(value),confirmRefresh:()=>parent});
 find(render(),'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();
 assert.equal(busy.at(-1),true);
 assert.equal(find(render(),'Button',node=>node.props.message==='Save current capacity').props.busy,true);
 release(true);await settle();assert.equal(busy.at(-1),false);
 assert.equal(editor.requests.filter(row=>row.body).length,1);
});

test('real parent-query503 retains its old report and keeps recovery held until a confirmed refresh succeeds',async()=>{
 const opened={...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',id:'opened-report',availablePercent:40,availablePercentReportedAt:'2026-10-26'};
 const latest={...opened,id:'latest-report',availablePercent:62},view=renderer();let reads=0,writes=0,saved=0,parent;
 const make=report=>({canPublish:true,vehicles:[{id:vehicleA,driverId:driverA,driver:'Assigned driver',selectedLocationSource:'GPS',publishedLocationSource:'GPS',location:{coordinate:[38.7,9],radius:10,area:'Saved point'},current:report}]});
 const request=async(_path,body)=>{if(body){writes++;throw new ApiError(503,'UNAVAILABLE','Unknown write.');}reads++;if(reads===3)throw new ApiError(503,'UNAVAILABLE','Parent refresh failed.');return make(reads===1?opened:latest);};
 const useQuery=view.compile('../src/hooks/account-query.ts',{ApiError,useFocusEffect(){},useAccount:()=>({session:{user:{id:driverA}},request})}).useAccountQuery;
 const editor=compileCapacity(view,{...common,ApiError,RegularService:'RegularService',ProfileSetup:'ProfileSetup',useAccount:()=>({request}),capacitySharingMode:()=> 'PRIVATE',CAPACITY_SHARING_CHOICES:[['PRIVATE','Private']],CAPACITY_LOAD_CHOICES:[],privacyRadii:[10]}).CapacityEditor;
 function Harness(){parent=useQuery('/api/mobile/capacity');return {type:editor,props:{truck:(parent.data||make(opened)).vehicles[0],canPublish:true,confirmRefresh:parent.reloadConfirmed,onSaved(){saved++;},onCancel(){}}};}
 const render=()=>view.render(Harness);render();assert.equal(await parent.reloadConfirmed(),true);render();
 find(render(),'Field',node=>node.props.message==='Available space').props.onChangeText('62');
 find(render(),'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();
 let tree=render();assert.equal(parent.data.vehicles[0].current.id,'opened-report');assert.equal(parent.error,'Parent refresh failed.');
 assert.ok(find(tree,'ErrorText',node=>node.props.message.startsWith('Could not check')));
 assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity').props.disabled,true);assert.equal(saved,0);
 find(tree,'Button',node=>node.props.message==='Refresh').props.onPress();await settle();tree=render();
 assert.equal(parent.data.vehicles[0].current.id,'latest-report');assert.equal(parent.error,'');
 assert.ok(find(tree,'Copy',node=>node.props.children.includes('Available space: 62%')));assert.equal(writes,1);assert.equal(saved,0);
});

for(const boundary of ['publish','readback'])for(const status of [403,404,410])test(`current capacity ${boundary} denied${status} removes edit controls and refreshes parent without saving`,async()=>{
 const opened={...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',id:'opened-report',availablePercent:40,availablePercentReportedAt:'2026-10-26'};let parents=0,saved=0;
 const editor=capacityEditor(opened,'en',{},async(_path,body)=>{if(boundary==='readback'&&body)throw new ApiError(503,'UNAVAILABLE','Unknown update.');throw new ApiError(status,'FORBIDDEN','Your account cannot update this vehicle.');});
 const render=()=>editor.render({confirmRefresh:async()=>{parents++;return false;},onSaved:()=>saved++});
 find(render(),'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();const tree=render();
 assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity'),undefined);assert.equal(find(tree,'Field',node=>node.props.message==='Available space'),undefined);
 assert.ok(find(tree,'Button',node=>node.props.message==='Refresh'));assert.equal(parents,1);assert.equal(saved,0);assert.equal(editor.requests.length,boundary==='publish'?1:2);
});

for(const reply of [{},{ok:false},{ok:'true'},null])test(`current capacity malformed acknowledgement ${JSON.stringify(reply)} reads saved state without success`,async()=>{
 const opened={...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',id:'opened-report',availablePercent:40,availablePercentReportedAt:'2026-10-26'};
 let saved=0;
 const editor=capacityEditor(opened,'en',{},async(_path,body)=>body?reply:{canPublish:true,vehicles:[{id:vehicleA,driverId:driverA,current:{...opened,id:'new-report',availablePercent:62}}]});
 const render=()=>editor.render({onSaved:()=>saved++});
 find(render(),'Field',node=>node.props.message==='Available space').props.onChangeText('62');
 find(render(),'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();
 assert.equal(saved,0);
 assert.equal(find(render(),'Button',node=>node.props.message==='Save current capacity').props.disabled,true);
 assert.equal(editor.requests.filter(row=>row.body).length,1);
 assert.ok(find(render(),'Copy',node=>node.props.children.includes('Available space: 62%')));
});

test('an uncertain save needs scoped review before resuming a draft with the same report revision',async()=>{
 const opened={...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',id:'opened-report',availablePercent:40,availablePercentReportedAt:'2026-10-26'};
 let authorized=false,failSave=true,saved=0;
 const editor=capacityEditor(opened,'en',{},async(_path,body)=>{
  if(body&&failSave)throw new ApiError(0,'CONNECTION_FAILED','Could not connect.');
  if(body)return {ok:true};
  return {canPublish:authorized,vehicles:[{id:vehicleA,driverId:driverA,current:opened}]};
 });
 const render=()=>editor.render({onSaved:()=>saved++});
 const button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 find(render(),'Field',node=>node.props.message==='Available space').props.onChangeText('62');
 button(render(),'Save current capacity').props.onPress();await settle();
 let tree=render();
 assert.ok(find(tree,'ErrorText',node=>node.props.message==='This vehicle is no longer available in your workspace.'));
 assert.equal(button(tree,'Save current capacity'),undefined);
 assert.equal(button(tree,'Continue editing'),undefined);
 assert.equal(find(tree,'Copy',node=>node.props.children.includes('Available space: 40%')),undefined);
 authorized=true;
 button(tree,'Refresh').props.onPress();await settle();
 tree=render();
 assert.ok(find(tree,'ErrorText',node=>node.props.message.startsWith('The saved report has not changed')));
 assert.equal(button(tree,'Save current capacity').props.disabled,true);
 button(tree,'Continue editing').props.onPress();
 tree=render();
 assert.equal(find(tree,'Field',node=>node.props.message==='Available space').props.value,'62');
 assert.equal(button(tree,'Save current capacity').props.disabled,false);
 failSave=false;
 button(tree,'Save current capacity').props.onPress();await settle();
 assert.equal(saved,1);
 assert.equal(editor.requests.at(-1).body.expectedReportId,'opened-report');
});

test('native local availability keeps the selected load and stop options and never submits hidden route times',async()=>{
 for(const [preference,label] of CAPACITY_LOAD_CHOICES){
  const editor=capacityEditor({...currentArea('EMPTY'),availabilityGeometry:'ROUTE',journeyStartAt:'2027-02-03T04:30:00.000Z'},'en',{configuration:'Courier motorcycle'});
  const tree=editor.render({showPlanShortcut:false});
  assert.equal(find(tree,'TripPlanEditor'),undefined);
  assert.ok(find(editor.render({showPlanShortcut:true}),'TripPlanEditor'));
  currentChoice(tree,label).props.onPress();
  find(editor.render(),'Switch',node=>node.props.accessibilityLabel==='Multiple drop-offs').props.onValueChange(true);
  currentChoice(editor.render(),'Local availability').props.onPress();
  find(editor.render(),'PlacePicker').props.onChange(place('Adama'));
  currentChoice(editor.render(),'20 km').props.onPress();
  currentChoice(editor.render(),'1 hour').props.onPress();
  assert.equal(find(editor.render(),'Cities'),undefined);
  assert.equal(editor.requests.length,0);
  find(editor.render(),'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();
  const body=editor.requests.at(-1).body;
  assert.equal(body.acceptedLoads,preference);
  assert.equal(body.acceptsMultiPick,true);
  assert.equal(body.acceptsMultiDrop,true);
  assert.equal(body.capacityAreaCenterPlaceRef,'Adama');
  assert.equal(body.workRadiusKm,20);
  assert.equal(body.capacityAreaHours,1);
  assert.equal(body.availabilityGeometry,'RADIUS');
  assert.deepEqual(body.currentRoutePlaces,[]);
  assert.ok(!('operation' in body)&&!('approximateLat' in body)&&!('journeyStartAt' in body));
 }
});

test('partial reports retain the entered estimate across coverage mode changes',()=>{
 const editor=capacityEditor({...currentArea('PARTIAL'),availabilityGeometry:'ROUTE'});
 const percent=()=>find(editor.render(),'Field',node=>node.props.message==='Available space');
 percent().props.onChangeText('35');
 currentChoice(editor.render(),'Local availability').props.onPress();
 assert.equal(percent().props.value,'35');
 currentChoice(editor.render(),'Current route').props.onPress();
 assert.equal(percent().props.value,'35');
 currentChoice(editor.render(),'Off Duty').props.onPress();
 assert.equal(currentChoice(editor.render(),'Local availability'),undefined);
 assert.equal(editor.requests.length,0);
});

test('native Current capacity keeps optional times compact and shows the saved Ethiopia schedule',()=>{
 const editor=capacityEditor({...currentArea('EMPTY'),availabilityGeometry:'ROUTE',journeyStartAt:'2027-02-03T04:30:00.000Z',journeyEndAt:'2027-02-03T08:00:00.000Z'});
 const toggle=tree=>find(tree,'Pressable',node=>node.props.accessibilityLabel==='Journey times (optional)');
 let tree=editor.render();
 assert.equal(currentChoice(tree,'Planned area'),undefined);
 assert.equal(find(tree,'JourneyTimeFields'),undefined);
 assert.equal(toggle(tree).props.accessibilityState.expanded,false);
 assert.ok(find(tree,'Copy',node=>node.props.children.includes('Departs 7:30 AM EAT · Arrives 11:00 AM EAT')));
 toggle(tree).props.onPress();tree=editor.render();
 const fields=find(tree,'JourneyTimeFields');
 assert.equal(fields.props.departure,'2027-02-03T07:30');
 assert.equal(fields.props.arrival,'2027-02-03T11:00');
 assert.equal(fields.props.showHeading,false);
});

test('native Current capacity reopens the time controls for an incomplete date draft',async()=>{
 const editor=capacityEditor({...currentArea('EMPTY'),availabilityGeometry:'ROUTE'});
 const toggle=tree=>find(tree,'Pressable',node=>node.props.accessibilityLabel==='Journey times (optional)');
 toggle(editor.render()).props.onPress();
 find(editor.render(),'JourneyTimeFields').props.onDeparture('2027-02-03T');
 toggle(editor.render()).props.onPress();
 const collapsed=editor.render();
 assert.ok(find(collapsed,'Copy',node=>node.props.message==='Enter a valid journey date and time.'));
 find(collapsed,'Button',node=>node.props.message==='Save current capacity').props.onPress();
 await settle();
 assert.equal(editor.requests.length,0);
 const reopened=editor.render();
 assert.equal(toggle(reopened).props.accessibilityState.expanded,true);
 assert.equal(find(reopened,'JourneyTimeFields').props.departure,'2027-02-03T');
});

test('native report of Partial space pairs saved cities with normalized journey times',async()=>{
 const editor=capacityEditor({...currentArea('EMPTY'),availabilityGeometry:'ROUTE'});
 let tree=editor.render();currentChoice(tree,'Partial').props.onPress();tree=editor.render();
 const submit=()=>find(tree,'Button',node=>node.props.message==='Save current capacity').props.onPress();
 const estimate=()=>find(tree,'Field',node=>node.props.message==='Available space');
 submit();await settle();tree=editor.render();
 assert.equal(editor.requests.length,0);
 assert.equal(find(tree,'ErrorText').props.message,'Enter 1% to 99% of space still free.');
 estimate().props.onChangeText('100');tree=editor.render();submit();await settle();
 assert.equal(editor.requests.length,0);
 tree=editor.render();estimate().props.onChangeText('65');
 const toggle=()=>find(tree,'Pressable',node=>node.props.accessibilityLabel==='Journey times (optional)');
 toggle().props.onPress();tree=editor.render();
 find(tree,'JourneyTimeFields').props.onDeparture('2027-02-03 07:30');
 find(tree,'JourneyTimeFields').props.onArrival('2027-02-03 11:00');
 tree=editor.render();toggle().props.onPress();tree=editor.render();
 assert.equal(find(tree,'JourneyTimeFields'),undefined);
 submit();await settle();
 const {body}=editor.requests[0];assert.equal(body.availablePercent,65);assert.equal(body.availabilityGeometry,'ROUTE');
 assert.deepEqual(body.currentRoutePlaces,[{placeRef:'Addis Ababa'},{placeRef:'Adama'}]);
 assert.equal(body.journeyStartAt,'2027-02-03T04:30:00.000Z');
 assert.equal(body.journeyEndAt,'2027-02-03T08:00:00.000Z');
 assert.equal(Object.hasOwn(body,'approximateLat'),false);
});

test('native Partial sharing requires a planned route with distinct cities',async()=>{
 const editor=capacityEditor({...currentArea('PARTIAL'),availabilityGeometry:'ROUTE',route:[place('Adama')],availablePercent:45,availablePercentReportedAt:'2026-10-26'});
 const render=()=>editor.render({section:'SHARING'});
 let tree=render();
 assert.equal(find(tree,'AppLink',node=>node.props.message==='Manage vehicle sharing').props.href,`/network?view=vehicles&vehicle=${vehicleA}`);
 const submit=()=>find(tree,'Button',node=>node.props.message==='Save current capacity').props.onPress();
 const fields=()=>find(tree,'Cities');
 assert.deepEqual(fields().props.items.map(item=>item.placeRef),['Adama','']);
 submit();await settle();tree=render();
 assert.equal(editor.requests.length,0);
 assert.equal(find(tree,'ErrorText').props.message,'Choose the cities for the current route.');
 fields().props.onChange([place('Adama'),place('Adama')]);
 tree=render();submit();await settle();tree=render();
 assert.equal(editor.requests.length,0);
 assert.equal(find(tree,'ErrorText').props.message,'Choose each city only once in this route or area.');
 fields().props.onChange([place('Adama'),place('Addis Ababa')]);
 tree=render();submit();await settle();
 assert.deepEqual(editor.requests[0].body.currentRoutePlaces,[{placeRef:'Adama'},{placeRef:'Addis Ababa'}]);
 assert.equal(editor.requests[0].body.journeyStartAt,null);
 assert.equal(editor.requests[0].body.journeyEndAt,null);
});

test('native saved Preferred Area uses area actions and submits unnumbered town facts',async()=>{
 const view=regular(),area={...service(),geometry:'RADIUS',route:[],boundary:[place('Sululta'),place('Bishoftu'),place('Sebeta')]};view.data({services:[area]});const tree=view.render();
 assert.ok(find(tree,'Title',node=>node.props.message==='Preferred area'));assert.ok(find(tree,'Button',node=>node.props.message==='Edit preferred area'));assert.ok(find(tree,'Copy',node=>node.props.message==='Preferred area'));
 assert.equal(find(tree,'Text',node=>node.props.children?.includes?.('↔')),undefined);assert.ok(find(tree,'Text',node=>node.props.children?.includes?.('Sululta')),'area towns are separate facts');
 find(tree,'Button',node=>node.props.message==='Edit preferred area').props.onPress();const draft=view.render();assert.equal(find(draft,'Choices').props.value,'RADIUS');find(draft,'Button',node=>node.props.message==='Save preferred area').props.onPress();await settle();assert.equal(view.requests[0].body.geometry,'RADIUS');assert.equal(view.requests[0].body.areaCenterPlaceRef,area.center.placeRef);assert.deepEqual(view.requests[0].body.areaBoundaryPlaces,area.boundary.map(place=>({placeRef:place.placeRef})));
});

test('native Preferred route shows saved stop order and both-way direction',()=>{
 const route=find(regular().render(),'RouteStops').props;
 assert.deepEqual(route.stops,['Adama','Addis Ababa']);
 assert.equal(route.kind,'regular');
 assert.equal(route.compact,true);
});

test('native failed Preferred area save retains Area wording and the same scoped command',async()=>{
 const view=regular(),area={...service(),geometry:'RADIUS',route:[],boundary:[place('Sululta'),place('Bishoftu'),place('Sebeta')]};view.data({services:[area]});view.request(async()=>{throw Error('Synthetic save failure');});let tree=view.render();find(tree,'Button',node=>node.props.message==='Edit preferred area').props.onPress();tree=view.render();find(tree,'Button',node=>node.props.message==='Save preferred area').props.onPress();await settle();tree=view.render();assert.ok(find(tree,'Copy',node=>node.props.message==='Refresh to check your saved preferred area before trying again.'));assert.equal(view.saved(),0);assert.equal(find(tree,'Choices').props.value,'RADIUS');
});

function publicMap(locale='en',overrides={}){
 const view=renderer();
 const catalog=locale==='en'?{}:JSON.parse(readFileSync(new URL(`../../../src/lib/i18n/messages/${locale}.json`,import.meta.url),'utf8')),translated=[],t=(message,values)=>{translated.push(message);return translateMessage(catalog,message,values);};
 const component=view.compile('../src/components/CapacityMap.tsx',{...common,focusBounds,signalFocus,plannedSpaceSummary,preferredCoverageGroupLabel,capacityLocationAreaPaint,RouteStops:'RouteStops',CapacityRouteKey:'CapacityRouteKey',currentRouteSchedule,routeReportTime,capacityRouteStyle,capacityTripSummary,capacityJourneyInput,localizedUpdateLabel,capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,useLanguage:()=>({t,locale}),memo:value=>value,useLayoutEffect(){},useWindowDimensions:()=>({width:390,height:844}),useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0}),GeoJSONSource:'GeoJSONSource',Layer:'Layer',Marker:'Marker',MarkerCallout:'Marker',MapCalloutViewport:'MapCalloutViewport',useCalloutViewport:()=>({value:{focused:true},onLayout(){},onRegionDidChange(){}}),CapacityTruckContact:'CapacityTruckContact',CapacityTruckDetails:'CapacityTruckDetails',DEFAULT_CAPACITY_CAMERA,initialCapacityCamera,markerLocation,signalBounds,signalPaths,focusedMarkers,capacityMapData,sameCapacityProjection,capacityStatuses,capacityColors,capacitySourceIds,capacityLayerIds,capacityMarkerOffsets,capacityDetailFrame,capacityStatusPresentation,apiOrigin:'https://local.invalid',vehicleConfigurationImage:()=>'/truck.png'}).default;
 const item={id:'partial-area',status:'PARTIAL',geometry:'RADIUS',currentVisible:true,latitude:null,longitude:null,precisionKm:10,currentPoints:[{latitude:9.2,longitude:38.7,label:'Sululta'},{latitude:8.8,longitude:39,label:'Bishoftu'},{latitude:8.9,longitude:38.6,label:'Sebeta'}],regular:[],capacityAge:'Capacity updated earlier',locationAge:'Not reported yet',configuration:'Pickup truck',...overrides};
 return{item,t,translated,render:selected=>view.render(component,{items:[item],selected,onSelect(){},onDeselect(){}})};
}

const freshnessCases=[{name:'days',capacity:'Capacity updated 2 days ago',location:'Location updated 1 day ago',ageKey:'{days}d ago'},
 {name:'absent',capacity:undefined,location:'',ageKey:'Time unknown'}];
const renderedStrings=tree=>nodes(tree).filter(node=>node.type==='Text').flatMap(node=>node.props.children||[]).filter(value=>typeof value==='string');
for(const locale of ['am','om'])for(const entry of freshnessCases){
 test(`native map freshness labels localize ${locale} ${entry.name}`,()=>{
  const h=publicMap(locale,{geometry:'ROUTE',latitude:9,longitude:38,capacityAge:entry.capacity,locationAge:entry.location}),expectedCapacity=h.t('Capacity updated: {age}',{age:h.t(entry.ageKey,{days:2})}),expectedLocation=h.t('Location updated: {age}',{age:h.t(entry.ageKey,{days:1})});
  const openSignals=()=>{
   const action=find(h.render(h.item),'CapacityTruckContact').props.additionalActions;
   assert.equal(action.props.accessibilityLabel,h.t('Capacity signals'));
   action.props.onPress();
   return h.render(h.item);
  };
  find(openSignals(),'Pressable',node=>node.props.accessibilityLabel?.startsWith(h.t('Current route'))).props.onPress();
  let tree=h.render(h.item);const capacity=renderedStrings(tree);
  find(tree,'Pressable',node=>node.props.accessibilityLabel===h.t('Close map signal details')).props.onPress();find(openSignals(),'Pressable',node=>node.props.accessibilityLabel===h.t('Current Location')).props.onPress();tree=h.render(h.item);const location=renderedStrings(tree);
  assert.deepEqual([capacity.includes(expectedCapacity),location.includes(expectedLocation)],[true,true]);assert.ok(!h.translated.includes('Sululta'),'catalog place labels remain records');
 });
 test(`native vehicle freshness labels localize ${locale} ${entry.name} without translating records`,()=>{
  const view=renderer(),catalog=JSON.parse(readFileSync(new URL(`../../../src/lib/i18n/messages/${locale}.json`,import.meta.url),'utf8')),translated=[],t=(message,values)=>{translated.push(message);return translateMessage(catalog,message,values);};
  const screen=view.compile('../src/components/capacity-truck-details.tsx',{...common,vehicleAuthorityUnverified,localizedUpdateLabel,useLanguage:()=>({t,locale}),TruckAuthorityBadges:'TruckAuthorityBadges',PublicCardImage:'PublicCardImage',apiOrigin:'https://local.invalid',vehicleConfigurationImage:()=>'/truck.png'}).CapacityTruckDetails;
  const truck={provider:'Capacity updated today',driver:'Location updated today',truck:'Record vehicle',configuration:'Pickup truck',status:'PARTIAL',driverKind:'Company driver',driverPhone:'',providerPhone:'',handle:'',portrait:'',sharingMode:'',ownerDocumentsLabel:'Owner documents',ownerBadges:[],driverBadges:[],truckBadges:[],currentVisible:true,capacityAge:entry.capacity,locationAge:entry.location};
  const tree=view.render(screen,{truck,showAvailability:true}),text=renderedStrings(tree);
  const capacity=t('Capacity updated: {age}',{age:t(entry.ageKey,{days:2})});
  assert.ok(text.includes(capacity));
  assert.ok(text.includes(truck.driver+' · '+truck.provider));assert.ok(!translated.includes(truck.provider)&&!translated.includes(truck.driver),'only owned freshness fields use the formatter');
  assert.ok(!renderedStrings(view.render(screen,{truck:{...truck,currentVisible:false},showAvailability:true})).includes(capacity),'private freshness stays hidden');
 });
}
test('native dispatch keeps only the selected signal, preserves stop order and restores context when closed',()=>{
 const points=[{longitude:39,latitude:9,label:'A'},{longitude:39.5,latitude:8,label:'B'}];
 const h=publicMap('en',{geometry:'ROUTE',latitude:9,longitude:38,plannedLegs:[{routeId:'next',points,reserved:20}]});
 const source=tree=>find(tree,'GeoJSONSource',node=>node.props.id==='selected-signals').props;
 const kinds=tree=>source(tree).data.features.map(f=>f.properties.kind);
 const before=h.render(h.item);
 assert.ok(kinds(before).includes('leg')&&kinds(before).includes('current'));
 assert.ok(!find(before,'Marker',node=>node.props.id?.startsWith('trip-number-')));
 assert.equal(source(before).hitbox.top+source(before).hitbox.bottom,44);
 find(before,'CapacityTruckContact').props.additionalActions.props.onPress();
 find(h.render(h.item),'Pressable',n=>n.props.accessibilityLabel==='Planned route').props.onPress();
 const after=h.render(h.item);
 assert.deepEqual(kinds(after),['leg']);
 assert.deepEqual(find(after,'RouteStops').props.stops,['A','B']);
 find(after,'Pressable',n=>n.props.accessibilityLabel==='Close map signal details').props.onPress();
 assert.deepEqual(kinds(h.render(h.item)),kinds(before));
});
test('native selected legacy Planned area hides its layer without inventing a location',()=>{
 const h=publicMap(),tree=h.render(h.item);
 const source=find(tree,'GeoJSONSource',node=>node.props.id==='selected-signals');
 assert.equal(source?.props.data.features.length||0,0);
 assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Planned area'),undefined);
 assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Current Location'),undefined);
});
test('native overview exposes a compact expandable map key for the same status and geometry vocabulary',()=>{
 const h=publicMap();let tree=h.render(null);const action=find(tree,'Pressable',node=>node.props.accessibilityLabel==='Map key');assert.ok(action);assert.equal(action.props.accessibilityState.expanded,false);action.props.onPress();tree=h.render(null);assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Map key').props.accessibilityState.expanded,true);
 const text=nodes(tree).filter(node=>node.type==='Text').flatMap(node=>node.props.children||[]);for(const label of ['Empty','Partial','Approximate location'])assert.ok(text.includes(label),label);
 const routeKeys=nodes(tree).filter(node=>node.type==='CapacityRouteKey');assert.deepEqual(routeKeys.map(n=>[n.props.kind,n.props.index??0]),[['current',0],['leg',0],['area',0],['regular',0]]);
 tree=h.render(h.item);assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Map key'),undefined,'selected signal controls take over without duplicating the overview key');
});


test('actual CapacityEditor dynamic load explanations translate every accepted load choice',()=>{
 for(const locale of ['am','om'])for(const acceptedLoads of ['FTL','PTL','BOTH']){
  const catalog=JSON.parse(readFileSync(new URL(`../../../src/lib/i18n/messages/${locale}.json`,import.meta.url),'utf8')),message=capacityLoadExplanation(acceptedLoads),translated=translateMessage(catalog,message);
  assert.notEqual(translated,message,`${locale}: runtime ${acceptedLoads} explanation must not fall back to English`);
  const tree=capacityEditor({...currentArea('EMPTY'),acceptedLoads},locale).render();
  assert.ok(find(tree,'Copy',node=>node.props.children?.includes?.(translated)),`${locale}: actual editor renders the translated ${acceptedLoads} explanation`);
 }
});

test('driver Home hides retired current points and offers an explicit source recovery',()=>{
 for(const publishedLocationSource of ['MANUAL','MANUAL_ADMIN','INFERRED']){
  const view=renderer(),truck={id:vehicleA,driverId:driverA,driver:'Driver',label:'Vehicle',plate:'LOCAL',selectedLocationSource:null,publishedLocationSource,canLocate:true,canSetPhoneLocation:true,location:{coordinate:[38.7,9],radius:5,area:'Retired current area',updatedAt:'2026-10-13'},current:null,regularServices:[]};
  const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:false},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),DriverLocationEditor:'DriverLocationEditor',RegularService:'RegularService',CapacityEditor:'CapacityEditor'});
  const tree=view.render(screen);assert.equal(find(tree,'TrackingMap'),undefined);assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Share vehicle location'),undefined);assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Location'));
  find(tree,'Pressable',node=>node.props.accessibilityLabel==='Location').props.onPress();
  const review=view.render(screen);
  assert.ok(find(review,'Text',node=>node.props.children.includes('Choose GPS or Phone')));assert.equal(find(review,'Text',node=>node.props.children.includes('Retired current area')),undefined);
 }
});

test('unselected Capacity cannot capture or publish while Off Duty remains usable',async()=>{
 for(const selectedLocationSource of [null,'MANUAL','MANUAL_ADMIN','INFERRED']){
  const editor=capacityEditor(currentArea('EMPTY'),'en',{selectedLocationSource,canLocate:true});let tree=editor.render();
  assert.equal(find(tree,'Button',node=>node.props.message==='Share vehicle location'),undefined);
  const save=find(tree,'Button',node=>node.props.message==='Save current capacity');assert.equal(save.props.disabled,true);save.props.onPress();await settle();assert.deepEqual(editor.requests,[]);
  currentChoice(tree,'Off Duty').props.onPress();tree=editor.render();find(tree,'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();assert.equal(editor.requests.length,1);assert.equal(editor.requests[0].body.status,'OFF_DUTY');
 }
});

test('retired or unselected duty cannot go Available and still permits an explicit Off Duty command',async()=>{
 for(const selectedLocationSource of [null,'MANUAL','MANUAL_ADMIN','INFERRED']){
  const denied=capacityEditor(currentArea('OFF_DUTY'),'en',{selectedLocationSource,dutyConfigured:true,canLocate:true});let tree=denied.render({canPublish:false});
  const available=find(tree,'Button',node=>node.props.message==='Go On Duty');assert.equal(available.props.disabled,true);available.props.onPress();await settle();assert.deepEqual(denied.requests,[]);
  const allowed=capacityEditor(currentArea('EMPTY'),'en',{selectedLocationSource,dutyConfigured:true,canLocate:true});tree=allowed.render({canPublish:false});find(tree,'Button',node=>node.props.message==='Go Off Duty').props.onPress();await settle();assert.deepEqual(allowed.requests.map(item=>item.body),[{action:'DUTY',vehicleId:vehicleA,onDuty:false}]);
 }
});

test('current capacity keeps one Save in a persistent footer outside its unchanged route fields',()=>{
 const current={...currentArea('PARTIAL'),id:'opened-report',availabilityGeometry:'ROUTE',availablePercent:62,availablePercentReportedAt:'2026-12-07T09:00:00Z',route:[place('Addis Ababa'),place('Adama'),place('Bishoftu')]};
 const app=capacityEditor(current);const tree=app.render({persistentActions:true,showClose:false}),scroll=find(tree,'ScrollView'),footer=find(tree,'View',node=>node.props.testID==='current-capacity-actions');
 assert.ok(scroll);assert.ok(footer);assert.equal(nodes(tree).filter(node=>node.type==='Button'&&node.props.message==='Save current capacity').length,1);
 assert.equal(find(scroll,'Button',node=>node.props.message==='Save current capacity'),undefined);assert.ok(find(footer,'Button',node=>node.props.message==='Save current capacity'));
 assert.deepEqual(find(scroll,'Cities').props.items,current.route);assert.ok(find(scroll,'CoveragePreview'));assert.ok(find(scroll,'Field',node=>node.props.message==='Available space'));
});

test('the persistent capacity footer hides for planned-route editing and returns with its current draft',()=>{
 const app=capacityEditor({...currentArea('PARTIAL'),id:'opened-report',availablePercent:62,availablePercentReportedAt:'2026-12-07T09:00:00Z'});
 const props={persistentActions:true,showClose:false};let tree=app.render(props);find(tree,'Field',node=>node.props.message==='Available space').props.onChangeText('63');
 find(tree,'TripPlanEditor').props.onOpenChange(true);tree=app.render(props);assert.equal(find(tree,'View',node=>node.props.testID==='current-capacity-actions'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity'),undefined);
 find(tree,'TripPlanEditor').props.onOpenChange(false);tree=app.render(props);assert.ok(find(tree,'View',node=>node.props.testID==='current-capacity-actions'));assert.equal(find(tree,'Field',node=>node.props.message==='Available space').props.value,'63');
});

test('persistent Save retains one guarded request and keeps validation feedback next to the action',async()=>{
 let resolve,saved=0;const request=()=>new Promise(done=>{resolve=done;});
 const current={...currentArea('PARTIAL'),id:'opened-report',availabilityGeometry:'ROUTE',availablePercent:62,availablePercentReportedAt:'2026-12-07T09:00:00Z'},app=capacityEditor(current,'en',{},request),props={persistentActions:true,showClose:false,onSaved(){saved++;}};
 let tree=app.render(props);find(tree,'Field',node=>node.props.message==='Available space').props.onChangeText('0');tree=app.render(props);find(tree,'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();tree=app.render(props);
 const footer=find(tree,'View',node=>node.props.testID==='current-capacity-actions');assert.equal(app.requests.length,0);assert.match(find(footer,'ErrorText',node=>Boolean(node.props.message)).props.message,/1% to 99%/);
 find(tree,'Field',node=>node.props.message==='Available space').props.onChangeText('63');tree=app.render(props);const save=find(tree,'Button',node=>node.props.message==='Save current capacity');save.props.onPress();save.props.onPress();await settle();tree=app.render(props);assert.equal(app.requests.length,1);assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity').props.busy,true);assert.equal(app.requests[0].body.availablePercent,63);assert.equal(app.requests[0].body.expectedReportId,current.id);
 resolve({ok:true});await settle();assert.equal(saved,1);
});

test('persistent Save preserves the explicit uncertain-readback checkpoint and scrolls its review into view',async()=>{
 const current={...currentArea('PARTIAL'),id:'opened-report',availabilityGeometry:'ROUTE',availablePercent:62,availablePercentReportedAt:'2026-12-07T09:00:00Z'};
 const app=capacityEditor(current,'en',{},async(_path,body)=>{if(body)throw new ApiError(503,'UNAVAILABLE','Unavailable');return{canPublish:true,vehicles:[{id:vehicleA,driverId:driverA,current}]};});
 let scrolls=0;const scrollRef={current:{scrollToEnd(){scrolls++;}}},props={persistentActions:true,showClose:false,scrollRef};let tree=app.render(props);find(tree,'Field',node=>node.props.message==='Available space').props.onChangeText('63');tree=app.render(props);find(tree,'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();tree=app.render(props);
 const scroll=find(tree,'ScrollView'),review=find(scroll,'View',node=>node.props.testID==='current-capacity-save-review'),footer=find(tree,'View',node=>node.props.testID==='current-capacity-actions');assert.ok(review);assert.equal(find(footer,'Button',node=>node.props.message==='Save current capacity').props.disabled,true);assert.equal(find(tree,'TripPlanEditor'),undefined);
 const previous=globalThis.requestAnimationFrame;try{globalThis.requestAnimationFrame=callback=>{callback();return 1;};review.props.onLayout();assert.equal(scrolls,1);}finally{if(previous)globalThis.requestAnimationFrame=previous;else delete globalThis.requestAnimationFrame;}
 assert.equal(app.requests.filter(row=>row.body).length,1);assert.equal(app.requests.filter(row=>!row.body).length,1);find(review,'Button',node=>node.props.message==='Continue editing').props.onPress();tree=app.render(props);assert.equal(find(tree,'Field',node=>node.props.message==='Available space').props.value,'63');assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity').props.disabled,false);assert.equal(app.requests.filter(row=>row.body).length,1);
});

test('persistent current layout preserves HOME setup and duty permissions while removing Save after authority denial',async()=>{
 const current={...currentArea('PARTIAL'),id:'opened-report',availabilityGeometry:'ROUTE',availablePercent:62,availablePercentReportedAt:'2026-12-07T09:00:00Z'};
 const setup=capacityEditor(current,'en',{location:null}),props={persistentActions:true,section:'HOME',showClose:false};let tree=setup.render(props);assert.ok(find(tree,'View',node=>node.props.testID==='current-capacity-actions'));find(tree,'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();tree=setup.render(props);assert.match(find(find(tree,'View',node=>node.props.testID==='current-capacity-actions'),'ErrorText',node=>Boolean(node.props.message)).props.message,/GPS|location/);assert.equal(setup.requests.length,0);
 tree=capacityEditor(current).render({...props,canPublish:false});assert.equal(find(tree,'View',node=>node.props.testID==='current-capacity-actions'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity'),undefined);assert.ok(find(tree,'Button',node=>node.props.message==='Go Off Duty'));
 const denied=capacityEditor(current,'en',{},async()=>{throw new ApiError(403,'FORBIDDEN','Forbidden');});tree=denied.render({...props,section:'CAPACITY'});find(tree,'Button',node=>node.props.message==='Save current capacity').props.onPress();await settle();tree=denied.render({...props,section:'CAPACITY'});assert.equal(find(tree,'View',node=>node.props.testID==='current-capacity-actions'),undefined);assert.equal(find(tree,'Field'),undefined);assert.ok(find(tree,'Button',node=>node.props.message==='Refresh'));
});

for(const owner of ['driver','fleet'])test(`${owner} current-capacity modal keeps its state-owned Save outside exactly one editor scroller`,()=>{
 const view=renderer(),current={...currentArea('PARTIAL'),id:'opened-report',availabilityGeometry:'ROUTE',availablePercent:62,availablePercentReportedAt:'2026-12-07T09:00:00Z',route:[place('Addis Ababa'),place('Adama'),place('Bishoftu')]},truck={id:vehicleA,driverId:driverA,driver:'Assigned driver',label:'Synthetic cargo vehicle',platformNumber:'LG-VEH-LOCAL',regularServices:[],selectedLocationSource:'GPS',publishedLocationSource:'GPS',location:{coordinate:[38.7,9],radius:10,area:'Saved reported point',updatedAt:'2026-12-07'},current};
 const ports={...common,ApiError,RegularService:'RegularService',ProfileSetup:'ProfileSetup',CAPACITY_LOAD_CHOICES:[],privacyRadii:[10],useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:owner==='driver'?'DRIVER':'TRANSPORTER',operatingModel:owner==='driver'?'COMPANY_DRIVER':'FLEET_TRANSPORTER',ownsProviderAccount:owner==='fleet',canManageFleet:owner==='fleet'}},request:async()=>({ok:true})}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{},reloadConfirmed:async()=>true}),useCapacityLocation:()=>({busy:false,error:''})};
 const exported=compileCapacity(view,ports),screen=owner==='driver'?compileDriverHome(view,{...ports,CapacityEditor:exported.CapacityEditor}):exported.default,props=owner==='driver'?{}:{embedded:true,vehicleId:vehicleA,active:true};
 let tree=view.render(screen,props);find(tree,'Pressable',node=>node.props.accessibilityLabel===(owner==='driver'?'Current capacity':'Update current capacity')).props.onPress();tree=view.render(screen,props);if(owner==='driver'){find(tree,'Button',node=>node.props.message==='Edit current capacity').props.onPress();tree=view.render(screen,props);}
 const modal=find(tree,'Modal'),scrolls=nodes(modal).filter(node=>node.type==='ScrollView'),footer=find(modal,'View',node=>node.props.testID==='current-capacity-actions');assert.equal(scrolls.length,1);assert.ok(footer);assert.equal(find(scrolls[0],'Button',node=>node.props.message==='Save current capacity'),undefined);assert.equal(nodes(modal).filter(node=>node.type==='Button'&&node.props.message==='Save current capacity').length,1);
 const avoidance=find(modal,'KeyboardAvoidingView');assert.equal(avoidance.props.behavior,'padding','The focused native modal must avoid the IME on Android as well as iOS.');assert.equal(avoidance.props.enabled,true);assert.deepEqual(avoidance.props.style,{flex:1});assert.ok(find(avoidance,'SafeAreaView'),'Measure avoidance from the full modal instead of coordinates inside its offset sheet.');assert.equal(nodes(modal).filter(node=>node.type==='KeyboardAvoidingView').length,1);
});

const plannedPlaces=(...labels)=>labels.map((label,index)=>({...place(label),coordinate:[38.7+index,9+index]}));

test('restricted Driver Home reviews the saved planned schedule and reservation without mutation controls',()=>{
 const view=renderer(),calls=[],leg={id:'planned-route',kind:'leg',places:plannedPlaces('Adama','Addis Ababa'),starts:'2026-12-08T06:00:00Z',ends:'2026-12-08T10:00:00Z',reserved:25,inquiries:false,spaceUpdatedAt:'2026-12-07T06:00:00Z'};
 const truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',canLocate:true,selectedLocationSource:'MOBILE',location:null,regularServices:[],current:{status:'PARTIAL',availablePercent:35,availabilityGeometry:null,route:[],mapRoutes:[leg]}};
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}},request:(...args)=>calls.push(args)}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:false},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}}),CapacityEditor:'CapacityEditor'});
 let tree=view.render(screen);const map=find(tree,'TrackingMap');assert.equal(typeof map.props.onPlannedPress,'function');assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Planned route'));
 map.props.onPlannedPress();tree=view.render(screen);assert.equal(find(tree,'Modal').props.visible,true);
 assert.ok(find(tree,'Text',node=>node.props.children.includes('Estimated space available: 75%')));
 assert.deepEqual(find(tree,'RouteStops',n=>n.props.kind==='leg').props.stops,['Adama','Addis Ababa']);
 for(const [label,value]of [['Departs {time} EAT',leg.starts],['Arrives {time} EAT',leg.ends],['Estimate updated {time} EAT',leg.spaceUpdatedAt]])assert.ok(find(tree,label.startsWith('Estimate')?'Text':'Copy',node=>node.props.children.includes(t(label,{time:routeReportTime(value,'en')}))));
 assert.ok(find(tree,'Copy',node=>node.props.message==='Route information only'));
 for(const component of ['TripPlanEditor','CapacityEditor','Field','Cities','CargoSpacePhoto'])assert.equal(find(tree,component),undefined);
 assert.equal(nodes(find(tree,'Modal')).filter(node=>node.type==='Button').length,0);assert.deepEqual(calls,[]);
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Modal').props.visible,false);assert.deepEqual(find(tree,'TrackingMap').props.additionalRoutes,map.props.additionalRoutes);
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Planned route').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Modal').props.visible,true);assert.equal(find(tree,'TripPlanEditor'),undefined);assert.deepEqual(calls,[]);
});

test('an authorized saved future plan remains read-only Off Duty for restricted and publishing drivers',()=>{
 for(const canPublish of [false,true]){
  const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',location:null,regularServices:[],current:{status:'OFF_DUTY',route:[],mapRoutes:[{kind:'leg',places:plannedPlaces('Adama','Addis Ababa'),reserved:25}]}};
  const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}})});
  find(view.render(screen),'TrackingMap').props.onPlannedPress();const tree=view.render(screen);assert.equal(find(tree,'Modal').props.visible,true);assert.equal(find(tree,'TripPlanEditor'),undefined);assert.ok(find(tree,'Text',node=>node.props.children.includes('Estimated space available: 75%')));assert.ok(find(tree,'Copy',node=>node.props.message==='Dates not provided'));
 }
});

test('a restricted driver with no valid saved future route gets no planned action',()=>{
 for(const mapRoutes of [[],[{kind:'leg',places:[place('Adama')]}],[{kind:'leg',places:[place('Adama'),place('Addis Ababa')]}],[{kind:'leg',places:[{...place('Adama'),coordinate:null},place('Addis Ababa')]}]]){
  const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',location:null,regularServices:[],current:{status:'EMPTY',route:plannedPlaces('Adama','Addis Ababa'),availabilityGeometry:'ROUTE',mapRoutes}};
  const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:false},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}})});
  const tree=view.render(screen);assert.equal(find(tree,'TrackingMap').props.onPlannedPress,undefined);assert.equal(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Planned route'),undefined);assert.equal(find(tree,'TripPlanEditor'),undefined);
 }
});

for(const reserved of [null,100])test(`restricted planned route has no number and reports ${reserved===null?'unknown space':'zero available space'}`,()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',location:null,regularServices:[],current:{status:'EMPTY',route:[],mapRoutes:[{id:'next',kind:'leg',places:plannedPlaces('Adama','Addis Ababa'),reserved,starts:'invalid',ends:'',inquiries:true}]}};
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:false},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}})});
 find(view.render(screen),'TrackingMap').props.onPlannedPress();const tree=view.render(screen),modal=find(tree,'Modal');assert.equal(find(modal,'Text',node=>node.props.children[0]==='Planned route'&&typeof node.props.children.at(-1)==='number'),undefined);
 assert.ok(find(modal,'Text',node=>node.props.children.includes(reserved===null?'Future space estimate not reported':'Estimated space available: 0%')));assert.ok(find(modal,'Copy',node=>node.props.message==='Open to freight inquiries'));assert.equal(find(modal,'Copy',node=>node.props.message==='Route information only'),undefined);assert.equal(find(modal,'TripPlanEditor'),undefined);
});

test('a publishing driver keeps the normal planned editor even before a future route is saved',()=>{
 const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Assigned vehicle',location:null,regularServices:[],current:{status:'EMPTY',route:[],mapRoutes:[]}};
 const screen=compileDriverHome(view,{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}}}),useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),useCapacityLocation:()=>({busy:false,error:'',shareLocation(){}})});
 find(view.render(screen),'Pressable',node=>node.props.accessibilityLabel==='Planned route').props.onPress();const tree=view.render(screen);assert.equal(find(tree,'TripPlanEditor').props.vehicle,vehicleA);assert.equal(find(tree,'Copy',node=>node.props.message==='Dates not provided'),undefined);
});

test('preferred save retains its exact draft and checkpoint when the real query read resolves false',async()=>{
 const view=regular({actualQuery:true});let posts=0,gets=0,available=false;const busy=[];
 view.request(async(_path,body)=>{if(body){posts++;return{ok:true};}gets++;if(!available)throw new ApiError(503,'UNAVAILABLE','Temporary read failure');return view.data;});
 let tree=view.render({onBusy:value=>busy.push(value)});find(tree,'Button',n=>n.props.message==='Edit preferred route').props.onPress();tree=view.render();const draft=[place('Bahir Dar'),place('Gondar')];find(tree,'Cities').props.onChange(draft);tree=view.render();find(tree,'Button',n=>n.props.message==='Save preferred route').props.onPress();await settle();tree=view.render();
 assert.equal(posts,1);assert.equal(gets,1);assert.equal(view.saved(),0);assert.deepEqual(find(tree,'Cities').props.items,draft);assert.equal(find(tree,'Button',n=>n.props.message==='Save preferred route').props.disabled,true);find(tree,'Button',n=>n.props.message==='Save preferred route').props.onPress();await settle();assert.equal(posts,1,'stale handler cannot repeat a committed write');
 available=true;find(tree,'Button',n=>n.props.message==='Refresh').props.onPress();await settle();tree=view.render();assert.equal(view.saved(),1);assert.equal(posts,1);assert.equal(find(tree,'Cities'),undefined);
});

test('preferred route and area wait for the parent readback and never repeat an ACKed removal',async()=>{
 for(const geometry of ['ROUTE','RADIUS']){
  let resolveParent,parentOk=false;const view=regular(),busy=[];
  const saved=geometry==='ROUTE'?service():{...service(),geometry:'RADIUS',boundary:[place('Adama'),place('Bishoftu'),place('Sebeta')]};view.data({services:[saved]});
  const props={confirmRefresh:()=>parentOk?Promise.resolve(true):new Promise(resolve=>{resolveParent=resolve;}),onBusy:value=>busy.push(value)};
  let tree=view.render(props);find(tree,'Button',n=>n.props.message===(geometry==='ROUTE'?'Remove preferred route':'Remove preferred area')).props.onPress();tree=view.render(props);find(tree,'Button',n=>n.props.message==='Remove').props.onPress();await settle();tree=view.render(props);assert.equal(view.saved(),0);assert.equal(find(tree,'Button',n=>n.props.message==='Remove').props.busy,true);resolveParent(false);await settle();tree=view.render(props);assert.equal(view.saved(),0);assert.equal(busy.at(-1),true,'parent Close stays locked around saved-but-unread state');assert.equal(find(tree,'Button',n=>n.props.message==='Remove').props.disabled,true);
  parentOk=true;find(tree,'Button',n=>n.props.message==='Refresh').props.onPress();await settle();assert.equal(view.saved(),1);assert.equal(view.requests.length,1);assert.equal(busy.at(-1),false);
 }
});

test('unknown preferred ACK requires successful readback and explicit draft resume, including malformed200 and408',async()=>{
 for(const failure of ['network','malformed','timeout']){
  let reads=0,posts=0,canRead=false;const view=regular({readback:async()=>{reads++;return canRead;}});view.request(async()=>{posts++;if(failure==='network')throw Error('ACK lost');if(failure==='timeout')throw new ApiError(408,'TIMEOUT','Request timed out');return{};});
  let tree=view.render();find(tree,'Button',n=>n.props.message==='Edit preferred route').props.onPress();tree=view.render();const draft=[place('Bahir Dar'),place('Gondar')];find(tree,'Cities').props.onChange(draft);tree=view.render();find(tree,'Button',n=>n.props.message==='Save preferred route').props.onPress();await settle();tree=view.render();assert.equal(view.saved(),0);assert.equal(find(tree,'Button',n=>n.props.message==='Save preferred route').props.disabled,true);assert.equal(find(tree,'Button',n=>n.props.message==='Resume draft'),undefined);find(tree,'Button',n=>n.props.message==='Refresh').props.onPress();await settle();tree=view.render();assert.equal(find(tree,'Button',n=>n.props.message==='Resume draft'),undefined);canRead=true;find(tree,'Button',n=>n.props.message==='Refresh').props.onPress();await settle();tree=view.render();assert.equal(view.saved(),0,'readback cannot turn an unknown write into claimed success');assert.equal(posts,1);assert.equal(reads,2);assert.equal(find(tree,'Copy',n=>n.props.message==='Refresh to check your saved preferred route before trying again.'),undefined,'confirmed read must stop asking for another refresh');find(tree,'Button',n=>n.props.message==='Resume draft').props.onPress();tree=view.render();assert.deepEqual(find(tree,'Cities').props.items,draft);assert.equal(find(tree,'Button',n=>n.props.message==='Save preferred route').props.disabled,false);
 }
});

test('unmounted preferred editor releases its lock once and a late ACK cannot unlock a replacement',async()=>{
 const busy=[];let finishOld,finishNew;
 const old=regular({effects:true}),next=regular({effects:true});old.request(()=>new Promise(resolve=>{finishOld=resolve;}));next.request(()=>new Promise(resolve=>{finishNew=resolve;}));
 const begin=view=>{let tree=view.render({onBusy:value=>busy.push(value)});find(tree,'Button',n=>n.props.message==='Edit preferred route').props.onPress();tree=view.render({onBusy:value=>busy.push(value)});find(tree,'Button',n=>n.props.message==='Save preferred route').props.onPress();};
 begin(old);assert.deepEqual(busy,[true]);old.unmount();assert.deepEqual(busy,[true,false]);begin(next);assert.deepEqual(busy,[true,false,true]);finishOld({ok:true});await settle();assert.deepEqual(busy,[true,false,true]);assert.equal(old.saved(),0);finishNew({ok:true});await settle();assert.equal(next.saved(),1);assert.equal(busy.at(-1),false);
});

test('native profile corridor unknown write retains city and vehicle draft until readback plus explicit Resume',async()=>{
 const view=renderer();let reads=0,posts=0,canRead=false;const row={id:vehicleA,revision:1,points:[{place_ref:'builtin:adama',label:'Adama',lat:9,lng:38.7},{place_ref:'builtin:addis ababa',label:'Addis Ababa',lat:9.1,lng:38.8}],vehicles:[vehicleA]};const data={corridors:[row],vehicles:[{id:vehicleA,label:'Owned vehicle'}]};
 const component=view.compile('../src/components/provider-corridors.tsx',{...common,ApiError,corridorPath:'/api/mobile/profile/corridors',useAccount:()=>({request:async()=>{posts++;throw Error('Lost ACK');}}),useAccountQuery:()=>({data,error:'',reloadConfirmed:async()=>{reads++;return canRead;}})}).ProviderCorridors;
 const draw=()=>view.render(component,{vehicle:vehicleA});let tree=draw();find(tree,'Button',n=>n.props.message==='Edit').props.onPress();tree=draw();const draft=[place('Bahir Dar'),place('Gondar')];find(tree,'Cities').props.onChange(draft);tree=draw();find(tree,'Button',n=>n.props.message==='Save preferred route').props.onPress();await settle();tree=draw();find(tree,'Button',n=>n.props.message==='Refresh').props.onPress();await settle();tree=draw();assert.equal(find(tree,'Button',n=>n.props.message==='Resume draft'),undefined);canRead=true;find(tree,'Button',n=>n.props.message==='Refresh').props.onPress();await settle();tree=draw();assert.deepEqual(find(tree,'Cities')?.props.items,draft);assert.equal(find(tree,'ErrorText').props.message,'');assert.ok(find(tree,'Copy',n=>n.props.message==='The latest preferred routes are loaded.'));assert.equal(find(tree,'Button',n=>n.props.message==='Save preferred route').props.disabled,true);find(tree,'Button',n=>n.props.message==='Resume draft').props.onPress();tree=draw();assert.deepEqual(find(tree,'Cities').props.items,draft);assert.equal(find(tree,'Button',n=>n.props.message==='Save preferred route').props.disabled,false);assert.equal(posts,1);assert.equal(reads,2);
});

test('large fleets choose the assigned vehicle without expanding every row into the shipment form',()=>{
 const view=renderer();
 const {ShipmentVehiclePicker}=view.compile('../src/screens/shipments.tsx',{...common,canonicalVehicleNumber,PickerSheet:'PickerSheet',Choices:'Choices'},['ShipmentVehiclePicker']);
 const vehicles=Array.from({length:40},(_,i)=>({id:String(i),label:'LG-VEH-'+i+' · Driver '+i}));
 let value='2';
 const draw=(items=vehicles)=>view.render(ShipmentVehiclePicker,{vehicles:items,value,onChange:id=>{value=id;},disabled:false});
 let tree=draw();
 assert.equal(find(tree,'Choices'),undefined);
 assert.equal(find(tree,'Button').props.label,vehicles[2].label);
 find(tree,'Button').props.onPress();
 find(draw(),'PickerSheet').props.search.props.onChangeText('lg-trk-36');
 tree=draw();
 assert.deepEqual(find(tree,'Choices').props.options,[vehicles[36]]);
 find(tree,'PickerSheet').props.onClose();
 assert.equal(value,'2');
 find(draw(),'Button').props.onPress();
 assert.equal(find(draw(),'Choices').props.options.length,40);
 find(draw(),'PickerSheet').props.search.props.onChangeText('driver 12');
 assert.deepEqual(find(draw(),'Choices').props.options,[vehicles[12]]);
 find(draw(),'Choices').props.onChange('12');
 assert.equal(find(draw(),'PickerSheet'),undefined);
 assert.equal(find(draw(),'Button').props.label,vehicles[12].label);
 assert.equal(find(draw(vehicles.slice(0,3)),'Choices').props.options.length,3);
});

test('provider shipment requires selecting or clearing an optional typed passing city before any write',async()=>{
 const view=renderer(),requests=[],created=[];const component=view.compile('../src/screens/shipments.tsx',{...common,customerLinkUuid,Switch:'Switch',DatePicker:'DatePicker',dateOnly,ApiError,useAccount:()=>({session:{user:{id:driverA,role:'DRIVER',operatingModel:'OWNER_OPERATOR'}},request:async(path,body)=>{requests.push({path,body});return{id:vehicleB};}})},['CreateTracking']).CreateTracking;
 const draw=()=>view.render(component,{workspace:{vehicles:[{id:vehicleA,label:'Owned vehicle'}]},onClose(){},onCreated:id=>created.push(id)});
 let tree=draw();find(tree,'PlacePicker',n=>n.props.label==='Pickup city').props.onChange({...place('Adama'),placeRef:'builtin:adama'});find(tree,'PlacePicker',n=>n.props.label==='Delivery city').props.onChange({...place('Dire Dawa'),placeRef:'builtin:dire dawa'});find(tree,'PlacePicker',n=>n.props.label==='Passing through city (optional)').props.onChange({placeRef:'',label:'Awash'});find(tree,'Field',n=>n.props.message==='Cargo').props.onChangeText('Owned fixture cargo');find(tree,'DatePicker',n=>n.props.message==='Expected delivery').props.onChange('2026-12-18');tree=draw();find(tree,'Button',n=>n.props.message==='Create shipment').props.onPress();await settle();tree=draw();assert.equal(requests.length,0);assert.equal(find(tree,'ErrorText').props.message,'Choose the stop from the search results or clear it.');assert.equal(find(tree,'PlacePicker',n=>n.props.label==='Passing through city (optional)').props.value.label,'Awash');find(tree,'PlacePicker',n=>n.props.label==='Passing through city (optional)').props.onChange({...place('Awash'),placeRef:'builtin:awash'});tree=draw();find(tree,'Button',n=>n.props.message==='Create shipment').props.onPress();await settle();assert.equal(requests.length,1);assert.equal(requests[0].body.passingPlaceRef,'builtin:awash');assert.deepEqual(created,[vehicleB]);
});

test('native profile lost ADD acknowledgement shows the confirmed saved route and scope before draft resume',async()=>{
 const view=renderer();let posts=0,reads=0;
 const saved={id:vehicleB,revision:1,points:[{place_ref:'builtin:adama',label:'Adama',lat:9,lng:38.7},{place_ref:'builtin:addis ababa',label:'Addis Ababa',lat:9.1,lng:38.8}],vehicles:[vehicleA]};
 let data={corridors:[],vehicles:[{id:vehicleA,label:'Owned vehicle'}]};
 const component=view.compile('../src/components/provider-corridors.tsx',{...common,ApiError,corridorPath:'/api/mobile/profile/corridors',useAccount:()=>({request:async()=>{posts++;throw new ApiError(503,'UNAVAILABLE','Lost acknowledgement after commit');}}),useAccountQuery:()=>({data,error:'',reloadConfirmed:async()=>{reads++;data={...data,corridors:[saved]};return true;}})}).ProviderCorridors;
 const draw=()=>view.render(component,{vehicle:vehicleA});let tree=draw();find(tree,'Button',n=>n.props.message==='Add preferred route').props.onPress();tree=draw();const draft=[place('Adama'),place('Addis Ababa')];find(tree,'Cities').props.onChange(draft);tree=draw();find(tree,'Button',n=>n.props.message==='Save preferred route').props.onPress();await settle();tree=draw();assert.equal(find(tree,'Button',n=>n.props.message==='Save preferred route').props.disabled,true);find(tree,'Button',n=>n.props.message==='Refresh').props.onPress();await settle();tree=draw();
 const review=find(tree,'View',n=>n.props.testID==='preferred-route-readback');assert.ok(review);assert.ok(find(review,'Copy',n=>n.props.message==='The latest preferred routes are loaded.'));assert.deepEqual(find(review,'RouteStops',n=>n.props.kind==='regular').props.stops,['Adama','Addis Ababa']);assert.ok(find(review,'Copy',n=>n.props.children.includes('Owned vehicle')));assert.equal(find(review,'Button'),undefined);assert.equal(find(tree,'ErrorText').props.message,'');assert.deepEqual(find(tree,'Cities').props.items,draft);assert.equal(posts,1);assert.equal(reads,1);find(tree,'Button',n=>n.props.message==='Resume draft').props.onPress();tree=draw();assert.equal(find(tree,'Button',n=>n.props.message==='Save preferred route').props.disabled,false);assert.equal(posts,1);
});

test('map vehicle icon stays visible during loading, configuration changes, and image failures',()=>{
 const view=renderer(),{VehicleMarkerImage}=view.compile('../src/components/vehicle-marker-image.tsx',{...common,vehicleConfigurationImage});
 const render=uri=>view.render(VehicleMarkerImage,{uri});
 const first=render('van');
 assert.ok(find(first,'AppIcon',node=>node.props.name==='truck'));
 find(first,'Image').props.onLoad();
 assert.equal(find(render('van'),'AppIcon'),undefined);
 const next=render('pickup');
 assert.ok(find(next,'AppIcon'));
 find(next,'Image').props.onError();
 assert.ok(find(render('pickup'),'AppIcon'));
 for(const [type,icon] of [['Courier motorcycle','motorbike'],['Courier car','car'],['Cargo van','van']]){
  const uri='https://loadgistic.com'+vehicleConfigurationImage(type)+'?v=2';
  const pending=render(uri);
  assert.equal(find(pending,'AppIcon').props.name,icon);
  find(pending,'Image').props.onError();
  assert.equal(find(render(uri),'AppIcon').props.name,icon);
  find(render(uri),'Image').props.onLoad();
  assert.equal(find(render(uri),'AppIcon'),undefined);
 }
});

test('fleet capacity marker and radius open only the authorized location editor for the focused vehicle',()=>{
 const view=renderer(),updatedAt='2026-12-20T09:00:00Z';
 const truck={id:vehicleA,driverId:driverA,label:'Active vehicle',configuration:'Box truck',publishedLocationSource:'GPS',
  location:{coordinate:[38.8,9],radius:5,area:'Adama',updatedAt},current:{...currentArea('PARTIAL'),availablePercent:35,availablePercentReportedAt:updatedAt,updatedAt}};
 let canManageFleet=true;
 const screen=compileCapacity(view,{...common,ProfileSetup:'ProfileSetup',
  useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet}}}),
  useAccountQuery:()=>({data:{vehicles:[truck],canPublish:true},error:'',reload:async()=>{}}),
  useCapacityLocation:()=>({busy:false,error:''}),
 }).default;
 const render=(active=true)=>view.render(screen,{embedded:true,vehicleId:vehicleA,active});
 const map=(active=true)=>find(render(active),'TrackingMap').props;
 assert.equal(map(false).onTruckPress,undefined);
 assert.equal(map().truckPressLabel,'Set vehicle location');
 assert.equal(map().driverSpace.percent,35);
 const available=node=>node.props.children?.includes?.('Available space: 35%');
 assert.equal(find(render(),'Text',available),undefined);
 for(const action of ['onTruckPress','onLocationPress']){
  map()[action]();
  assert.equal(find(render(),'TruckLocationSource').props.vehicleId,vehicleA);
  assert.equal(map().onTruckPress,undefined,'prevent nested editor re-entry');
  find(render(),'Modal').props.onRequestClose();
 }
 canManageFleet=false;
 assert.equal(map().onTruckPress,undefined);
 assert.equal(map().onLocationPress,undefined);
 truck.location=null;
 assert.equal(map().driverSpace,undefined);
 assert.ok(find(render(),'Text',available),'retain the estimate when no marker can show it');
});

test('active tracking follows the current driving pair independently of capacity permission',()=>{
 for(const operatingModel of ['OWNER_OPERATOR','SELF_MANAGED_DRIVER','FLEET_TRANSPORTER','COMPANY_DRIVER']){
  const view=renderer(),truck={id:vehicleA,driverId:driverA,label:'Assigned',location:null,current:null,regularServices:[]};
  const screen=compileDriverHome(view,{...common,
   useAccount:()=>({session:{state:'ACTIVE',user:{id:driverA,role:operatingModel==='COMPANY_DRIVER'?'DRIVER':'TRANSPORTER',operatingModel,drivesTruck:true}}}),
   useAccountQuery:()=>({data:{vehicles:[truck],canPublish:false},error:'',reload:async()=>{}}),
   useCapacityLocation:()=>({busy:false,error:''}),
  });
  const shortcut=(active=true)=>find(view.render(screen,{active}),'DriverActiveTracking');
  assert.equal(shortcut().props.actorId,driverA);
  assert.equal(shortcut().props.vehicleId,vehicleA);
  assert.equal(shortcut(false),undefined);
  truck.driverId=driverB;
  assert.equal(shortcut(),undefined);
 }
});

test('driver and fleet report distinguish explicit zero from blank, and do not infer multiple pickups or prolong a past update',async()=>{
 const editor=capacityEditor({...currentArea('EMPTY'),availabilityGeometry:'ROUTE',acceptsMultiPick:false,acceptsMultiDrop:false,
  pickupSlots:4,depotStage:'DEPARTED',operationsUntil:new Date(Date.now()+60000).toISOString()});
 const {render}=editor;
 const toggle=()=>find(render(),'Pressable',node=>node.props.accessibilityLabel==='Dispatch updates');
 const input=()=>find(render(),'Field',node=>node.props.message==='Pickup slots');
 const submit=()=>find(render(),'Button',node=>node.props.message==='Save current capacity');
 assert.equal(input(),undefined);
 toggle().props.onPress();
 assert.equal(input().props.value,'','a new report does not renew an old count');
 const stage=()=>find(render(),'Choices',node=>node.props.options.some(option=>option.id==='WAITING'));
 assert.equal(stage().props.value,'');
 for(const invalid of ['-1','1.2','8x','51','500']){
  input().props.onChangeText(invalid);assert.equal(submit().props.disabled,true);
  submit().props.onPress();await settle();assert.equal(editor.requests.length,0);
 }
 input().props.onChangeText('0');stage().props.onChange('WAITING');
 assert.equal(submit().props.disabled,false);
 submit().props.onPress();await settle();
 const body=editor.requests[0].body;
 assert.equal(body.pickupSlots,0);
 assert.equal(body.depotStage,'WAITING');
 assert.equal(body.acceptsMultiPick,false);
 assert.equal(body.acceptsMultiDrop,false);
 assert.equal('operationsUntil' in body,false,'only the server sets expiry');
});

test('dispatch fields reset for full or off duty, survive availability mode changes and require a current arrival',async()=>{
 for(const stop of ['Full','Off Duty']){
  const editor=capacityEditor({...currentArea('EMPTY'),availabilityGeometry:'ROUTE'}),{render}=editor;
  const toggle=()=>find(render(),'Pressable',node=>node.props.accessibilityLabel==='Dispatch updates');
  const input=()=>find(render(),'Field',node=>node.props.message==='Pickup slots');
  toggle().props.onPress();input().props.onChangeText('50');
  currentChoice(render(),'Local availability').props.onPress();
  assert.equal(input().props.value,'50');
  currentChoice(render(),stop).props.onPress();
  assert.equal(toggle(),undefined);
  currentChoice(render(),'Empty').props.onPress();
  if(!input())toggle().props.onPress();
  assert.equal(input().props.value,'');
 }
 const expired=capacityEditor({...currentArea('EMPTY'),availabilityGeometry:'ROUTE',journeyEndAt:'2023-01-01T00:00:00Z'});
 find(expired.render(),'Pressable',n=>n.props.accessibilityLabel==='Dispatch updates').props.onPress();
 find(expired.render(),'Field',n=>n.props.message==='Pickup slots').props.onChangeText('1');
 find(expired.render(),'Button',n=>n.props.message==='Save current capacity').props.onPress();await settle();
 assert.equal(expired.requests.length,0);
 assert.ok(find(expired.render(),'ErrorText',node=>node.props.message.startsWith('Expected arrival has passed')));
});

test('owner update readback schedules a wake-up even for a database microsecond timestamp',()=>{
 const view=renderer(),deadlines=[];
 const {ReportedOperations}=view.compile('../src/components/dispatch-updates.tsx',{
  ...common,operationSignals,DEPOT_STAGE_LABELS,useTripTimeReached:when=>{deadlines.push(when);return false;},
 });
 const expires=new Date(Date.now()+30000).toISOString();
 const saved={operationsUntil:expires.replace('Z','123+00:00'),pickupSlots:0,status:'EMPTY'};
 const tree=view.render(ReportedOperations,{saved});
 assert.ok(find(tree,'Text',node=>node.props.children.includes('Pickup slots: 0')));
 assert.deepEqual(deadlines,[expires]);
 assert.equal(view.render(ReportedOperations,{saved:{...saved,operationsUntil:'invalid'}}),null);
});
