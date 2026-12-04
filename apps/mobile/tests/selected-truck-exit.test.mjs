import {capacityRouteStyle} from '../../../src/lib/capacity-route-style.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {focusedMarkers} from '../src/map/focused-markers.ts';
import {markerLocation,signalBounds,signalPaths,plannedRouteBadge} from '../src/map/capacity-geometry.ts';
import {capacityMapData,capacityStatuses,capacityColors,capacitySourceIds,capacityLayerIds,renderedCapacityPoints,capacityMarkerOffsets} from '../src/map/capacity-clusters.ts';
import {capacityPositionSource,capacityPositionSourceLabel,locationSourceColor} from '../../../src/lib/location-source.js';
import {capacityDetailFrame} from '../src/map/capacity-detail-frame.ts';
import {capacityMapColors,capacityStatusPresentation,capacityClusterLabel,capacityMarkerLabel} from '../src/theme/capacity-status-presentation.ts';
import {DEFAULT_CAPACITY_CAMERA,initialCapacityCamera} from '../../../src/lib/map-initial-camera.js';
import {locationRadiusMinimumZoom} from '../../../src/lib/map-signal-offset.js';
import {availableSpacePercent,emptyShipmentPreferenceLabel,routeReportTime,plannedSpaceSummary} from '../../../src/lib/capacity-space-estimate.js';
import {localizedUpdateLabel} from '../../../src/lib/i18n/update-label.js';
import {capacityJourneyInput} from '../../../src/lib/capacity-journey.js';
import {capacityTripSummary} from '../../../src/lib/capacity-trip-summary.js';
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
 const parameters={...hooks,useLayoutEffect:hooks.useEffect,React,exports:{},capacitySharingLabel:value=>value,capacityLoadLabel:value=>value,capacityPositionSource,capacityPositionSourceLabel,locationSourceColor,focusedMarkers,
  useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0}),BackHandler:{addEventListener:(_,handler)=>{hardwareBack=handler;return {remove:()=>{hardwareBack=undefined;}};}},
  capacityMapData,capacityStatuses,capacityColors,capacitySourceIds,capacityLayerIds,renderedCapacityPoints,capacityMarkerOffsets,
  createCapacityCameraIntent,expandCapacityCluster,
  mapStyle:{},DEFAULT_CAPACITY_CAMERA,initialCapacityCamera,palette:{success:capacityStatusPresentation.EMPTY.color},capacityMapColors,capacityStatusPresentation,capacityClusterLabel,capacityMarkerLabel,capacityDetailFrame,CapacityTruckDetails:'CapacityTruckDetails',CapacityTruckContact:'CapacityTruckContact',AppIcon:'AppIcon',Modal:'Modal',FlatList:'FlatList',useWindowDimensions:()=>({width:320,height:600}),Image:'Image',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',View:'View',
  StyleSheet:{create:value=>value,absoluteFill:{}},Map:'NativeMap',Camera:'Camera',GeoJSONSource:'GeoJSONSource',Layer:'Layer',Marker:'Marker',MarkerCallout:'Marker',MapCalloutViewport:'MapCalloutViewport',useCalloutViewport:()=>({value:{focused:true},onLayout(){},onRegionDidChange(){}}),
  RouteStops:'RouteStops',CapacityRouteKey:'CapacityRouteKey',markerLocation,signalBounds,signalPaths,plannedRouteBadge,locationRadiusMinimumZoom,availableSpacePercent,emptyShipmentPreferenceLabel,routeReportTime,plannedSpaceSummary,capacityRouteStyle,capacityTripSummary,capacityJourneyInput,localizedUpdateLabel,PartialLoadWarning:'PartialLoadWarning',ExampleCargoPhoto:'ExampleCargoPhoto',BusinessCargoSpacePhoto:'BusinessCargoSpacePhoto',createVisibleQuery:(_,commit)=>{commitPoints=commit;return {invalidate(){},moving(){},settled(){},refresh(){},close(){}};},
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
   if(node.type==='NativeMap')node.props.ref.current={queryRenderedFeatures:async()=>[]};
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
 find('accessibilityLabel','Vehicle and driver').props.onPress();f.render();
 assert.ok(find('testID','vehicle-overview-content'));
 assert.equal(nodes(f.tree).some(({node})=>node.type==='Modal'),false);
 assert.equal(f.back(),true);f.render();
 assert.ok(find('accessibilityLabel','Vehicle and driver'));
 assert.equal(f.selected,f.item);
 assert.equal(f.back(),undefined);
});

