import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {workAreaGeometry} from '../src/map/local-coverage.ts';
import {trackingAreaGeometry} from '../src/location/tracking-area.ts';
import {canonicalRouteGeometry,coverageBounds,coverageGeometry} from '../src/map/coverage-preview.ts';
import {displaySignalLanes,project} from '../src/map/capacity-geometry.ts';
import {capacityMapColors,capacityStatusPresentation,capacityLocationAreaPaint,markerSpacePlate,markerSpaceText} from '../src/theme/capacity-status-presentation.ts';
import * as routeStyle from '../../../src/lib/capacity-route-style.js';
import * as locationSource from '../../../src/lib/location-source.js';
import {nearestSignalPathIndex} from '../../../src/lib/map-signal-offset.js';
const palette={ink:'#0b1d3a',surface:'#fff',borderSoft:'#d5deea'};

// Run the actual component and its effects against the existing Camera ref contract.
// The adapter is stubbed; this checks fit requests, not native rendering or map tiles.
function trackingMap(initial){
 const source=readFileSync(new URL('../src/components/tracking-map.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const slots=[];let cursor=0,effects=[],tree,props=initial,cameraReady=false,attachedRef;
 const fits=[],failures=[];
 const same=(left,right)=>left&&right&&left.length===right.length&&left.every((value,index)=>Object.is(value,right[index]));
 const memo=(factory,deps)=>{const index=cursor++;if(!slots[index]||!same(slots[index].deps,deps))slots[index]={deps,value:factory()};return slots[index].value;};
 const effect=(fn,deps)=>{const index=cursor++,previous=slots[index];if(!previous||!same(previous.deps,deps)){
  const entry={deps};slots[index]=entry;effects.push(()=>{previous?.cleanup?.();entry.cleanup=fn();});
 }};
 const react={
  useState:initial=>{const index=cursor++;if(!slots[index])slots[index]={value:initial};return[slots[index].value,value=>{slots[index].value=typeof value==='function'?value(slots[index].value):value;}];},
  useRef:initial=>{const index=cursor++;if(!slots[index])slots[index]={current:initial};return slots[index];},
  useMemo:memo,useCallback:(fn,deps)=>memo(()=>fn,deps),
  useEffect:effect,useLayoutEffect:effect
 };
 const node=(type,props,key)=>({type,props:props||{},key:key??null});
 const dependencies={
  react,'react/jsx-runtime':{jsx:node,jsxs:node},
  'react-native':{Image:'Image',Text:'Text',View:'View'},
  './vehicle-marker-image':{VehicleMarkerImage:'VehicleMarkerImage'},
  './marker-callout':{MarkerCallout:'Marker',MapCalloutViewport:'MapCalloutViewport',useCalloutViewport:()=>({value:{},onLayout(){},onRegionDidChange(){}})},
  './map-platform':{Map:'Map',Camera:'Camera',GeoJSONSource:'GeoJSONSource',Layer:'Layer',Marker:'Marker'},
  '../map/local-coverage':{workAreaGeometry},
  './map-style':{mapStyle:{}},'../location/tracking-area':{trackingAreaGeometry},
  './ui':{Copy:'Copy',ErrorText:'ErrorText',palette},'../map/coverage-preview':{canonicalRouteGeometry,coverageBounds,coverageGeometry},
  '../map/capacity-geometry':{displaySignalLanes},'../../../../src/lib/map-signal-offset.js':{nearestSignalPathIndex},
  '../localization/provider':{useLanguage:()=>({t:(message,values)=>message.replace('{percent}',values?.percent)})},'../api/http':{apiOrigin:'http://127.0.0.1'},
  '../../../../src/lib/vehicle-configurations':{vehicleConfigurationImage:()=>'/truck.svg'},
  '../../../../src/lib/capacity-route-style.js':routeStyle,'../../../../src/lib/location-source.js':locationSource,'./app-icon':{AppIcon:'AppIcon'},
  '../theme/capacity-status-presentation':{capacityStatusPresentation,capacityMapColors,capacityLocationAreaPaint,markerSpacePlate,markerSpaceText}
 };
 const exports={};new Function('require','exports','requestAnimationFrame',compiled)(name=>{assert.ok(name in dependencies,`unexpected dependency ${name}`);return dependencies[name];},exports,callback=>{callback();return 1;});
 const camera={fitBounds:(bounds,options)=>{
  fits.push({bounds:[...bounds],options});
  const fail=failures.shift();
  if(fail==='throw')throw new Error('Synthetic native Camera ref unavailable');
  if(typeof fail==='function')return fail();
 }};
 const assignRef=(ref,value)=>{if(typeof ref==='function')ref(value);else if(ref)ref.current=value;};
 function attach(){const ref=find(tree,item=>item.type==='Camera').props.ref;if(ref!==attachedRef){assignRef(attachedRef,null);attachedRef=ref;assignRef(ref,camera);}}
 return{
  fits,
  failNext:failure=>failures.push(failure),
  render(next=props){props=next;cursor=0;effects=[];tree=exports.TrackingMap(props);if(cameraReady)attach();for(const effect of effects)effect();return tree;},
  load(){find(tree,item=>item.type==='Map').props.onDidFinishLoadingMap?.();},
  mountCamera(){cameraReady=true;attach();},
  frame(){find(tree,item=>item.type==='Map').props.onDidFinishRenderingFrame?.();},
  refreshCameraRef(){assignRef(attachedRef,null);assignRef(attachedRef,camera);},
  ready(){// BrowserMap emits load before rendering its Camera child.
   find(tree,item=>item.type==='Map').props.onDidFinishLoadingMap?.();cameraReady=true;attach();
   find(tree,item=>item.type==='Map').props.onDidFinishRenderingFrame?.();
  }
 };
}
function find(tree,predicate){
 if(Array.isArray(tree)){for(const child of tree){const result=find(child,predicate);if(result)return result;}return null;}
 if(!tree||typeof tree!=='object')return null;if(predicate(tree))return tree;return find(tree.props?.children,predicate);
}
const route=[{placeRef:'origin',label:'Origin',coordinate:[39,8]},{placeRef:'via',label:'Passing city',coordinate:[40,9]},{placeRef:'destination',label:'Destination',coordinate:[41,10]}];

test('driver and fleet capacity previews use the same planned, preferred and area strokes',()=>{
 const coverage={kind:'ROUTE',places:route};
 const regular=[coverage,{kind:'RADIUS',places:[route[0],{...route[1],coordinate:[39,11]},route[2]]},coverage];
 const props={coverage,additionalRoutes:[{kind:'leg',places:route}],regular};
 for(const driverHome of [false,true]){
  const tree=trackingMap({...props,driverHome}).render();
  for(const [kind,ordinal,driverId,previewId] of [
   ['leg',0,'driver-signal-itinerary-0','vehicle-itinerary-line-0'],
   ['regular',0,'driver-signal-preferred-0','home-regular-line-0'],
   ['area',0,'driver-signal-preferred-1','home-regular-line-1'],
   ['regular',1,'driver-signal-preferred-2','home-regular-line-2'],
  ]){
   const paint=find(tree,node=>node.props.id===(driverHome?driverId:previewId)).props.paint;
   const style=routeStyle.capacityRouteStyle(kind,ordinal);
   assert.equal(paint['line-color'],style.color);
   assert.equal(paint['line-width'],style.width);
   assert.deepEqual(paint['line-dasharray'],style.dash);
  }
 }
});

test('saved Planned and Preferred routes fit without a reported marker, circle or source',()=>{
 const props={location:null,coverage:{kind:'ROUTE',places:route},regular:[{kind:'ROUTE',places:[...route].reverse()}],vehicleConfiguration:'Box truck',fill:true},view=trackingMap(props);
 let tree=view.render();assert.ok(find(tree,node=>node.props.id==='saved-capacity'));assert.ok(find(tree,node=>node.props.id==='home-regular-0'));assert.equal(find(tree,node=>node.props.id==='tracking-area'),null);assert.equal(find(tree,node=>node.props.id==='tracking-reported-truck'),null);assert.equal(find(tree,node=>node.props.testID==='tracking-location-source'),null);assert.equal(find(tree,node=>node.type==='Marker'),null);
 const bounds=find(tree,node=>node.type==='Camera').props.initialViewState.bounds;for(const point of route)assert.ok(point.coordinate[0]>=bounds[0]&&point.coordinate[0]<=bounds[2]&&point.coordinate[1]>=bounds[1]&&point.coordinate[1]<=bounds[3]);
 find(tree,node=>node.type==='Map').props.onDidFailLoadingMap();tree=view.render();assert.equal(find(tree,node=>node.type==='ErrorText').props.message,'Map tiles unavailable.');
});
test('driver marker and nearest route, area and outline taps call the matching signal readers',async()=>{
 const opened=[],coverage={kind:'ROUTE',places:route,partial:false};
 const preferredArea={kind:'RADIUS',places:[route[0],{...route[1],coordinate:[39,11]},{...route[2],coordinate:[37,9]}]};
 const location={longitude:39,latitude:8,radius:3,area:'Reported area',updatedAt:'2026-10-13'};
 const tree=trackingMap({location,coverage,driverHome:true,
  additionalRoutes:[{kind:'leg',places:[...route].reverse()}],regular:[{...coverage,places:[]},coverage,preferredArea],vehicleConfiguration:'Box truck',truckPressLabel:'Vehicle location',
  onTruckPress:()=>opened.push('marker'),onLocationPress:()=>opened.push('location'),onCapacityPress:()=>opened.push('capacity'),onPlannedPress:()=>opened.push('planned'),onPreferredPress:index=>opened.push(index)}).render();
 const source=find(tree,node=>node.props.id==='driver-map-signals');
 assert.deepEqual(source.props.hitbox,{top:22,right:22,bottom:22,left:22});
 find(tree,node=>node.type==='Map').props.ref.current={project:async coordinate=>{const {x,y}=project(coordinate,8);return [x,y];}};
 const features=source.props.data.features;
 assert.deepEqual(features.map(feature=>feature.properties.key),['location','current','itinerary-0','preferred-1','preferred-2']);
 assert.deepEqual(features[0].geometry.coordinates,trackingAreaGeometry(location).geometry.coordinates[0]);
 assert.notDeepEqual(features[1].geometry.coordinates,features[2].geometry.coordinates,'current and reversed planned trips paint separate lanes');
 assert.notDeepEqual(features[2].geometry.coordinates,features[3].geometry.coordinates,'preferred and planned trips paint separate lanes');
 let stopped=0;
 find(tree,node=>node.props.id==='tracking-reported-truck').props.onPress();
 for(const {geometry} of features){
  const [first,next]=geometry.coordinates.map(point=>project(point,8));
  const point=[(first.x+next.x)/2,(first.y+next.y)/2];
  source.props.onPress({nativeEvent:{point,features:[features.at(-1)]},stopPropagation(){stopped++;}});
  await new Promise(resolve=>setImmediate(resolve));
 }
 assert.deepEqual(opened,['marker','location','capacity','planned',1,2]);assert.equal(stopped,5);
 assert.deepEqual(route.map(point=>point.coordinate),[[39,8],[40,9],[41,10]],'display and tap resolution leave saved stops unchanged');
});

const area=(longitude,latitude=8)=>({longitude,latitude,radius:3,area:'Reported area',updatedAt:'2026-10-13T00:00:00Z'});
test('driver signal focus leaves one authorized layer and restores the full context on close',()=>{
 const coverage={kind:'ROUTE',places:route,partial:false};
 const props={driverHome:true,location:area(39),coverage,regular:[coverage,{...coverage,places:[...route].reverse()}],additionalRoutes:[{kind:'leg',places:route}],vehicleConfiguration:'Box truck'};
 const view=trackingMap(props);
 const layers=tree=>find(tree,node=>node.props.id==='driver-map-signals').props.data.features.map(feature=>feature.properties.key);
 const all=layers(view.render());
 view.ready();
 for(const [focus,key] of [['LOCATION','location'],['PLANNED','itinerary-0'],['CAPACITY','current'],['REGULAR','preferred-1']]){
  const tree=view.render({...props,focus,preferredIndex:1});
  assert.deepEqual(layers(tree),[key]);
  assert.equal(!!find(tree,node=>node.props.id==='tracking-reported-truck'),focus==='LOCATION');
 }
 assert.deepEqual(layers(view.render(props)),all);
 assert.equal(view.fits.length,5);
});

function contains(bounds,coordinate){assert.ok(coordinate[0]>=bounds[0]&&coordinate[0]<=bounds[2]&&coordinate[1]>=bounds[1]&&coordinate[1]<=bounds[3],`frame ${bounds} must contain ${coordinate}`);}

test('driver map centers coverage below the controls without refitting location refreshes',()=>{
 const coverage={kind:'ROUTE',places:route,partial:false};
 const props={location:area(39),coverage,driverHome:true,fill:true};
 const view=trackingMap(props),tree=view.render();
 assert.deepEqual(find(tree,node=>node.type==='Camera').props.initialViewState.padding,{top:84,right:42,bottom:36,left:42});
 view.ready();
 view.render({...props,location:area(39.04)});
 assert.equal(view.fits.length,0);
 view.render({...props,coverage:{...coverage,places:[route[0],{...route[2],coordinate:[44,11]}]}});
 assert.equal(view.fits.length,1);
 assert.deepEqual(view.fits[0].options.padding,{top:84,right:42,bottom:36,left:42});
 contains(view.fits[0].bounds,[44,11]);
});

test('driver toolbar clears route bounds and displayed truck on guest and signed-in maps only',()=>{
 const location=area(39),props={location,vehicleConfiguration:'Box truck',fill:true,coverage:{kind:'ROUTE',places:route,partial:false}};
 const passive=trackingMap(props).render();
 assert.equal(find(passive,node=>node.props.id==='tracking-reported-truck').props.insets,undefined);
 for(const [width,height] of [[306,250],[390,680]]){
  const view=trackingMap({...props,driverHome:true}),tree=view.render();
  const marker=find(tree,node=>node.props.id==='tracking-reported-truck');
  assert.deepEqual(marker.props.lngLat,[location.longitude,location.latitude]);
  assert.ok(marker.props.insets.top>64&&height-marker.props.insets.top>=marker.props.size[1]);
  find(tree,node=>typeof node.props.onLayout==='function').props.onLayout({nativeEvent:{layout:{width,height}}});
  view.ready();assert.equal(view.fits.length,1);
  const fit=view.fits[0],padding=fit.options.padding;
  assert.ok(padding.top>=marker.props.insets.top&&padding.top+padding.bottom<=height*.4);
  for(const point of route)contains(fit.bounds,point.coordinate);
 }
});

test('only current driver reports attach their capacity, source and age to the actual vehicle marker',()=>{
 let activated=0;
 const props={driverHome:true,driverFooter:96,location:{...area(39),source:'MOBILE'},vehicleConfiguration:'Cargo van',
  driverSpace:{percent:60,updated:'Capacity updated: Today'},onTruckPress:()=>activated++,truckPressLabel:'Vehicle location'};
 const view=trackingMap(props);
 const badge=tree=>find(tree,node=>node.props.testID==='driver-space-badge');
 for(const [percent,state] of [[60,'PARTIAL'],[0,'FULL'],[100,'EMPTY']]){
  const tree=view.render({...props,driverSpace:{...props.driverSpace,percent}});
  const marker=find(tree,node=>node.props.id==='tracking-reported-truck');
  assert.deepEqual(marker.props.lngLat,[39,8]);
  assert.equal(marker.props.color,capacityStatusPresentation[state].color);
  assert.equal(marker.props.insets.bottom,96);
  assert.equal(badge(marker).props.children.join(''),percent+'%');
  assert.equal(find(marker,node=>node.type==='AppIcon').props.name,'phone');
  assert.equal(find(marker,node=>node.type==='VehicleMarkerImage').props.uri,'http://127.0.0.1/truck.svg');
  const control=find(marker,node=>node.props.accessibilityRole==='button');
  assert.equal(control.props.tabIndex,0);
  assert.equal(control.props.accessibilityLabel,'Vehicle location, Driver’s phone, Available space: '+percent+'%, Capacity updated: Today');
  control.props.onAccessibilityAction({nativeEvent:{actionName:'activate'}});
 }
 assert.equal(activated,3);
 find(view.render(props),node=>node.type==='Map').props.onDidFailLoadingMap();
 assert.equal(find(view.render(),node=>node.type==='ErrorText').props.message,'Map tiles unavailable.');
 for(const change of [{driverHome:false},{truck:{configuration:'Cargo van'}},{location:null},{focus:'PLANNED'},{driverSpace:undefined},
  ...[null,undefined,'45',-1,101,17.5].map(percent=>({driverSpace:{percent}}))]){
  assert.equal(badge(view.render({...props,...change})),null);
 }
});

test('guest driver route fits above the account selector and refits if its translated height changes',()=>{
 const props={driverHome:true,driverFooter:97,coverage:{kind:'ROUTE',places:route},vehicleConfiguration:'Cargo van',fill:true};
 const view=trackingMap(props),tree=view.render();
 find(tree,node=>typeof node.props.onLayout==='function').props.onLayout({nativeEvent:{layout:{width:306,height:378}}});
 view.ready();
 const padding=view.fits[0].options.padding;
 assert.ok(padding.bottom>97&&padding.top>64);
 assert.ok(378-padding.top-padding.bottom>=128);
 view.render({...props,driverFooter:126});
 assert.equal(view.fits.length,2);
 assert.ok(view.fits[1].options.padding.bottom>126);
});

test('driver Home uses the Dispatch workflow fill and outline for the same approximate geometry',()=>{
 const location=area(39),tree=trackingMap({location,driverHome:true,fill:true}).render();
 assert.deepEqual(find(tree,node=>node.props.id==='tracking-area').props.data,trackingAreaGeometry(location));
 assert.deepEqual(find(tree,node=>node.props.id==='tracking-area-fill').props.paint,capacityLocationAreaPaint.fill);
 assert.deepEqual(find(tree,node=>node.props.id==='tracking-area-outline').props.paint,capacityLocationAreaPaint.outline);
});

test('driver map separates same-lane Capacity and corridor routes from location',()=>{
 const coverage={kind:'ROUTE',places:route,partial:false};
 const view=trackingMap({location:area(39),coverage,regular:[coverage],vehicleConfiguration:'Box truck',fill:true});
 const tree=view.render();
 assert.equal(find(tree,item=>item.props.id==='tracking-area-outline').props.paint['line-color'],capacityMapColors.location);
 assert.ok(find(find(tree,item=>item.props.id==='tracking-reported-truck'),item=>item.props.style?.borderColor===capacityMapColors.location));
 assert.equal(find(tree,item=>item.props.id==='saved-capacity-outline').props.paint['line-offset'],-6);
 assert.equal(find(tree,item=>item.props.id==='home-regular-line-0').props.paint['line-offset'],6);
 assert.equal(find(tree,item=>item.props.id==='home-regular-line-0').props.paint['line-color'],capacityMapColors.preferred);
 const reversed=view.render({location:area(39),coverage,regular:[{...coverage,places:[...route].reverse()}],vehicleConfiguration:'Box truck',fill:true});
 assert.deepEqual(find(reversed,item=>item.props.id==='saved-capacity').props.data.geometry.coordinates,find(reversed,item=>item.props.id==='home-regular-0').props.data.geometry.coordinates,'reversed corridors need the same display direction before opposite lane offsets');
 const single=view.render({location:area(39),coverage,regular:[],fill:true});
 assert.equal(find(single,item=>item.props.id==='saved-capacity-outline').props.paint['line-offset'],undefined);
});

test('the first saved approximate location fits the route and area without remounting',()=>{
 const view=trackingMap({route,location:null,fill:true});
 const initial=view.render();view.ready();
 const next=view.render({route,location:area(33),fill:true});
 assert.equal(find(next,item=>item.type==='Map').key,find(initial,item=>item.type==='Map').key);
 assert.equal(view.fits.length,1,'first saved location must update the camera');
 for(const point of route)contains(view.fits[0].bounds,point.coordinate);
 for(const point of trackingAreaGeometry(area(33)).geometry.coordinates[0])contains(view.fits[0].bounds,point);
 assert.deepEqual(view.fits[0].options.padding,{top:130,right:76,bottom:100,left:76});
});

test('driver map movement preserves its map instance and renders only actual published source badges',()=>{
 const view=trackingMap({location:{...area(39),source:'GPS'},vehicleConfiguration:'Box truck',fill:true});
 const initial=view.render();view.ready();
 const map=find(initial,item=>item.type==='Map');
 assert.equal(find(initial,item=>item.type==='AppIcon').props.name,'gps');
 const moved=view.render({location:{...area(40),source:'MOBILE'},vehicleConfiguration:'Box truck',fill:true});
 assert.equal(find(moved,item=>item.type==='Map').key,map.key);
 assert.equal(view.fits.length,0,'routine driver movement must preserve the user camera');
 assert.equal(find(moved,item=>item.type==='AppIcon').props.name,'phone');
 assert.equal(find(moved,item=>item.props.testID==='tracking-location-source').props.pointerEvents,'none');
 const manual=view.render({location:{...area(40),source:'MANUAL'},vehicleConfiguration:'Box truck',fill:true});
 assert.equal(find(manual,item=>item.type==='AppIcon'),null);
 assert.equal(find(manual,item=>item.props.id==='tracking-reported-truck'),null);
 assert.equal(find(manual,item=>item.props.id==='tracking-area'),null);
 for(const source of ['MANUAL_ADMIN','INFERRED']){const retired=view.render({location:{...area(40),source},vehicleConfiguration:'Box truck',fill:true});assert.equal(find(retired,item=>item.props.id==='tracking-reported-truck'),null);}
 const unknown=view.render({location:area(40),vehicleConfiguration:'Box truck',fill:true});
 assert.equal(find(unknown,item=>item.type==='AppIcon'),null);
 const hidden=view.render({location:null,vehicleConfiguration:'Box truck',fill:true});
 assert.equal(find(hidden,item=>item.props.id==='tracking-reported-truck'),null);
});

test('Tracking keeps the reported vehicle above overlapping route-stop markers',()=>{
 const onTruckPress=()=>{};
 const view=trackingMap({route,location:{...area(39),source:'GPS'},vehicleConfiguration:'Box truck',onTruckPress,fill:true});
 const map=find(view.render(),item=>item.type==='Map');
 function markers(node){
  if(Array.isArray(node))return node.flatMap(markers);
  if(!node||typeof node!=='object')return [];
  return node.type==='Marker'?[node.props.id]:markers(node.props?.children);
 }
 assert.deepEqual(markers(map.props.children),[
  'tracking-city-0','tracking-city-1','tracking-city-2','tracking-reported-truck'
 ],'the vehicle and its tap target must paint above a city stop');
 assert.equal(find(map,item=>item.props?.id==='tracking-reported-truck').props.onPress,onTruckPress);
 assert.equal(find(map,item=>item.props?.id==='tracking-planned-route-line').props.paint['line-color'],capacityMapColors.shipmentRoute);
 assert.deepEqual(route.map((point,index)=>{
  const city=find(map,item=>item.props?.id===`tracking-city-${index}`);
  assert.deepEqual(city.props.lngLat,point.coordinate);
  return city.props.spread;
 }),[[0,-1],[-3,0],[0,1]],'pickup, via and delivery labels prefer three separate sides of their anchors');
 const destination=find(map,item=>item.props?.id==='tracking-city-2');
 assert.equal(find(destination,item=>item.props.style?.width===8).props.style.backgroundColor,palette.ink);
});

test('a corrected route refits but equivalent routes and later moving fixes preserve the camera',()=>{
 const view=trackingMap({route,location:area(39),fill:true});
 const initial=view.render();view.ready();
 const corrected=route.map(point=>point.placeRef==='via'?{...point,coordinate:[34,7]}:point);
 const changed=view.render({route:corrected,location:area(39),fill:true});
 assert.equal(find(changed,item=>item.type==='Map').key,find(initial,item=>item.type==='Map').key);
 assert.equal(view.fits.length,1,'changed route coordinates must update the camera');
 contains(view.fits[0].bounds,[34,7]);
 view.render({route:corrected.map(point=>({...point,label:`${point.label} refreshed`,coordinate:[...point.coordinate]})),location:area(39),fill:true});
 view.render({route:corrected,location:area(32),fill:true});
 view.render({route:corrected,location:null,fill:true});
 view.render({route:corrected,location:area(31),fill:true});
 assert.equal(view.fits.length,1,'status/equivalent refreshes and subsequent locations must not reset a user camera');
});

test('updates received before Camera readiness fit the latest route and saved area once ready',()=>{
 const view=trackingMap({route,location:null,fill:true});view.render();
 view.render({route,location:area(33),fill:true});
 const corrected=route.map(point=>point.placeRef==='via'?{...point,coordinate:[35,6]}:point);
 view.render({route:corrected,location:area(32),fill:true});
 assert.equal(view.fits.length,0,'camera updates must wait for the map and Camera ref');
 view.ready();
 assert.equal(view.fits.length,1,'pending correction must survive load-before-ref ordering');
 contains(view.fits[0].bounds,[35,6]);contains(view.fits[0].bounds,[32,8]);
 view.ready();view.render({route:corrected,location:area(31),fill:true});
 assert.equal(view.fits.length,1,'repeated readiness and later fixes must not reapply a fit');
});

test('an invalid location does not consume the first valid saved-location fit',()=>{
 const view=trackingMap({route,location:{...area(33),radius:2},fill:true});view.render();view.ready();
 view.render({route,location:area(33),fill:true});
 assert.equal(view.fits.length,1);
 contains(view.fits[0].bounds,[33,8]);
});

test('a pending fit waits for a rendered map frame after load and Camera mount',()=>{
 const view=trackingMap({route,location:null,fill:true});view.render();
 view.render({route,location:area(33),fill:true});
 view.frame();view.load();
 assert.equal(view.fits.length,0);
 view.mountCamera();
 assert.equal(view.fits.length,0,'a mounted handle alone does not prove the Camera is attached to the map');
 view.frame();assert.equal(view.fits.length,1);
});

test('native Camera handle replacement does not discard map readiness',()=>{
 const view=trackingMap({route,location:null,fill:true});view.render();view.ready();
 view.refreshCameraRef();view.render({route,location:area(33),fill:true});
 assert.equal(view.fits.length,1,'a stable loaded map must survive Camera imperative-handle replacement');
});

test('a synchronous Camera failure retries once on a later frame and stays bounded',()=>{
 const view=trackingMap({route,location:null,fill:true});view.render();view.ready();
 view.failNext('throw');view.failNext('throw');
 assert.doesNotThrow(()=>view.render({route,location:area(33),fill:true}));
 assert.equal(view.fits.length,1);
 assert.doesNotThrow(()=>view.frame());assert.equal(view.fits.length,2);
 view.frame();view.frame();assert.equal(view.fits.length,2,'a failed native ref must not produce an unlimited command loop');
 const error=find(view.render(),item=>item.type==='ErrorText');
 assert.equal(error.props.message,'The map view could not update. Shipment progress remains available.');
});

test('an asynchronous Camera rejection retains a pending fit until a later frame',async()=>{
 const view=trackingMap({route,location:null,fill:true});view.render();view.ready();
 const rejected=Promise.reject(new Error('Synthetic native view resolution failure'));
 void rejected.catch(()=>{}); // Keep the pre-fix red probe isolated from Node's unhandled-rejection runner.
 view.failNext(()=>rejected);view.render({route,location:area(33),fill:true});
 await Promise.resolve();await Promise.resolve();
 assert.equal(view.fits.length,1);
 view.frame();assert.equal(view.fits.length,2,'a rejected dispatch must retain its pending frame');
});

test('an older rejected Camera command cannot replace a newer corrected-route fit',async()=>{
 const view=trackingMap({route,location:null,fill:true});view.render();view.ready();
 let reject;
 const previous=new Promise((_resolve,rejectPromise)=>{reject=rejectPromise;});void previous.catch(()=>{});
 view.failNext(()=>previous);view.render({route,location:area(33),fill:true});
 const corrected=route.map(point=>point.placeRef==='via'?{...point,coordinate:[35,6]}:point);
 view.render({route:corrected,location:area(33),fill:true});
 assert.equal(view.fits.length,2);
 reject(new Error('Synthetic stale dispatch failure'));await Promise.resolve();await Promise.resolve();
 view.frame();assert.equal(view.fits.length,2,'a stale failure must not restore older bounds');
 contains(view.fits[1].bounds,[35,6]);
});

test('guest map shows the saved area center and source without vehicle identity',()=>{
 const slot=trackingMap({location:{...area(39),source:'MOBILE'},route,truck:null,fill:true});
 const tree=slot.render(),center=find(tree,node=>node.props.id==='tracking-reported-area');
 assert.ok(center);assert.deepEqual(Array.from(center.props.lngLat),[39,8]);
 assert.equal(find(center,node=>node.type==='AppIcon').props.name,'phone');
 assert.equal(find(tree,node=>node.props.id==='tracking-reported-truck'),null);
 assert.equal(find(center,node=>node.type==='Image'),null);
 const missing=slot.render({route,truck:null,location:null,fill:true});
 assert.equal(find(missing,node=>node.props.id==='tracking-reported-area'),null);
});


test('compact shipment maps reserve positive camera space and fit their first measured viewport',()=>{
 const view=trackingMap({route,location:null,compact:true}),tree=view.render();
 const initial=find(tree,node=>node.type==='Camera').props.initialViewState.padding;
 assert.ok(initial.top+initial.bottom<220,'padding must leave room for a visible route');
 find(tree,node=>typeof node.props.onLayout==='function').props.onLayout({nativeEvent:{layout:{width:376,height:220}}});
 view.load();view.mountCamera();assert.equal(view.fits.length,0);view.frame();assert.equal(view.fits.length,1);
 const fit=view.fits[0];assert.ok(fit.options.padding.top+fit.options.padding.bottom<=88);assert.ok(fit.options.padding.left+fit.options.padding.right<=150.4);
 for(const point of route)contains(fit.bounds,point.coordinate);
 view.frame();view.render({route:route.map(point=>({...point,coordinate:[...point.coordinate]})),location:null,compact:true});assert.equal(view.fits.length,1,'equivalent refresh must not snap a panned map');
});

test('a resized non-driver map refits once with padding bounded to its actual size',()=>{
 const view=trackingMap({route,compact:true}),tree=view.render(),layout=find(tree,node=>typeof node.props.onLayout==='function').props.onLayout;
 layout({nativeEvent:{layout:{width:376,height:220}}});view.ready();assert.equal(view.fits.length,1);
 layout({nativeEvent:{layout:{width:200,height:160}}});assert.equal(view.fits.length,2);const fit=view.fits.at(-1);
 assert.ok(fit.options.padding.top+fit.options.padding.bottom<=64);assert.ok(fit.options.padding.left+fit.options.padding.right<=80);for(const point of route)contains(fit.bounds,point.coordinate);
 layout({nativeEvent:{layout:{width:200,height:160}}});view.frame();assert.equal(view.fits.length,2);
});

test('a short driver map keeps centered padding within the measured viewport',()=>{
 const view=trackingMap({location:area(39),driverHome:true,fill:true}),tree=view.render();
 find(tree,node=>typeof node.props.onLayout==='function').props.onLayout({nativeEvent:{layout:{width:240,height:120}}});view.ready();assert.equal(view.fits.length,1);
 const padding=view.fits[0].options.padding;assert.equal(padding.right,padding.left,'controls sit above the entire width of the map');assert.ok(padding.left+padding.right<=96);assert.ok(padding.top+padding.bottom<=48);
});

test('private stops in one city share a single public marker and city frame',()=>{
 const tree=trackingMap({route:[route[0],route[0]]}).render();
 const bounds=find(tree,node=>node.type==='Camera').props.initialViewState.bounds;
 assert.ok(bounds[0]<39&&bounds[2]>39&&bounds[1]<8&&bounds[3]>8&&bounds[2]-bounds[0]<0.5);
 assert.ok(find(tree,node=>node.props.id==='tracking-city-0'));
 assert.equal(find(tree,node=>node.props.id==='tracking-city-1'),null);
 assert.equal(find(tree,node=>node.props.id==='tracking-planned-route-line'),null);
});

test('a return trip retains the visible lane and one marker for each city',()=>{
 const tree=trackingMap({route:[route[0],route[1],route[0]]}).render();
 assert.ok(find(tree,node=>node.props.id==='tracking-planned-route-line'));
 assert.ok(find(tree,node=>node.props.id==='tracking-city-1'));
 assert.equal(find(tree,node=>node.props.id==='tracking-city-2'),null);
});
