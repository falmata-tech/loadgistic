import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {capacityRouteStyle} from '../../../src/lib/capacity-route-style.js';

function route(stops,kind,routeIndex=0,compact=false){
 const source=readFileSync(new URL('../src/components/route-stops.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
 const element=(type,props)=>({type,props});
 const deps={'react/jsx-runtime':{jsx:element,jsxs:element},react:{Fragment:'Fragment',useId:()=>':r1:'},
  'react-native':{StyleSheet:{create:v=>v},View:'View',Text:'Text'},'react-native-svg':{default:'Svg',Defs:'Defs',Line:'Line',Marker:'Marker',Path:'Path'},
  '../../../../src/lib/capacity-route-style.js':{capacityRouteStyle},'../localization/provider':{useLanguage:()=>({locale:'en'})},'./ui':{palette:{ink:'#0b1d3a'}}};
 const result={};new Function('require','exports',compiled)(key=>deps[key],result);
 function walk(n){return Array.isArray(n)?n.flatMap(walk):n&&typeof n==='object'?[n,...walk(n.props.children)]:[];}
 return walk(result.RouteStops({stops,kind,routeIndex,compact}));
}
const style=node=>Object.assign({},...[node.props.style].flat(Infinity).filter(Boolean));
test('two stops and five stops retain reading order, wrapping and opposing diagonal segments in route colors',()=>{
 const cities=['First city','A very long second city and district name that wraps','Third city','Fourth city','Fifth city'];
 for(const [stops,kind,index,compact] of [[cities.slice(0,2),'current',0,false],[cities,'leg',1,false],[cities,'regular',0,false],[cities,'current',0,true]]){
  const tree=route(stops,kind,index,compact),rows=tree.filter(n=>n.props.accessibilityLabel),lines=tree.filter(n=>n.type==='Line');
  assert.deepEqual(rows.map(r=>r.props.accessibilityLabel),stops.map((city,i)=>`${i+1}. ${city}`));
  assert.deepEqual(rows.map(r=>style(r).flexDirection),stops.map((_,i)=>i%2===1?'row-reverse':'row'));
  assert.ok(rows.every(row=>style(row).minHeight===(compact?22:28)));
  assert.equal(lines.length,stops.length-1);assert.equal(tree.filter(n=>n.type==='Marker').length,lines.length*(kind==='regular'?2:1));
  lines.forEach(({props:p},i)=>{assert.equal(p.x1,i%2===0?'0%':'100%');assert.equal(p.x2,i%2===0?'100%':'0%');assert.ok(p.y2>p.y1);assert.equal(p.y2,compact?13:29);assert.equal(p.stroke,capacityRouteStyle(kind,index).color);assert.ok(p.markerEnd);assert.equal(Boolean(p.markerStart),kind==='regular');});
  const labels=tree.filter(n=>n.type==='Text'&&stops.includes(n.props.children));assert.ok(labels.every(n=>!n.props.numberOfLines&&style(n).minWidth===0));
 }
});
test('missing cities have no diagram and a single known city has no invented connector',()=>{assert.equal(route([' ',''],'leg').length,0);assert.equal(route(['Only city'],'regular').filter(n=>n.type==='Line').length,0);});
