import * as localAvailability from '../src/lib/local-availability.js';
import * as fleetNavigation from '../src/lib/fleet-navigation.js';
import * as locationSource from '../src/lib/location-source.js';
import {capacityLeafletPaint} from '../src/lib/capacity-route-style.js';
import {capacityCoverageLabel,preferredCoverageGroupLabel} from '../src/lib/capacity-coverage-label.js';
import {locationOutOfDate} from '../src/lib/domain.js';
import {localizedSavedUpdate} from '../src/lib/i18n/update-label.js';
import {locationAreaLabel} from '../src/lib/i18n/location-area-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {capacityLocationRadiusPaint,capacityMapColors,capacityMarkerLabel,capacityStatusPresentation} from '../src/lib/capacity-status-presentation.js';
import * as setup from '../src/lib/capacity-setup.js';
import * as selection from '../src/lib/capacity-location-selection.js';
import * as sharing from '../src/lib/capacity-sharing.js';
import * as capacitySpace from '../src/lib/capacity-space-estimate.js';
import * as loadPreferences from '../src/lib/capacity-load-preferences.js';

const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
const point=(lat,lng,label)=>({lat,lng,label});
const route=[point(9,38,'A'),point(10,39,'B')];
const preferred={id:'preferred',vehicle_id:'vehicle',driver_user_id:'driver',geometry:'ROUTE',route_points:[point(11,40,'C'),point(12,41,'D')],area_boundary:[]};
function load(file,extra={}){
 const node=(type,props)=>({type,props:props||{}}),react={useState:initial=>[typeof initial==='function'?initial():initial,()=>{}],useRef:initial=>({current:initial}),useMemo:fn=>fn(),useCallback:fn=>fn,useEffect(){},useTransition:()=>[false,()=>{}]};
 const icons=new Proxy({},{get:(_value,key)=>key});
 const ports={'@/lib/local-availability.js':localAvailability,
  './local-offer-circle':{LocalOfferCircle:'LocalOfferCircle'},'./local-offer-summary':{LocalOfferSummary:'LocalOfferSummary'},
  '@/lib/fleet-navigation.js':fleetNavigation,'./route-stops':{RouteStops:'RouteStops'},'./trip-plan':{TripPlanEditor:'TripPlanEditor'},'./date-picker':{DateTimePicker:'DateTimePicker'},'./driver-preferred-review':{DriverPreferredReview:'DriverPreferredReview'},'@/lib/trip-plan':{driverPreferredCoverage:items=>items,ownerMapRoutes:()=>[]},'@/lib/use-trip-time-reached':{useTripTimeReached:()=>false},'react/jsx-runtime':{jsx:node,jsxs:node},react:{__esModule:true,default:react},
  './tracking-detail-dialog':{TrackingDetailDialog:'TrackingDetailDialog'},'./capacity-map-inspector.module.css':{default:{mapKeyButton:'mapKeyButton',legendPalette:'legendPalette'}},
  './capacity-route-key':{CapacityRouteKey:'CapacityRouteKey'},'@/lib/capacity-route-style.js':{capacityLeafletPaint},'./map-marker-callout-leaflet':{MapPointMarker:'MapPointMarker'},'./map-zoom-controls':{MapZoomControls:'MapZoomControls'},'react-leaflet':{Circle:'Circle',CircleMarker:'CircleMarker',MapContainer:'MapContainer',Tooltip:'Tooltip',useMap:()=>({})},leaflet:{__esModule:true,default:{DomEvent:{stopPropagation:event=>{event.propagationStopped=true;}}}},
  'next/image':{__esModule:true,default:'Image'},'next/link':{__esModule:true,default:'Link'},'next/navigation':{useRouter:()=>({refresh(){}})},'lucide-react':icons,
  '@/components/localization':{Text:'Text',FeedbackText:'FeedbackText',Localized:'Localized',useTranslation:()=>({t:message=>message})},
  '@/components/disclosure-summary':{DisclosureSummary:'DisclosureSummary'},
  './fleet-shifts':{FleetShifts:'FleetShifts'},
  './driver-active-shipments':{DriverActiveShipments:'DriverActiveShipments'},
  './driver-signal-tools':{DriverSignalTools:'DriverSignalTools'},
  './driver-capacity-home.module.css':{default:{console:'driverConsole',workspace:'driverWorkspace',capacityValue:'driverCapacityValue'}},
  '@/components/base-map-tiles':{BaseMapTiles:'Tiles'},'@/lib/capacity-status-presentation':{capacityLocationRadiusPaint,capacityStatusPresentation,capacityMapColors,capacityMarkerLabel},'@/components/offset-signal-polyline':{OffsetSignalPolyline:'OffsetPolyline',useSelectableCircle:events=>({eventHandlers:events})},
  '@/lib/capacity-location-selection.js':selection,'@/lib/capacity-sharing':sharing,'@/lib/vehicle-configurations':{vehicleConfigurationImage:()=>'/vehicle.jpg',isTrailerVehicleConfiguration:()=>false},'@/lib/location-privacy.js':{nextCapacityPrivacyRadius:()=>5},
  '@/lib/capacity-coverage-label.js':{capacityCoverageLabel,preferredCoverageGroupLabel},'@/lib/domain.js':{locationOutOfDate},'@/lib/i18n/update-label.js':{localizedSavedUpdate},'./capacity-coverage-indicators':{CapacityCoverageIndicators:'CoverageIndicators'},
  '@/lib/capacity-setup.js':setup,'@/lib/capacity-space-estimate.js':capacitySpace,'@/lib/capacity-load-preferences':loadPreferences,'@/lib/i18n/location-area-label.js':{locationAreaLabel},
  '@/lib/ui':{relativeTime:()=>''},'@/lib/capacity-editor-client':{},'@/lib/use-capacity-phone-location':{useCapacityPhoneLocation:()=>({refreshing:false,refreshLocation:async()=>{}})},'@/lib/location-source.js':locationSource,
  './capacity-dispatch-updates':{SavedDispatchUpdates:'SavedDispatchUpdates'},
  './capacity-location-map':{CapacityLocationMap:'CoverageMap'},'./capacity-form':{CapacityForm:'Form'},'./cargo-space-photo-panel':{ProviderCargoSpacePhoto:'PhotoPanel'},'./public-capacity-map':{PublicCapacityMap:'PublicMap'},'./status-pill':{StatusPill:'StatusPill'},'./capacity-market-planning':{CapacityMarketPlanning:'Planning'},'./capacity-edit-dialog':{CapacityEditDialog:'Dialog'},'./capacity-signal-editor':{CapacitySignalEditor:'SignalEditor'},'./driver-capacity-location-editor':{DriverCapacityLocationEditor:'LocationEditor'},...extra};
 const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 new Function('require','exports',code)(name=>{if(name==='./capacity-vehicle-icon')return load('src/components/capacity-vehicle-icon.ts');assert.ok(name in ports,'Unexpected dependency '+name);return ports[name];},exports);return exports;
}
test('saved Planned/Preferred coverage renders without inventing a reported vehicle location',()=>{
 const render=load('src/components/capacity-location-map-leaflet.tsx').CapacityLocationMapLeaflet;
 const tree=render({center:null,radiusKm:5,routePoints:route,regularSignals:[preferred]});
 const all=nodes(tree);assert.equal(all.filter(node=>node.type==='OffsetPolyline').length,2);
 assert.equal(all.filter(node=>node.type==='Circle'||node.type==='MapPointMarker').length,0,'No GPS/phone/manual point or uncertainty circle is fabricated');
 assert.deepEqual(all.find(node=>node.type==='MapContainer').props.center,[9,38]);
 assert.equal(all.some(node=>node.props.message==='Current route'),true);
 assert.equal(all.some(node=>node.props.message==='Preferred route'),true);
 assert.equal(tree.props['aria-label'],'Capacity coverage');
});
test('reported location keeps its separate uncertainty circle alongside Planned and Preferred coverage',()=>{
 const render=load('src/components/capacity-location-map-leaflet.tsx').CapacityLocationMapLeaflet;
 const selections=[];
 const all=nodes(render({center:point(8,37,'Reported'),radiusKm:5,routePoints:route,regularSignals:[preferred],onSelectSignal:value=>selections.push(value)}));
 const radius=all.find(node=>typeof node.type==='function'&&node.type.name==='VehicleLocationRadius');
 assert.ok(radius);
 const circle=radius.type(radius.props);
 assert.equal(circle.type,'Circle');
 assert.deepEqual(circle.props.center,[8,37]);
 assert.deepEqual(all.find(node=>node.type==='MapPointMarker').props.position,[8,37]);
 assert.equal(circle.props.radius,5000);
 assert.equal(circle.props.className,'capacity-location-radius');
 assert.deepEqual(circle.props.pathOptions,capacityLocationRadiusPaint);
 const event={};circle.props.eventHandlers.click(event);
 assert.equal(event.propagationStopped,true);assert.deepEqual(selections,['LOCATION']);
 assert.equal(all.filter(node=>node.type==='OffsetPolyline').length,2);
 const full=nodes(render({center:point(8,37,'Reported'),radiusKm:5,availabilityStatus:'FULL'}));
 assert.equal(full.find(node=>node.type==='MapPointMarker').props.halo,capacityStatusPresentation.FULL.color);
 assert.ok(full.some(node=>node.props.className==='full-status'));
 assert.ok(full.some(node=>node.props.message==='Full'));
});
test('provider Home keeps saved coverage visible before a reported location exists',()=>{
 const render=load('src/components/capacity-form.tsx').CapacityForm;
 for(const current of [null,{status:'EMPTY',availability_geometry:'ROUTE',current_route_points:route}]){
  const tree=render({vehicles:[{id:'vehicle',label:'Vehicle',make:'Example',model:'Van',driver:{id:'driver',name:'Driver'},current}],preferredCoverage:[preferred],canManagePreferredCoverage:true,canUploadPhoto:true,renderedAt:0});
  const map=nodes(tree).find(node=>node.type==='CoverageMap');assert.ok(map);
  assert.equal(map.props.center,null);assert.equal(map.props.regularSignals.length,1);
  assert.deepEqual(map.props.routePoints,current?route:[]);
 }
});
test('a fleet driver without publishing permission also sees saved coverage without a reported marker',()=>{
 const render=load('src/components/driver-capacity-home.tsx').DriverCapacityHome;
 const tree=render({vehicles:[{id:'vehicle',assigned_driver:{id:'driver'}}],capacities:[],preferredCoverage:[preferred],access:{kind:'COMPANY',can_manage_capacity:false},canUploadPhoto:true,query:{},renderedAt:0});
 const task=nodes(tree).find(node=>typeof node.type==='function'&&node.type.name==='RestrictedAvailability');assert.ok(task);
 const map=nodes(task.type(task.props)).find(node=>node.type==='CoverageMap');assert.ok(map);
 assert.equal(map.props.center,null);assert.equal(map.props.regularSignals.length,1);
});