test('overlapping trucks zoom first and stay individually selectable at maximum zoom',async()=>{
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
 assert.deepEqual(f.calls.ease.at(-1),{center:[38,9],zoom:10,duration:350});
 assert.equal(f.calls.leaves,0);
 assert.equal(find('Modal'),undefined);
 find('NativeMap').props.onRegionDidChange({nativeEvent:{center:[38,9],zoom:20,bearing:0,pitch:0}});
 f.render();
 await tapCluster();
 assert.deepEqual(find('FlatList').props.data,[f.item,second]);
 assert.equal(nodes(f.tree).filter(({node})=>node.type==='Marker').length,1,'the picker keeps the single geographic cluster');
 assert.equal(nodes(f.tree).some(({node})=>node.props.id==='capacity-fan-connectors'),false);
 find('Modal').props.onRequestClose();
 f.render();
 assert.equal(find('Modal'),undefined);
 await tapCluster();
 const list=find('FlatList');
 list.props.renderItem({item:second}).props.onPress();
 f.render();
 assert.equal(f.selected,second);
 assert.equal(find('Modal'),undefined);
});

test('the thin public radius clears at wide zoom while its location action stays available',()=>{
 const f=fixture();
 const layers=()=>nodes(f.tree).map(({node})=>node);
 const fill=()=>layers().find(node=>node.props.id==='location-radius-fill');
 const zoomTo=zoom=>{layers().find(node=>node.type==='NativeMap').props.onRegionDidChange({nativeEvent:{...f.previous,zoom}});f.render();};
 const initial=fill().props.data.features[0].geometry;
 assert.deepEqual(initial.coordinates[0][0],initial.coordinates[0].at(-1));
 assert.equal(fill().props.onPress,undefined,'the fill cannot intercept route taps');
 zoomTo(3);
 assert.deepEqual(fill().props.data.features,[]);
 assert.deepEqual(layers().find(node=>node.props.id==='selected-signals').props.data.features,[]);
 assert.equal(layers().some(node=>node.props.accessibilityLabel==='Approximate location'),false);
 layers().find(node=>node.props.accessibilityLabel==='Vehicle and driver').props.onPress();f.render();
 layers().find(node=>node.props.accessibilityLabel==='Approximate location').props.onPress();f.render();
 assert.ok(layers().some(node=>node.text?.some(value=>typeof value==='string'&&value.includes('Within '))));
 layers().find(node=>node.type==='Modal').props.onRequestClose();f.render();
 assert.ok(layers().some(node=>node.props.testID==='vehicle-overview-content'));
 layers().find(node=>node.type==='Modal').props.onRequestClose();f.render();
 zoomTo(8);
 assert.deepEqual(fill().props.data.features[0].geometry,initial,'zooming restores the same saved radius');
});

test('selected exit uses an independent native button and restores the saved camera without selecting truck details',()=>{
 const f=fixture(),exit=nodes(f.tree).find(({node})=>node.props.accessibilityLabel==='Back to map');
 assert.ok(exit,'selected truck must always offer an exit');
 assert.equal(exit.node.type,'Pressable','a marker child participates in Android first-match hit testing');
 assert.ok(exit.ancestors.every(node=>node.type!=='Marker'&&node.type!=='NativeMap'),'exit belongs outside the entire native marker registry');
 const style=Object.assign({},...[exit.node.props.style].flat());
 assert.ok(style.width>=44&&style.height>=44,'the independent control preserves its full touch target');
 assert.equal(style.top,68,'existing callers retain the default control inset');
 exit.node.props.onPress();f.render();
 assert.equal(f.calls.deselect,1);assert.equal(f.calls.select,0);assert.equal(f.selected,null);
 assert.equal(nodes(f.tree).filter(({node})=>node.type==='Modal').length,0,'exit cannot open truck information');
 assert.deepEqual(f.calls.jump.at(-1),{...f.previous,padding:{top:0,right:0,bottom:0,left:0}});
 assert.equal(f.items[0],f.item,'the loaded map/filter result remains available after exit');
});

test('measured floating-control height moves exit, signal controls and error feedback into disjoint bounds',()=>{
 const inset=124,f=fixture(true,inset),all=nodes(f.tree),exit=all.find(({node})=>node.props.accessibilityLabel==='Back to map').node;
 const style=node=>Object.assign({},...[node.props.style].flat());
 const controls=all.find(({node})=>node.type==='ScrollView').node;
 assert.equal(style(exit).top,inset);assert.equal(style(controls).top,inset);
 all.find(({node})=>node.type==='NativeMap').node.props.onDidFailLoadingMap();f.render();
 const error=nodes(f.tree).find(({node})=>node.props.accessibilityRole==='alert').node;
 assert.ok(style(error).top>=style(exit).top+style(exit).height,'error stays below the entire exit target');
 assert.ok(style(error).right>=style(controls).right+style(controls).width,'error stays left of the signal controls');
 exit.props.onPress();f.render();assert.equal(f.calls.deselect,1);
 assert.deepEqual(f.calls.jump.at(-1),{...f.previous,padding:{top:0,right:0,bottom:0,left:0}});
});

