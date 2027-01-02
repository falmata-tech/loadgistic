import {LOCAL_OFFER_HOURS,LOCAL_WORK_RADII} from '../src/lib/local-availability.js';
import {driverPreferredCoverage} from '../src/lib/trip-plan.ts';
import {vehicleSharingHref} from '../src/lib/fleet-navigation.js';
import {locationAreaLabel} from '../src/lib/i18n/location-area-label.js';
import {capacityClusterCallouts,clusterDiameter,vehicleMarkerDiameter,selectedVehicleDiameter,selectedVehicleCallout} from '../src/lib/capacity-cluster-callouts.js';
import {capacityRouteStyle,capacityLeafletPaint} from '../src/lib/capacity-route-style.js';
import {profileVehicleNumber} from '../src/lib/vehicle-number.js';
import {directoryContactLinks} from '../src/lib/directory-contact.js';
import {capacitySetupSteps,nextCapacitySetup} from '../src/lib/capacity-setup.js';
import {capacityMatchMessages} from '../src/lib/capacity-offer-decision.js';
import {previewSpaceStatus} from '../src/lib/transporter-preview.ts';
import * as operations from '../src/lib/capacity-operations.js';
import {capacityJourneyInput,capacityJourneyTime} from '../src/lib/capacity-journey.js';
import {capacityCoverageLabel,preferredCoverageGroupLabel} from '../src/lib/capacity-coverage-label.js';
import {locationOutOfDate} from '../src/lib/domain.js';
import {localizedSavedUpdate} from '../src/lib/i18n/update-label.js';
import {vehicleAuthorityUnverified} from '../src/lib/public-truck-authority.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {capacityLocationSource,selectedCapacityLocation,selectedCapacityFix} from '../src/lib/capacity-location-selection.js';
import {locationSourceLabel,locationSourceSvg,locationSourceColor,capacityReportPosition,capacityPositionSource,capacityPositionSourceLabel} from '../src/lib/location-source.js';
import {errorMessage} from '../src/lib/errors.ts';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '../src/lib/map-initial-camera.js';
import {capacityVehicleIdentity} from '../src/lib/capacity-map-loading.js';
import {capacityLocationRadiusPaint,capacityMapColors,capacityStatusPresentation,capacityMarkerLabel,capacityClusterLabel} from '../src/lib/capacity-status-presentation.js';
import {availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel,routeReportTime,plannedSpaceSummary} from '../src/lib/capacity-space-estimate.js';
import {partialLoadOwnerSummary} from '../src/lib/partial-load-owners.js';
import {canRequestPlannedTrip,networkTrackingHref} from '../src/lib/tracking-sessions/network-origin.js';

function renderer({hydrate=false}={}){
 const stores=new Map();let slots=[],cursor=0;
 const React={
  createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),
  cloneElement:(element,props)=>({...element,props:{...element.props,...props}}),
  Fragment:'Fragment'
 };
 const hooks={useId:()=>':test-heading:',useState:initial=>{const state=slots,index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useMemo:compute=>compute(),useCallback:value=>value,useEffect(effect,dependencies){if(hydrate==='once'){const state=slots,index=cursor++;if(!(index in state)){state[index]=true;effect();}}else if(hydrate&&dependencies?.length===0)effect();},useLayoutEffect(){},useTransition:()=>[false,callback=>callback()]};Object.assign(React,hooks);
 function compile(path,values,expose=[]){const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};const args={React,...hooks,...(source.includes("DriverSignalTools")&&!path.endsWith("/driver-signal-tools.tsx")?{DriverSignalTools:compile("../src/components/driver-signal-tools.tsx",{...values,Camera:'Camera',CalendarDays:'CalendarDays',Power:'Power',PowerOff:'PowerOff'}).DriverSignalTools}:{}),...(source.includes("RouteStops")&&!path.endsWith("/route-stops.tsx")?{RouteStops:compile("../src/components/route-stops.tsx",{capacityRouteStyle}).RouteStops}:{}),...values};new Function(...Object.keys(args),'exports',code+'\n'+expose.map(name=>'exports.'+name+'='+name+';').join('\n'))(...Object.values(args),exports);return exports;}
 function resolve(tree,path='root'){if(Array.isArray(tree))return tree.map((child,index)=>resolve(child,`${path}/${index}`));if(!tree||typeof tree!=='object')return tree;if(typeof tree.type==='function'){const id=`${path}:${tree.type.name}:${tree.key||''}`;slots=stores.get(id)||[];stores.set(id,slots);cursor=0;return resolve(tree.type(tree.props),`${id}/content`);}return{...tree,props:{...tree.props,children:resolve(tree.props.children,`${path}/children`)}};}
 return{compile,resolve,render:(component,props)=>resolve(React.createElement(component,props))};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,match=()=>true)=>nodes(tree).find(node=>node.type===type&&match(node));
const vehicleA='11111111-1111-4111-8111-111111111111',vehicleB='22222222-2222-4222-8222-222222222222',driverA='33333333-3333-4333-8333-333333333333',driverB='44444444-4444-4444-8444-444444444444';
const point=label=>({place_ref:label,label,lat:9,lng:38.7});
test('preferred route denials name the saved preference and its recovery action',()=>{
 for(const code of ['CORRIDOR_ALREADY_EXISTS','CAPACITY_ROUTE_ALREADY_EXISTS','REGULAR_CAPACITY_LIMIT','REGULAR_TRUCK_DRIVER_REQUIRED','SUPABASE_PROVIDER_REGULAR_CAPACITY_ADD_FAILED','SUPABASE_PROVIDER_REGULAR_CAPACITY_REMOVE_FAILED']){
  const message=errorMessage(Error(code));assert.match(message,/preferred route/i,code);assert.doesNotMatch(message,/usual routes|regular service|regular capacity route/i,code);
 }
 assert.match(errorMessage(Error('REGULAR_CAPACITY_LIMIT')),/Edit or remove it first/);
 assert.match(errorMessage(Error('REGULAR_TRUCK_DRIVER_REQUIRED')),/Open Preferred route from your vehicle/);
});
const corridor=(vehicle_id=vehicleA,driver_user_id=driverA)=>({id:vehicle_id,vehicle_id,driver_user_id,geometry:'ROUTE',route_points:[point('Adama'),point('Addis Ababa')],area_boundary:[]});
const vehicle=(id=vehicleA,driverId=driverA)=>({id,label:id,make:'Local',model:'Truck',cargoConfiguration:'Cargo van',plate:'LOCAL',driver:driverId?{id:driverId,name:'Assigned driver'}:null,driverLocation:{lat:9,lng:38.7,radius:20,area:'Adama',updatedAt:'2026-10-13'},current:{status:'EMPTY',availability_geometry:'ROUTE',current_route_points:[point('Adama'),point('Addis Ababa')]}});
const hosts=Object.fromEntries(['SignalInspectionCamera','SurfaceSkeleton','LoadingIndicator','Text','Localized','Image','Link','Boxes','Gauge','MapPinned','RefreshCw','Repeat2','Route','Save','Shield','Truck','CircleDotDashed','MapPin','Plus','Trash2','CapacityLocationMap','CapacityMarketPlanning','CapacityEditDialog','CapacitySignalEditor','ProviderCargoSpacePhoto','EthiopiaPlaceInput','SubjectDocuments','PageHeader','Flash','AlignLeft','Building2','Eye','ExternalLink','ImageIcon','Mail','MessageCircle','MessageSquare','Phone','Upload','ArrowUpRight','FileText','ChevronDown','ShieldAlert','ShieldCheck','MapZoomControls','DisclosureSummary'].map(name=>[name,name]));
const {capacityVehicleIcon}=renderer().compile('../src/components/capacity-vehicle-icon.ts',{
  locationSourceColor,locationSourceSvg,isTrailerVehicleConfiguration:()=>false,vehicleConfigurationImage:()=>'/truck.jpg'
});
test('vehicle map badges keep zero and full space, omit unknown values and escape device titles',()=>{
 const marker=space=>capacityVehicleIcon({space,source:'MOBILE',sourceTitle:'Phone "test" <tag> & GPS'}).html;
 for(const value of [0,65,100])assert.ok(marker(value).includes('>'+value+'%</span>'));
 for(const value of [null,undefined,'35',NaN,-1,101,2.5])assert.doesNotMatch(marker(value),/vehicle-marker-space/);
 assert.match(marker(65),/title="Phone &quot;test&quot; &lt;tag&gt; &amp; GPS"/);
 assert.doesNotMatch(capacityVehicleIcon({source:null,space:null}).html,/capacity-marker-source/);
});
const common={canRequestPlannedTrip,capacityVehicleIcon,driverPreferredCoverage,DriverPreferredReview:"DriverPreferredReview",locationAreaLabel,useCapacityPhoneLocation:()=>({refreshing:false,refreshLocation:async()=>{}}),useSelectableCircle:events=>({eventHandlers:events}),capacityLocationRadiusPaint,preferredCoverageGroupLabel,capacityClusterCallouts,clusterDiameter,vehicleMarkerDiameter,selectedVehicleDiameter,selectedVehicleCallout,signalPositions:(_map,path)=>path.positions,selectedCapacityFix,locationSourceSvg,locationSourceColor,capacityReportPosition,capacityPositionSource,capacityPositionSourceLabel,capacityRouteStyle,capacityLeafletPaint,CapacityRouteKey:'CapacityRouteKey',ProfileOriginLink:'a',MapPointMarker:'MapPointMarker',markerActivation:click=>({click}),leafletCalloutIcon:props=>({options:{iconAnchor:props.placement.anchor,iconSize:props.size}}),leafletMarkerPlacement:()=>({anchor:[0,0],offset:[0,0],edge:[0,0]}),BusinessCargoSpacePhoto:'BusinessCargoSpacePhoto',ExampleCargoPhoto:'ExampleCargoPhoto',CalendarClock:'CalendarClock',ArrowLeft:'ArrowLeft',ChevronRight:'ChevronRight',X:'X',capacityMarkerLabel,capacityClusterLabel,routeReportTime,currentRouteSchedule,partialLoadOwnerSummary,plannedSpaceSummary,ownerMapRoutes:()=>[],useTripTimeReached:()=>false,TripPlanEditor:'TripPlanEditor',ProviderCorridors:'ProviderCorridors',PartialLoadWarning:'PartialLoadWarning',capacitySetupSteps,nextCapacitySetup,capacityMatchMessages,capacityJourneyInput,capacityCoverageLabel,localizedSavedUpdate,locationOutOfDate,CapacityCoverageIndicators:'CoverageIndicators',...hosts,availableSpacePercent,emptyShipmentPreferenceLabel,LocateFixed:'LocateFixed',capacityVehicleIdentity,PublicIdentityImage:'PublicIdentityImage',WorkspaceTaskDialog:'WorkspaceTaskDialog',PublicHandleInput:'PublicHandleInput',styles:new Proxy({},{get:(_target,key)=>key}),useTranslation:()=>({t:value=>value}),useRouter:()=>({refresh(){}}),capacitySharingLabel:value=>value,capacitySharingMode:()=> 'PUBLIC',capacityLocationSource,selectedCapacityLocation,locationSourceLabel,vehicleConfigurationImage:()=>'/truck.jpg',capacityPrivacyRadii:()=>[20],relativeTime:()=> 'Today',capacityLoadPreference:()=> 'FTL',capacityLoadLabel:value=>value,readDriverLocation:async()=>{},saveDriverLocation:async()=>{}};

