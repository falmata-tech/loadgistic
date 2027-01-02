import {capacityMapColors} from '../src/lib/capacity-status-presentation.js';
import * as placeLabels from '../src/lib/place-labels.js';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';import * as source from '../src/lib/location-source.js';import * as trackingMap from '../src/lib/tracking-map.js';
function load(file,imports){const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,exports={};new Function('require','exports',code)(name=>{assert.ok(name in imports,'Unexpected import '+name);return imports[name];},exports);return exports;}
const styles={badge:'source-badge'},markerStyles={marker:'marker',frame:'circle',image:'art'};
const element=(type,props)=>({type,props});
const jsx={'react/jsx-runtime':{jsx:element,jsxs:element,Fragment:'fragment'}};
const localization={Text:'Text',useTranslation:()=>({t:(message,values={})=>message.replace(/\{(\w+)\}/g,(_,name)=>values[name])})};
const vehicleConfigurationImage=()=>'/vehicle-configurations/mini-box-truck.jpg';
const sharedImports={...jsx,'@/components/display-date':{DisplayDate:'DisplayDate'},'@/components/localization':localization,'@/lib/vehicle-configurations':{vehicleConfigurationImage},'@/lib/location-source.js':source};
const {trackingMarkerContent,default:TrackingLocationMapLeaflet}=load('src/components/tracking-location-map-leaflet.tsx',{
 ...sharedImports,react:{},leaflet:{},'react-leaflet':{Circle:'Circle',Tooltip:'Tooltip'},'./map-marker-callout-leaflet':{MapPointMarker:'MapPointMarker',MapCalloutMarker:'MapCalloutMarker'},'@/components/base-map-tiles':{},'./map-zoom-controls':{MapZoomControls:'MapZoomControls'},
 '@/lib/capacity-status-presentation':{capacityMapColors},'./location-source-badge.module.css':{__esModule:true,default:styles},'./tracking-location-map.module.css':{__esModule:true,default:markerStyles}
});
const {TrackingLocationMap}=load('src/components/tracking-location-map.tsx',{
 ...sharedImports,react:{useState:value=>[value,()=>{}],useEffect(){},useId:()=>':route'},'next/dynamic':()=> 'TrackingLocationMapLeaflet',
 'lucide-react':{},'./loading-state':{},'./tracking-detail-dialog':{},'./tracking-progress-panel':{},'./truck-authority':{},'./profile-origin-navigation':{},'@/lib/place-labels.js':placeLabels
});
const {trackingMapData}=load('src/components/tracking-map-data.ts',{'@/lib/tracking-map.js':trackingMap});
const nodes=value=>Array.isArray(value)?value.flatMap(nodes):value&&typeof value==='object'?[value,...nodes(value.props?.children)]:[];
const storedFix={location_lat:9,location_lng:38,location_precision_km:10,updated_at:'2026-10-18T12:00:00Z',location_source:'DEVICE_OBSCURED'};
function renderLocation(area,{canView=true,truck=null,route=true}={}){
 const shipment=trackingMapData({
  tracking_mode:'LOCATION_AND_STATUS',operational_status:'IN_TRANSIT',can_view_location:canView,current_location:{...storedFix,location_area:area},
  route:route?[{placeRef:'origin',label:'Origin',coordinate:[38,9]},{placeRef:'destination',label:'Delivery',coordinate:[39,8]}]:[]
 });
 return nodes(TrackingLocationMap({shipment:{...shipment,truck}}));
}

test('tracking uses distinct numbered stops without permanent overlapping place labels',()=>{
 const route=['First','Intermediate','Last'].map((label,index)=>({placeRef:String(index),coordinate:[38,9],label}));
 const map=nodes(TrackingLocationMapLeaflet({route,location:null,truck:null}));
 const stops=map.filter(item=>item.type==='MapCalloutMarker');
 assert.equal(stops.length,3);
 assert.deepEqual(stops.map(stop=>stop.props.spread),[[-3,0],[0,1],[3,0]]);
 for(const [index,stop] of stops.entries()){
  assert.equal(stop.props.label,(index+1)+'. '+route[index].label);
  assert.ok(stop.props.html.includes('>'+String(index+1)+'</span>'));
  assert.equal(stop.props.html.includes(route[index].label),false);
  assert.equal(Boolean(nodes(stop).find(item=>item.type==='Tooltip').props.permanent),false);
 }
});

test('same-city shipments retain ordered roles, one city pin and no misleading line',()=>{
 const city={placeRef:'A',label:'Addis Ababa, Ethiopia',coordinate:[38.7,9]};
 const other={placeRef:'B',label:'Adama, Ethiopia',coordinate:[39.2,8.5]};
 for(const route of [[city,city],[city,city,city],[city,other,city]]){
  const local=route[1]===city;
  const tree=nodes(TrackingLocationMap({shipment:{route,location:null,truck:null}}));
  assert.equal(tree.filter(node=>node.type==='li').length,route.length);
  assert.equal(tree.filter(node=>node.type==='strong'&&node.props.title===city.label).length,local?1:2);
  const map=nodes(TrackingLocationMapLeaflet({route,location:null,truck:null}));
  const stops=map.filter(node=>node.type==='MapCalloutMarker');
  assert.equal(stops.length,local?1:2);
  assert.deepEqual(stops[0].props.position,[9,38.7]);
  assert.equal(stops[0].props.label,route.flatMap((stop,i)=>stop===city?[i+1]:[]).join(' · ')+'. '+city.label);
  const lines=map.filter(node=>node.props.className==='tracking-planned-route');
  assert.equal(lines.length,local?0:1);
  if(!local)assert.deepEqual(lines[0].props.positions,[[9,38.7],[8.5,39.2]]);
 }
});

