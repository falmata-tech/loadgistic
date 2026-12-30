import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import {capacityRouteStyle} from '../src/lib/capacity-route-style.js';
import {loadEffectiveWebCatalogs} from '../scripts/lib/effective-i18n-catalogs.mjs';
import {translateMessage} from '../src/lib/i18n/core.js';
const require=createRequire(import.meta.url);
function component(file,t){
 const source=readFileSync(new URL(file,import.meta.url),'utf8');
 const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}});
 const module={exports:{}};
 vm.runInNewContext(outputText,{module,exports:module.exports,require(name){
  if(name==='react'||name==='react/jsx-runtime')return require(name);
  if(name.endsWith('capacity-route-style.js'))return {capacityRouteStyle};
  if(name==='./localization')return {Text:({message})=>t(message)};
  if(name==='../localization/provider')return {useLanguage:()=>({t})};
  if(name==='react-native')return {StyleSheet:{create:value=>value},Text:'Text',View:'View'};
  if(name==='react-native-svg')return {__esModule:true,default:'Svg',Path:'Path'};
  if(name==='./ui')return {palette:{ink:'#0b1d3a'}};
  throw new Error('Unexpected renderer dependency: '+name);
 }});
 return module.exports.CapacityRouteKey;
}
function text(tree){
 if(tree==null||typeof tree==='boolean')return '';
 if(typeof tree==='string'||typeof tree==='number')return String(tree);
 if(Array.isArray(tree))return tree.map(text).join('');
 return typeof tree.type==='function'?text(tree.type(tree.props)):text(tree.props?.children);
}
function find(tree,type){
 if(!tree||typeof tree!=='object')return null;
 if(Array.isArray(tree))return tree.map(child=>find(child,type)).find(Boolean);
 return tree.type===type?tree:find(tree.props?.children,type);
}

test('web and native legends name signals without ordinals and match map paint',async()=>{
 const catalogs=await loadEffectiveWebCatalogs();
 for(const locale of ['en','am','om','so']){
  const t=(key,values)=>translateMessage(catalogs[locale]||{},key,values);
  const web=component('../src/components/capacity-route-key.tsx',t);
  const native=component('../apps/mobile/src/components/capacity-route-key.tsx',t);
  for(const props of [{kind:'current'},{kind:'regular'},{kind:'leg'},{kind:'leg',index:0},{kind:'leg',index:1}]){
   const style=capacityRouteStyle(props.kind,props.index??0);
   const expected=t(style.label);
   assert.equal(text(web(props)),expected,`${locale}: web ${JSON.stringify(props)}`);
   assert.equal(text(native(props)),expected,`${locale}: native ${JSON.stringify(props)}`);
   const webPath=find(web(props),'path'),nativePath=find(native(props),'Path');
   assert.equal(webPath.props.stroke,style.color);
   assert.equal(nativePath.props.stroke,style.color);
   const keyWidth=props.kind==='regular'?3.5:3;
   assert.equal(nativePath.props.strokeWidth,keyWidth);
   assert.equal(webPath.props.strokeWidth,keyWidth);
   assert.deepEqual(nativePath.props.strokeDasharray||[],style.dash.map(value=>value*keyWidth));
   assert.equal(webPath.props.strokeDasharray,style.dash.map(value=>value*keyWidth).join(' ')||undefined);
  }
 }
});