test('the post-loading reminder opens the assigned vehicle’s capacity review in one step',()=>{
 const view=renderer({hydrate:true});
 const component=view.compile('../src/components/capacity-form.tsx',{...common,driverStyles:{}}).CapacityForm;
 const props={vehicles:[vehicle()],driverWorkspace:true,review:{vehicleId:vehicleA},renderedAt:1};
 const label='Review available space after loading';
 const before=view.render(component,props);
 assert.equal(messageButton(before,label).props.disabled,true);
 const ready=view.render(component,props);
 assert.equal(messageButton(ready,'Review available space'),undefined);
 const action=messageButton(ready,label);
 assert.equal(action.props.disabled,false);
 action.props.onClick();
 const dialog=find(view.render(component,props),'CapacityEditDialog');
 assert.ok(dialog);
 assert.ok(messageButton(dialog,'Edit'));
 assert.equal(messageButton(view.render(component,{...props,review:{vehicleId:vehicleB}}),label),undefined);
});

test('web selected truck regular map and editor ignore provider-wide and other-pair routes',()=>{
 const view=renderer({hydrate:true}),component=view.compile('../src/components/capacity-form.tsx',common).CapacityForm,props={vehicles:[vehicle(),vehicle(vehicleB,driverB)],preferredCoverage:[{...corridor(),vehicle_id:undefined,driver_user_id:undefined,id:'legacy'},corridor(vehicleA,driverB),corridor(),corridor(vehicleB,driverB)],canManagePreferredCoverage:true,renderedAt:1};
 view.render(component,props);
 let tree=view.render(component,props);assert.deepEqual(find(tree,'CapacityLocationMap').props.regularSignals,driverPreferredCoverage([corridor()]));find(tree,'button',node=>node.props['aria-label']?.startsWith('Edit preferred route:')).props.onClick();tree=view.render(component,props);let editor=find(tree,'CapacityMarketPlanning');assert.equal(editor.props.vehicleId,vehicleA);assert.equal(editor.props.expectedDriverId,driverA);assert.deepEqual(editor.props.preferredCoverage,[corridor()]);
 editor.props.onRemoved(vehicleA);tree=view.render(component,props);assert.deepEqual(find(tree,'CapacityLocationMap').props.regularSignals,[],'confirmed removal immediately clears this vehicle map');assert.deepEqual(find(tree,'CapacityMarketPlanning').props.preferredCoverage,[],'the reopened editor cannot reuse the removed record');
 find(tree,'select',node=>node.props.id==='capacity-vehicle').props.onChange({target:{value:vehicleB}});tree=view.render(component,props);assert.deepEqual(find(tree,'CapacityLocationMap').props.regularSignals,driverPreferredCoverage([corridor(vehicleB,driverB)]));editor=find(tree,'CapacityMarketPlanning');assert.equal(editor.props.vehicleId,vehicleB);assert.equal(editor.props.expectedDriverId,driverB);assert.deepEqual(editor.props.preferredCoverage,[corridor(vehicleB,driverB)]);
 const unassigned=view.render(component,{...props,vehicles:[vehicle(vehicleA,'')]});assert.equal(find(unassigned,'CapacityMarketPlanning'),undefined);assert.deepEqual(find(unassigned,'CapacityLocationMap').props.regularSignals,[]);
});

test('fleet editor map opens the corresponding read-only signal before editing and respects phone ownership',()=>{
 const view=renderer({hydrate:true}),component=view.compile('../src/components/capacity-form.tsx',{...common,driverStyles:{}}).CapacityForm;
 const row=vehicle();
 row.current={...row.current,availability_geometry:'ROUTE',current_route_points:[point('Addis Ababa'),point('Adama')],location_lat:9,location_lng:38,location_precision_km:10};
 const props={vehicles:[row],preferredCoverage:[corridor()],canManagePreferredCoverage:true,allowDeviceLocation:false,renderedAt:1};
 view.render(component,props);let tree=view.render(component,props);
 for(const signal of ['CAPACITY','LOCATION','RECURRING']){
  find(tree,'CapacityLocationMap').props.onSelectSignal(signal);
  tree=view.render(component,props);
  const review=find(tree,'CapacityEditDialog');
  assert.ok(review.props.mapReview);
  assert.equal(find(tree,'CapacityLocationMap').props.focusedSignal,signal);
  assert.equal(Boolean(messageButton(review,'Edit')),signal!=='LOCATION','a manager cannot change the assigned driver’s location');
  assert.equal(find(review,'CapacityMarketPlanning'),undefined);
  review.props.onClose();
  tree=view.render(component,props);
  assert.equal(find(tree,'CapacityLocationMap').props.focusedSignal,null);
 }
});

test('web regular save and remove forms bind the same truck and driver and never reuse legacy IDs',()=>{
 const view=renderer(),component=view.compile('../src/components/capacity-market-planning.tsx',{...common,submitCapacityForm:async()=>{}}).CapacityMarketPlanning;
 const props={vehicleId:vehicleA,expectedDriverId:driverA,preferredCoverage:[{...corridor(),vehicle_id:undefined,driver_user_id:undefined,id:'legacy'},corridor(vehicleB,driverB),corridor()],returnTo:'/app/home',onBusyChange(){},onSaved(){},onRemoved(){},onCancel(){}};
 const tree=view.render(component,props),forms=nodes(tree).filter(node=>node.type==='form');assert.equal(forms.length,2);
 for(const form of forms){const values=Object.fromEntries(nodes(form).filter(node=>node.type==='input'&&node.props.type==='hidden').map(node=>[node.props.name,node.props.value]));assert.equal(values.vehicleId,vehicleA);assert.equal(values.expectedDriverId,driverA);assert.equal(values.id,vehicleA);assert.equal(values.returnTo,'/app/home');}
});

test('a fresh space report cannot clear stale device status or send a manager to the wrong vehicle',()=>{
 const view=renderer({hydrate:true}),component=view.compile('../src/components/capacity-form.tsx',{...common,driverStyles:{},CalendarDays:'CalendarDays'}).CapacityForm;
 const renderedAt=Date.parse('2026-12-22T00:00:00Z'),row=vehicle();
 row.current.updated_at=new Date(renderedAt).toISOString();
 const returnTo='/app/fleet/'+vehicleA+'?layout=map&mapVehicle='+vehicleA,locationSourceHref=returnTo+'&view=location';
 const props={vehicles:[row],allowDeviceLocation:false,renderedAt,returnTo,locationSourceHref};
 const stale=tree=>find(tree,'Text',node=>node.props.message==='Location out of date');
 const refresh=tree=>find(tree,'Localized',node=>node.props['aria-label']==='Refresh vehicle location');
 view.render(component,props);let tree=view.render(component,props);
 const links=nodes(tree).filter(node=>node.type==='Link'&&node.props['aria-label']==='Manage location source');
 assert.equal(links.length,2);assert.ok(links.every(node=>node.props.href===locationSourceHref));
 assert.ok(stale(tree));assert.equal(refresh(tree),undefined);
 const driver={...props,driverWorkspace:true,allowDeviceLocation:true};
 tree=view.render(component,driver);assert.ok(stale(tree));assert.ok(refresh(tree));
 const gps={...row,locationSelection:{source:'GPS'},current:{...row.current,location_source:'TELEMATICS',location_lat:8,location_lng:39,location_updated_at:'2026-10-13'}};
 tree=view.render(component,{...driver,vehicles:[gps]});assert.ok(stale(tree));assert.equal(refresh(tree),undefined);
 const fresh={...row,driverLocation:{...row.driverLocation,updatedAt:row.current.updated_at}};
 tree=view.render(component,{...driver,vehicles:[fresh]});assert.equal(stale(tree),undefined);assert.ok(refresh(tree));
});