test('a selected truck without public geometry has the same independent exit',()=>{
 const f=fixture(false),exits=nodes(f.tree).filter(({node})=>node.props.accessibilityLabel==='Back to map');
 assert.equal(exits.length,1);assert.equal(exits[0].node.type,'Pressable');
 exits[0].node.props.onPress();f.render();
 assert.equal(f.selected,null);assert.equal(f.calls.deselect,1);assert.equal(f.calls.select,0);
 assert.deepEqual(f.calls.jump.at(-1),{...f.previous,padding:{top:0,right:0,bottom:0,left:0}});
});

test('a custom bottom inset moves selected controls without shortening the map',()=>{
 const f=fixture(true,124,112),all=nodes(f.tree);
 const controls=all.find(({node})=>node.type==='ScrollView').node;
 const style=node=>Object.assign({},...[node.props.style].flat());
 assert.equal(style(controls).bottom,112);
 const map=all.find(({node})=>node.type==='NativeMap').node;
 assert.equal(style(map).flex,1);assert.equal(style(map).bottom,undefined);
 assert.equal(style(nodes(fixture().tree).find(({node})=>node.type==='ScrollView').node).bottom,8,'other callers preserve the existing default');
});

test('truck details keep their selected public record and fixed contact outside scrolling evidence',()=>{
 const f=fixture(),button=nodes(f.tree).find(({node})=>node.props.accessibilityLabel==='Vehicle and driver').node;
 button.props.onPress();f.render();
 const all=nodes(f.tree),details=all.find(({node})=>node.type==='CapacityTruckDetails'),contact=all.find(({node})=>node.type==='CapacityTruckContact');
 assert.equal(details.node.props.truck,f.item);assert.equal(contact.node.props.truck,f.item);
 assert.ok(details.ancestors.some(node=>node.type==='ScrollView'),'evidence can scroll inside the modal');
 assert.ok(contact.ancestors.every(node=>node.type!=='ScrollView'),'primary contact remains outside scrolling evidence');
 assert.equal(all.filter(({node})=>node.type==='NativeMap').length,1,'opening details keeps the same map mounted');
 const close=all.filter(({node})=>node.props.accessibilityLabel==='Close map signal details').at(-1).node;close.props.onPress();f.render();
 assert.equal(nodes(f.tree).filter(({node})=>node.type==='Modal').length,0);assert.equal(f.selected,f.item,'closing details preserves selection');
});

test('the selected vehicle separates current and upcoming routes, preserves each photo and restores the matching parent',()=>{
 const f=fixture(true,undefined,undefined,{privatePhotoWorkspaceId:'example-workspace'});
 const stops=['A','B','C'].map((label,i)=>({label,latitude:9+i,longitude:38+i}));
 const first={routeId:'route-one',points:stops.slice(0,2),reserved:100,inquiries:false};
 const second={routeId:'route-two',points:stops.slice(1),reserved:null,inquiries:true};
 const item={...f.item,vehicleId:'vehicle',geometry:'ROUTE',status:'PARTIAL',currentRouteId:'current-id',currentPoints:stops.slice(0,2),matchedRoutes:['route-one']};
 const update=plannedLegs=>{f.setSelected({...item,plannedLegs});f.render();f.render();};
 const all=()=>nodes(f.tree).map(({node})=>node);
 const press=label=>{const n=all().find(node=>node.type==='Pressable'&&label.test(node.props.accessibilityLabel||''));assert.ok(n,String(label));n.props.onPress();f.render();};
 const photo=()=>all().find(node=>node.type==='BusinessCargoSpacePhoto');
 const schedule=()=>all().find(node=>node.props.testID==='planned-routes-list');
 const hardwareBack=()=>{all().find(node=>node.type==='Modal').props.onRequestClose();f.render();};
 update([first,second]);
 const rootButtons=all().filter(node=>node.type==='Pressable').map(node=>node.props.accessibilityLabel);
 assert.ok(rootButtons.indexOf('Vehicle and driver')<rootButtons.indexOf('Current route'));
 assert.ok(rootButtons.indexOf('Current route')<rootButtons.indexOf('Planned routes'));
 assert.equal(rootButtons.includes('Approximate location'),false);
 press(/^Vehicle and driver$/);
 const general=all().find(node=>node.type==='CapacityTruckDetails').props.privatePhoto;
 assert.equal(general.type,'BusinessCargoSpacePhoto');assert.equal(general.props.routeId,undefined);
 assert.equal(schedule(),undefined);hardwareBack();
 press(/^Current route/);assert.equal(schedule(),undefined);assert.equal(photo().props.routeId,'current-id');
 assert.ok(all().some(node=>node.type==='PartialLoadWarning'));hardwareBack();
 press(/^Planned routes$/);assert.ok(schedule());assert.equal(photo(),undefined);
 const rows=nodes(schedule()).map(({node})=>node).filter(node=>node.type==='Pressable');
 assert.equal(rows.length,2);assert.match(rows[0].props.accessibilityLabel,/A → B.*Matches filters/);assert.doesNotMatch(rows[1].props.accessibilityLabel,/Matches filters/);
 press(/^Scheduled trip 1/);assert.equal(photo().props.routeId,first.routeId);
 assert.ok(all().some(node=>node.text?.includes('Fully reserved')));assert.ok(!all().some(node=>node.type==='PartialLoadWarning'));
 update([second,first]);assert.equal(photo().props.routeId,first.routeId);
 hardwareBack();assert.ok(schedule());press(/^Scheduled trip 2/);assert.equal(photo().props.routeId,first.routeId);
 update([second]);assert.equal(schedule(),undefined);assert.equal(photo(),undefined);
 press(/^Planned routes$/);assert.equal(photo().props.routeId,second.routeId);hardwareBack();
 assert.ok(!all().some(node=>node.type==='Modal'));assert.equal(f.selected.vehicleId,item.vehicleId);

});

