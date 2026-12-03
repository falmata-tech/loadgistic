import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {markerCallout} from '../../../src/lib/map-marker-callout.js';

function fixture(){
 const source=readFileSync(new URL('../src/components/marker-callout.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 let state=null,effectCleanups=[],viewport=null;
 const jsx=(type,props)=>({type,props});
 const react={createContext:()=>({Provider:'Provider'}),useContext:()=>viewport,useCallback:fn=>fn,useMemo:fn=>fn(),useState:(initial)=>[state??initial,value=>{state=typeof value==='function'?value(state):value;}],
  useEffect:fn=>effectCleanups.push(fn()),useSyncExternalStore:(_subscribe,get)=>get()};
 const imports={'react/jsx-runtime':{jsx,jsxs:jsx},react,'react-native':{View:'View'},'./map-platform':{Marker:'Marker',GeoJSONSource:'GeoJSONSource',Layer:'Layer'},'../../../../src/lib/map-marker-callout.js':{markerCallout}};
 const exports={};new Function('require','exports',compiled)(key=>imports[key],exports);
 const lines=new Map(),removed=[];
 let screen=[160,30],releaseProjection;
 const map={project:async()=>screen,unproject:async p=>p.map(v=>v/10)};
 viewport={mapRef:{current:map},size:[320,400],camera:'1',leaders:{set:(id,feature)=>lines.set(id,feature),remove:id=>{lines.delete(id);removed.push(id);}}};
 const props={id:'actual-observation',lngLat:[16,3],size:[54,54],children:jsx('truck',{}),onPress:()=>{}};
 return {props,lines,removed,render:()=>exports.MarkerCallout(props),screen:p=>{screen=p;},defer:()=>{map.project=()=>new Promise(resolve=>{releaseProjection=resolve;});},resolve:()=>releaseProjection(screen),cleanup:()=>{for(const fn of effectCleanups.splice(0))fn?.();}};
}
const settled=()=>new Promise(resolve=>setImmediate(resolve));

test('artwork stays reachable near the top edge and the decorative arrow ends on the true report outside the hit rectangle',async()=>{
 const f=fixture();const initial=f.render();
 assert.equal(initial.type,'Marker');assert.equal(initial.props.onPress,f.props.onPress);assert.deepEqual(initial.props.lngLat,[16,3]);
 await settled();const artwork=f.render();assert.deepEqual(artwork.props.offset,[0,50]);assert.equal(artwork.props.children.props.style.height,54);
 const feature=f.lines.get(f.props.id);assert.equal(feature.geometry.type,'MultiLineString');
 const [stem,head]=feature.geometry.coordinates;assert.deepEqual(stem.at(-1),f.props.lngLat);assert.deepEqual(head[1],f.props.lngLat);
 assert.ok(stem[0][1]>f.props.lngLat[1],'top-edge marker moves below without moving the recorded point');
 f.cleanup();await settled();assert.equal(f.lines.size,0);
});

test('unmounting while native projection is pending cannot resurrect a stale marker leader',async()=>{
 const f=fixture();f.defer();f.render();f.cleanup();f.resolve();await settled();
 assert.equal(f.lines.size,0);assert.deepEqual(f.removed,[f.props.id]);
});