test('an open planned editor remounts when the refreshed vehicle or assigned driver changes',()=>{
 const view=renderer({hydrate:true}),component=view.compile('../src/components/capacity-form.tsx',{...common,driverStyles:{},CalendarDays:'CalendarDays'}).CapacityForm;
 const props={vehicles:[vehicle(vehicleA,driverA)],driverWorkspace:true,renderedAt:1};view.render(component,props);let tree=view.render(component,props);
 const button=find(tree,'button',node=>node.props['aria-label']==='Planned route');assert.ok(button);button.props.onClick();
 let editor=find(view.render(component,props),'TripPlanEditor');assert.equal(editor.props.vehicle,vehicleA);assert.equal(editor.key,vehicleA+':'+driverA);
 editor=find(view.render(component,{...props,vehicles:[vehicle(vehicleB,driverB)]}),'TripPlanEditor');assert.equal(editor.props.vehicle,vehicleB);assert.equal(editor.key,vehicleB+':'+driverB,'fallback to another assigned vehicle cannot reuse the prior editor state');
 editor=find(view.render(component,{...props,vehicles:[vehicle(vehicleB,driverA)]}),'TripPlanEditor');assert.equal(editor.key,vehicleB+':'+driverA,'the same vehicle with a different driver starts a new editor scope');
});

test('failed preferred route removal leaves the saved signal visible',async()=>{
 let removed=false;
 const view=renderer(),component=view.compile('../src/components/capacity-market-planning.tsx',{
  ...common,FeedbackText:'FeedbackText',FormData:class{get(name){return name==='action'?'REMOVE':null;}},
  submitCapacityForm:async()=>{throw Error('Local test failure');}
 }).CapacityMarketPlanning;
 const props={vehicleId:vehicleA,expectedDriverId:driverA,preferredCoverage:[corridor()],returnTo:'/app/home',onBusyChange(){},onSaved(){},onRemoved(){removed=true;},onCancel(){}};
 let tree=view.render(component,props);
 const removal=nodes(tree).filter(node=>node.type==='form').find(form=>nodes(form).some(node=>node.props?.name==='action'&&node.props.value==='REMOVE'));
 assert.ok(removal);
 await removal.props.onSubmit({preventDefault(){},currentTarget:{}});
 tree=view.render(component,props);
 assert.equal(removed,false);
 assert.deepEqual(find(tree,'FeedbackText').props,{message:'Local test failure',fallback:'Preferred route could not be saved. Please try again.',children:[]});
 assert.ok(nodes(tree).filter(node=>node.type==='form').some(form=>nodes(form).some(node=>node.props?.name==='action'&&node.props.value==='REMOVE')));
});

test('web profile editor omits retired Services while retaining authored About and contact controls',async()=>{
 const view=renderer(),component=view.compile('../src/components/provider-profile-workspace.tsx',{...common,ProviderContactOptions:'ContactOptions',redirect(){throw new Error('Unexpected redirect');},getOwnCompanyPage:async()=>({name:'Local provider',handle:'local-provider',services:'Legacy service text',about:'Authored About',profile_image_url:'',city:'Adama'}),getVerificationCenter:async()=>({subjects:[]}),PROVIDER_REGIONS:[],privateUploadMaxMebibytes:()=>5}).ProviderProfileWorkspace;
 const tree=view.resolve(await component({user:{id:driverA,organization_id:vehicleA,provider_handle:'local-provider'},embedded:true})),inputs=nodes(tree).filter(node=>node.props?.name);
 assert.equal(inputs.find(node=>node.props.name==='services'),undefined);assert.equal(inputs.find(node=>node.props.name==='about').props.defaultValue,'Authored About');for(const name of ['contactPhone','contactWhatsapp','contactEmail','contactWebsite','published'])assert.ok(inputs.find(node=>node.props.name===name),name);
});

const messageButton=(tree,message)=>find(tree,'button',node=>nodes(node.props.children).some(child=>child.props?.message===message));
const hiddenValue=(tree,name)=>find(tree,'input',node=>node.props.name===name).props.value;
function dispatchUpdates(view){
 return view.compile('../src/components/capacity-dispatch-updates.tsx',{...common,...operations,Clock3:'Clock3'});
}
function currentEditor(current,section='CAPACITY',overrides={}){
 const view=renderer(),submitted=[];
 const component=view.compile('../src/components/capacity-signal-editor.tsx',{...common,...dispatchUpdates(view),capacityJourneyTime,DateTimePicker:'DateTimePicker',PowerOff:'PowerOff',Users:'Users',FeedbackText:'FeedbackText',nextCapacityPrivacyRadius:()=>10,LOCAL_OFFER_HOURS,LOCAL_WORK_RADII,CAPACITY_SHARING_CHOICES:[],CAPACITY_LOAD_CHOICES:[],capacityLoadExplanation:value=>value,submitCapacityForm:async form=>submitted.push(form),...overrides}).CapacitySignalEditor;
 const props={section,vehicleId:vehicleA,hasAssignedDriver:true,current,location:{lat:9,lng:38.7,radius:10,area:'Saved reported point',updatedAt:'2026-10-26'},allowDeviceLocation:false,onBusyChange(){},onSaved(){},onCancel(){}};
 return {render:(next={})=>view.render(component,{...props,...next}),submitted};
}
const areaCapacity=status=>({status,availability_geometry:'RADIUS',capacity_area_center_place_ref:'Addis Ababa',capacity_area_center_label:'Addis Ababa',capacity_area_boundary:[point('Sululta'),point('Bishoftu'),point('Sebeta')],current_route_points:[point('Adama'),point('Addis Ababa')]});

test('an open web capacity form keeps the review that the transporter actually saw',()=>{
 for(const opened of [undefined,'first-loading-event']){
  const editor=currentEditor(null);
  editor.render({reviewEvent:opened});
  const refreshed=editor.render({reviewEvent:'second-loading-event'});
  assert.equal(find(refreshed,'input',node=>node.props.name==='capacityReviewEvent')?.props.value,opened);
 }
});

test('web publishing offers Planned route and keeps it across status choices',()=>{
 const editor=currentEditor(null);let tree=editor.render();
 assert.equal(hiddenValue(tree,'availabilityGeometry'),'ROUTE');
 assert.equal(messageButton(tree,'Area'),undefined);
 messageButton(tree,'Partial').props.onClick();tree=editor.render();
 assert.equal(hiddenValue(tree,'status'),'PARTIAL');
 assert.equal(hiddenValue(tree,'availabilityGeometry'),'ROUTE');
 assert.equal(nodes(tree).filter(node=>node.type==='EthiopiaPlaceInput').length,2);
 assert.ok(find(tree,'DateTimePicker',node=>node.props.name==='journeyStartAt'));
 assert.ok(find(tree,'DateTimePicker',node=>node.props.name==='journeyEndAt'));
});

test('web legacy area requires route cities while a saved route reopens with both times and the existing location',async()=>{
 const legacy=currentEditor(areaCapacity('PARTIAL')).render();
 assert.equal(messageButton(legacy,'Save').props.disabled,true);
 assert.equal(find(legacy,'EthiopiaPlaceInput',node=>node.props.name==='capacityAreaCenter'),undefined);
 const current={...areaCapacity('EMPTY'),availability_geometry:'ROUTE',current_route_points:[point('Addis Ababa'),point('Adama')],
  journey_start_at:'2027-02-03T04:30:00Z',journey_end_at:'2027-02-03T08:00:00Z'};
 const editor=currentEditor(current),tree=editor.render();
 assert.equal(find(tree,'DateTimePicker',node=>node.props.name==='journeyStartAt').props.defaultValue,'2027-02-03T07:30');
 assert.equal(find(tree,'DateTimePicker',node=>node.props.name==='journeyEndAt').props.defaultValue,'2027-02-03T11:00');
 assert.equal(hiddenValue(tree,'locationSource'),'PRESERVE_DRIVER');
 assert.equal(hiddenValue(tree,'approximateLat'),'');
 const form={existingRenderedForm:true};await find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:form});assert.deepEqual(editor.submitted,[form]);
});

test('sharing opens a review, never a capacity submission, from the fleet editor and driver home',()=>{
 for(const mode of ['fleet','solo','assigned']){
  const view=renderer({hydrate:true});
  const component=view.compile('../src/components/capacity-form.tsx',{...common,vehicleSharingHref,driverStyles:{},CalendarDays:'CalendarDays'}).CapacityForm;
  const returnTo=mode==='fleet'?'/app/fleet/'+vehicleA:'/app/home';
  const props={vehicles:[vehicle()],preferredCoverage:[],driverWorkspace:mode!=='fleet',canManagePreferredCoverage:mode!=='assigned',returnTo,renderedAt:1};
  view.render(component,props);
  const button=find(view.render(component,props),'button',node=>node.props['aria-label']==='Who can see it?');
  button.props.onClick();
  const dialog=find(view.render(component,props),'CapacityEditDialog');
  assert.equal(dialog.props.title,'Who can see it?');
  assert.equal(find(dialog,'form'),undefined);
  assert.equal(find(dialog,'CapacitySignalEditor'),undefined);
  const link=find(dialog,'Link');
  if(mode==='assigned')assert.equal(link,undefined);
  else assert.equal(link.props.href,vehicleSharingHref(vehicleA,returnTo));
 }
});

test('web Partial capacity requires a distinct destination when an old route has only one city',async()=>{
 const editor=currentEditor({...areaCapacity('PARTIAL'),availability_geometry:'ROUTE',current_route_points:[point('Adama')]});
 let tree=editor.render();
 const fields=()=>nodes(tree).filter(node=>node.type==='EthiopiaPlaceInput');
 assert.deepEqual(fields().map(node=>node.props.defaultPlaceRef),['Adama','']);
 const submit=()=>find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:{}});
 await submit();
 assert.equal(editor.submitted.length,0);
 fields()[1].props.onPlaceSelect({id:'Adama',display_name:'Adama'});
 tree=editor.render();
 assert.equal(messageButton(tree,'Save').props.disabled,true);
 await submit();
 assert.equal(editor.submitted.length,0);
 fields()[1].props.onPlaceSelect({id:'Addis Ababa',display_name:'Addis Ababa'});
 tree=editor.render();
 assert.equal(messageButton(tree,'Save').props.disabled,false);
 await submit();
 assert.equal(editor.submitted.length,1);
});

