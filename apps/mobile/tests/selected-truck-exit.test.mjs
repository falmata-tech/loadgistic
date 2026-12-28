import {clusterOffsets} from '../src/map/cluster-offsets.ts';
import {signalFocus,focusBounds} from '../src/map/signal-focus.ts';
import {dispatchLocationWarning} from '../src/location/freshness.ts';
import {capacityRouteStyle} from '../../../src/lib/capacity-route-style.js';
import {preferredCoverageGroupLabel} from '../../../src/lib/capacity-coverage-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {focusedMarkers} from '../src/map/focused-markers.ts';
import {markerLocation,project,signalBounds,signalPaths} from '../src/map/capacity-geometry.ts';
import {sameCapacityProjection,capacityMapData,capacityStatuses,capacityColors,capacitySourceIds,capacityLayerIds,renderedCapacityPoints,capacityMarkerOffsets,capacityClusterVehicles} from '../src/map/capacity-clusters.ts';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor} from '../../../src/lib/location-source.js';
import {capacityDetailFrame} from '../src/map/capacity-detail-frame.ts';
import {capacityMapColors,capacityStatusPresentation,capacityClusterLabel,capacityMarkerLabel,capacityLocationAreaPaint,markerSpacePlate,markerSpaceText} from '../src/theme/capacity-status-presentation.ts';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '../../../src/lib/map-initial-camera.js';
import {nearestSignalPathIndex} from '../../../src/lib/map-signal-offset.js';
import {availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel,routeReportTime,plannedSpaceSummary} from '../../../src/lib/capacity-space-estimate.js';
import {localizedUpdateLabel} from '../../../src/lib/i18n/update-label.js';
import {capacityJourneyInput} from '../../../src/lib/capacity-journey.js';
import {capacityMatchMessages} from '../../../src/lib/capacity-offer-decision.js';
import {capacityTripSummary} from '../../../src/lib/capacity-trip-summary.js';
import {networkTrackingHref} from '../../../src/lib/tracking-sessions/network-origin.js';
import {createCapacityCameraIntent,expandCapacityCluster} from '../src/map/capacity-camera-intent.ts';

