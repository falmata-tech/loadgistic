import {locationAreaLabel} from '../src/lib/i18n/location-area-label.js';
import {capacityClusterCallouts} from '../src/lib/capacity-cluster-callouts.js';
import {capacityRouteStyle,capacityLeafletPaint} from '../src/lib/capacity-route-style.js';
import {profileVehicleNumber} from '../src/lib/vehicle-number.js';
import {directoryContactLinks} from '../src/lib/directory-contact.js';
import {capacityTripSummary} from '../src/lib/capacity-trip-summary.js';
import {capacitySetupSteps,nextCapacitySetup} from '../src/lib/capacity-setup.js';
import {capacityMatchMessages} from '../src/lib/capacity-offer-decision.js';
import {capacityJourneyInput} from '../src/lib/capacity-journey.js';
import {capacityCoverageLabel,preferredCoverageGroupLabel} from '../src/lib/capacity-coverage-label.js';
import {localizedSavedUpdate} from '../src/lib/i18n/update-label.js';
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
import {locationRadiusMinimumZoom} from '../src/lib/map-signal-offset.js';
import {availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel,routeReportTime,plannedSpaceSummary} from '../src/lib/capacity-space-estimate.js';
import {partialLoadOwnerSummary} from '../src/lib/partial-load-owners.js';
import {networkTrackingHref} from '../src/lib/tracking-sessions/network-origin.js';

