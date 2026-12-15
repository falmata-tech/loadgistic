import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {capacityMapColors} from '../src/lib/capacity-status-presentation.js';

const element=(type,props)=>({type,props});
const nodes=value=>Array.isArray(value)?value.flatMap(nodes):value&&typeof value==='object'?[value,...nodes(value.props?.children)]:[];
function load(file,ports){
 const source=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,exports={};
 new Function('require','exports',source)(name=>{assert.ok(name in ports,'Unexpected import '+name);return ports[name];},exports);return exports;
}
const shared={
 'react/jsx-runtime':{jsx:element,jsxs:element,Fragment:'Fragment'},
 '@/components/localization':{Text:'Text',Localized:'Localized',useTranslation:()=>({t:value=>value})},
 '@/lib/capacity-status-presentation':{capacityMapColors},
 './map-marker-callout-leaflet':{MapPointMarker:'MapPointMarker',MapCalloutMarker:'MapCalloutMarker'},
 '@/components/base-map-tiles':{BaseMapTiles:'BaseMapTiles'}
};

test('passive Tracking preserves camera on refreshed records and refits on geometry or actual resize',()=>{
 let dependencies,cleanup,observed,disconnects=0,invalidations=0;
 const fits=[],bounds=[];
 const map={getContainer:()=>({}),invalidateSize:()=>invalidations++,fitBounds:value=>fits.push(value)};
 const React={useEffect(callback,next){if(!dependencies||next.some((value,index)=>value!==dependencies[index])){cleanup?.();dependencies=next;cleanup=callback();}}};
 const leaflet={latLngBounds:points=>{const bound={points:[...points],extend(point){this.points.push(point);return this;},isValid:()=>true,pad(){return this;}};bounds.push(bound);return bound;},latLng:(lat,lng)=>({toBounds:meters=>({lat,lng,meters})})};
 const previous=globalThis.ResizeObserver;
 globalThis.ResizeObserver=class{constructor(callback){observed=callback;}observe(){}disconnect(){disconnects++;}};
 try{
  const {default:Map}=load('src/components/tracking-location-map-leaflet.tsx',{
   ...shared,react:React,leaflet,'react-leaflet':{MapContainer:'MapContainer',Polyline:'Polyline',Circle:'Circle',Tooltip:'Tooltip',useMap:()=>map},
   '@/components/display-date':{DisplayDate:'DisplayDate'},'@/lib/vehicle-configurations':{vehicleConfigurationImage:()=>'/vehicle.jpg'},
   '@/lib/location-source.js':{locationSourceLabel:()=>null},'./location-source-badge.module.css':{},'./tracking-location-map.module.css':{},'./map-zoom-controls':{MapZoomControls:'MapZoomControls'}
  });
  const route=[{placeRef:'a',label:'Pickup',coordinate:[38,9]},{placeRef:'b',label:'Delivery',coordinate:[39,10]}];
  const location={coordinate:[38.5,9.5],radiusKm:5,label:'Reported area',updatedAt:'2026-12-14T10:00:00Z'};
  function render(r=route,l=location){const tree=Map({route:r,location:l,locationLabel:'Area',radiusLabel:'5 km',truck:null,onTruckClick(){}});const fit=nodes(tree).find(node=>typeof node.type==='function'&&node.type.name==='FitShipment');fit.type(fit.props);}
  render();assert.equal(fits.length,1);assert.deepEqual(bounds[0].points,[[9,38],[10,39],{lat:9.5,lng:38.5,meters:10000}]);
  render(structuredClone(route),{...location,label:'Updated place name',source:'MOBILE',updatedAt:'2026-12-14T10:01:00Z'});
  assert.equal(fits.length,1,'same geometry must retain the camera chosen by the reader');assert.equal(disconnects,0);
  observed();assert.equal(fits.length,2,'a real map resize still fits its current route');
  render(route,{...location,coordinate:[38.6,9.6]});assert.equal(fits.length,3);
  render(route,{...location,radiusKm:10});assert.equal(fits.length,4);
  render([{...route[0],coordinate:[37,8]},route[1]],location);assert.equal(fits.length,5);
  render(route,null);assert.equal(fits.length,6);assert.equal(bounds.at(-1).points.length,2);
  assert.equal(invalidations,fits.length);cleanup();assert.equal(disconnects,5);
 }finally{globalThis.ResizeObserver=previous;}
});

test('coverage renders valid zero coordinates but never invents zero from missing or invalid saved facts',()=>{
 const {LeafletRouteMap}=load('src/components/route-coverage-map-leaflet.tsx',{
  ...shared,react:{useEffect(){}},leaflet:{LatLngBounds:class{}},'react-leaflet':{MapContainer:'MapContainer',Polyline:'Polyline',Circle:'Circle',Tooltip:'Tooltip',useMap(){}},
 });
 const route={id:'valid',origin:'Same name',origin_lat:0,origin_lng:0,destination:'Same name',destination_lat:10,destination_lng:20};
 for(const missing of [null,undefined,'',' ',false,[],{},NaN,Infinity,91]){
  const tree=nodes(LeafletRouteMap({routes:[{...route,origin_lat:missing}]}));
  assert.equal(tree.filter(node=>node.type==='Polyline').length,0,String(missing));
  assert.equal(tree.filter(node=>node.type==='MapPointMarker').length,0,String(missing));
 }
 const tree=nodes(LeafletRouteMap({routes:[route,{...route,id:'numeric',origin_lat:'0',origin_lng:'0'}]}));
 assert.equal(tree.filter(node=>node.type==='Polyline').length,2);
 assert.deepEqual(tree.filter(node=>node.type==='MapPointMarker').map(node=>({label:node.props.label,position:node.props.position})),[
  {label:'Same name',position:[0,0]},{label:'Same name',position:[10,20]}
 ],'same-name towns retain separate positions while repeated identical places deduplicate');
 for(const change of [{center_lat:null},{center_lng:''},{center_lat:91},{center_lng:-181},{radius_km:null},{radius_km:0},{radius_km:-1},{radius_km:Infinity}]){
  const area={center_lat:0,center_lng:0,radius_km:25,place_label:'Equator area',...change};
  assert.equal(nodes(LeafletRouteMap({routes:[],areas:[area],comparisonAreas:[area]})).filter(node=>node.type==='Circle').length,0);
 }
 const circles=nodes(LeafletRouteMap({routes:[],areas:[{center_lat:0,center_lng:0,radius_km:25,place_label:'Equator area'}]})).filter(node=>node.type==='Circle');
 assert.equal(circles.length,1);assert.equal(circles[0].props.radius,25000);assert.deepEqual(circles[0].props.center,[0,0]);
});