test('web saved Preferred Area names the area in its action and dialog while retaining pair scope',()=>{
 const view=renderer({hydrate:true}),component=view.compile('../src/components/capacity-form.tsx',common).CapacityForm;
 const preferred={...corridor(),geometry:'RADIUS',route_points:[],area_boundary:[point('Sululta'),point('Bishoftu'),point('Sebeta')]};
 const props={vehicles:[vehicle()],preferredCoverage:[preferred],canManagePreferredCoverage:true,renderedAt:1};
 view.render(component,props);let tree=view.render(component,props);
 const action=find(tree,'button',node=>node.props['aria-label']?.startsWith('Edit preferred area:'));assert.ok(action);action.props.onClick();tree=view.render(component,props);
 assert.equal(find(tree,'CapacityEditDialog').props.title,'Preferred area');assert.equal(find(tree,'CapacityMarketPlanning').props.expectedDriverId,driverA);
 find(tree,'CapacityMarketPlanning').props.onGeometryChange('ROUTE');tree=view.render(component,props);
 assert.equal(find(tree,'CapacityEditDialog').props.title,'Preferred route');
 assert.ok(find(tree,'button',node=>node.props['aria-label']?.startsWith('Edit preferred area:')),'the saved trigger still names the persisted area');
 find(tree,'CapacityMarketPlanning').props.onCancel();tree=view.render(component,props);
 find(tree,'button',node=>node.props['aria-label']?.startsWith('Edit preferred area:')).props.onClick();tree=view.render(component,props);
 assert.equal(find(tree,'CapacityEditDialog').props.title,'Preferred area');
});

test('provider map preserves Preferred area and Planned route lanes and ignores legacy Planned area',()=>{
 const view=renderer(),component=view.compile('../src/components/capacity-location-map-leaflet.tsx',{...common,KeyMapIcon:'KeyMapIcon',TrackingDetailDialog:'KeyDialog',inspector:{mapKeyButton:'key',legendPalette:'palette'},MapContainer:'MapContainer',Circle:'Circle',CircleMarker:'CircleMarker',Tooltip:'Tooltip',BaseMapTiles:'BaseMapTiles',OffsetSignalPolyline:'OffsetSignalPolyline',useMap:()=>({}),capacityStatusPresentation,capacityMapColors}).CapacityLocationMapLeaflet;
 const boundary=[point('Sululta'),point('Bishoftu'),point('Sebeta')],route=[point('Addis Ababa'),point('Adama')],regular={id:'preferred-area',geometry:'RADIUS',area_boundary:boundary,route_points:[],area_center_label:'Addis Ababa'};
 const props={center:{lat:40.015,lng:-105.27},radiusKm:10,areaBoundary:boundary,availabilityStatus:'PARTIAL',regularSignals:[regular]};
 let tree=view.render(component,props),area=find(tree,'OffsetSignalPolyline',node=>node.props.pathOptions.className==='capacity-setting-current-area');
 assert.equal(area,undefined);
 const key=find(tree,'button',node=>node.props['data-map-key']);
 assert.equal(key.props['aria-haspopup'],'dialog');
 assert.equal(find(tree,'KeyDialog'),undefined);
 key.props.onClick();
 tree=view.render(component,props);
 const legend=find(tree,'KeyDialog');
 assert.equal(legend.props.title,'Map key');
 assert.ok(find(legend,'Text',node=>node.props.message==='Partly loaded'));
 assert.ok(find(legend,'Text',node=>node.props.message==='Preferred area'));
 legend.props.onClose();
 tree=view.render(component,props);
 assert.equal(find(tree,'KeyDialog'),undefined);
 // A legacy Planned area must not become a current layer.
 const preferred=find(tree,'OffsetSignalPolyline',node=>node.props.pathOptions.className==='capacity-setting-corridor-area');assert.equal(preferred.props.offset,12);assert.equal(preferred.props.pathOptions.dashArray,capacityLeafletPaint('area').dashArray);assert.ok(find(preferred,'Text',node=>node.props.message==='Preferred area'));assert.equal(find(preferred,'ol'),undefined);
 assert.deepEqual(find(tree,'Circle').props.center,[40.015,-105.27],'valid reported point stays independent of the Ethiopian offer towns');
 tree=view.render(component,{...props,areaBoundary:[],routePoints:route,regularSignals:[]});const path=find(tree,'OffsetSignalPolyline',node=>node.props.pathOptions.className==='capacity-setting-current-route');assert.deepEqual(path.props.positions,route.map(city=>[city.lat,city.lng]));assert.equal(path.props.offset,-6);assert.equal(nodes(find(path,'ol')).filter(node=>node.type==='li').length,2);assert.equal(nodes(find(path,'ol')).filter(node=>node.type==='path').length,1);
 const activeProps={...props,routePoints:route,additionalRoutes:[{id:'leg',kind:'leg',route_points:[...route].reverse()}]};
 for(const [focusedSignal,kind] of [['LOCATION',null],['CAPACITY','current'],['PLANNED','leg'],['RECURRING','area']]){
  tree=view.render(component,{...activeProps,focusedSignal});
  const paths=nodes(tree).filter(node=>node.type==='OffsetSignalPolyline');
  assert.equal(paths.length,kind?1:0);
  assert.equal(Boolean(find(tree,'Circle')),!kind);
  if(!kind)continue;
  assert.equal(paths[0].props.offset,0,'only the overview needs a lane offset');
  assert.equal(paths[0].props.pathOptions.color,capacityRouteStyle(kind).color);
  assert.equal(paths[0].props.pathOptions.weight,capacityLeafletPaint(kind,0,true).weight);
 }
 tree=view.render(component,activeProps);
 assert.equal(nodes(tree).filter(node=>node.type==='OffsetSignalPolyline').length,3);
 assert.ok(find(tree,'Circle'));

});

function testCapacityMap(){
 const project=([lat,lng],zoom=6)=>{
  const scale=256*2**zoom,sin=Math.sin(lat*Math.PI/180);
  return {x:scale*(lng+180)/360,y:scale*(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))};
 };
 const center=project([9,39]);
 return {getZoom:()=>6,getBounds:()=>({pad:()=>({contains:()=>true})}),getSize:()=>({x:800,y:480}),project,
  latLngToContainerPoint(point){const p=project(point);return {x:400+p.x-center.x,y:240+p.y-center.y};}};
}

test('public legacy Planned area omits the area and any invented vehicle point',()=>{
 const view=renderer(),map=testCapacityMap();
 const component=view.compile('../src/components/public-capacity-map-leaflet.tsx',{...common,Localized:({as,...props})=>({type:as||'div',props}),MapContainer:'MapContainer',Circle:'Circle',CircleMarker:'CircleMarker',Tooltip:'Tooltip',Marker:'Marker',Popup:'Popup',BaseMapTiles:'BaseMapTiles',OffsetPolyline:'OffsetPolyline',L:{divIcon:()=>({})},useMap:()=>map,useMapEvents(){},DEFAULT_CAPACITY_CAMERA,initialCapacityCamera,capacityStatusPresentation,capacityMapColors,localizedUpdateLabel:value=>value||'Reported earlier'}).PublicCapacityMapLeaflet;
 const boundary=[point('Sululta'),point('Bishoftu'),point('Sebeta')],item={id:'partial-area',provider_name:'Synthetic provider',status:'PARTIAL',availability_geometry:'RADIUS',location_lat:null,location_lng:null,capacity_area_boundary:boundary,current_route_points:[],recurring_corridors:[]};
 const props={items:[item],viewer:null,selectedId:item.id,onSelect(){},onDeselect(){}};let tree=view.render(component,props);
 assert.equal(find(tree,'OffsetPolyline',node=>node.props.pathOptions.className.includes('map-service-area')),undefined);
 assert.equal(find(tree,'Circle'),undefined);assert.equal(find(tree,'Marker'),undefined);
 assert.equal(find(tree,'button',node=>node.props['aria-label']==='Current Location'),undefined);
 assert.equal(find(tree,'button',node=>node.props['aria-label']==='Planned area'),undefined);
});


