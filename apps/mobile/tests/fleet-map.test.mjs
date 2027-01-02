import {clusterOffsets} from '../src/map/cluster-offsets.ts';
import {signalFocus,focusBounds} from '../src/map/signal-focus.ts';
import {createVisibleQuery} from '../src/map/visible-query.ts';
import {trackingAreaGeometry} from '../src/location/tracking-area.ts';
import {locationWarning,dispatchLocationWarning} from '../src/location/freshness.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {fleetMapItem} from '../src/api/fleet-map.ts';
import {displaySignalLanes,project} from '../src/map/capacity-geometry.ts';
import {nearestSignalPathIndex} from '../../../src/lib/map-signal-offset.js';
import {capacityRouteStyle} from '../../../src/lib/capacity-route-style.js';
import {availableSpacePercent,plannedSpaceSummary} from '../../../src/lib/capacity-space-estimate.js';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,locationSourceLabel} from '../../../src/lib/location-source.js';

const points=[{place_ref:'city-one',label:'Holeta',lng:38.50,lat:9.10},{place_ref:'city-two',label:'Sebeta',lng:38.62,lat:8.92}];
const vehicle={id:'fleet-truck',label:'Hino 500',number:'LG-VEH-F0101',configuration:'Medium Box Truck',publicationState:'LIVE',driver:{id:'fleet-driver',name:'Driver A',phone:'+251911234567'},canStartTracking:true,
 location:null,capacity:{id:'report-a',status:'PARTIAL',availablePercent:45,availablePercentReportedAt:'2026-12-06T07:00:00.000Z',updatedAt:'2026-12-06T09:00:00.000Z',currentRoute:{id:'trip-a',points,starts:null,ends:null},plannedRoutes:[],preferredCoverage:[],proofAvailable:false}};

test('Fleet Map keeps authorized routes separate from an absent or invalid reported position',()=>{
 assert.equal(fleetMapItem({...vehicle,externallyShareable:false}).privateVehicle,true);
 assert.equal(fleetMapItem({...vehicle,externallyShareable:true}).privateVehicle,false);
 assert.equal(fleetMapItem({...vehicle,publicationState:'DRAFT',externallyShareable:false}).privateVehicle,false);
 assert.equal(fleetMapItem(vehicle).location,null);
 assert.equal(fleetMapItem(vehicle).availablePercentReportedAt,'2026-12-06T07:00:00.000Z');
 assert.deepEqual(fleetMapItem(vehicle).routes[0].stops.map(stop=>stop.coordinate),points.map(point=>[point.lng,point.lat]));
 const location={coordinate:[381,9],radiusKm:10,area:'Holeta',updatedAt:'2026-12-06T09:00:00.000Z',source:'GPS',simulated:false};
 assert.equal(fleetMapItem({...vehicle,location}).location,null);
 const offDuty=fleetMapItem({...vehicle,location:{...location,coordinate:[38.6,9],simulated:true},capacity:{...vehicle.capacity,status:'OFF_DUTY',availablePercent:null}});
 assert.equal(offDuty.status,'OFF_DUTY');
 assert.deepEqual(offDuty.location.coordinate,[38.6,9]);
 assert.equal(offDuty.location.source,'EXAMPLE');
 assert.equal(offDuty.location.exampleSource,'GPS');
});

test('Fleet Map retains the shapes of preferred areas and validated routes',()=>{
 const broken=[...points,{...points[0],lng:199}];
 const area=[...points,{place_ref:'city-three',label:'Addis Ababa',lng:38.76,lat:9.0}];
 const selected=fleetMapItem({...vehicle,capacity:{...vehicle.capacity,currentRoute:{...vehicle.capacity.currentRoute,points:broken},preferredCoverage:[{id:'area-a',geometry:'RADIUS',route_points:[],area_boundary:area}]}});
 assert.deepEqual(selected.routes.map(route=>[route.kind,route.geometry,route.stops.length]),[['preferred','RADIUS',3]]);
 assert.equal(selected.phone,'+251911234567');
 const draft=fleetMapItem({...vehicle,publicationState:'DRAFT',capacity:null,preferredCoverage:[{id:'area-a',geometry:'RADIUS',route_points:[],area_boundary:area}]});
 assert.equal(draft.status,null);
 assert.equal(draft.routes[0].geometry,'RADIUS');
 assert.equal(draft.routes[0].id,'area-a');
 assert.equal(draft.location,null);
});