// Execute the real component/handlers with its native host and hooks substituted.
// This proves the exit never enters MapLibre's first-match marker hit registry;
// actual Android touch dispatch remains a separate installed-device acceptance.
const source=ts.createSourceFile('CapacityMap.tsx',readFileSync(new URL('../src/components/CapacityMap.tsx',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const stripped=ts.factory.updateSourceFile(source,source.statements.filter(node=>!ts.isImportDeclaration(node)));
const compiled=ts.transpileModule(ts.createPrinter().printFile(stripped),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
const flatten=values=>values.flat(Infinity).filter(value=>value&&typeof value==='object');
function nodes(root,ancestors=[]){
 return [{node:root,ancestors},...flatten(root.children||[]).flatMap(child=>nodes(child,[...ancestors,root]))];
}
function openSignals(f){
 const action=nodes(f.tree).find(({node})=>node.type==='CapacityTruckContact').node.props.additionalActions;
 assert.equal(action.props.accessibilityLabel,'Capacity signals');
 action.props.onPress();f.render();
 assert.ok(nodes(f.tree).some(({node})=>node.props.testID==='capacity-phone-signals'));
}
function fixture(currentVisible=true,topInset,bottomInset,props={}){
 const item={id:'test-truck',driver:'Public Driver',portrait:'/api/public/driver-portraits/local-driver',provider:'Test fleet',handle:'test-fleet',truck:'Test truck',status:'EMPTY',configuration:'Mini Box Truck',
  sharingMode:'',acceptedLoads:null,latitude:9,longitude:38,capacityAge:'Updated',locationAge:'Updated',precisionKm:20,
  geometry:null,currentVisible,currentPoints:[],regular:[]};
 let items=[item];const slots=[],effects=[],calls={deselect:0,select:0,fit:[],jump:[],ease:[],leaves:0};
 let index=0,selected=null,tree,commitPoints,hardwareBack;
 const hook=initial=>{const position=index++;if(!(position in slots))slots[position]=initial;return [slots[position],position];};
 const changed=(previous,next)=>!previous||previous.length!==next.length||next.some((value,position)=>!Object.is(value,previous[position]));
 const hooks={
  memo:component=>component,
  useRef:initial=>hook({current:initial})[0],
  useState:initial=>{const [value,position]=hook(typeof initial==='function'?initial():initial);const setter=next=>{slots[position]=typeof next==='function'?next(slots[position]):next;};return [value,setter];},
  useMemo:(compute,deps)=>{const [value,position]=hook(null);if(changed(value?.deps,deps))slots[position]={deps,value:compute()};return slots[position].value;},
  useCallback:(callback,deps)=>hooks.useMemo(()=>callback,deps),
  useEffect:(effect,deps)=>{const [previous,position]=hook(null);if(changed(previous?.deps,deps)){effects.push(()=>{previous?.cleanup?.();slots[position]={deps,cleanup:effect()};});}},
 };
 const camera={fitBounds:(...args)=>calls.fit.push(args),jumpTo:value=>calls.jump.push(value),easeTo:value=>calls.ease.push(value)};
 const React={createElement:(type,props,...children)=>({type,props:props||{},children:flatten(children),text:children.flat(Infinity).filter(value=>typeof value==='string'||typeof value==='number')}),Fragment:'Fragment'};
 const size=[390,515];
 const parameters={...hooks,requestAnimationFrame:fn=>{fn();return 1;},cancelAnimationFrame(){},signalFocus,focusBounds,useLayoutEffect:hooks.useEffect,React,exports:{},preferredCoverageGroupLabel,capacityLocationAreaPaint,capacitySharingLabel:value=>value,capacityLoadLabel:value=>value,capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,focusedMarkers,
  useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0}),BackHandler:{addEventListener:(_,handler)=>{hardwareBack=handler;return {remove:()=>{hardwareBack=undefined;}};}},
  sameCapacityProjection,capacityMapData,capacityStatuses,capacityColors,capacitySourceIds,capacityLayerIds,renderedCapacityPoints,capacityMarkerOffsets,capacityClusterVehicles,
  createCapacityCameraIntent,expandCapacityCluster,clusterOffsets,MapClusterLegs:'MapClusterLegs',ClusterListButton:'ClusterListButton',MapClusterPeek:'MapClusterPeek',
  VehicleMarkerImage:'VehicleMarkerImage',markerSpacePlate,markerSpaceText,mapStyle:{},DEFAULT_CAPACITY_CAMERA,initialCapacityCamera,palette:{success:capacityStatusPresentation.EMPTY.color},capacityMapColors,capacityStatusPresentation,capacityClusterLabel,capacityMarkerLabel,capacityDetailFrame,CapacityTruckDetails:'CapacityTruckDetails',CapacityTruckContact:'CapacityTruckContact',CapacityTruckProfile:'CapacityTruckProfile',AppIcon:'AppIcon',Modal:'Modal',FlatList:'FlatList',useWindowDimensions:()=>({width:320,height:600}),Image:'Image',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',View:'View',
  StyleSheet:{create:value=>value,absoluteFill:{}},Map:'NativeMap',Camera:'Camera',GeoJSONSource:'GeoJSONSource',Layer:'Layer',Marker:'Marker',MarkerCallout:'Marker',MapCalloutViewport:'MapCalloutViewport',useCalloutViewport:()=>({value:{focused:true,size},onLayout(){},onRegionDidChange(){}}),
  RouteStops:'RouteStops',CapacityRouteKey:'CapacityRouteKey',markerLocation,signalBounds,signalPaths,nearestSignalPathIndex,availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel,routeReportTime,plannedSpaceSummary,capacityRouteStyle,capacityTripSummary,capacityJourneyInput,capacityMatchMessages,dispatchLocationWarning,localizedUpdateLabel,networkTrackingHref,AppLink:'AppLink',CapacityDocumentGroups:'CapacityDocumentGroups',TruckAuthorityBadges:'TruckAuthorityBadges',PartialLoadWarning:'PartialLoadWarning',ExampleCargoPhoto:'ExampleCargoPhoto',BusinessCargoSpacePhoto:'BusinessCargoSpacePhoto',createVisibleQuery:(_,commit)=>{commitPoints=commit;return {invalidate(){},moving(){},settled(){},refresh(){},close(){}};},
  vehicleConfigurationImage:()=>'/vehicle-configurations/mini-box-truck.png',apiOrigin:'https://loadgistic.example',useLanguage:()=>({locale:'en',t:(value,params={})=>value.replace(/\{(\w+)\}/g,(_,key)=>String(params[key]))})};
 new Function(...Object.keys(parameters),compiled)(...Object.values(parameters));
 const Component=parameters.exports.default;
 function render(){
  index=0;tree=Component({...props,items,selected,topInset,bottomInset,onSelect:value=>{calls.select++;selected=value;},onDeselect:()=>{calls.deselect++;selected=null;}});
  for(const {node}of nodes(tree))if(node.props.ref){
   if(node.type==='Camera')node.props.ref.current=camera;
   if(node.type==='GeoJSONSource')node.props.ref.current={
    getClusterExpansionZoom:async()=>21,
    getClusterLeaves:async()=>{calls.leaves++;return items.map(vehicle=>({properties:{id:vehicle.id},geometry:{type:'Point',coordinates:[vehicle.longitude,vehicle.latitude]}}));},
   };
   if(node.type==='NativeMap')node.props.ref.current={queryRenderedFeatures:async()=>[],project:async ([lng,lat])=>[(lng-38)*1000,(lat-9)*1000]};
  }
  for(const effect of effects.splice(0))effect();
  return tree;
 }
 render();nodes(tree).find(({node})=>node.type==='NativeMap').node.props.onDidFinishLoadingMap();render();
 const previous={center:[40,12],zoom:8,bearing:15,pitch:20};
 nodes(tree).find(({node})=>node.type==='NativeMap').node.props.onRegionDidChange({nativeEvent:previous});render();
 selected=item;render();
 return {calls,item,previous,render,back:()=>hardwareBack?.(),setItems:value=>{items=value;},setSelected:value=>{selected=value;},setPoints:value=>commitPoints(value),get items(){return items;},get tree(){return tree;},get selected(){return selected;}};
}

test('wide capacity details share the map workspace and hardware Back returns to the selected vehicle actions',()=>{
 const f=fixture();
 const find=(property,value)=>nodes(f.tree).find(({node})=>node.props[property]===value)?.node;
 f.tree.children[0].props.onLayout({nativeEvent:{layout:{width:840}}});f.render();
 assert.ok(find('testID','capacity-side-inspector'));
 find('accessibilityLabel','Current Location').props.onPress();f.render();
 assert.ok(nodes(f.tree).some(({node})=>node.text?.includes('Within 20 km of the map pin')));
 assert.ok(nodes(f.tree).some(({node})=>node.text?.includes('Approximate, not live')));
 assert.ok(find('testID','capacity-vehicle-header'));
 assert.equal(nodes(f.tree).some(({node})=>node.type==='Modal'),false);
 assert.equal(f.back(),true);f.render();
 assert.ok(find('accessibilityLabel','Current Location'));
 assert.equal(f.selected,f.item);
 assert.equal(f.back(),undefined);
});
test('the vehicle header displays exclusive sharing only in an authorized capacity workspace',()=>{
 for(const [privatePhotoWorkspaceId,profileVehicle,expected] of [[undefined,false,false],['workspace',false,true],['workspace',true,true]]){
  const f=fixture(true,undefined,undefined,{privatePhotoWorkspaceId,profileVehicle});
  const hasBadge=()=>nodes(f.tree).some(({node})=>node.text?.includes('Exclusive to your workspace'));
  const exclusive={...f.item,exclusiveToWorkspace:true};
  f.setSelected(exclusive);f.render();assert.equal(hasBadge(),expected);
  f.setSelected(f.item);f.render();assert.equal(hasBadge(),false);
 }
});

test('edge clusters without room keep the compact map visible until the user explicitly opens their list',async()=>{
 const f=fixture();
 const second={...f.item,id:'second',truck:'Second truck'};
 f.setSelected(null);
 f.setItems([f.item,second]);
 f.setPoints([{key:'cluster',coordinate:[38,9],cluster:1,count:2,itemId:null,status:'EMPTY',mine:false}]);
 f.render();f.render();
 const find=type=>nodes(f.tree).find(({node})=>node.type===type)?.node;
 const tapCluster=async()=>{
  find('Marker').props.onPress();
  await new Promise(resolve=>setImmediate(resolve));
  f.render();
 };
 await tapCluster();
 assert.equal(f.calls.ease.length,0);
 assert.equal(f.calls.leaves,1);
 assert.equal(find('FlatList'),undefined);
 assert.match(find('MapClusterPeek').props.title,/^2 /);
 assert.equal(nodes(f.tree).filter(({node})=>node.type==='Marker').length,1,'the summary keeps the single geographic cluster');
 assert.equal(nodes(f.tree).some(({node})=>node.props.id==='capacity-fan-connectors'),false);
 find('MapClusterPeek').props.onOpen();f.render();
 assert.deepEqual(find('FlatList').props.data,[second,f.item]);
 find('Modal').props.onRequestClose();
 f.render();
 assert.equal(find('Modal'),undefined);
 assert.ok(find('MapClusterPeek'));
 assert.equal(f.back(),true);f.render();
 assert.equal(find('MapClusterPeek'),undefined);
 await tapCluster();
 find('MapClusterPeek').props.onOpen();f.render();
 const list=find('FlatList');
 list.props.renderItem({item:second}).props.onPress();
 f.render();
 assert.equal(f.selected,second);
 assert.equal(find('Modal'),undefined);
 assert.equal(find('MapClusterPeek'),undefined);
 assert.equal(f.calls.ease.length,0);
});

test('the authorized location keeps its true radius and tappable outline through wide zoom and back',()=>{
 const f=fixture();
 const layers=()=>nodes(f.tree).map(({node})=>node);
 const fill=()=>layers().find(node=>node.props.id==='location-radius-fill');
 const signals=()=>layers().find(node=>node.props.id==='selected-signals');
 const zoomTo=zoom=>{layers().find(node=>node.type==='NativeMap').props.onRegionDidChange({nativeEvent:{...f.previous,zoom}});f.render();};
 const initial=fill().props.data.features[0].geometry;
 assert.deepEqual(layers().find(node=>node.props.id==='location-radius-shade').props.paint,capacityLocationAreaPaint.fill);
 assert.deepEqual(layers().find(node=>node.props.id==='location-outline').props.paint,capacityLocationAreaPaint.outline);
 assert.deepEqual(initial.coordinates[0][0],initial.coordinates[0].at(-1));
 assert.equal(fill().props.onPress,undefined,'the fill cannot intercept route taps');
 zoomTo(3);
 assert.deepEqual(fill().props.data.features[0].geometry,initial);
 const [outline]=signals().props.data.features;
 assert.equal(outline.properties.kind,'location');
 assert.deepEqual(outline.geometry.coordinates,initial.coordinates[0]);
 signals().props.onPress({nativeEvent:{point:[0,0],features:[outline]},stopPropagation(){}});
 f.render();
 assert.ok(layers().some(node=>node.text?.includes('Within 20 km of the map pin')));
 assert.equal(f.back(),true);f.render();
 assert.deepEqual(fill().props.data.features[0].geometry,initial);
 openSignals(f);layers().find(node=>node.props.accessibilityLabel==='Current Location').props.onPress();f.render();
 assert.ok(layers().some(node=>node.text?.some(value=>typeof value==='string'&&value.includes('Within '))));
 assert.equal(f.back(),true);f.render();
 assert.ok(layers().some(node=>node.props.testID==='capacity-phone-signals'));
 layers().find(node=>node.type==='Modal').props.onRequestClose();f.render();
 assert.ok(layers().some(node=>node.props.testID==='capacity-vehicle-header'));
 assert.ok(!layers().some(node=>node.type==='Modal'));
 zoomTo(8);
 assert.deepEqual(fill().props.data.features[0].geometry,initial);
 f.setSelected({...f.item,currentVisible:false});f.render();
 assert.deepEqual(fill().props.data.features,[]);
 assert.deepEqual(signals().props.data.features,[]);
});

test('selected exit uses an independent native button and restores the saved camera without selecting truck details',()=>{
 const f=fixture(),exit=nodes(f.tree).find(({node})=>node.props.accessibilityLabel==='Back to map');
 assert.ok(exit,'selected truck must always offer an exit');
 assert.equal(exit.node.type,'Pressable','a marker child participates in Android first-match hit testing');
 assert.ok(exit.ancestors.every(node=>node.type!=='Marker'&&node.type!=='NativeMap'),'exit belongs outside the entire native marker registry');
 const style=Object.assign({},...[exit.node.props.style].flat());
 assert.ok(style.width>=44&&style.height>=44,'the independent control preserves its full touch target');
 assert.ok(exit.ancestors.some(node=>node.props.testID==='capacity-vehicle-header'),'close belongs with the card and stays off the map');
 exit.node.props.onPress();f.render();
 assert.equal(f.calls.deselect,1);assert.equal(f.calls.select,0);assert.equal(f.selected,null);
 assert.equal(nodes(f.tree).filter(({node})=>node.type==='Modal').length,0,'exit cannot open truck information');
 assert.deepEqual(f.calls.jump.at(-1),{...f.previous,padding:{top:0,right:0,bottom:0,left:0}});
 assert.equal(f.items[0],f.item,'the loaded map/filter result remains available after exit');
});

test('the map toolbar inset keeps exit and error separate from the selected vehicle panel',()=>{
 const inset=124,f=fixture(true,inset),all=nodes(f.tree),exit=all.find(({node})=>node.props.accessibilityLabel==='Back to map').node;
 const style=node=>Object.assign({},...[node.props.style].flat());
 const controls=all.find(({node})=>node.props.testID==='capacity-phone-inspector').node;
 assert.equal(style(exit).position,undefined);assert.ok(nodes(controls).some(({node})=>node===exit));
 all.find(({node})=>node.type==='NativeMap').node.props.onDidFailLoadingMap();f.render();
 const error=nodes(f.tree).find(({node})=>node.props.accessibilityRole==='alert').node;
 assert.equal(style(error).top,inset,'error stays below the toolbar with exit in the card');
 assert.ok(!nodes(f.tree).find(({node})=>node===error).ancestors.includes(controls),'error remains in the map');
 exit.props.onPress();f.render();assert.equal(f.calls.deselect,1);
 assert.deepEqual(f.calls.jump.at(-1),{...f.previous,padding:{top:0,right:0,bottom:0,left:0}});
});

test('a selected truck without public geometry has the same independent exit',()=>{
 const f=fixture(false),exits=nodes(f.tree).filter(({node})=>node.props.accessibilityLabel==='Back to map');
 assert.equal(nodes(f.tree).some(({node})=>node.props.accessibilityLabel==='Current Location'),false);
 assert.equal(exits.length,1);assert.equal(exits[0].node.type,'Pressable');
 exits[0].node.props.onPress();f.render();
 assert.equal(f.selected,null);assert.equal(f.calls.deselect,1);assert.equal(f.calls.select,0);
 assert.deepEqual(f.calls.jump.at(-1),{...f.previous,padding:{top:0,right:0,bottom:0,left:0}});
});

test('a custom bottom inset positions the map key without shortening the map',()=>{
 const f=fixture(true,124,112);
 const style=node=>Object.assign({},...[node.props.style].flat());
 const mapKey=fixture=>{
  fixture.setSelected(null);fixture.render();
  return nodes(fixture.tree).find(({node})=>node.props.accessibilityLabel==='Map key').ancestors.at(-1);
 };
 assert.equal(style(mapKey(f)).bottom,116);
 const map=nodes(f.tree).find(({node})=>node.type==='NativeMap').node;
 assert.equal(style(map).flex,1);assert.equal(style(map).bottom,undefined);
 assert.equal(style(mapKey(fixture())).bottom,12,'other callers preserve the existing default');
});

test('the selected header keeps one vehicle identity and profile/contact actions outside the location sheet',()=>{
 const f=fixture(),all=nodes(f.tree),details=all.find(({node})=>node.type==='CapacityTruckDetails'),contact=all.find(({node})=>node.type==='CapacityTruckContact');
 const header=all.find(({node})=>node.props.testID==='capacity-vehicle-header').node;
 assert.equal(details.node.props.truck,f.item);assert.equal(contact.node.props.truck,f.item);
 assert.ok(details.ancestors.includes(header));assert.ok(contact.ancestors.includes(header));
 assert.equal(contact.node.props.inline,true);
 assert.equal(all.some(({node})=>node.props.accessibilityLabel==='Vehicle and driver'),false);
 assert.equal(details.node.props.compact,true);
 assert.equal(contact.node.props.compact,true);
 assert.equal(all.some(({node})=>node.props.accessibilityLabel==='Current Location'),false);
 openSignals(f);
 const location=nodes(f.tree).find(({node})=>node.props.accessibilityLabel==='Current Location').node;
 location.props.onPress();f.render();
 assert.equal(nodes(f.tree).filter(({node})=>node.type==='NativeMap').length,1,'opening location keeps the same map mounted');
 const close=nodes(f.tree).find(({node})=>node.props.accessibilityLabel==='Close map signal details').node;
 close.props.onPress();f.render();
 assert.equal(nodes(f.tree).filter(({node})=>node.type==='Modal').length,0);assert.equal(f.selected,f.item,'closing details preserves selection');
});

test('last-reported location shows its shared place and radius, and withdrawal dismisses its open sheet',()=>{
 const f=fixture(),item={...f.item,locationIsLastReported:true,locationSource:'GPS',locationPlace:'Bahir Dar, Ethiopia',precisionKm:5,locationAge:'Location updated within the past week'};
 f.setSelected(item);f.render();
 openSignals(f);const location=nodes(f.tree).find(({node})=>node.props.accessibilityLabel==='Last reported area').node;
 location.props.onPress();f.render();
 const visible=()=>nodes(f.tree).map(({node})=>node);
 const text=visible().flatMap(node=>node.text||[]);
 assert.ok(text.indexOf('Around Bahir Dar, Ethiopia')>=0);
 assert.ok(text.indexOf('Within 5 km of the map pin')>text.indexOf('Around Bahir Dar, Ethiopia'));
 assert.ok(visible().some(node=>node.text?.includes('Last reported area')));
 assert.ok(visible().some(node=>node.text?.includes('GPS device')));
 assert.ok(text.includes('Location updated: Past week'));
 assert.ok(text.includes('Location out of date'));
 f.setSelected({...item,currentVisible:false});f.render();
 assert.ok(!visible().some(node=>node.type==='Modal'||node.props.accessibilityLabel==='Last reported area'));
 assert.ok(!visible().some(node=>node.text?.includes('Around Bahir Dar, Ethiopia')));
});

test('phone signal details leave a map visible, using a compact menu only to choose the signal',()=>{
 const f=fixture(),points=[{label:'Adama, Ethiopia',latitude:9,longitude:38},{label:'Djibouti, Djibouti',latitude:10,longitude:39},{label:'C',latitude:11,longitude:38}];
 f.setSelected({...f.item,geometry:'ROUTE',currentPoints:points.slice(0,2),
  plannedLegs:[{routeId:'next',points:points.slice(1),reserved:20}],
  regular:[{geometry:'ROUTE',points:points.slice(0,2)},{geometry:'RADIUS',points}]});f.render();
 const all=()=>nodes(f.tree).map(({node})=>node);
 openSignals(f);const rail=all().find(node=>node.props.testID==='capacity-phone-signals');
 assert.equal(rail.type,'View');
 assert.ok(!rail.props.style.flexDirection||rail.props.style.flexDirection==='column');
 assert.equal(all().some(node=>node.type==='ScrollView'&&node.props.horizontal),false);
 const buttons=nodes(rail).map(({node})=>node).filter(node=>node.type==='Pressable');
 assert.deepEqual(buttons.map(node=>node.props.accessibilityLabel),['Current Location','Current route','Planned route','Preferred coverage']);
 const style=node=>Object.assign({},...[node.props.style].flat().filter(Boolean));
 function press(node){node.props.onPress();f.render();}
 function inspect(title,compact){
  const modal=all().find(node=>node.type==='Modal');
  const card=modal?nodes(modal).find(({node})=>node.props.accessibilityViewIsModal).node:all().find(node=>node.props.testID==='capacity-focused-signal');
  if(!modal){
   assert.ok(nodes(card).some(({node})=>node.props.accessibilityRole==='header'&&node.text?.includes(title)));
   assert.equal(style(card).height,'44%');
   assert.ok(nodes(card).find(({node})=>node.type==='ScrollView').node.props.nestedScrollEnabled);
   return;
  }
  const body=nodes(card).find(({node})=>node.type==='ScrollView').node;
  assert.ok(nodes(card).some(({node})=>node.props.accessibilityRole==='header'&&node.text?.includes(title)));
  assert.equal(style(card).maxHeight,'86%');
  assert.equal(style(card).flex,compact?undefined:1);
  if(compact){
   assert.equal(style(card).flexShrink,1);
   assert.deepEqual(style(body),{flexGrow:0,flexShrink:1,minHeight:0});
   assert.equal(body.props.nestedScrollEnabled,true);
   assert.ok(nodes(body).filter(({node})=>node.type==='Text').every(({node})=>node.props.numberOfLines===undefined));
  }else assert.equal(style(body).flex,1);
  return modal;
 }
 function back(modal){if(modal)modal.props.onRequestClose();else assert.equal(f.back(),true);f.render();}
 const row=(testID,index)=>nodes(all().find(node=>node.props.testID===testID)).map(({node})=>node).filter(node=>node.type==='Pressable')[index];
 press(buttons[0]);back(inspect('Current Location',true));
 press(buttons[1]);back(inspect('Current route',true));
 press(buttons[2]);back(inspect('Planned route',false));
 press(buttons[3]);
 const choice=row('preferred-routes-list',0);
 assert.equal(choice.props.accessibilityLabel,'Preferred route · Adama, Ethiopia ↔ Djibouti, Djibouti');
 const summary=nodes(choice).find(({node})=>node.type==='RouteStops').node;
 assert.deepEqual(summary.props.stops,['Adama, Ethiopia','Djibouti, Djibouti']);
 assert.equal(summary.props.kind,'regular');
 for(const [index,title] of ['Preferred route','Preferred area'].entries()){
  inspect('Preferred coverage',true);
  press(row('preferred-routes-list',index));back(inspect(title,true));
 }
 back(inspect('Preferred coverage',true));
 back(inspect('Capacity signals',true));
 assert.ok(!all().some(node=>node.type==='Modal'));
});

test('reviewed documents and the profile open from the selected identity without adding a row of actions',()=>{
 const f=fixture(false),item={...f.item,driverBadges:[{type:'DRIVER_IDENTITY',reviewed:true}],truckBadges:[]};
 f.setSelected(item);f.render();
 const visible=()=>nodes(f.tree).map(({node})=>node);
 assert.equal(visible().find(node=>node.type==='CapacityTruckContact').props.additionalActions,null);
 assert.ok(!visible().some(node=>node.props.accessibilityLabel==='Current Location'||node.type==='BusinessCargoSpacePhoto'));
 visible().find(node=>node.props.accessibilityLabel?.startsWith('Vehicle details ·')).props.onPress();f.render();
 assert.equal(visible().find(node=>node.type==='CapacityTruckProfile').props.truck,item);
 assert.equal(visible().find(node=>node.type==='CapacityDocumentGroups').props.truck,item);
 visible().find(node=>node.type==='Modal').props.onRequestClose();f.render();
 assert.ok(!visible().some(node=>node.type==='Modal'));
 assert.ok(visible().some(node=>node.props.testID==='capacity-vehicle-header'));
});

test('taps on coincident planned and preferred routes resolve the nearest displayed line and Back restores the radius',async()=>{
 const f=fixture();
 const stops=[{label:'A',latitude:9,longitude:38},{label:'B',latitude:9,longitude:38.4}];
 f.setSelected({...f.item,geometry:'ROUTE',currentRouteId:'current-id',currentPoints:stops,
  plannedLegs:[{routeId:'planned-id',points:stops.toReversed(),reserved:100,inquiries:true}],regular:[{geometry:'ROUTE',points:stops}]});
 f.render();
 const layer=id=>nodes(f.tree).find(({node})=>node.props.id===id).node;
 const signals=()=>layer('selected-signals').props;
 const radius=()=>layer('location-radius-fill').props.data.features;
 const initial=radius();
 assert.deepEqual(signals().hitbox,{top:22,right:22,bottom:22,left:22});
 for(const [kind,id] of [['leg','onward-route'],['regular','regular-route-0']]){
  const paint=layer(id).props.paint,style=capacityRouteStyle(kind);
  assert.equal(paint['line-color'],style.color);
  assert.deepEqual(paint['line-dasharray'],style.dash);
  assert.equal(kind==='leg'?paint['line-width'].at(-1):paint['line-width'],style.width);
  const features=signals().data.features;
  const target=features.find(feature=>feature.properties.kind===kind);
  const [a,b]=target.geometry.coordinates.map(coordinate=>project(coordinate,f.previous.zoom));
  const point=[(a.x+b.x)/2,(a.y+b.y)/2];
  const map=nodes(f.tree).find(({node})=>node.type==='NativeMap').node;
  map.props.ref.current.project=async coordinate=>{
   const {x,y}=project(coordinate,f.previous.zoom);return [x,y];
  };
  let stopped=false;
  signals().onPress({nativeEvent:{point,features},stopPropagation:()=>{stopped=true;}});
  await new Promise(resolve=>setImmediate(resolve));
  f.render();
  assert.equal(stopped,true);
  assert.deepEqual(signals().data.features.map(feature=>feature.properties.key),[target.properties.key]);
  assert.deepEqual(radius(),[]);
  assert.ok(nodes(f.tree).some(({node})=>node.text?.includes(style.label)));
  if(kind==='leg')assert.ok(nodes(f.tree).some(({node})=>node.text?.includes('Estimated space available: 0%')));
  assert.equal(f.back(),true);f.render();
  assert.deepEqual(radius(),initial);
 }
});

test('the selected vehicle confines photos to the current route and restores the matching planned trip parent',()=>{
 const workspace='00000000-0000-4000-8000-000000000001',vehicleId='00000000-0000-4000-8000-000000000002',currentRouteId='00000000-0000-4000-8000-000000000003';
 const f=fixture(true,undefined,undefined,{privatePhotoWorkspaceId:workspace,trackingAllowed:true});
 const stops=['A','B','C'].map((label,i)=>({label,latitude:9+i,longitude:38+i}));
 const first={routeId:'00000000-0000-4000-8000-000000000004',points:stops.slice(0,2),reserved:100,inquiries:false};
 const second={routeId:'route-two',points:stops.slice(1),reserved:null,inquiries:true};
 const item={...f.item,vehicleId,platformNumber:'LG-VEH-A01',geometry:'ROUTE',status:'PARTIAL',currentRouteId,currentPoints:stops.slice(0,2),journeyStartAt:'2026-11-18T06:00:00Z',journeyEndAt:'2026-11-18T08:45:00Z',availablePercent:85,availablePercentReportedAt:'2026-11-18T06:00:00Z',matchedRoutes:[first.routeId]};
 const update=plannedLegs=>{f.setSelected({...item,plannedLegs});f.render();f.render();};
 const all=()=>nodes(f.tree).map(({node})=>node);
 const press=label=>{const n=all().find(node=>node.type==='Pressable'&&label.test(node.props.accessibilityLabel||''));assert.ok(n,String(label));n.props.onPress();f.render();};
 const photo=()=>all().find(node=>node.type==='BusinessCargoSpacePhoto');
 const schedule=()=>all().find(node=>node.props.testID==='planned-routes-list');
 const hardwareBack=()=>{const modal=all().find(node=>node.type==='Modal');if(modal)modal.props.onRequestClose();else assert.equal(f.back(),true);f.render();};
 update([first]);openSignals(f);
 const rootButtons=all().filter(node=>node.type==='Pressable').map(node=>node.props.accessibilityLabel);
 assert.ok(rootButtons.indexOf('Current Location')<rootButtons.indexOf('Current route'));
 assert.ok(rootButtons.indexOf('Current route')<rootButtons.indexOf('Planned route · Matches filters'));
 assert.equal(rootButtons.includes('Vehicle and driver'),false);
 assert.equal(photo(),undefined);
 const headerContact=all().find(node=>node.type==='CapacityTruckContact');
 assert.equal(headerContact.props.trackingHref,`/business-tracking?workspace=${workspace}&vehicle=LG-VEH-A01&vehicleId=${vehicleId}`);
 assert.equal(headerContact.props.additionalActions.props.accessibilityLabel,'Capacity signals');
 press(/^Current route/);assert.equal(schedule(),undefined);assert.equal(photo().props.routeId,currentRouteId);
 assert.equal(photo().props.compact,true);
 assert.equal(photo().props.additionalActions.props.message,'Assign shipment');
 assert.equal(photo().props.additionalActions.props.href,`/business-tracking?workspace=${workspace}&vehicle=LG-VEH-A01&vehicleId=${vehicleId}&route=${currentRouteId}`);
 assert.equal(all().filter(node=>node.type==='CapacityTruckContact').length,0,'the signal replaces contact actions while open');
 const findText=text=>nodes(all().find(node=>node.props.testID==='capacity-focused-signal')).find(({node})=>node.type==='Text'&&node.text?.some(value=>String(value).startsWith(text)));
 const availability=findText('Available space: 85%');
 const highlights=availability.ancestors.at(-1);
 assert.deepEqual(availability.node.text,['Available space: 85%']);
 assert.equal(availability.node.props.numberOfLines,undefined);
 assert.equal(highlights,findText('Estimate updated ').ancestors.at(-1));
 assert.equal(highlights.props.style.flexDirection,'column');
 assert.equal(highlights.props.style.alignItems,'stretch');
 assert.equal(all().find(node=>node.type==='PartialLoadWarning').props.compact,true);
 const route=all().find(node=>node.type==='RouteStops');
 assert.deepEqual(route.props.stops,['A','B']);assert.equal(route.props.compact,true);
 const date=currentRouteSchedule(item.journeyStartAt,item.journeyEndAt,'en').sharedDate;
 assert.equal(all().filter(node=>node.text?.includes(date)).length,1);
 assert.ok(all().some(node=>node.text?.includes('Departs 9:00 AM EAT')));
 assert.ok(all().some(node=>node.text?.includes('Arrives 11:45 AM EAT')));
 hardwareBack();
 press(/^Planned route · Matches filters$/);assert.equal(photo(),undefined);assert.equal(schedule(),undefined);
 assert.ok(all().some(node=>node.text?.includes('Matched by Planned route')));
 assert.equal(all().find(node=>node.type==='AppLink'&&node.props.message==='Assign shipment').props.href,`/business-tracking?workspace=${workspace}&vehicle=LG-VEH-A01&vehicleId=${vehicleId}&route=${first.routeId}`);
 assert.equal(all().filter(node=>node.type==='CapacityTruckContact').length,0,'the signal replaces contact actions while open');
 assert.ok(all().some(node=>node.text?.includes('Estimated space available: 0%')));assert.ok(!all().some(node=>node.type==='PartialLoadWarning'));
 update([first]);assert.equal(photo(),undefined);
 update([second]);assert.equal(schedule(),undefined);assert.equal(photo(),undefined);
 assert.ok(!all().some(node=>node.type==='Modal'),'a withdrawn route closes instead of selecting another one');openSignals(f);
 assert.ok(all().some(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Planned route'));
 assert.equal(all().some(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Planned routes'),false);
 press(/^Planned route$/);assert.equal(photo(),undefined);assert.ok(all().some(node=>node.props.accessibilityRole==='header'&&node.text?.includes('Planned route')));hardwareBack();hardwareBack();
 assert.ok(!all().some(node=>node.type==='Modal'));assert.equal(f.selected.vehicleId,item.vehicleId);

});

test('demonstration photo belongs only to the current trip and never issues an authorized read',()=>{
 const f=fixture(true,undefined,undefined,{examplePhoto:true,previewDispatch:true}),stops=['A','B'].map((label,i)=>({label,latitude:9+i,longitude:38+i}));
 const connectionLinks=()=>nodes(f.tree).filter(({node})=>node.type==='AppLink'&&node.props.message==='Connect with Transporter');
 f.render();assert.equal(connectionLinks().length,0);
 f.setSelected({...f.item,accountIsDemo:true,geometry:'ROUTE',currentRouteId:'current-id',currentPoints:stops,plannedLegs:[{routeId:'later',points:stops,reserved:20}]});f.render();
 assert.equal(connectionLinks().length,0);
 const find=type=>nodes(f.tree).find(({node})=>node.type===type)?.node;
 const press=label=>{nodes(f.tree).find(({node})=>node.type==='Pressable'&&label.test(node.props.accessibilityLabel||'')).node.props.onPress();f.render();};
 assert.equal(find('CapacityTruckContact').props.previewDispatch,true);openSignals(f);
 assert.equal(find('CapacityTruckContact').props.trackingHref,'');
 assert.equal(find('ExampleCargoPhoto'),undefined);
 press(/^Current route/);assert.ok(find('ExampleCargoPhoto'));assert.equal(find('BusinessCargoSpacePhoto'),undefined);
 assert.equal(find('AppLink').props.href,'/account?from=capacity');
 press(/^Close map signal details$/);openSignals(f);press(/^Planned route$/);assert.equal(find('ExampleCargoPhoto'),undefined);assert.equal(find('BusinessCargoSpacePhoto'),undefined);
});

test('observed GPS and phone sources have matching artwork and detail; a route midpoint has no device',()=>{
 for(const [source,example,icon,label] of [['GPS',null,'gps','GPS device'],['MOBILE',null,'phone','Driver’s phone'],['EXAMPLE','MOBILE','phone','Simulated driver phone'],['EXAMPLE',null,null,''],[null,null,null,'']]){
  const f=fixture();const item={...f.item,locationSource:source,exampleLocationSource:example,latitude:source?9:null,longitude:source?38:null,geometry:'ROUTE',currentPoints:[{label:'A',latitude:9,longitude:38},{label:'B',latitude:10,longitude:39}]};
  f.setItems([item]);f.setSelected(item);f.render();const all=()=>nodes(f.tree).map(({node})=>node);
  const button=all().find(n=>n.props?.accessibilityRole==='button'&&n.props.accessibilityLabel?.includes('Test truck'));
  assert.ok(button);assert.equal(nodes(button).map(({node})=>node).find(n=>n.type==='AppIcon'&&['gps','phone','pin'].includes(n.props.name))?.props.name,icon||undefined);
  if(label)assert.ok(button.props.accessibilityLabel.includes(label));else assert.doesNotMatch(button.props.accessibilityLabel,/GPS|phone/i);
  openSignals(f);const location=all().find(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Current Location');
  if(!source){assert.equal(location,undefined);continue;}
  location.props.onPress();f.render();if(label)assert.ok(all().some(n=>n.text?.includes(label)));else assert.ok(!all().some(n=>n.text?.some(t=>/GPS device|driver phone|Driver’s phone/.test(t))));
 }
});

test('expanded capacity markers keep their original anchor without a count, badges or an automatic list',async()=>{
 const f=fixture(),second={...f.item,id:'second',truck:'Second truck'};
 f.setSelected(null);
 f.setItems([f.item,second]);
 f.setPoints([{key:'cluster',coordinate:[38,9],cluster:1,count:2,itemId:null,status:'EMPTY',mine:false}]);
 f.render();f.render();
 const find=type=>nodes(f.tree).find(({node})=>node.type===type)?.node;
 find('NativeMap').props.ref.current.project=async()=>[190,260];
 find('Marker').props.onPress();
 await new Promise(resolve=>setImmediate(resolve));
 f.render();
 assert.equal(find('MapClusterPeek'),undefined);
 assert.equal(find('Modal'),undefined);
 assert.deepEqual(find('MapClusterLegs').props.legs.map(leg=>leg.anchor),[[190,260],[190,260]]);
 const pins=nodes(f.tree).map(({node})=>node).filter(node=>node.type==='Marker');
 assert.equal(pins.length,2);
 assert.ok(pins.every(node=>node.props.separated&&node.props.id!=='cluster'));
 assert.notDeepEqual(pins[0].props.offset,pins[1].props.offset);
 find('ClusterListButton').props.onOpen();f.render();assert.deepEqual(find('FlatList').props.data,[second,f.item]);
 find('Modal').props.onRequestClose();f.render();
 assert.equal(find('MapClusterPeek'),undefined);
 assert.equal(f.back(),true);f.render();
 assert.equal(find('MapClusterLegs'),undefined);
});