test('public map isolates current, planned and preferred coverage and respects location privacy',()=>{
 for(const preferredGeometry of ['ROUTE','RADIUS']){
  const view=renderer(),map=testCapacityMap();
  const component=view.compile('../src/components/public-capacity-map-leaflet.tsx',{...common,locationSourceKind:()=>false,useTranslation:()=>({t:(value,params={})=>Object.entries(params).reduce((message,[key,replacement])=>message.replace('{'+key+'}',String(replacement)),value)}),Localized:({as,...props})=>({type:as||'div',props}),MapContainer:'MapContainer',Circle:'Circle',CircleMarker:'CircleMarker',Tooltip:'Tooltip',Marker:'Marker',Popup:'Popup',BaseMapTiles:'BaseMapTiles',OffsetPolyline:'OffsetPolyline',isTrailerVehicleConfiguration:()=>false,L:{divIcon:()=>({}),point:([x,y])=>({x,y}),latLng:(lat,lng)=>({lat,lng,distanceTo:other=>Math.hypot(lat-other.lat,lng-other.lng)})},capacityJourneyInput:value=>value||'',useMap:()=>map,useMapEvents(){},DEFAULT_CAPACITY_CAMERA,initialCapacityCamera,capacityStatusPresentation,capacityMapColors,localizedUpdateLabel:value=>value||'Reported earlier'}).PublicCapacityMapLeaflet;
  const boundary=[{...point('Sululta'),lat:9.18,lng:38.75},{...point('Bishoftu'),lat:8.75,lng:38.98},{...point('Sebeta'),lat:8.91,lng:38.62}],route=[{...point('Addis Ababa'),lat:9.03,lng:38.75},{...point('Adama'),lat:8.54,lng:39.27}];
  const item={id:'planned-preferred',vehicle_id:vehicleA,current_route_id:driverA,provider_name:'Synthetic provider',status:'EMPTY',availability_geometry:'ROUTE',current_signal_geometry_visible:true,location_lat:null,location_lng:null,capacity_area_boundary:boundary,current_route_points:route,recurring_corridors:[{id:'regular',geometry:preferredGeometry,route_points:route,area_boundary:boundary}]},original=structuredClone(item);
  const props={items:[item],viewer:null,selectedId:item.id,workspaceId:driverB,onSelect(){},onDeselect(){}},preferred=preferredGeometry==='ROUTE'?'Preferred route':'Preferred area';let tree=view.render(component,props);
  for(const label of ['Current route',preferred]){
   const menuLabel=label==='Preferred route'?'Preferred routes':label;
   const action=find(tree,'button',node=>node.props['aria-label']===menuLabel);assert.ok(action,label);action.props.onClick();tree=view.render(component,props);
   const dialog=find(tree,'dialog'),heading=find(dialog,'h3',node=>node.props.children.includes(label));assert.ok(heading);assert.equal(dialog.props['aria-labelledby'],heading.props.id);
   const paths=nodes(tree).filter(node=>node.type==='OffsetPolyline');
   assert.equal(paths.length,1,'the inspected signal is shown alone');
   assert.equal(paths[0].props.offset,0);
   assert.equal(paths[0].props.pathOptions.color,capacityRouteStyle(label==='Current route'?'current':label==='Preferred area'?'area':'regular').color);
   if(label==='Current route'){
    assert.equal(nodes(find(dialog,'ol')).filter(node=>node.type==='li').length,2);
    assert.equal(find(dialog,'BusinessCargoSpacePhoto').props.routeId,driverA);
   }else assert.equal(find(dialog,'BusinessCargoSpacePhoto'),undefined);
   if(label.endsWith('area'))assert.equal(nodes(find(dialog,'ul')).filter(node=>node.type==='li').length,3);
   if(label==='Preferred route')assert.ok(find(dialog,'Text',node=>node.props.message==='Both directions'));
   find(dialog,'button',node=>node.props['aria-label']==='Close map signal details').props.onClick();
   tree=view.render(component,props);
   assert.equal(nodes(tree).filter(node=>node.type==='OffsetPolyline').length,2,'closing restores the vehicle overview');
  }
  assert.equal(find(tree,'Circle'),undefined);assert.equal(find(tree,'button',node=>node.props['aria-label']==='Current Location'),undefined);
  assert.deepEqual(item,original,'presentation cannot rewrite a saved offer or reported position');
  const hidden=view.render(component,{...props,items:[{...item,current_signal_geometry_visible:false,location_lat:9.03,location_lng:38.75}]});
  assert.equal(find(hidden,'button',node=>node.props['aria-label']==='Current route'),undefined,'hidden planned geometry remains hidden');assert.ok(find(hidden,'button',node=>node.props['aria-label']===(preferred==='Preferred route'?'Preferred routes':preferred)));
  assert.equal(find(hidden,'button',node=>node.props['aria-label']==='Current Location'),undefined,'hidden geometry cannot expose a location action');
  assert.equal(find(hidden,'Circle'),undefined);
  const previousPosition={...item,location_lat:9.03,location_lng:38.75,location_source:'TELEMATICS',location_is_last_reported:true,location_update_stage:'WEEK'};
  const previous=view.render(component,{...props,items:[previousPosition]});
  assert.ok(find(previous,'button',node=>node.props['aria-label']==='Last reported area'));
  assert.equal(find(previous,'button',node=>node.props['aria-label']==='Current Location'),undefined);
  const local={...previousPosition,location_is_last_reported:false,location_precision_km:10};
  const browsing=view.render(component,{...props,items:[local]});
  const visibleRadius=tree=>find(tree,'Circle',node=>node.props.className==='map-location-radius');
  const overviewCircles=nodes(browsing).filter(node=>node.type==='Circle');
  assert.equal(overviewCircles.length,2,'the outline and its target stay mounted at a fitted route zoom');
  assert.ok(overviewCircles.some(circle=>circle.props.className==='map-location-privacy-circle map-interactive-signal'));
  for(const circle of overviewCircles){
   assert.equal(circle.props.radius,10000);
   assert.deepEqual(circle.props.center,[local.location_lat,local.location_lng]);
  }
  find(browsing,'button',node=>node.props['aria-label']==='Current route').props.onClick();
  const routeOnly=view.render(component,{...props,items:[local]});
  assert.equal(find(routeOnly,'Circle'),undefined,'the route reader isolates the chosen route');
  find(routeOnly,'button',node=>node.props['aria-label']==='Close map signal details').props.onClick();
  const restored=view.render(component,{...props,items:[local]});
  assert.equal(visibleRadius(restored).props.radius,10000);
  find(restored,'button',node=>node.props['aria-label']==='Current Location').props.onClick();
  const location=view.render(component,{...props,items:[local]});
  const circle=visibleRadius(location);
  assert.equal(circle.props.radius,10000,'an explicitly inspected small radius is visible at overview zoom, without changing its real size');
  assert.deepEqual(circle.props.center,[local.location_lat,local.location_lng]);
  assert.equal(find(location,'OffsetPolyline'),undefined);
  assert.ok(find(location,'Marker'));
  const refreshed=view.render(component,{...props,items:[{...local,location_precision_km:1,location_lat:8.54,location_lng:39.27}]});
  assert.equal(visibleRadius(refreshed).props.radius,1000,'refresh keeps the new radius at its reported size');
  assert.deepEqual(visibleRadius(refreshed).props.center,[8.54,39.27]);
  assert.deepEqual(find(refreshed,'SignalInspectionCamera').props.location,{center:[8.54,39.27],radiusKm:1});
  const concealed=view.render(component,{...props,items:[{...previousPosition,current_signal_geometry_visible:false}]});
  assert.equal(find(concealed,'button',node=>node.props['aria-label']==='Last reported area'),undefined);
  assert.equal(find(concealed,'Circle'),undefined,'revoking permission also clears a focused circle');
  if(preferredGeometry==='ROUTE'){
   const repeatedCoverage={...item,recurring_corridors:[item.recurring_corridors[0],{...item.recurring_corridors[0],id:'alternate',route_points:[...route].reverse()},{...item.recurring_corridors[0],id:'service-area',geometry:'RADIUS'}]};
   const repeat=()=>view.render(component,{...props,items:[repeatedCoverage]});
   find(repeat(),'button',node=>node.props['aria-label']===preferredCoverageGroupLabel(true,true)).props.onClick();
   const chooser=repeat();
   const coverageLanes=nodes(chooser).filter(node=>node.type==='OffsetPolyline');
   assert.equal(coverageLanes.length,3);
   assert.equal(new Set(coverageLanes.map(node=>node.props.pathOptions.color)).size,3);
   const alternate=find(chooser,'button',node=>node.props['data-trip']?.endsWith(':regular:alternate'));
   assert.equal(alternate.props.style['--signal-color'],capacityRouteStyle('regular',1).color);
   alternate.props.onClick();
   const focused=nodes(repeat()).filter(node=>node.type==='OffsetPolyline');
   assert.equal(focused.length,1);
   assert.equal(focused[0].props.pathOptions.color,capacityRouteStyle('regular',1).color);
   assert.deepEqual(focused[0].props.positions,[...route].reverse().map(p=>[p.lat,p.lng]));
   find(repeat(),'button',node=>node.props['aria-label']==='Close map signal details').props.onClick();
   const plan={route_id:vehicleA,route_points:route,reserved:100,inquiries:false};
   const refresh=(saved,changes={})=>view.render(component,{...props,items:[{...item,planned_legs:saved?[saved]:[],...changes}]});
   const planLine=tree=>find(tree,'OffsetPolyline',node=>node.props.pathOptions.className.includes('map-planned-leg'));
   const planButton=tree=>find(tree,'button',node=>node.props['aria-label']==='Planned route');
   const overview=refresh(plan);
   assert.equal(planLine(overview).props.pathOptions.weight,capacityLeafletPaint('leg').weight);
   const matched=refresh(plan,{matched_routes:[vehicleA]});
   assert.equal(planLine(matched).props.pathOptions.weight,capacityLeafletPaint('leg',0,true).weight);
   planButton(matched).props.onClick();
   const focusedPlan=refresh(plan);
   assert.equal(nodes(focusedPlan).filter(node=>node.type==='OffsetPolyline').length,1);
   assert.equal(planLine(focusedPlan).props.offset,0);
   const details=find(focusedPlan,'dialog');
   assert.deepEqual(find(details,'h3').props.children,['Planned route']);
   assert.equal(find(details,'nav'),undefined,'a planned trip opens its details directly');
   assert.ok(find(details,'strong',node=>node.props.children.includes('Estimated space available: 0%')));
   assert.equal(find(details,'BusinessCargoSpacePhoto'),undefined,'an upcoming route cannot borrow the current cargo-space photo');
   const updated=refresh({...plan,reserved:25});
   assert.ok(find(find(updated,'dialog'),'strong',node=>node.props.children.includes('Estimated space available: 75%')),'the open trip reads its updated estimate');
   const replacement=refresh({...plan,route_id:vehicleB,route_points:[...route].reverse()});
   assert.equal(find(replacement,'dialog'),undefined,'an unrelated replacement does not inherit focus');
   assert.deepEqual(planLine(replacement).props.positions,[...route].reverse().map(p=>[p.lat,p.lng]));
   const hiddenPlan=refresh(plan,{current_signal_geometry_visible:false});
   assert.equal(planButton(hiddenPlan),undefined);
   assert.equal(planLine(hiddenPlan),undefined);
   const removed=refresh(null);
   assert.equal(find(removed,'dialog'),undefined);
   assert.equal(planButton(removed),undefined);
   assert.equal(planLine(removed),undefined);
  }
 }
});