test('capacity display uses a percentage when the space is known and load preferences only at 100%',()=>{
 const {availableSpacePercent,emptyShipmentPreferenceLabel}=capacitySpace;
 assert.equal(availableSpacePercent('EMPTY',null,null),100);
 assert.equal(availableSpacePercent('PARTIAL',35,'2026-11-23T09:00:00Z'),35);
 assert.equal(availableSpacePercent('PARTIAL',50,null),null);
 assert.equal(availableSpacePercent('PARTIAL',100,'2026-11-23T09:00:00Z'),null);
 assert.equal(availableSpacePercent('OFF_DUTY',0,null),null);
 assert.equal(emptyShipmentPreferenceLabel(100,'FTL'),'Full vehicle shipments only');
 assert.equal(emptyShipmentPreferenceLabel(100,'BOTH'),'Partial or full vehicle shipments');
 assert.equal(emptyShipmentPreferenceLabel(100,'PTL'),'Partial shipments only');
 for(const preference of ['FTL','PTL','BOTH']){
  assert.equal(emptyShipmentPreferenceLabel(35,preference),null);
  assert.equal(emptyShipmentPreferenceLabel(null,preference),null);
 }
 assert.equal(emptyShipmentPreferenceLabel(100,null),null);
 assert.equal(emptyShipmentPreferenceLabel(100,'UNKNOWN'),null);
});

