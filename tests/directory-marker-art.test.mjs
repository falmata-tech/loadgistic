import * as colors from '../src/lib/capacity-status-presentation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as directory from '../src/lib/transporter-directory.ts';
import * as configurations from '../src/lib/vehicle-configurations.ts';
import {directoryMarkerDimensions} from '../src/lib/directory-callout-layout.js';

function load(file,imports){
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};new Function('require','exports',code)(name=>{assert.ok(name in imports,name);return imports[name];},exports);return exports;
}
const art=load('src/lib/directory-marker-art.ts',{'./capacity-status-presentation.js':colors,'./transporter-directory':directory,'./vehicle-configurations':configurations});
const {directoryMarkerHtml}=load('src/components/directory-marker-art.tsx',{'@/lib/directory-marker-art':art,'react/jsx-runtime':{},'./transporter-directory.module.css':{default:new Proxy({},{get:(_,k)=>k})}});
const box={company:false,truck:{configuration:'Mini Box Truck'}},cargo={company:false,truck:{configuration:'Small Cargo Van'}},fleet={company:true},driver={company:false};

test('one vehicle uses its own image; independent and in-fleet groups show only their count',()=>{
 const single=directoryMarkerHtml([box]);assert.match(single,/mini-box-truck/);assert.match(single,/driverBadge/);
 for(const vehicles of [[box,cargo],[cargo,box],[box,box]]){
  assert.deepEqual(art.directoryMarkerArt(vehicles),{vehicleCluster:true,garage:false,driver:false,vehicle:false,image:null});
  const pin=directoryMarkerHtml(vehicles,true);
  assert.match(pin,/vehicleCluster/);assert.match(pin,/<b>2<\/b><small>Vehicles<\/small>/);
  assert.doesNotMatch(pin,/<img|<svg|driverBadge|vehicle-configurations/);
 }
 const garages=directoryMarkerHtml([fleet,fleet]);
 assert.match(garages,/fleetCluster/);assert.match(garages,/<b>2<\/b><small>Fleets<\/small>/);
 const drivers=directoryMarkerHtml([driver,driver]);
 assert.match(drivers,/<b>2<\/b><small>Drivers<\/small>/);assert.doesNotMatch(drivers,/<img|driverBadge/);
 assert.match(directoryMarkerHtml([box,cargo],true),/<small>Vehicles<\/small>/);
 assert.notEqual(art.directoryClusterStyle(true).fill,art.directoryClusterStyle(false).fill);
 assert.match(directoryMarkerHtml([box,cargo],false,()=>'<script>'),/<small><svg/);
 assert.doesNotMatch(garages,/vehicleCluster|driverBadge|<img/);
});

test('selecting a provider enlarges its face and shows a close mark without changing its driver artwork',()=>{
 const base=directoryMarkerDimensions(),selected=directoryMarkerDimensions(false,true);
 assert.ok(selected.face>base.face);assert.ok(directoryMarkerDimensions(true).face<base.face);
 const html=directoryMarkerHtml([driver],false,undefined,true);
 assert.match(html,/markerClose/);assert.ok(html.includes(art.directoryDriverSvg));
 assert.doesNotMatch(html,/<img|driverBadge/);
 assert.ok(directoryMarkerHtml([box]).includes(art.directoryCabinSvg));
});

test('fleet, driver and fleet vehicle singleton rims use their counted category color',()=>{
 for(const [entry,inside] of [[fleet,false],[box,false],[box,true]]){
  const color=art.directoryClusterStyle(entry.company,inside).fill;
  assert.ok(directoryMarkerHtml([entry],inside).includes('--directory-accent:'+color));
  assert.ok(directoryMarkerHtml([entry,entry],inside).includes('--cluster-fill:'+color));
 }
});

test('a fleet garage has three vehicle fronts within the compact fleet pin',()=>{
 const garage=directoryMarkerHtml([fleet]);
 assert.match(garage,/garageFace/);
 assert.match(garage,/viewBox="0 0 48 40"/);
 const vehicleFronts=garage.match(/<g fill="#fff" stroke-linejoin="round">([\s\S]*?)<\/g>/)?.[1];
 assert.equal(vehicleFronts?.match(/<path /g)?.length,3);
 assert.doesNotMatch(garage,/<img|driverBadge/);
});