test('route Tracking context is independent of current-only cargo photos and requires permission',()=>{
 const view=renderer(),component=view.compile('../src/components/public-capacity-map-leaflet.tsx',{...common,capacityMapColors,networkTrackingHref,localizedUpdateLabel:value=>value||'Reported earlier',locationSourceKind:()=>false},['SignalDetails']).SignalDetails;
 const selected={id:vehicleB,vehicle_id:vehicleA,platform_number:'LG-VEH-0001',current_route_id:driverA,status:'EMPTY',available_percent:100,location_lat:null,location_lng:null,current_route_points:[point('Adama'),point('Addis Ababa')],planned_legs:[{route_id:driverB,route_points:[point('Addis Ababa'),point('Adama')],reserved:40,inquiries:true}],recurring_corridors:[]};
 const info=accent=>({id:'signal',accent,label:'Route',title:'Route',primary:'',detail:''});
 const render=(accent,extra={})=>view.render(component,{selected,info:info(accent),workspaceId:vehicleB,trackingAllowed:true,examplePhoto:false,...extra});
 const links=tree=>nodes(tree).filter(node=>node.type==='a'&&nodes(node.props.children).some(child=>child.props?.message==='Assign shipment'));
 for(const override of [{inquiries:false},{reserved:100},{ends:'2000-12-31T20:00'}]){
  const closed={...selected,planned_legs:[{...selected.planned_legs[0],...override}]};
  assert.equal(links(render('leg',{selected:closed})).length,0);
 }
 for(const [accent,route] of [['empty',driverA],['leg',driverB]]){
  const tree=render(accent),actions=links(tree);assert.equal(actions.length,1);
  const target=new URL(actions[0].props.href,'https://example.test');
  assert.equal(target.pathname,'/app/business/tracking');
  assert.deepEqual(Object.fromEntries(target.searchParams),{workspace:vehicleB,vehicle:'LG-VEH-0001',vehicleId:vehicleA,route});
  const grouped=links(render(accent,{dispatchGroup:vehicleA}));
  assert.equal(new URL(grouped[0].props.href,'https://example.test').searchParams.get('dispatchGroup'),vehicleA);
  assert.equal(links(render(accent,{dispatchGroup:vehicleA,trackingAllowed:false})).length,0);
  assert.equal(find(tree,'BusinessCargoSpacePhoto')?.props.routeId,accent==='empty'?driverA:undefined,'future Tracking never enables future cargo proof');
  assert.equal(links(render(accent,{trackingAllowed:false})).length,0,'permission denial removes route Tracking');
  assert.equal(links(render(accent,{workspaceId:undefined})).length,0,'public visitors cannot start route Tracking');
 }
 for(const [stage,expired] of [['WEEK',true],['UNKNOWN',false],['TODAY',false]]){
  const tree=render('location',{selected:{...selected,location_is_last_reported:stage!=='TODAY',location_update_stage:stage}});
  assert.equal(Boolean(find(tree,'Text',node=>node.props.message==='Location out of date')),expired);
 }
 for(const accent of ['regular','location'])assert.equal(links(render(accent)).length,0,'preferred coverage and location are not shipment routes');
 assert.equal(links(render('leg',{selected:{...selected,current_signal_geometry_visible:false}})).length,0,'hidden geometry cannot produce a planned shipment link');
 assert.equal(links(render('leg',{selected:{...selected,planned_legs:[]}})).length,0,'a removed planned route cannot borrow the current route');
});

test('web current capacity transport distinguishes uncertain writes, denied authority and correctable validation',async()=>{
 for(const [status,ok,data,recovery] of [[408,false,{},'CHECK'],[409,false,{error:'The vehicle or trip plan changed. Refresh and try again.'},'CHECK'],[503,false,{},'CHECK'],[504,false,{},'CHECK'],[200,true,{},'CHECK'],[200,true,{ok:'yes'},'CHECK'],[401,false,{},'DENIED'],[403,false,{},'DENIED'],[404,false,{},'DENIED'],[410,false,{},'DENIED'],[400,false,{error:'Choose route cities.'},undefined]]){
  const h=renderer(),client=h.compile('../src/lib/capacity-editor-client.ts',{FormData:class{*[Symbol.iterator](){yield['vehicleId',vehicleA];yield['expectedReportId',driverA];}},browserRequest:async()=>({response:{ok,status},data})});
  await assert.rejects(()=>client.submitCapacityForm({getAttribute:()=>'/api/capacity'}),error=>error.capacityRecovery===recovery);
  if(recovery&&(!ok||!data.ok))await assert.rejects(()=>client.submitCapacityForm({getAttribute:()=>'/api/capacity/corridors'}),error=>error.capacityRecovery===undefined,'preferred coverage retains its separate error contract');
 }
 const h=renderer(),client=h.compile('../src/lib/capacity-editor-client.ts',{FormData:class{*[Symbol.iterator](){yield['expectedReportId',driverA];}},browserRequest:async()=>{throw Error('REQUEST_TIMEOUT');}});
 await assert.rejects(()=>client.submitCapacityForm({getAttribute:()=>'/api/capacity'}),error=>error.capacityRecovery==='CHECK');
});

test('uncertain current capacity holds Save and offers review without claiming success or retrying the write',async()=>{
 let writes=0,rechecks=0,saved=0;
 const current={id:driverA,status:'EMPTY',availability_geometry:'ROUTE',current_route_points:[point('Adama'),point('Addis Ababa')]};
 const h=currentEditor(current,'CAPACITY',{submitCapacityForm:async()=>{writes++;throw Object.assign(Error('The saved change could not be confirmed. Refresh before trying again.'),{capacityRecovery:'CHECK'});}});
 const props={location:{lat:9,lng:38,radius:10,area:'Adama',updatedAt:'Today'},onRecheck:()=>rechecks++,onSaved:()=>saved++};
 let tree=h.render(props);assert.equal(messageButton(tree,'Save').props.disabled,false);assert.ok(find(tree,'TripPlanEditor'),'ordinary current-capacity editing keeps its planning entry');
 await find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:{}});tree=h.render(props);assert.equal(messageButton(tree,'Save').props.disabled,true);assert.equal(find(tree,'TripPlanEditor'),undefined,'uncertain current capacity isolates its review task from planned-route operations');assert.equal(hiddenValue(tree,'expectedReportId'),driverA);
 await find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:{}});assert.equal(writes,1);assert.equal(saved,0);
 messageButton(tree,'Refresh').props.onClick();assert.equal(rechecks,1);assert.equal(writes,1);assert.equal(saved,0);
});

test('ordinary current-capacity validation retains editable values while definitive denial exits the stale editor',async()=>{
 const current={id:driverA,status:'EMPTY',availability_geometry:'ROUTE',current_route_points:[point('Adama'),point('Addis Ababa')]},props={location:{lat:9,lng:38,radius:10,area:'Adama',updatedAt:'Today'}};
 const invalid=currentEditor(current,'CAPACITY',{submitCapacityForm:async()=>{throw Error('Choose route cities.');}});let tree=invalid.render(props);await find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:{}});tree=invalid.render(props);assert.equal(messageButton(tree,'Save').props.disabled,false);assert.equal(messageButton(tree,'Refresh'),undefined);assert.equal(hiddenValue(tree,'expectedReportId'),driverA);
 let rechecks=0;const denied=currentEditor(current,'CAPACITY',{submitCapacityForm:async()=>{throw Object.assign(Error('Sign in again.'),{capacityRecovery:'DENIED'});}});tree=denied.render({...props,onRecheck:()=>rechecks++});await find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:{}});assert.equal(rechecks,1);
});

test('the assigned driver is identified on the vehicle while the profile URL belongs to the transporter',()=>{
 const view=renderer(),component=view.compile('../src/components/map-truck-details.tsx',{...common,vehicleAuthorityUnverified,card:{},directoryContactLinks,profileVehicleNumber,TruckAuthorityBadges:'TruckAuthorityBadges',TruckDocumentSummary:'TruckDocumentSummary'}).MapTruckIdentity;
 const actions={compact:false,dismiss:()=>{},signals:null,inspecting:false};
 const truck={id:'signal',platform_number:'LG-VEH-0001',provider_name:'Fleet A',provider_handle:'fleet-a',assigned_driver_first_name:'Hana',status:'PARTIAL'};
 const tree=view.render(component,{actions,truck});
 assert.ok(find(tree,'span',node=>node.props.children.includes('Hana')));
 assert.deepEqual(nodes(tree).filter(node=>node.type==='a').map(node=>node.props.href),['/@fleet-a']);
 assert.ok(nodes(tree).some(node=>node.props.message==='Transporter profile'));
 const shared=view.render(component,{actions,truck,privateProfile:true});
 assert.deepEqual(nodes(shared).filter(node=>node.type==='a').map(node=>node.props.href),['/@fleet-a?from=dispatch','/@fleet-a?vehicle=LG-VEH-0001#vehicle']);
 assert.ok(nodes(shared).some(node=>node.props.message==='Vehicle capacity profile'));
 assert.equal(find(tree,'CoverageIndicators'),undefined);
});

