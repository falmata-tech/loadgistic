import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {capacityRouteStyle} from '../../../src/lib/capacity-route-style.js';

function route(stops,kind,routeIndex=0,compact=false){
 const source=readFileSync(new URL('../src/components/route-stops.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
 const element=(type,props)=>({type,props});
 const deps={'react/jsx-runtime':{jsx:element,jsxs:element},
  'react-native':{StyleSheet:{create:v=>v},View:'View',Text:'Text'},
  '../../../../src/lib/capacity-route-style.js':{capacityRouteStyle},'./ui':{palette:{ink:'#0b1d3a',muted:'#43556b'}}};
 const result={};new Function('require','exports',compiled)(key=>deps[key],result);
 function walk(n){return Array.isArray(n)?n.flatMap(walk):n&&typeof n==='object'?[n,...walk(n.props.children)]:[];}
 return walk(result.RouteStops({stops,kind,routeIndex,compact}));
}
const style=node=>Object.assign({},...[node.props.style].flat(Infinity).filter(Boolean));
const labels=tree=>tree.filter(node=>node.type==='Text').map(node=>node.props.children);
test('route summaries wrap at whole stops, keep the ordered accessible label and emphasize both ends',()=>{
 const cities=['Holeta','Addis Ababa','A very long third city and district name that wraps','Adama','Mojo'];
 for(const [names,kind,index,compact] of [[cities.slice(0,2),'current',0,false],[cities,'leg',0,false],[cities,'regular',1,true],[cities,'current',0,true]]){
  const stops=names.map(name=>name+', Ethiopia'),arrow=kind==='regular'?'↔':'→';
  const tree=route(stops,kind,index,compact),groups=tree[0].props.children;
  assert.equal(tree[0].props.accessibilityLabel,stops.join(' '+arrow+' '));
  assert.equal(style(tree[0]).flexWrap,'wrap');
  assert.equal(groups.length,stops.length);
  groups.forEach((group,i)=>{
   assert.equal(style(group).maxWidth,'100%');
   const [connector,city]=group.props.children;
   if(i===0)assert.equal(connector,false);
   else{
    assert.equal(connector.props.children,arrow);
    assert.equal(style(connector).color,capacityRouteStyle(kind,index).color);
   }
   assert.equal(city.props.children,names[i]);
   assert.equal(city.props.numberOfLines,undefined);
   assert.equal(style(city).flexShrink,1);
   assert.equal(style(city).fontWeight,i===0||i===names.length-1?'700':'500');
   assert.equal(style(city).fontSize,compact?13:14);
  });
 }
});
test('cross-border, incomplete and repeated place names remain unambiguous',()=>{
 for(const pair of [['Adama, Ethiopia','Djibouti, Djibouti'],['Adama, Ethiopia','Mojo'],['Adama, Ethiopia','Mojo, Ethiopia Road']]){
  assert.deepEqual(labels(route(pair,'current')),[pair[0],'→',pair[1]]);
 }
 assert.deepEqual(labels(route(['A','B','A'],'regular')),['A','↔','B','↔','A']);
});
test('empty and single stops have no extra connector or country abbreviation',()=>{
 assert.equal(route([' ',''],'leg').length,0);
 assert.deepEqual(labels(route([' ','Holeta, Ethiopia'],'regular')),['Holeta, Ethiopia']);
});
