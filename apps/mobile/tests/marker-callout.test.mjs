import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {markerCallout} from '../../../src/lib/map-marker-callout.js';

function fixture(props={},viewState={}){
 const source=readFileSync(new URL('../src/components/marker-callout.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 let state=null,cleanup,releaseProjection,projects=0;
 const jsx=(type,props)=>({type,props});
 const viewport={mapRef:{current:{project:async()=>{projects++;return [160,30];}}},size:[320,400],camera:'1',focused:true,...viewState};
 const react={createContext:()=>({Provider:'Provider'}),useContext:()=>viewport,useState:initial=>[state??initial,value=>{state=typeof value==='function'?value(state):value;}],
  useEffect:fn=>{cleanup=fn();}};
 const imports={'react/jsx-runtime':{jsx,jsxs:jsx},react,'react-native':{View:'View'},'react-native-svg':{__esModule:true,default:'Svg',Polygon:'Polygon'},'./map-platform':{Marker:'Marker'},'../../../../src/lib/map-marker-callout.js':{markerCallout}};
 const exports={};new Function('require','exports',compiled)(key=>imports[key],exports);
 const options={id:'report',lngLat:[16,3],size:[54,54],children:jsx('truck',{}),onPress:()=>{},...props};
 return {options,render:()=>exports.MarkerCallout(options),projects:()=>projects,state:()=>state,cleanup:()=>cleanup?.(),
  defer:()=>{viewport.mapRef.current.project=()=>new Promise(resolve=>{releaseProjection=resolve;});},resolve:()=>releaseProjection([160,30])};
}
const settled=()=>new Promise(resolve=>setImmediate(resolve));
function inspect(marker){
 const box=marker.props.children,[container,art]=box.props.children,svg=container.props.children;
 assert.equal(container.type,'View');assert.equal(container.props.style.pointerEvents,'none');assert.equal(container.props['aria-hidden'],true);
 assert.equal(svg.type,'Svg');assert.equal(svg.props.testID,undefined);assert.equal(svg.props.accessible,undefined);assert.equal(svg.props.children.type,'Polygon');
 const points=svg.props.children.props.points.split(' ').map(p=>p.split(',').map(Number));assert.equal(points.length,3);
 return {box:box.props.style,art:art.props.style,points,color:svg.props.children.props.fill};
}

test('a single status-coloured triangle touches the native truck rim while the geographic anchor stays exact',async()=>{
 const f=fixture({color:'#118040'});f.render();await settled();const marker=f.render(),{box,art,points,color}=inspect(marker);
 assert.equal(marker.type,'Marker');assert.equal(marker.props.onPress,f.options.onPress);assert.deepEqual(marker.props.lngLat,[16,3]);
 const actual=points.map(([x,y])=>[x-art.left,y-art.top]),{tip,offset}=markerCallout({size:[54,54],point:[160,30],viewport:[320,400]});
 assert.deepEqual(actual,[tip.wingA,tip.end,tip.wingB]);assert.equal(color,'#118040');
 assert.ok(tip.end[1]<0&&tip.end[1]>=-12,'top-edge artwork moves below its point and the tip points upwards');
 assert.ok(actual[0][1]>=0&&actual[2][1]>=0,'both ends of the triangle base are attached to the face');
 assert.ok(box.height<=66&&box.width<=66,'hit area includes only the paint near the rim');
 assert.deepEqual([marker.props.offset[0]+art.left+27-box.width/2,marker.props.offset[1]+art.top+27-box.height/2],offset);
});

test('an explicitly arranged distant badge keeps the same short rim tip and performs no native coordinate reads',()=>{
 const f=fixture({size:[60,60],faceSize:[50,50],offset:[125,-112]});const marker=f.render(),{box,art,points}=inspect(marker);
 const actual=points.map(([x,y])=>[x-art.left,y-art.top]),{tip}=markerCallout({size:[60,60],faceSize:[50,50],offset:[125,-112]});
 assert.deepEqual(actual,[tip.wingA,tip.end,tip.wingB]);assert.deepEqual(marker.props.lngLat,[16,3]);assert.equal(f.projects(),0);
 assert.ok(box.width<=72&&box.height<=72);assert.ok(Math.hypot(tip.end[0]-30,tip.end[1]-30)<40);
});

test('unmounting during native projection cannot publish stale marker state',async()=>{
 const f=fixture();f.defer();f.render();f.cleanup();f.resolve();await settled();assert.equal(f.state(),null);
});

test('covered screens and maps awaiting their first camera frame do not invoke native projection',()=>{
 for(const state of [{focused:false},{camera:''}]){
  const f=fixture({},state);f.render();assert.equal(f.projects(),0);
 }
});

test('short vehicle maps protect the selected face from search, back and attribution without moving its coordinate',async()=>{
 const insets={top:55,bottom:36,left:60,right:6};
 for(const [x,y] of [[152,56],[130,115],[18,74],[291,79]]){
  const f=fixture({size:[56,56],insets},{size:[306,153],mapRef:{current:{project:async()=>[x,y]}}});
  f.render();await settled();
  const marker=f.render(),{box,art}=inspect(marker);
  const left=x+marker.props.offset[0]-box.width/2+art.left;
  const top=y+marker.props.offset[1]-box.height/2+art.top;
  assert.ok(top>=insets.top&&top+art.height<=153-insets.bottom);
  assert.ok(left>=insets.left&&left+art.width<=306-insets.right);
  assert.deepEqual(marker.props.lngLat,[16,3]);
 }
});

test('paired cluster faces below the toolbar stay separate at a shared location',async()=>{
 const centers=[];
 for(const direction of [-1,1]){
  const f=fixture({size:[58,58],spread:[direction*48,0],insets:{top:64,bottom:32,left:0,right:0}});
  f.render();await settled();const marker=f.render(),{box,art}=inspect(marker);
  const left=160+marker.props.offset[0]-box.width/2+art.left;
  const top=30+marker.props.offset[1]-box.height/2+art.top;
  assert.ok(top>=64);
  centers.push(left+art.width/2);assert.deepEqual(marker.props.lngLat,[16,3]);
 }
 assert.ok(centers[1]-centers[0]>=58);
});

test('a selected vehicle projects only its own position and keeps it anchored',async()=>{
 const positions=[];
 const project=async position=>{positions.push(position);return [160,180];};
 const f=fixture({size:[78,78],insets:{top:60,bottom:30,left:8,right:8}},{mapRef:{current:{project}}});
 f.render();await settled();
 assert.deepEqual(positions,[[16,3]]);
 assert.deepEqual(f.render().props.lngLat,[16,3]);
});

test('separated markers keep only their face tappable and preserve the true coordinate',()=>{
 const f=fixture({separated:true,offset:[68,-27]});
 const marker=f.render(),box=marker.props.children;
 assert.equal(f.projects(),0);
 assert.deepEqual(marker.props.offset,[68,-27]);
 assert.equal(marker.props.lngLat,f.options.lngLat);
 assert.equal(marker.props.onPress,f.options.onPress);
 assert.deepEqual(box.props.style,{width:54,height:54});
 assert.equal(box.props.children.filter(Boolean).length,1);
});

test('expanded pins use one non-interactive anchor per location and retain a line for each vehicle',()=>{
 const source=readFileSync(new URL('../src/components/map-cluster-legs.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const jsx=(type,props)=>({type,props});
 const imports={'react/jsx-runtime':{jsx,jsxs:jsx},'react-native':{View:'View',StyleSheet:{create:styles=>styles,absoluteFill:{}}},
  'react-native-svg':{__esModule:true,default:'Svg',Line:'Line',Circle:'Circle'},'lucide-react-native':{List:'List'},'./ui':{palette:{}}};
 const exports={};new Function('require','exports',compiled)(key=>imports[key],exports);
 const legs=[[0,56],[56,0],[0,-56]].map((offset,i)=>({anchor:i===2?[101,100]:[100,100],radius:27,offset}));
 const layer=exports.MapClusterLegs({legs});
 assert.equal(layer.props.pointerEvents,'none');
 assert.equal(layer.props['aria-hidden'],true);
 const [lines,dots]=layer.props.children.props.children;
 assert.equal(lines.length,3);
 assert.deepEqual(lines.map(({props})=>[props.x2,props.y2]),[[100,129],[129,100],[101,71]]);
 assert.deepEqual(dots.map(({props})=>[props.cx,props.cy]),[[100,100],[101,100]]);
});