test('a five-stop itinerary keeps connectors attached to their destination and preserves direction',()=>{
 const view=renderer(),component=view.compile('../src/components/route-stops.tsx',{capacityRouteStyle}).RouteStops;
 const labels=['Addis Ababa','Debre Birhan','Kombolcha','Dessie','Woldiya'];
 for(const kind of ['current','leg','regular']){
  const tree=view.render(component,{labels,kind});
  const rows=nodes(tree).filter(node=>node.type==='li');
  assert.deepEqual(rows.map(row=>find(row,'span',n=>n.props.className==='route-stop-label').props.children[0]),labels);
  assert.equal(find(rows[0],'svg'),undefined);
  for(const stop of rows.slice(1)){
   const connector=find(stop,'svg');
   assert.equal(connector.props['aria-hidden'],'true');
   assert.equal(nodes(connector).filter(node=>node.type==='path').length,kind==='regular'?2:1);
  }
 }
 const domestic=nodes(view.render(component,{kind:'leg',labels:['Addis Ababa, Ethiopia','Adama, Ethiopia','Addis Ababa, Ethiopia']}));
 assert.deepEqual(domestic.filter(n=>n.props?.className==='route-stop-label').map(n=>n.props.children[0]),['Addis Ababa','Adama','Addis Ababa']);
 assert.equal(domestic.filter(n=>n.props?.className==='sr-only').length,3);
 const mixed=['Addis Ababa, Ethiopia','Djibouti, Djibouti'];
 const across=nodes(view.render(component,{kind:'leg',labels:mixed}));
 assert.deepEqual(across.filter(n=>n.props?.className==='route-stop-label').map(n=>n.props.children[0]),mixed);
 assert.equal(view.render(component,{kind:'regular',labels:[]}),null);
});


test('the own-fleet current route keeps its estimate without borrowing a partner trust assertion',()=>{
 const view=renderer();
 const component=view.compile('../src/components/public-capacity-map-leaflet.tsx',{...common,capacityMapColors,localizedUpdateLabel:value=>value||'Reported earlier'},['CurrentRouteDetails']).CurrentRouteDetails;
 const selected={status:'PARTIAL',partial_load_owners:'UNCONFIRMED',available_percent:35,available_percent_reported_at:'2026-12-06T12:00:00Z',capacity_confirmation_needed:true,current_route_points:[point('Addis Ababa'),point('Adama')]};
 const partner=view.render(component,{selected,tracking:'',photo:null});
 assert.ok(find(partner,'PartialLoadWarning'));
 assert.ok(find(partner,'Text',node=>node.props.message==='Confirm availability directly.'));
 const owned=view.render(component,{selected,tracking:'',photo:null,owned:true});
 assert.equal(find(owned,'PartialLoadWarning'),undefined);
 assert.ok(find(owned,'Text',node=>node.props.message==='Update capacity'));
 assert.equal(find(owned,'Text',node=>node.props.message==='Available space: {percent}%').props.values.percent,35);
});

function profileCorridorEditor(){
 const view=renderer({hydrate:'once'}),requests=[];let readFails=false,write=async()=>({response:{ok:true,status:200},data:{id:vehicleA}});
 const workspace={vehicles:[{id:vehicleA,label:'Owned truck'}],corridors:[{id:vehicleA,revision:1,points:[point('Adama'),point('Addis Ababa')],vehicles:[vehicleA]}]};
 const browserRequest=async(path,init={})=>{requests.push({path,...init});if(init.method==='POST')return write();if(readFails)throw Error('Read failed');return{response:{ok:true,status:200},data:workspace};};
 const component=view.compile('../src/components/provider-corridors.tsx',{...common,browserRequest,corridorPath:'/api/mobile/profile/corridors',RouteStops:'RouteStops'}).ProviderCorridors;
 return{workspace,render:()=>view.render(component,{vehicle:vehicleA}),requests,failRead:value=>{readFails=value;},write:callback=>{write=callback;}};
}
const tick=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};

test('profile corridor ACK keeps draft until readback succeeds and never posts twice',async()=>{
 const view=profileCorridorEditor();view.render();await tick();let tree=view.render();messageButton(tree,'Edit').props.onClick();tree=view.render();find(tree,'EthiopiaPlaceInput',n=>n.props.id==='corridor-city-0').props.onPlaceSelect({id:'builtin:bahir dar'});tree=view.render();view.failRead(true);find(tree,'form').props.onSubmit({preventDefault(){}});await tick();tree=view.render();
 assert.ok(find(tree,'form'),'saved editor remains available while readback failed');assert.equal(find(tree,'fieldset').props.disabled,true);assert.equal(view.requests.filter(r=>r.method==='POST').length,1);find(tree,'form').props.onSubmit({preventDefault(){}});await tick();assert.equal(view.requests.filter(r=>r.method==='POST').length,1);
 view.failRead(false);messageButton(tree,'Refresh').props.onClick();await tick();tree=view.render();assert.equal(find(tree,'form'),undefined);assert.equal(view.requests.filter(r=>r.method==='POST').length,1);
});

test('unknown profile corridor write preserves selected canonical IDs until readback and explicit Resume',async()=>{
 const view=profileCorridorEditor();view.render();await tick();let tree=view.render();messageButton(tree,'Edit').props.onClick();tree=view.render();find(tree,'EthiopiaPlaceInput',n=>n.props.id==='corridor-city-0').props.onPlaceSelect({id:'builtin:bahir dar'});tree=view.render();view.write(async()=>{throw Error('ACK lost');});find(tree,'form').props.onSubmit({preventDefault(){}});await tick();tree=view.render();assert.equal(find(tree,'fieldset').props.disabled,true);assert.equal(messageButton(tree,'Resume draft'),undefined);
 view.failRead(true);messageButton(tree,'Refresh').props.onClick();await tick();tree=view.render();assert.equal(messageButton(tree,'Resume draft'),undefined);view.failRead(false);messageButton(tree,'Refresh').props.onClick();await tick();tree=view.render();assert.ok(find(tree,'form'));assert.equal(find(tree,'fieldset').props.disabled,true);
 assert.ok(find(tree,'Text',node=>node.props.message==='The latest preferred routes are loaded.'));assert.equal(messageButton(tree,'Refresh'),undefined);
 const savedRoutes=find(tree,'ul',node=>node.props['aria-label']==='Preferred routes');
 assert.ok(find(savedRoutes,'span',node=>node.props.children.includes('Adama → Addis Ababa')));
 assert.ok(find(savedRoutes,'small',node=>node.props.children.includes('Owned truck')));
 assert.equal(find(savedRoutes,'button'),undefined);
 messageButton(tree,'Resume draft').props.onClick();tree=view.render();assert.equal(find(tree,'fieldset').props.disabled,false);
 view.write(async()=>({response:{ok:false,status:400},data:{error:{message:'Choose every city'}}}));find(tree,'form').props.onSubmit({preventDefault(){}});await tick();const sent=JSON.parse(view.requests.filter(r=>r.method==='POST').at(-1).body);assert.deepEqual(sent.points,[{placeRef:'builtin:bahir dar'},{placeRef:'Addis Ababa'}]);assert.equal(sent.vehicles[0],vehicleA);
});

test('profile corridor readback must contain the exact acknowledged record before closing',async()=>{
 const view=profileCorridorEditor();view.render();await tick();let tree=view.render();messageButton(tree,'Edit').props.onClick();tree=view.render();const expected=view.workspace.corridors[0];view.workspace.corridors=[];view.write(async()=>({response:{ok:true,status:200},data:{id:vehicleA}}));find(tree,'form').props.onSubmit({preventDefault(){}});await tick();tree=view.render();assert.ok(find(tree,'form'));assert.equal(find(tree,'fieldset').props.disabled,true);assert.equal(messageButton(tree,'Resume draft'),undefined,'acknowledged write cannot become a new POST');view.workspace.corridors.push(expected);messageButton(tree,'Refresh').props.onClick();await tick();tree=view.render();assert.equal(find(tree,'form'),undefined);assert.equal(view.requests.filter(r=>r.method==='POST').length,1);
});

test('courier load choices keep the same dispatch values and the map owns planning when available',()=>{
 const h=currentEditor({id:driverA,status:'EMPTY',availability_geometry:'ROUTE',current_route_points:[point('Adama'),point('Awash')]},'CAPACITY',{CAPACITY_LOAD_CHOICES:[['FTL','Full vehicle shipments only'],['BOTH','Partial or full vehicle shipments']]});
 const tree=h.render({configuration:'Courier car',showPlanShortcut:false});
 assert.equal(find(tree,'TripPlanEditor'),undefined);
 for(const value of ['FTL','BOTH']){
  const choice=find(tree,'input',node=>node.props.name==='loadChoice'&&node.props.value===value);
  choice.props.onChange();
  assert.equal(hiddenValue(h.render(),'acceptedLoads'),value);
 }
 assert.ok(find(h.render({showPlanShortcut:true}),'TripPlanEditor'));
});

