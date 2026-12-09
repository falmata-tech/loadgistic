import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {fleetMapItem} from '../src/api/fleet-map.ts';
import {displaySignalLanes,project} from '../src/map/capacity-geometry.ts';
import {nearestSignalPathIndex} from '../../../src/lib/map-signal-offset.js';
import {capacityRouteStyle} from '../../../src/lib/capacity-route-style.js';
import {availableSpacePercent} from '../../../src/lib/capacity-space-estimate.js';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,locationSourceLabel} from '../../../src/lib/location-source.js';

const points=[{place_ref:'city-one',label:'Holeta',lng:38.50,lat:9.10},{place_ref:'city-two',label:'Sebeta',lng:38.62,lat:8.92}];
const vehicle={id:'fleet-truck',label:'Hino 500',number:'LG-VEH-F0101',configuration:'Medium Box Truck',publicationState:'LIVE',driver:{id:'fleet-driver',name:'Driver A',phone:'+251911234567'},canStartTracking:true,
 location:null,capacity:{id:'report-a',status:'PARTIAL',availablePercent:45,availablePercentReportedAt:'2026-12-06T07:00:00.000Z',updatedAt:'2026-12-06T09:00:00.000Z',currentRoute:{id:'trip-a',points,starts:null,ends:null},plannedRoutes:[],preferredCoverage:[],proofAvailable:false}};

test('Fleet Map keeps authorized routes separate from an absent or invalid reported position',()=>{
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

test('Fleet Map Vehicles activates the same-map inspector for an exact positioned vehicle',()=>{
 const source=ts.createSourceFile('fleet-dispatch-map.tsx',readFileSync(new URL('../src/components/fleet-dispatch-map.tsx',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const stripped=ts.factory.updateSourceFile(source,source.statements.filter(node=>!ts.isImportDeclaration(node)));
 const compiled=ts.transpileModule(ts.createPrinter().printFile(stripped),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
 const slots=[];
 let index=0;
 const slot=initial=>{const key=index++;if(!(key in slots))slots[key]=initial;return key;};
 const elements=children=>children.flat(Infinity).filter(value=>value&&typeof value==='object');
 const nodes=root=>[root,...elements(root.children).flatMap(nodes)];
 const noop=()=>{};
 const parameters={
  exports:{},React:{createElement:(type,props,...children)=>({type,props:props??{},children}),Fragment:'Fragment'},
  StyleSheet:{create:value=>value,absoluteFill:{}},palette:{},capacityRouteStyle,availableSpacePercent,displaySignalLanes,
  capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,locationSourceLabel,
  capacityLocationAreaPaint:{},capacityStatusPresentation:{},trackingAreaGeometry:()=>null,
  useLanguage:()=>({locale:'en',t:value=>value}),useWindowDimensions:()=>({width:320,height:720}),
  useCalloutViewport:()=>({value:{focused:true},onLayout:noop}),
  useRef:initial=>slots[slot({current:initial})],useState:initial=>{const key=slot(initial);return [slots[key],value=>{slots[key]=value;}];},
  useMemo:(compute,deps)=>{const key=slot(null),previous=slots[key];if(!previous||deps.some((value,i)=>!Object.is(value,previous.deps[i])))slots[key]={deps,value:compute()};return slots[key].value;},
  useCallback:value=>value,useEffect:noop,useLayoutEffect:noop,useFocusEffect:noop,
  ...Object.fromEntries(['AppIcon','AppLink','Button','Camera','Copy','ErrorText','GeoJSONSource','Image','Layer','MapCalloutViewport','MarkerCallout','Modal','NativeMap','Pressable','SafeAreaView','ScrollView','Text','View'].map(name=>[name,name])),
  vehicleConfigurationImage:()=>'/vehicle.png',apiOrigin:'',mapStyle:{}
 };
 new Function(...Object.keys(parameters),compiled)(...Object.values(parameters));
 const location={coordinate:[38.6,9],radiusKm:10,area:'Holeta',updatedAt:null,source:'GPS',simulated:true};
 const vehicles=[fleetMapItem({...vehicle,location}),fleetMapItem({...vehicle,id:'second',label:'Isuzu',number:'LG-VEH-F0102',location:{...location,source:'MOBILE'},driver:{...vehicle.driver,id:'owner-driver'}}),fleetMapItem({...vehicle,id:'unlocated',number:'LG-VEH-F0103'})];
 const unexpectedNavigation=()=>assert.fail('Choosing a vehicle must keep Fleet Map open');
 let restoredSelection='',managed='';const selections=[];
 const render=()=>{index=0;return nodes(parameters.exports.FleetDispatchMap({vehicles,actorId:'owner-driver',initialCamera:null,initialSelected:restoredSelection,onSelection:id=>selections.push(id),onCamera:noop,onManage:id=>{managed=id;},onTracking:unexpectedNavigation,onList:unexpectedNavigation,onCompactInspection:noop}));};
 const button=render().find(node=>node.type==='Button'&&node.props.message==='Vehicles');
 assert.ok(button);
 button.props.onPress();
 const choosing=render();
 assert.ok(choosing.some(node=>node.props['aria-hidden']&&nodes(node).some(child=>child.type==='NativeMap')));
 const modal=choosing.find(node=>node.type==='Modal');
 assert.ok(modal);
 const options=nodes(modal).filter(node=>node.type==='Button');
 assert.deepEqual(options.map(node=>node.props.label),['Hino 500 · LG-VEH-F0101','Isuzu · LG-VEH-F0102']);
 options[1].props.onPress();
 const selected=render();
 assert.ok(selected.some(node=>node.type==='NativeMap'));
 assert.equal(selected.some(node=>node.props['aria-hidden']),false);
 assert.ok(selected.some(node=>node.props.testID==='fleet-map-inspector'&&nodes(node).some(child=>child.children.includes('Isuzu'))));
 assert.equal(selected.some(node=>node.type==='Modal'),false);
 assert.equal(selected.some(node=>node.type==='AppLink'&&node.props.message==='Call driver'),false);
 assert.ok(selected.some(node=>node.type==='AppIcon'&&node.props.name==='phone'));
 selected.find(node=>node.type==='View'&&node.props.accessibilityLabel?.endsWith('Simulated driver phone')).props.onAccessibilityAction({nativeEvent:{actionName:'activate'}});
 assert.ok(render().some(node=>node.type==='Copy'&&node.children.includes('Holeta · Simulated driver phone')));
 render().find(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Close').props.onPress();
 render().find(node=>node.type==='Button'&&node.props.message==='Vehicles').props.onPress();
 render().find(node=>node.type==='Button'&&node.props.label==='Hino 500 · LG-VEH-F0101').props.onPress();
 const otherVehicle=render();
 assert.ok(otherVehicle.some(node=>node.type==='AppLink'&&node.props.message==='Call driver'&&node.props.href==='tel:+251911234567'));
 assert.ok(otherVehicle.some(node=>node.type==='AppIcon'&&node.props.name==='gps'));
 otherVehicle.find(node=>node.type==='View'&&node.props.accessibilityLabel?.endsWith('Simulated GPS device')).props.onAccessibilityAction({nativeEvent:{actionName:'activate'}});
 assert.ok(render().some(node=>node.type==='Copy'&&node.children.includes('Holeta · Simulated GPS device')));
 // A nested management task unmounts the map. Its Back action remounts the
 // same authorized selection, while an explicit inspector Close clears it.
 const remembered=selections.at(-1);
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