test('coverage labels require saved route stops or area boundaries in the correct scope',()=>{
 assert.equal(preferredCoverageGroupLabel(true,true),'Preferred coverage');
 assert.equal(preferredCoverageGroupLabel(false,true),'Preferred area');
 assert.equal(preferredCoverageGroupLabel(true,false),'Preferred routes');
 assert.equal(capacityCoverageLabel('current','ROUTE',route),'Current route');
 assert.equal(capacityCoverageLabel('planned','ROUTE',route),'Planned route');
 assert.equal(capacityCoverageLabel('preferred','ROUTE',route),'Preferred route');
 const boundary=[...route,point(10,38,'C')];
 assert.equal(capacityCoverageLabel('current','RADIUS',boundary),null);
 assert.equal(capacityCoverageLabel('planned','RADIUS',boundary),null);
 assert.equal(capacityCoverageLabel('preferred','RADIUS',boundary),'Preferred area');
 assert.equal(capacityCoverageLabel('planned','RADIUS',route),null);
 assert.equal(capacityCoverageLabel('planned','ROUTE',[]),null);
 assert.equal(capacityCoverageLabel('preferred',undefined,boundary),null);
});

test('provider map identifies the device on its actual point with an accessible label',()=>{
 const render=load('src/components/capacity-location-map-leaflet.tsx').CapacityLocationMapLeaflet;
 const center=point(9,38,'Published area');
 for(const [source,exampleSource,device,label] of [
  ['TELEMATICS',null,'GPS','GPS device'],['DEVICE_OBSCURED',null,'MOBILE','Driver’s phone'],
  ['EXAMPLE','GPS','GPS','Simulated GPS device'],['EXAMPLE',null,null,'Approximate vehicle location'],
  ['UNKNOWN','GPS',null,'Approximate vehicle location']]){
  const marker=nodes(render({center,radiusKm:10,source,exampleSource})).find(n=>n.type==='MapPointMarker');
  assert.equal(marker.props.device,device);assert.ok(marker.props.label.includes(label));
  if(!device)assert.equal(marker.props.label,'Approximate vehicle location');
 }
});