test('local availability preserves shipment and stop choices and does not submit a route',()=>{
 const current={id:driverA,status:'EMPTY',accepts_partial_load:1,accepts_full_load:1,availability_geometry:'ROUTE',current_route_points:[point('Adama'),point('Awash')]};
 const h=currentEditor(current);
 const initial=h.render();
 const drop=find(initial,'label',node=>find(node,'Text',text=>text.props.message==='Multiple drop-offs'));
 find(drop,'input').props.onChange({target:{checked:true}});
 messageButton(h.render(),'Local availability').props.onClick();
 let tree=h.render();
 assert.equal(hiddenValue(tree,'availabilityGeometry'),'RADIUS');
 assert.equal(find(tree,'fieldset',node=>node.props.className==='local-capacity-route').props.disabled,true);
 assert.ok(messageButton(tree,'Save').props.disabled);
 find(tree,'EthiopiaPlaceInput',node=>node.props.id==='local-capacity-place').props.onPlaceSelect({id:'addis',display_name:'Addis Ababa'});
 tree=h.render();
 assert.equal(hiddenValue(tree,'acceptedLoads'),'BOTH');
 assert.equal(hiddenValue(tree,'acceptsMultiPick'),'');
 assert.equal(hiddenValue(tree,'acceptsMultiDrop'),'on');
 assert.equal(find(tree,'select',node=>node.props.name==='workRadiusKm').props.value,10);
 assert.ok(!messageButton(tree,'Save').props.disabled);
 messageButton(tree,'Partial').props.onClick();
 assert.equal(hiddenValue(h.render(),'acceptedLoads'),'PTL');
 messageButton(h.render(),'Current route').props.onClick();
 messageButton(h.render(),'Empty').props.onClick();
 assert.equal(hiddenValue(h.render(),'acceptedLoads'),'BOTH');
 assert.equal(hiddenValue(h.render(),'availabilityGeometry'),'ROUTE');
 assert.equal(hiddenValue(h.render(),'acceptsMultiDrop'),'on');
 assert.equal(hiddenValue(h.render(),'expectedReportId'),driverA);
 assert.deepEqual(h.submitted,[]);
});

test('saved capacity exposes actual stop preferences and one journey date without inferring a named preset',()=>{
 const view=renderer(),component=view.compile('../src/components/capacity-form.tsx',{...common,...dispatchUpdates(view),useTranslation:()=>({locale:'en'})}).SavedCapacityConditions;
 const current={status:'EMPTY',current_route_points:[point('Adama'),point('Awash')],journey_start_at:'2027-01-02T05:16:00.000Z',journey_end_at:'2027-01-02T08:08:00.000Z'};
 for(const [pick,drop,label]of [[1,0,'Accepts multiple pickups'],[0,1,'Accepts multiple drops'],[1,1,'Accepts multiple pickups and drops']]){
  const tree=view.render(component,{current:{...current,accepts_multi_pick:pick,accepts_multi_drop:drop}});
  assert.ok(find(tree,'Text',node=>node.props.message===label));
  const schedule=find(tree,'p',node=>node.props.className==='meta').props.children.join('');
  assert.equal(schedule.match(/January/g)?.length,1);
  assert.match(schedule,/8:16 AM – 11:08 AM EAT/);
 }
 assert.equal(view.render(component,{current:{...current,status:'OFF_DUTY'}}),null);
});

test('load-only edits preserve exact saved timestamps but a deliberately cleared or edited time is honored',async()=>{
 let save,read;
 const view=renderer(),client=view.compile('../src/lib/capacity-editor-client.ts',{
  capacityJourneyInput,FormData:class extends URLSearchParams{constructor(){super(read);}},
  browserRequest:async(_url,init)=>{save=init.body;return{response:{ok:true},data:{ok:true}};}
 });
 const opened={journeyStartAt:'2027-01-02T05:16:48.321+00:00',journeyEndAt:'2027-01-02T08:08:19.007+00:00'};
 const form={getAttribute:()=>'/api/capacity'};
 read={journeyStartAt:'2027-01-02T08:16',journeyEndAt:'2027-01-02T11:08'};
 await client.submitCapacityForm(form,opened);
 assert.deepEqual(Object.fromEntries(save),opened);
 read={journeyStartAt:'',journeyEndAt:'2027-01-02T12:08'};
 await client.submitCapacityForm(form,opened);
 assert.deepEqual(Object.fromEntries(save),read);
 read={};await client.submitCapacityForm(form,opened);
 assert.deepEqual(Object.fromEntries(save),{});
});


const pickupField=tree=>find(tree,'input',node=>node.props.name==='pickupSlots');
const stageField=tree=>find(tree,'select',node=>node.props.name==='depotStage');
const fieldChange=(field,value)=>field.props.onChange({target:{value}});

test('driver and fleet editor can report both readiness fields alone, including explicit zero without repeating earlier values',async()=>{
 const live={...vehicle().current,pickup_slots:8,depot_stage:'TO_DEPOT',operations_until:new Date(Date.now()+3600000).toISOString()};
 for(const local of [false,true]){
  const current=local?{...live,...areaCapacity('PARTIAL'),available_percent:30,available_percent_reported_at:new Date().toISOString(),capacity_area_until:live.operations_until}:live;
  const h=currentEditor(current);
  const draw=()=>h.render({allowDeviceLocation:!local});
  const initial=draw();
  assert.equal(pickupField(initial).props.value,'');
  assert.equal(stageField(initial).props.value,'');
  assert.equal(find(initial,'Text',node=>node.props.message==='Pickup slots: {count}').props.values.count,8);
  assert.ok(find(initial,'Text',node=>node.props.message==='Heading to depot'));
  assert.ok(find(initial,'Text',node=>node.props.message==='Leave a field blank to stop sharing that update.'));
  const stages=nodes(stageField(initial)).filter(node=>node.type==='option').map(node=>node.props.value);
  assert.deepEqual(stages,['','TO_DEPOT','WAITING','READY','DEPARTED']);
  fieldChange(pickupField(initial),'0');fieldChange(stageField(draw()),'WAITING');
  const tree=draw();
  assert.equal(hiddenValue(tree,'availabilityGeometry'),local?'RADIUS':'ROUTE');
  assert.equal(Boolean(find(tree,'Text',node=>node.props.message==='Saving restarts local availability.')),local);
  if(local)assert.equal(messageButton(tree,'Save').props['aria-describedby'],find(tree,'select',node=>node.props.name==='capacityAreaHours').props['aria-describedby']);
  assert.equal(hiddenValue(tree,'status'),local?'PARTIAL':'EMPTY');
  assert.equal(hiddenValue(tree,'acceptsMultiPick'),'');
  assert.equal(messageButton(tree,'Save').props.disabled,false);
  const form=find(tree,'form');
  await form.props.onSubmit({preventDefault(){},currentTarget:form});
  assert.equal(h.submitted.length,1);
  assert.equal(pickupField(h.submitted[0]).props.value,'0');
  assert.equal(stageField(h.submitted[0]).props.value,'WAITING');
 }
});

test('invalid pickup counts, closed routes and inactive states cannot publish readiness',async()=>{
 const h=currentEditor({...vehicle().current,journey_end_at:'2020-01-01T00:00:00Z'},'CAPACITY',{
  useTripTimeReached:time=>Boolean(time&&Date.parse(time)<Date.now()),
 });
 const draw=()=>h.render();
 for(const invalid of ['-1','1.5','01','51','1e1',' ']){
  fieldChange(pickupField(draw()),invalid);
  const tree=draw();
  assert.equal(pickupField(tree).props['aria-invalid'],true);
  assert.ok(messageButton(tree,'Save').props.disabled);
  await find(tree,'form').props.onSubmit({preventDefault(){}});
 }
 assert.equal(h.submitted.length,0);
 fieldChange(pickupField(draw()),'50');
 assert.equal(pickupField(draw()).props['aria-invalid'],false);
 assert.ok(messageButton(draw(),'Save').props.disabled);
 assert.ok(find(draw(),'Text',node=>node.props.message.startsWith('Expected arrival has passed')));
 fieldChange(pickupField(draw()),'');
 assert.equal(messageButton(draw(),'Save').props.disabled,false);
 fieldChange(stageField(draw()),'READY');
 assert.ok(messageButton(draw(),'Save').props.disabled);
 find(draw(),'DateTimePicker',node=>node.props.name==='journeyEndAt').props.onChange('');
 assert.equal(messageButton(draw(),'Save').props.disabled,false);
 for(const status of ['Full','Off Duty']){
  fieldChange(pickupField(draw()),'50');fieldChange(stageField(draw()),'DEPARTED');
  messageButton(draw(),status).props.onClick();
  assert.equal(pickupField(draw()),undefined);assert.equal(stageField(draw()),undefined);
  messageButton(draw(),'Empty').props.onClick();
  assert.equal(pickupField(draw()).props.value,'');assert.equal(stageField(draw()).props.value,'');
 }
});

test('saved reports show only active readiness and signed-out practice cannot publish',()=>{
 const view=renderer(),updates=dispatchUpdates(view);
 const saved=view.compile('../src/components/capacity-form.tsx',{...common,...updates}).SavedCapacityConditions;
 const current={...vehicle().current,pickup_slots:0,depot_stage:'READY',operations_until:new Date(Date.now()+3600000).toISOString()};
 const tree=view.render(saved,{current});
 assert.equal(find(tree,'Text',node=>node.props.message==='Pickup slots: {count}').props.values.count,0);
 assert.ok(find(tree,'Text',node=>node.props.message==='Ready to load'));
 assert.match(find(tree,'Text',node=>node.props.message==='Expires {date}.').props.values.date,/ [AP]M EAT$/);
 for(const change of [{operations_until:'2020-01-01T00:00:00Z'},{status:'FULL'}]){
  assert.equal(find(view.render(saved,{current:{...current,...change}}),'Text',node=>node.props.message==='Ready to load'),undefined);
 }
 const trial=view.compile('../src/components/driver-workspace-preview.tsx',{...common,...updates,previewSpaceStatus}).CapacityTrial;
 const draw=()=>view.render(trial,{space:60,href:'/login',onCancel(){}});
 fieldChange(pickupField(draw()),'51');
 assert.equal(find(draw(),'Link'),undefined);
 fieldChange(pickupField(draw()),'3');fieldChange(stageField(draw()),'READY');
 assert.equal(find(draw(),'form'),undefined);assert.equal(find(draw(),'Link').props.href,'/login');
 messageButton(draw(),'Full').props.onClick();
 assert.equal(pickupField(draw()),undefined);assert.equal(stageField(draw()),undefined);
});