test('fleet route IDs survive the projection and overlapping directions use separately selectable lanes',()=>{
 const planned={route_id:'planned-a',route_points:[...points].reverse(),starts:null,ends:null,inquiries:true,reserved:70};
 const preferred={id:'known-coverage',geometry:'ROUTE',route_points:points,area_boundary:[]};
 const selected=fleetMapItem({...vehicle,preferredCoverage:[preferred],capacity:{...vehicle.capacity,plannedRoutes:[planned]}});
 assert.deepEqual(selected.routes.map(route=>route.id),['trip-a','planned-a','known-coverage']);
 const kinds={current:'current',planned:'leg',preferred:'regular'};
 const lanes=displaySignalLanes(selected.routes.map((route,index)=>({kind:kinds[route.kind],id:route.id,points:route.stops.map(stop=>stop.coordinate),routeIndex:index?0:undefined})),11);
 const displayed=lanes.map(lane=>({points:lane.points.map(point=>project(point,11))}));
 for(const [index,lane] of displayed.entries()){
  const [a,b]=lane.points,midpoint={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  assert.equal(nearestSignalPathIndex(midpoint,displayed),index,`${lanes[index].id} identifies its own visible route`);
 }
});

test('Fleet Map List fits only the selected vehicle’s visible routes and radius, then isolates a focused signal',async()=>{
 const source=ts.createSourceFile('fleet-dispatch-map.tsx',readFileSync(new URL('../src/components/fleet-dispatch-map.tsx',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const stripped=ts.factory.updateSourceFile(source,source.statements.filter(node=>!ts.isImportDeclaration(node)));
 const compiled=ts.transpileModule(ts.createPrinter().printFile(stripped),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
 const slots=[];
 let index=0;
 const slot=initial=>{const key=index++;if(!(key in slots))slots[key]=initial;return key;};
 const elements=children=>children.flat(Infinity).filter(value=>value&&typeof value==='object');
 const nodes=root=>[root,...elements(root.children).flatMap(nodes)];
 const noop=()=>{};
 const effects=[],fits=[];
 let queryStarts=0,queryCloses=0;
 const camera={fitBounds:bounds=>fits.push(bounds),jumpTo:noop};
 let mapSize;
 const parameters={
  clusterOffsets,MapClusterLegs:'MapClusterLegs',
  exports:{},React:{createElement:(type,props,...children)=>({type,props:props??{},children}),Fragment:'Fragment'},
  StyleSheet:{create:value=>value,absoluteFill:{},flatten:styles=>Object.assign({},...styles)},palette:{},capacityRouteStyle,availableSpacePercent,displaySignalLanes,signalFocus,focusBounds,
  capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,locationSourceLabel,locationWarning,
  capacityLocationAreaPaint:{},capacityStatusPresentation:{},trackingAreaGeometry,createVisibleQuery:(...args)=>{
   const query=createVisibleQuery(...args);
   return {...query,afterLayout(){queryStarts++;},close(){queryCloses++;query.close();}};
  },plannedSpaceSummary,
  useLanguage:()=>({locale:'en',t:value=>value}),useWindowDimensions:()=>({width:320,height:720}),
  useCalloutViewport:()=>({value:{focused:true,size:mapSize},onLayout:noop}),
  useRef:initial=>slots[slot({current:initial})],useState:initial=>{const key=slot(Array.isArray(initial)?[{clusterId:2,count:2,id:'cluster:2',coordinate:[38.6,9]}]:initial);return [slots[key],value=>{slots[key]=value;}];},
  useMemo:(compute,deps)=>{const key=slot(null),previous=slots[key];if(!previous||deps.some((value,i)=>!Object.is(value,previous.deps[i])))slots[key]={deps,value:compute()};return slots[key].value;},
  useCallback:value=>value,useEffect:effect=>effects.push(effect),useLayoutEffect:(effect,deps)=>{
   const key=slot(null),previous=slots[key];
   if(!previous||deps.some((value,i)=>!Object.is(value,previous.deps[i]))){
    effects.push(()=>{previous?.cleanup?.();slots[key]={deps,cleanup:effect()};});
   }
  },useFocusEffect:noop,
  requestAnimationFrame:callback=>{callback();return 1;},cancelAnimationFrame:noop,
  ...Object.fromEntries(['FleetShifts','AppIcon','AppLink','Link','MapFilterSheet','Button','Camera','Copy','ErrorText','GeoJSONSource','Image','VehicleMarkerImage','Layer','MapCalloutViewport','MarkerCallout','MapClusterPeek','RouteStops','Modal','NativeMap','Pressable','SafeAreaView','ScrollView','Text','View'].map(name=>[name,name])),
  vehicleConfigurationImage:()=>'/vehicle.png',apiOrigin:'',mapStyle:{}
 };
 new Function(...Object.keys(parameters),compiled)(...Object.values(parameters));
 const location={coordinate:[38.6,9],radiusKm:20,area:'Holeta',updatedAt:null,source:'GPS',simulated:true};
 const vehicles=[fleetMapItem({...vehicle,location}),fleetMapItem({...vehicle,id:'second',label:'Isuzu',number:'LG-VEH-F0102',location:{...location,source:'MOBILE'},driver:{...vehicle.driver,id:'owner-driver'}}),fleetMapItem({...vehicle,id:'unlocated',number:'LG-VEH-F0103'})];
 vehicles[0].routes.push({id:'other',kind:'planned',geometry:'ROUTE',stops:[
  {label:'Dire Dawa',coordinate:[41.87,9.6]},{label:'Jijiga',coordinate:[42.8,9.35]}
 ]});
 vehicles[1].routes.push({id:'next',kind:'planned',geometry:'ROUTE',stops:[
  {label:'Adama',coordinate:[39.27,8.54]},{label:'Bishoftu',coordinate:[38.99,8.75]}
 ]},{id:'area',kind:'preferred',geometry:'RADIUS',stops:[
  {label:'Holeta',coordinate:[38.5,9.1]},{label:'Sebeta',coordinate:[38.62,8.92]},{label:'Debre Birhan',coordinate:[39.53,9.68]}
 ]});
 const unexpectedNavigation=()=>assert.fail('Choosing a vehicle must keep Fleet Map open');
 let restoredSelection='',managed='',targetTab='';const selections=[],tracking=[];
 const render=()=>{
  index=0;
  const tree=nodes(parameters.exports.FleetDispatchMap({vehicles,actorId:'owner-driver',initialCamera:null,initialSelected:restoredSelection,onSelection:id=>selections.push(id),onCamera:noop,onManage:(id,tab)=>{managed=id;targetTab=tab;},onTracking:id=>tracking.push(id),onList:unexpectedNavigation,onCompactInspection:noop}));
  tree.find(node=>node.type==='Camera').props.ref.current=camera;
  for(const effect of effects.splice(0))effect();
  return tree;
 };
 const initial=render();
 const sourceRef=initial.find(node=>node.type==='GeoJSONSource'&&node.props.cluster).props.ref;
 sourceRef.current={getClusterExpansionZoom:async()=>18,getClusterLeaves:async()=>vehicles.slice(0,2).map(vehicle=>({properties:{id:vehicle.id}}))};
 initial.find(node=>node.type==='MarkerCallout').props.onPress();
 await new Promise(resolve=>setImmediate(resolve));
 const peek=render().find(node=>node.type==='MapClusterPeek');
 assert.equal(peek.props.count,2);
 assert.equal(render().some(node=>node.type==='Modal'),false,'overlapping markers should not force the full list open');
 peek.props.onOpen();
 const group=render().find(node=>node.type==='Modal');
 assert.equal(nodes(group).filter(node=>node.type==='Pressable'&&node.props.accessibilityHint).length,2);
 group.props.onRequestClose();assert.ok(render().some(node=>node.type==='MapClusterPeek'));
 peek.props.onClose();
 mapSize=[320,460];
 const map=render().find(node=>node.type==='NativeMap');
 map.props.ref.current={project:async()=>[160,220]};
 assert.equal(queryStarts,0,'wait for the native style before reading clusters');
 map.props.onDidFinishLoadingMap();
 render().find(node=>node.type==='MarkerCallout').props.onPress();
 await new Promise(resolve=>setImmediate(resolve));
 const fan=render(),pins=fan.filter(node=>node.type==='MarkerCallout');
 assert.equal(pins.length,2);
 assert.ok(pins.every(pin=>pin.props.separated&&pin.props.offset));
 assert.notDeepEqual(pins[0].props.offset,pins[1].props.offset);
 assert.ok(!fan.some(node=>node.type==='MapClusterPeek'||node.type==='Modal'));
 assert.equal(fan.find(node=>node.type==='MapClusterLegs').props.legs.length,2);
 map.props.onPress();
 assert.equal(render().filter(node=>node.type==='MarkerCallout').length,1);
 assert.equal(queryStarts,1,'one query gate spans the unchanged overview');
 const button=render().find(node=>node.type==='Button'&&node.props.message==='List');
 assert.ok(button);
 button.props.onPress();
 const choosing=render();
 assert.equal(queryCloses,1,'the list covers the map so query reads are suspended');
 mapSize=undefined;
 assert.ok(choosing.some(node=>node.props['aria-hidden']&&nodes(node).some(child=>child.type==='NativeMap')));
 const modal=choosing.find(node=>node.type==='Modal');
 assert.ok(modal);
 const options=nodes(modal).filter(node=>node.type==='Pressable'&&node.props.accessibilityHint);
 assert.ok(nodes(modal).some(node=>node.type==='Button'&&node.props.message==='All vehicles'),'List still opens the complete fleet, including vehicles without a position');
 assert.ok(options.every(node=>nodes(node).some(child=>child.type==='Image')));
 assert.ok(options.every(node=>nodes(node).some(child=>child.children.includes('Location update unavailable'))));
 assert.deepEqual(options.map(node=>node.props.accessibilityLabel),['Hino 500 · LG-VEH-F0101','Isuzu · LG-VEH-F0102','Hino 500 · LG-VEH-F0103']);
 options[2].props.onPress();
 assert.equal(managed,'unlocated','a vehicle without a position opens its authorized management view');
 assert.equal(render().some(node=>node.props.testID==='fleet-map-inspector'),false,'no fake map pin or inspection');
 button.props.onPress();
 mapSize=[320,310];
 options[1].props.onPress();
 const selected=render();
 assert.equal(queryStarts,1,'opening a selected vehicle does not read the hidden cluster layers');
 const overview=fits.at(-1);
 const visiblePaths=selected.find(node=>node.props.id==='fleet-inspected-routes').props.data.features;
 assert.deepEqual(visiblePaths.map(path=>path.properties.kind),['location','current','planned','preferred']);
 for(const path of visiblePaths)for(const [x,y] of path.geometry.coordinates){
  assert.ok(overview[0]<=x&&x<=overview[2]&&overview[1]<=y&&y<=overview[3],path.properties.kind+' must fit');
 }
 assert.ok(overview[2]<40,'other vehicles’ routes must stay out of the inspection');
 render();assert.equal(fits.length,1,'an unchanged overview preserves the camera');
 for(const feature of visiblePaths.filter(path=>['planned','preferred'].includes(path.properties.kind))){
  const source=render().find(node=>node.props.id==='fleet-inspected-routes');
  assert.deepEqual(source.props.hitbox,{top:22,right:22,bottom:22,left:22});
  source.props.onPress({nativeEvent:{point:[160,220],features:[feature]},stopPropagation:noop});
  const detail=render();
  assert.deepEqual(fits.at(-1),focusBounds(feature.geometry.coordinates));
  assert.deepEqual(detail.find(node=>node.props.id==='fleet-inspected-routes').props.data.features,[feature]);
  detail.find(node=>node.props.accessibilityLabel==='Close map signal details').props.onPress();
  render();assert.deepEqual(fits.at(-1),overview);
 }
 assert.ok(selected.some(node=>node.type==='NativeMap'));
 assert.equal(selected.some(node=>node.props['aria-hidden']),false);
 assert.ok(selected.some(node=>node.props.testID==='fleet-map-inspector'&&nodes(node).some(child=>child.children.includes('Isuzu'))));
 assert.equal(selected.some(node=>node.type==='Modal'),false);
 assert.equal(selected.some(node=>node.type==='Link'||node.type==='AppLink'&&node.props.message==='Call driver'),false);
 assert.equal(selected.some(node=>node.type==='MapFilterSheet'||node.type?.name==='SignalChoice'),false);
 selected.find(node=>node.type==='Button'&&node.props.message==='Capacity signals').props.onPress();
 const sheet=render().find(node=>node.type==='MapFilterSheet');
 assert.equal(sheet.props.testID,'fleet-phone-signals');
 const rows=nodes(sheet).filter(node=>node.type?.name==='SignalChoice');
 assert.equal(rows.find(row=>row.props.label==='Preferred area').props.summary,'Holeta · Sebeta · Debre Birhan');
 assert.equal(rows.find(row=>row.props.label==='Current route').props.summary,'Holeta → Sebeta');
 rows.find(row=>row.props.label==='Current route').props.onPress();
 const focused=render();
 assert.deepEqual(fits.at(-1),focusBounds(visiblePaths.find(path=>path.properties.kind==='current').geometry.coordinates));
 assert.deepEqual(focused.find(node=>node.props.id==='fleet-inspected-area').props.data.features,[]);
 assert.ok(focused.some(node=>node.props.testID==='fleet-focused-signal'));
 assert.deepEqual(focused.find(node=>node.props.id==='fleet-inspected-routes').props.data.features.map(feature=>feature.properties.kind),['current']);
 assert.equal(focused.some(node=>node.type==='MarkerCallout'),false,'a location pin must not cover the selected route');
 focused.find(node=>node.props.accessibilityLabel==='Back').props.onPress();
 assert.ok(render().some(node=>node.props.testID==='fleet-phone-signals'));
 assert.deepEqual(fits.at(-1),overview);
 rows[0].props.onPress();
 const details=render().find(node=>node.props.testID==='fleet-focused-signal');
 assert.deepEqual(fits.at(-1),focusBounds(visiblePaths[0].geometry.coordinates));
 assert.ok(nodes(details).some(node=>node.props.testID==='fleet-map-signal-detail'));
 nodes(details).find(node=>node.props.accessibilityLabel==='Back').props.onPress();
 assert.ok(render().some(node=>node.type?.name==='SignalChoice'));
 render().find(node=>node.type==='Button'&&node.props.message==='Manage vehicle capacity').props.onPress();
 assert.equal(managed,'second');assert.equal(targetTab,'SIGNALS');
 assert.equal(render().some(node=>node.type==='MapFilterSheet'),false);
 assert.ok(selected.some(node=>node.type==='AppIcon'&&node.props.name==='phone'));
 selected.find(node=>node.type==='View'&&node.props.accessibilityLabel?.endsWith('Simulated driver phone')).props.onAccessibilityAction({nativeEvent:{actionName:'activate'}});
 assert.ok(render().some(node=>node.type==='Copy'&&node.children.includes('Holeta · Simulated driver phone')));
 render().find(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Close map signal details').props.onPress();
 render().find(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Close').props.onPress();
 render().find(node=>node.type==='Button'&&node.props.message==='List').props.onPress();
 assert.equal(queryStarts,2,'restoring the camera reopens one deferred query gate');
 render().find(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Hino 500 · LG-VEH-F0101').props.onPress();
 const otherVehicle=render();
 assert.ok(otherVehicle.some(node=>node.type==='Link'&&node.props.href==='tel:+251911234567'&&nodes(node).some(child=>child.props.accessibilityLabel==='Call driver')));
 const inspector=otherVehicle.find(node=>node.props.testID==='fleet-map-inspector');
 assert.deepEqual(nodes(inspector).filter(node=>node.type==='Button').map(node=>node.props.message),['Start Tracking','Capacity signals','Manage vehicle']);
 const phoneAction=otherVehicle.find(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Call driver');
 assert.ok(phoneAction.props.style&&!Array.isArray(phoneAction.props.style),'Expo Router asChild requires a single flattened style');
 assert.ok(otherVehicle.some(node=>node.type==='AppIcon'&&node.props.name==='gps'));
 otherVehicle.find(node=>node.type==='View'&&node.props.accessibilityLabel?.endsWith('Simulated GPS device')).props.onAccessibilityAction({nativeEvent:{actionName:'activate'}});
 assert.ok(render().some(node=>node.type==='Copy'&&node.children.includes('Holeta · Simulated GPS device')));
 render().find(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Close map signal details').props.onPress();
 // A nested management task unmounts the map. Its Back action remounts the
 // same authorized selection, while an explicit inspector Close clears it.
 const remembered=selections.at(-1);
 render().find(node=>node.type==='Button'&&node.props.message==='Start Tracking').props.onPress();
 assert.deepEqual(tracking,['fleet-truck']);
 assert.equal(selections.at(-1),remembered,'returning from Tracking keeps the original vehicle selected');
 render().find(node=>node.type==='Button'&&node.props.message==='Manage vehicle').props.onPress();
 assert.equal(managed,'fleet-truck');
 assert.equal(selections.at(-1),remembered);
 restoredSelection=remembered;slots.length=0;
 assert.ok(render().some(node=>node.props.testID==='fleet-map-inspector'&&nodes(node).some(child=>child.children.includes('Hino 500'))));
 render().find(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Close').props.onPress();
 assert.equal(selections.at(-1),'');
 assert.equal(render().some(node=>node.props.testID==='fleet-map-inspector'),false);
 // Retaining an ID never restores private detail if its vehicle is no longer
 // in the current authorized, positioned map projection.
 restoredSelection='unavailable';slots.length=0;
 assert.equal(render().some(node=>node.props.testID==='fleet-map-inspector'),false);
});

test('Fleet device settings and last fix retain independent source and age',()=>{
 const saved='2026-12-15T06:00:00Z';
 const row=fleetMapItem({...vehicle,locationSource:'MOBILE',location:{coordinate:[38.6,9],radiusKm:10,area:'Holeta',updatedAt:saved,source:'GPS',simulated:false}});
 assert.equal(row.locationSource,'MOBILE');
 assert.equal(row.location.source,'GPS');
 const threshold=Date.parse(saved)+4*86_400_000;
 assert.equal(locationWarning(row.location.updatedAt,threshold-1),null);
 assert.equal(locationWarning(row.location.updatedAt,threshold),'Location out of date');
 for(const missing of [null,'','bad-date'])assert.equal(locationWarning(missing),'Location update unavailable');
 assert.equal(dispatchLocationWarning(true,'Location updated within the past week'),'Location out of date');
 assert.equal(dispatchLocationWarning(true,'Location update unavailable'),'Location update unavailable');
 assert.equal(dispatchLocationWarning(false,''),null);
});