test('Tracking names the authorized area and explains the exact published circle radius in caption and tooltips',()=>{
 for(const truck of [null,{configuration:'Box Truck'}]){
  const tree=renderLocation(' Around   Adama, Ethiopia ',{truck});
  const caption=tree.find(item=>item.props.className==='tracking-reported-area');
  const radiusText='Within 10 km of the map pin';
  const locationTitle='Around Adama, Ethiopia';
  assert.equal(caption.props['data-location-radius-km'],10);
  assert.equal(nodes(caption).find(item=>item.type==='strong').props.children,locationTitle);
  assert.equal(nodes(caption).find(item=>item.type==='small').props.children[0],radiusText);
  assert.ok(nodes(caption).some(item=>item.props.message==='Driver’s phone'));
  assert.ok(nodes(caption).some(item=>item.type==='DisplayDate'&&item.props.value===storedFix.updated_at));
  const mapProps=tree.find(item=>item.type==='TrackingLocationMapLeaflet').props;
  const map=nodes(TrackingLocationMapLeaflet(mapProps));
  const circle=map.find(item=>item.type==='Circle');
  assert.deepEqual(circle.props.center,[9,38]);
  assert.equal(circle.props.radius,10000);
  const marker=map.find(item=>item.props.className?.startsWith(truck?'tracking-truck-marker':'tracking-reported-center'));
  assert.ok(marker.props.label.includes(`${locationTitle} · ${radiusText}`));
  for(const overlay of [marker,circle]){
   const tooltip=nodes(overlay).find(item=>item.type==='Tooltip');
   assert.ok(nodes(tooltip).some(item=>item.type==='strong'&&item.props.children===locationTitle));
   assert.ok(nodes(tooltip).some(item=>Array.isArray(item.props.children)&&item.props.children.includes(radiusText)));
  }
 }
});

test('Tracking uses one generic label for unnamed areas and keeps location out of a denied map',()=>{
 for(const area of ['',null,'Approximate location','Around current device area']){
  const tree=renderLocation(area);
  const caption=tree.find(item=>item.props.className==='tracking-reported-area');
  assert.equal(nodes(caption).find(item=>item.type==='strong').props.children,'Reported approximate area');
 }
 const withoutRoute=renderLocation('Adama, Ethiopia',{route:false});
 assert.equal(withoutRoute.find(item=>item.type==='small').props.children[0],'Within 10 km');
 const denied=renderLocation('Adama, Ethiopia',{canView:false});
 assert.equal(denied.find(item=>item.type==='TrackingLocationMapLeaflet').props.location,null);
 assert.ok(!denied.some(item=>item.props.className==='tracking-reported-area'));
 assert.ok(!JSON.stringify(denied).includes('Adama, Ethiopia'));
});

test('Tracking marker uses a circle and source badge only for real recognized provenance',()=>{
 for(const kind of ['GPS','MOBILE']){const html=trackingMarkerContent('Box Truck',kind);assert.match(html,/class="circle"/);assert.match(html,/class="source-badge"/);assert.ok(html.includes(source.locationSourceSvg(kind)));assert.ok(html.includes(source.locationSourceLabel(kind)));}
 for(const kind of [null,undefined,'MANUAL','MANUAL_ADMIN','GPS_PENDING','<svg onload=alert(1)>']){const html=trackingMarkerContent('Box Truck',kind);assert.equal(html.includes('source-badge'),false);assert.equal(html.includes('onload'),false);}
 assert.equal(trackingMarkerContent('Box Truck','GPS',()=>'<script>"&').includes('<script>'),false);
});
test('Tracking map projection preserves only allowlisted source on an authorized obscured fix',()=>{
 const fix={location_area:'Area',location_lat:9,location_lng:38,location_precision_km:10,updated_at:'2026-10-18T12:00:00Z',imei:'PRIVATE_IMEI',speed:22,device_id:'PRIVATE_DEVICE',raw_latitude:9.123456};
 const base={tracking_mode:'LOCATION_AND_STATUS',operational_status:'IN_TRANSIT',current_location:fix};
 for(const [raw,kind]of [['TELEMATICS','GPS'],['DEVICE_OBSCURED','MOBILE']]){const data=trackingMapData({...base,current_location:{...fix,location_source:raw}});assert.equal(data.location.source,kind);assert.equal(JSON.stringify(data).includes('PRIVATE_'),false);assert.equal('raw_latitude'in data.location,false);}
 for(const location_source of ['MANUAL','MANUAL_ADMIN','UNKNOWN'])assert.equal(trackingMapData({...base,current_location:{...fix,location_source}}).location,null);
 assert.equal('source'in trackingMapData(base).location,false);
 assert.equal(trackingMapData({...base,can_view_location:false}).location,null);assert.equal(trackingMapData({...base,can_view_location:false}).trackingMode,'STATUS_ONLY');
 assert.equal(trackingMapData({...base,current_location:{...fix,location_source:'TELEMATICS',is_demo:true}}).location.demo,true);
 for(const is_demo of [false,'true',1,null])assert.equal('demo'in trackingMapData({...base,current_location:{...fix,is_demo}}).location,false);
 assert.equal(trackingMapData({...base,current_location:null}).location,null);
 for(const operational_status of ['COMPLETED','CANCELLED'])assert.equal(trackingMapData({...base,operational_status}).location,null);
});

test('Example location copy is present in both supported translations without translating record data',()=>{const {gpsMessages}=load('src/lib/i18n/gps-messages.ts',{});for(const locale of ['am','om'])assert.ok(gpsMessages[locale]['Example location']&&gpsMessages[locale]['Example location']!=='Example location');});