test('demonstration photo belongs only to the current trip and never issues an authorized read',()=>{
 const f=fixture(true,undefined,undefined,{examplePhoto:true}),stops=['A','B'].map((label,i)=>({label,latitude:9+i,longitude:38+i}));
 f.setSelected({...f.item,accountIsDemo:true,geometry:'ROUTE',currentRouteId:'current-id',currentPoints:stops,plannedLegs:[{routeId:'later',points:stops,reserved:20}]});f.render();
 const find=type=>nodes(f.tree).find(({node})=>node.type===type)?.node;
 const press=label=>{nodes(f.tree).find(({node})=>node.type==='Pressable'&&label.test(node.props.accessibilityLabel||'')).node.props.onPress();f.render();};
 press(/^Vehicle and driver$/);assert.equal(find('CapacityTruckDetails').props.privatePhoto,null);
 press(/^Close map signal details$/);assert.equal(find('ExampleCargoPhoto'),undefined);
 press(/^Current route/);assert.ok(find('ExampleCargoPhoto'));assert.equal(find('BusinessCargoSpacePhoto'),undefined);
 press(/^Close map signal details$/);press(/^Planned routes$/);assert.equal(find('ExampleCargoPhoto'),undefined);assert.equal(find('BusinessCargoSpacePhoto'),undefined);
});

test('observed GPS and phone sources have matching artwork and detail; a route midpoint has no device',()=>{
 for(const [source,example,icon,label] of [['GPS',null,'gps','GPS device'],['MOBILE',null,'phone','Driver’s phone'],['EXAMPLE','MOBILE','phone','Simulated driver phone'],['EXAMPLE',null,null,''],[null,null,null,'']]){
  const f=fixture();const item={...f.item,locationSource:source,exampleLocationSource:example,latitude:source?9:null,longitude:source?38:null,geometry:'ROUTE',currentPoints:[{label:'A',latitude:9,longitude:38},{label:'B',latitude:10,longitude:39}]};
  f.setItems([item]);f.setSelected(item);f.render();const all=()=>nodes(f.tree).map(({node})=>node);
  const button=all().find(n=>n.props?.accessibilityRole==='button'&&n.props.accessibilityLabel?.includes('Test truck'));
  assert.ok(button);assert.equal(nodes(button).map(({node})=>node).find(n=>n.type==='AppIcon'&&['gps','phone','pin'].includes(n.props.name))?.props.name,icon||undefined);
  if(label)assert.ok(button.props.accessibilityLabel.includes(label));else assert.doesNotMatch(button.props.accessibilityLabel,/GPS|phone/i);
  all().find(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Vehicle and driver').props.onPress();f.render();
  const location=all().find(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Approximate location');
  if(!source){assert.equal(location,undefined);continue;}
  location.props.onPress();f.render();if(label)assert.ok(all().some(n=>n.text?.includes(label)));else assert.ok(!all().some(n=>n.text?.some(t=>/GPS device|driver phone|Driver’s phone/.test(t))));
 }
});