function renderer({hydrate=false}={}){
 const stores=new Map();let slots=[],cursor=0;
 const React={createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const hooks={useId:()=>':test-heading:',useState:initial=>{const state=slots,index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useMemo:compute=>compute(),useCallback:value=>value,useEffect(effect,dependencies){if(hydrate==='once'){const state=slots,index=cursor++;if(!(index in state)){state[index]=true;effect();}}else if(hydrate&&dependencies?.length===0)effect();},useLayoutEffect(){},useTransition:()=>[false,callback=>callback()]};Object.assign(React,hooks);
 function compile(path,values,expose=[]){const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};const args={React,...hooks,...(source.includes("RouteStops")&&!path.endsWith("/route-stops.tsx")?{RouteStops:compile("../src/components/route-stops.tsx",{capacityRouteStyle}).RouteStops}:{}),...values};new Function(...Object.keys(args),'exports',code+'\n'+expose.map(name=>'exports.'+name+'='+name+';').join('\n'))(...Object.values(args),exports);return exports;}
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
const hosts=Object.fromEntries(['SurfaceSkeleton','LoadingIndicator','Text','Localized','Image','Link','Boxes','Gauge','MapPinned','RefreshCw','Repeat2','Route','Save','Shield','Truck','CircleDotDashed','MapPin','Plus','Trash2','CapacityLocationMap','CapacityMarketPlanning','CapacityEditDialog','CapacitySignalEditor','ProviderCargoSpacePhoto','EthiopiaPlaceInput','SubjectDocuments','PageHeader','Flash','AlignLeft','Building2','Eye','ExternalLink','ImageIcon','Mail','MessageCircle','MessageSquare','Phone','Upload','ArrowUpRight','FileText','ChevronDown','ShieldAlert','ShieldCheck','MapZoomControls','DisclosureSummary'].map(name=>[name,name]));
const common={locationAreaLabel,useCapacityPhoneLocation:()=>({refreshing:false,refreshLocation:async()=>{}}),useSelectableCircle:events=>({eventHandlers:events}),capacityLocationRadiusPaint,preferredCoverageGroupLabel,capacityClusterCallouts,selectedCapacityFix,locationSourceSvg,locationSourceColor,capacityReportPosition,capacityPositionSource,capacityPositionSourceLabel,capacityRouteStyle,capacityLeafletPaint,CapacityRouteKey:'CapacityRouteKey',ProfileOriginLink:'a',MapPointMarker:'MapPointMarker',leafletCalloutIcon:props=>({options:{iconAnchor:props.placement.anchor}}),leafletMarkerPlacement:()=>({anchor:[0,0],offset:[0,0],edge:[0,0]}),BusinessCargoSpacePhoto:'BusinessCargoSpacePhoto',ExampleCargoPhoto:'ExampleCargoPhoto',CalendarClock:'CalendarClock',ArrowLeft:'ArrowLeft',ChevronRight:'ChevronRight',X:'X',capacityMarkerLabel,capacityClusterLabel,routeReportTime,currentRouteSchedule,partialLoadOwnerSummary,plannedSpaceSummary,ownerMapRoutes:()=>[],useTripTimeReached:()=>false,TripPlanEditor:'TripPlanEditor',ProviderCorridors:'ProviderCorridors',PartialLoadWarning:'PartialLoadWarning',capacitySetupSteps,nextCapacitySetup,capacityMatchMessages,capacityJourneyInput,capacityCoverageLabel,localizedSavedUpdate,CapacityCoverageIndicators:'CoverageIndicators',...hosts,availableSpacePercent,emptyShipmentPreferenceLabel,LocateFixed:'LocateFixed',locationRadiusMinimumZoom,capacityVehicleIdentity,PublicIdentityImage:'PublicIdentityImage',WorkspaceTaskDialog:'WorkspaceTaskDialog',PublicHandleInput:'PublicHandleInput',styles:new Proxy({},{get:(_target,key)=>key}),useTranslation:()=>({t:value=>value}),useRouter:()=>({refresh(){}}),capacitySharingLabel:value=>value,capacitySharingMode:()=> 'PUBLIC',capacityLocationSource,selectedCapacityLocation,locationSourceLabel,vehicleConfigurationImage:()=>'/truck.jpg',capacityPrivacyRadii:()=>[20],relativeTime:()=> 'Today',capacityLoadPreference:()=> 'FTL',capacityLoadLabel:value=>value,readDriverLocation:async()=>{},saveDriverLocation:async()=>{}};

test('web selected truck regular map and editor ignore provider-wide and other-pair routes',()=>{
 const view=renderer({hydrate:true}),component=view.compile('../src/components/capacity-form.tsx',common).CapacityForm,props={vehicles:[vehicle(),vehicle(vehicleB,driverB)],preferredCoverage:[{...corridor(),vehicle_id:undefined,driver_user_id:undefined,id:'legacy'},corridor(vehicleA,driverB),corridor(),corridor(vehicleB,driverB)],canManagePreferredCoverage:true,renderedAt:1};
 view.render(component,props);
 let tree=view.render(component,props);assert.deepEqual(find(tree,'CapacityLocationMap').props.regularSignals,[corridor()]);find(tree,'button',node=>node.props['aria-label']?.startsWith('Edit preferred route:')).props.onClick();tree=view.render(component,props);let editor=find(tree,'CapacityMarketPlanning');assert.equal(editor.props.vehicleId,vehicleA);assert.equal(editor.props.expectedDriverId,driverA);assert.deepEqual(editor.props.preferredCoverage,[corridor()]);
 editor.props.onRemoved(vehicleA);tree=view.render(component,props);assert.deepEqual(find(tree,'CapacityLocationMap').props.regularSignals,[],'confirmed removal immediately clears this vehicle map');assert.deepEqual(find(tree,'CapacityMarketPlanning').props.preferredCoverage,[],'the reopened editor cannot reuse the removed record');
 find(tree,'select',node=>node.props.id==='capacity-vehicle').props.onChange({target:{value:vehicleB}});tree=view.render(component,props);assert.deepEqual(find(tree,'CapacityLocationMap').props.regularSignals,[corridor(vehicleB,driverB)]);editor=find(tree,'CapacityMarketPlanning');assert.equal(editor.props.vehicleId,vehicleB);assert.equal(editor.props.expectedDriverId,driverB);assert.deepEqual(editor.props.preferredCoverage,[corridor(vehicleB,driverB)]);
 const unassigned=view.render(component,{...props,vehicles:[vehicle(vehicleA,'')]});assert.equal(find(unassigned,'CapacityMarketPlanning'),undefined);assert.deepEqual(find(unassigned,'CapacityLocationMap').props.regularSignals,[]);
});

test('web regular save and remove forms bind the same truck and driver and never reuse legacy IDs',()=>{
 const view=renderer(),component=view.compile('../src/components/capacity-market-planning.tsx',{...common,submitCapacityForm:async()=>{}}).CapacityMarketPlanning;
 const props={vehicleId:vehicleA,expectedDriverId:driverA,preferredCoverage:[{...corridor(),vehicle_id:undefined,driver_user_id:undefined,id:'legacy'},corridor(vehicleB,driverB),corridor()],returnTo:'/app/home',onBusyChange(){},onSaved(){},onRemoved(){},onCancel(){}};
 const tree=view.render(component,props),forms=nodes(tree).filter(node=>node.type==='form');assert.equal(forms.length,2);
 for(const form of forms){const values=Object.fromEntries(nodes(form).filter(node=>node.type==='input'&&node.props.type==='hidden').map(node=>[node.props.name,node.props.value]));assert.equal(values.vehicleId,vehicleA);assert.equal(values.expectedDriverId,driverA);assert.equal(values.id,vehicleA);assert.equal(values.returnTo,'/app/home');}
});

test('an open planned editor remounts when the refreshed vehicle or assigned driver changes',()=>{
 const view=renderer({hydrate:true}),component=view.compile('../src/components/capacity-form.tsx',{...common,driverStyles:{},CalendarDays:'CalendarDays'}).CapacityForm;
 const props={vehicles:[vehicle(vehicleA,driverA)],driverWorkspace:true,renderedAt:1};view.render(component,props);let tree=view.render(component,props);
 const button=find(tree,'button',node=>nodes(node).some(child=>child.props?.message==='Planned route'));assert.ok(button);button.props.onClick();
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
 const view=renderer(),component=view.compile('../src/components/provider-profile-workspace.tsx',{...common,redirect(){throw new Error('Unexpected redirect');},getOwnCompanyPage:async()=>({name:'Local provider',handle:'local-provider',services:'Legacy service text',about:'Authored About',profile_image_url:'',city:'Adama'}),getVerificationCenter:async()=>({subjects:[]}),PROVIDER_REGIONS:[],privateUploadMaxMebibytes:()=>5}).ProviderProfileWorkspace;
 const tree=view.resolve(await component({user:{id:driverA,organization_id:vehicleA,provider_handle:'local-provider'},embedded:true})),inputs=nodes(tree).filter(node=>node.props?.name);
 assert.equal(inputs.find(node=>node.props.name==='services'),undefined);assert.equal(inputs.find(node=>node.props.name==='about').props.defaultValue,'Authored About');for(const name of ['contactPhone','contactWhatsapp','contactEmail','contactWebsite','published'])assert.ok(inputs.find(node=>node.props.name===name),name);
});

const messageButton=(tree,message)=>find(tree,'button',node=>nodes(node.props.children).some(child=>child.props?.message===message));
const hiddenValue=(tree,name)=>find(tree,'input',node=>node.props.name===name).props.value;
function currentEditor(current,section='CAPACITY',overrides={}){
 const view=renderer(),submitted=[];
 const component=view.compile('../src/components/capacity-signal-editor.tsx',{...common,DateTimePicker:'DateTimePicker',PowerOff:'PowerOff',Users:'Users',FeedbackText:'FeedbackText',nextCapacityPrivacyRadius:()=>10,CAPACITY_SHARING_CHOICES:[],CAPACITY_LOAD_CHOICES:[],capacityLoadExplanation:value=>value,submitCapacityForm:async form=>submitted.push(form),...overrides}).CapacitySignalEditor;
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

test('web Partial sharing requires a distinct destination when an old route has only one city',async()=>{
 const editor=currentEditor({...areaCapacity('PARTIAL'),availability_geometry:'ROUTE',current_route_points:[point('Adama')]},'SHARING');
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
 const view=renderer(),component=view.compile('../src/components/capacity-location-map-leaflet.tsx',{...common,MapContainer:'MapContainer',Circle:'Circle',CircleMarker:'CircleMarker',Tooltip:'Tooltip',BaseMapTiles:'BaseMapTiles',OffsetSignalPolyline:'OffsetSignalPolyline',useMap:()=>({}),capacityStatusPresentation,capacityMapColors}).CapacityLocationMapLeaflet;
 const boundary=[point('Sululta'),point('Bishoftu'),point('Sebeta')],route=[point('Addis Ababa'),point('Adama')],regular={id:'preferred-area',geometry:'RADIUS',area_boundary:boundary,route_points:[],area_center_label:'Addis Ababa'};
 const props={center:{lat:40.015,lng:-105.27},radiusKm:10,areaBoundary:boundary,availabilityStatus:'PARTIAL',regularSignals:[regular]};
 let tree=view.render(component,props),area=find(tree,'OffsetSignalPolyline',node=>node.props.pathOptions.className==='capacity-setting-current-area');
 assert.equal(area,undefined);
 // A legacy Planned area must not become a current layer.
 const preferred=find(tree,'OffsetSignalPolyline',node=>node.props.pathOptions.className==='capacity-setting-corridor-area');assert.equal(preferred.props.offset,12);assert.equal(preferred.props.pathOptions.dashArray,capacityLeafletPaint('regular').dashArray);assert.ok(find(preferred,'Text',node=>node.props.message==='Preferred area'));assert.equal(find(preferred,'ol'),undefined);
 assert.deepEqual(find(tree,'Circle').props.center,[40.015,-105.27],'valid reported point stays independent of the Ethiopian offer towns');
 tree=view.render(component,{...props,areaBoundary:[],routePoints:route,regularSignals:[]});const path=find(tree,'OffsetSignalPolyline',node=>node.props.pathOptions.className==='capacity-setting-current-route');assert.deepEqual(path.props.positions,route.map(city=>[city.lat,city.lng]));assert.equal(path.props.offset,-6);assert.equal(nodes(find(path,'ol')).filter(node=>node.type==='li').length,2);assert.ok(find(path,'line',node=>Boolean(node.props.markerEnd)&&!node.props.markerStart));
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


test('public map names planned and preferred coverage separately while retaining geometry and location privacy',()=>{
 for(const plannedGeometry of ['ROUTE'])for(const preferredGeometry of ['ROUTE','RADIUS']){
  const view=renderer(),map=testCapacityMap();
  const component=view.compile('../src/components/public-capacity-map-leaflet.tsx',{...common,useTranslation:()=>({t:(value,params={})=>Object.entries(params).reduce((message,[key,replacement])=>message.replace('{'+key+'}',String(replacement)),value)}),Localized:({as,...props})=>({type:as||'div',props}),MapContainer:'MapContainer',Circle:'Circle',CircleMarker:'CircleMarker',Tooltip:'Tooltip',Marker:'Marker',Popup:'Popup',BaseMapTiles:'BaseMapTiles',OffsetPolyline:'OffsetPolyline',isTrailerVehicleConfiguration:()=>false,L:{divIcon:()=>({}),point:([x,y])=>({x,y}),latLng:(lat,lng)=>({lat,lng,distanceTo:other=>Math.hypot(lat-other.lat,lng-other.lng)})},capacityTripSummary,capacityJourneyInput:value=>value||'',useMap:()=>map,useMapEvents(){},DEFAULT_CAPACITY_CAMERA,initialCapacityCamera,capacityStatusPresentation,capacityMapColors,localizedUpdateLabel:value=>value||'Reported earlier'}).PublicCapacityMapLeaflet;
  const boundary=[{...point('Sululta'),lat:9.18,lng:38.75},{...point('Bishoftu'),lat:8.75,lng:38.98},{...point('Sebeta'),lat:8.91,lng:38.62}],route=[{...point('Addis Ababa'),lat:9.03,lng:38.75},{...point('Adama'),lat:8.54,lng:39.27}];
  const item={id:'planned-preferred',vehicle_id:vehicleA,current_route_id:driverA,provider_name:'Synthetic provider',status:'EMPTY',availability_geometry:plannedGeometry,current_signal_geometry_visible:true,location_lat:null,location_lng:null,capacity_area_boundary:boundary,current_route_points:route,recurring_corridors:[{id:'regular',geometry:preferredGeometry,route_points:route,area_boundary:boundary}]},original=structuredClone(item);
  const props={items:[item],viewer:null,selectedId:item.id,workspaceId:driverB,onSelect(){},onDeselect(){}},planned=plannedGeometry==='ROUTE'?'Current route':'Planned area',preferred=preferredGeometry==='ROUTE'?'Preferred route':'Preferred area';let tree=view.render(component,props);
  for(const label of [planned,preferred]){
   const menuLabel=label==='Preferred route'?'Preferred routes':label;
   const action=find(tree,'button',node=>node.props['aria-label']===menuLabel);assert.ok(action,label);action.props.onClick();tree=view.render(component,props);
   const dialog=find(tree,'dialog'),heading=find(dialog,'h3',node=>node.props.children.includes(label));assert.ok(heading);assert.equal(dialog.props['aria-labelledby'],heading.props.id);
   if(label==='Current route'){
    assert.equal(nodes(find(dialog,'ol')).filter(node=>node.type==='li').length,2);
    assert.equal(find(dialog,'BusinessCargoSpacePhoto').props.routeId,driverA);
   }else assert.equal(find(dialog,'BusinessCargoSpacePhoto'),undefined);
   if(label.endsWith('area'))assert.equal(nodes(find(dialog,'ul')).filter(node=>node.type==='li').length,3);
   if(label==='Preferred route')assert.ok(find(dialog,'Text',node=>node.props.message==='Both directions'));
  }
  assert.equal(find(tree,'Circle'),undefined);assert.equal(find(tree,'button',node=>node.props['aria-label']==='Current Location'),undefined);
  assert.deepEqual(item,original,'presentation cannot rewrite a saved offer or reported position');
  const hidden=view.render(component,{...props,items:[{...item,current_signal_geometry_visible:false,location_lat:9.03,location_lng:38.75}]});
  assert.equal(find(hidden,'button',node=>node.props['aria-label']==='Current route'),undefined,'hidden planned geometry remains hidden');assert.ok(find(hidden,'button',node=>node.props['aria-label']===(preferred==='Preferred route'?'Preferred routes':preferred)));
  assert.equal(find(hidden,'button',node=>node.props['aria-label']==='Current Location'),undefined,'hidden geometry cannot expose a location action');
  assert.equal(find(hidden,'Circle'),undefined);
  if(preferredGeometry==='ROUTE'){
   const first={route_id:vehicleA,route_points:route,reserved:100,inquiries:false},second={route_id:vehicleB,route_points:[...route].reverse(),reserved:null,inquiries:true};
   const refresh=legs=>view.render(component,{...props,items:[{...item,planned_legs:legs}]});
   find(refresh([first]),'button',node=>node.props['aria-label']==='Planned route').props.onClick();
   const single=find(refresh([first]),'dialog');
   assert.ok(find(single,'h3',node=>node.props.children.includes('Planned route')),'a single future route retains its name inside the details');
   assert.equal(find(single,'h3',node=>node.props.children.some(value=>typeof value==='string'&&/^Planned route \d+$/.test(value))),undefined,'one future route does not invent a numbered trip hierarchy');
   find(refresh([first,second]),'button',node=>node.props['aria-label']==='Planned routes').props.onClick();
   const list=find(refresh([first,second]),'nav',node=>node.props['aria-label']==='Planned routes');
   assert.deepEqual(nodes(list).filter(n=>n.type==='button').length,2);
   assert.deepEqual(nodes(refresh([first,second])).filter(n=>n.type==='button'&&String(n.props.className).startsWith('map-info-bubble')).map(n=>n.props['aria-label']),['Current route','Planned routes','Preferred routes']);
   const firstTrip=find(list,'button',node=>node.props['data-trip']?.endsWith(':leg:'+vehicleA));assert.ok(firstTrip);
   firstTrip.props.onClick();
   assert.ok(find(find(refresh([first,second]),'dialog'),'h3',node=>node.props.children.includes('Planned route 1')),'legacy multiple routes retain numbered details');
   const report=find(refresh([second,first]),'dialog');
   assert.ok(find(report,'strong',node=>node.props.children.includes('Estimated space available: 0%')),'a reorder preserves the route under inspection');
   assert.equal(find(report,'BusinessCargoSpacePhoto'),undefined,'an upcoming route never borrows the current cargo-space photo');
   const fallback=find(refresh([second]),'dialog');
   assert.ok(find(fallback,'nav',node=>node.props['aria-label']==='Planned route'),'a removed leg returns to the one remaining planned route');
   assert.equal(find(fallback,'strong',node=>node.props.children.includes('Estimated space available: 0%')),undefined,'the removed estimate is gone');
   assert.equal(find(fallback,'BusinessCargoSpacePhoto'),undefined,'no replacement proof can open without selecting a trip');
   const empty=view.render(component,{...props,items:[{...item,current_route_points:[],planned_legs:[]}]});
   assert.equal(find(empty,'dialog'),undefined,'losing every trip closes the schedule');
  }
 }
});

test('route Tracking context is independent of current-only cargo photos and requires permission',()=>{
 const view=renderer(),component=view.compile('../src/components/public-capacity-map-leaflet.tsx',{...common,capacityMapColors,networkTrackingHref,localizedUpdateLabel:value=>value||'Reported earlier',locationSourceKind:()=>false},['SignalDetails']).SignalDetails;
 const selected={id:vehicleB,vehicle_id:vehicleA,platform_number:'LG-VEH-0001',current_route_id:driverA,status:'EMPTY',available_percent:100,location_lat:null,location_lng:null,current_route_points:[point('Adama'),point('Addis Ababa')],planned_legs:[{route_id:driverB,route_points:[point('Addis Ababa'),point('Adama')],reserved:40}],recurring_corridors:[]};
 const info=accent=>({id:'signal',accent,routeIndex:0,label:'Route',title:'Route',primary:'',detail:''});
 const render=(accent,extra={})=>view.render(component,{selected,info:info(accent),workspaceId:vehicleB,trackingAllowed:true,examplePhoto:false,...extra});
 const links=tree=>nodes(tree).filter(node=>node.type==='a'&&nodes(node.props.children).some(child=>child.props?.message==='Start Tracking'));
 for(const [accent,route] of [['empty',driverA],['leg',driverB]]){
  const tree=render(accent),actions=links(tree);assert.equal(actions.length,1);
  const target=new URL(actions[0].props.href,'https://example.test');
  assert.equal(target.pathname,'/app/business/tracking');
  assert.deepEqual(Object.fromEntries(target.searchParams),{workspace:vehicleB,vehicle:'LG-VEH-0001',vehicleId:vehicleA,route});
  assert.equal(find(tree,'BusinessCargoSpacePhoto')?.props.routeId,accent==='empty'?driverA:undefined,'future Tracking never enables future cargo proof');
  assert.equal(links(render(accent,{trackingAllowed:false})).length,0,'permission denial removes route Tracking');
  assert.equal(links(render(accent,{workspaceId:undefined})).length,0,'public visitors cannot start route Tracking');
 }
 for(const accent of ['regular','location'])assert.equal(links(render(accent)).length,0,'preferred coverage and location are not shipment routes');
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
 const view=renderer(),component=view.compile('../src/components/map-truck-details.tsx',{...common,directoryContactLinks,profileVehicleNumber,TruckAuthorityBadges:'TruckAuthorityBadges',TruckDocumentSummary:'TruckDocumentSummary'}).MapTruckIdentity;
 const truck={id:'signal',platform_number:'LG-VEH-0001',provider_name:'Fleet A',provider_handle:'fleet-a',assigned_driver_first_name:'Hana',status:'PARTIAL'};
 const tree=view.render(component,{truck});
 assert.ok(find(tree,'span',node=>node.props.children.includes('Hana')));
 assert.deepEqual(nodes(tree).filter(node=>node.type==='a').map(node=>node.props.href),['/@fleet-a']);
 assert.ok(nodes(tree).some(node=>node.props.message==='Transporter profile'));
 const shared=view.render(component,{truck,privateProfile:true});
 assert.deepEqual(nodes(shared).filter(node=>node.type==='a').map(node=>node.props.href),['/@fleet-a?vehicle=LG-VEH-0001#vehicle']);
 assert.ok(nodes(shared).some(node=>node.props.message==='Vehicle capacity profile'));
 assert.equal(find(tree,'CoverageIndicators'),undefined);
});

test('a five-stop itinerary preserves reading order and alternates the direction of its four connectors',()=>{
 const view=renderer(),component=view.compile('../src/components/route-stops.tsx',{capacityRouteStyle}).RouteStops;
 const labels=['Addis Ababa','Debre Birhan','Kombolcha','Dessie','Woldiya'];
 for(const kind of ['current','leg','regular']){
  const tree=view.render(component,{labels,kind});
  const rows=nodes(tree).filter(node=>node.type==='li');
  assert.deepEqual(rows.map(row=>find(row,'span',n=>n.props.className==='route-stop-label').props.children[0]),labels);
  const links=nodes(tree).filter(node=>node.type==='line');
  assert.deepEqual(links.map(node=>node.props.x1),['3%','97%','3%','97%']);
  assert.deepEqual(links.map(node=>node.props.x2),['97%','3%','97%','3%']);
  assert.ok(links.every(node=>node.props.markerEnd&&Boolean(node.props.markerStart)===(kind==='regular')));
  assert.equal(find(rows[4],'line'),undefined);
 }
 assert.equal(nodes(view.render(component,{kind:'leg',labels:labels.slice(0,2)})).filter(node=>node.type==='line').length,1);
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
