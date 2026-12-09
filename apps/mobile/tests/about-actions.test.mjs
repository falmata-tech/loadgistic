import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {platformAbout} from '../../../src/lib/platform-copy.js';

// Expo Router's asChild Slot merges object styles. A callback on its child
// cannot carry this link's base paint; inspect the actual screen's link props.
function screen(){
 const state=[];let index=0;
 const hooks={useState(initial){const at=index++;if(!(at in state))state[at]=initial;return[state[at],value=>state[at]=typeof value==='function'?value(state[at]):value];}};
 const node=(type,props)=>({type,props:props||{}}),palette={blue:'#155eef',bluePressed:'#0d46bf',surface:'#ffffff',ink:'#0b1d3a',muted:'#526875',border:'#cbd5e1',borderSoft:'#e5eaf1',blueSoft:'#eaf1ff',controlBorder:'#b5c8e6'};
 const ports={react:hooks,'react/jsx-runtime':{jsx:node,jsxs:node},'expo-router':{Link:'Link'},'react-native':{Pressable:'Pressable',Text:'Text',View:'View',StyleSheet:{create:value=>value,flatten:values=>Object.assign({},...[values].flat().filter(Boolean))}},'../components/ui':{Page:'Page',Title:'Title',Copy:'Copy',ErrorText:'ErrorText',palette},'../components/app-icon':{AppIcon:'AppIcon'},'expo-linking':{openURL:async()=>{}},'../localization/provider':{useLanguage:()=>({t:value=>value})},'../../../../src/lib/platform-copy.js':{platformAbout}};
 const code=ts.transpileModule(readFileSync('src/screens/about.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,exports={};
 new Function('require','exports',code)(path=>{assert.ok(path in ports,path);return ports[path];},exports);
 const all=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(all):[value,...all(value.props?.children)];
 return{palette,render(){index=0;const tree=exports.default(),nodes=all(tree),link=nodes.find(row=>row.type==='Link'&&row.props.asChild),action=link.props.children;return{tree,nodes,link,action};}};
}

test('every About audience has a painted signup link with its correct destination and readable label',()=>{
 const app=screen();
 for(let role=0;role<platformAbout.audiences.length;role++){
  let view=app.render();view.nodes.filter(row=>row.type==='Pressable'&&row.props.accessibilityRole==='button')[role].props.onPress();view=app.render();
  assert.equal(view.link.props.href,role===0?'/signup?setup=business':'/signup');assert.equal(view.action.props.accessibilityRole,'link');
  assert.equal(typeof view.action.props.style,'object','asChild must receive flattened styles, not a callback lost by Slot');
  assert.equal(view.action.props.style.backgroundColor,app.palette.blue);assert.ok(view.action.props.style.minHeight>=44);
  const label=view.action.props.children.find(row=>row.type==='Text');assert.equal(label.props.children,platformAbout.audiences[role].action);assert.equal(label.props.style.color,app.palette.surface);assert.notEqual(label.props.style.color,view.action.props.style.backgroundColor);
 }
});

test('About signup keeps visible pressed feedback without replacing its actual Link navigation',()=>{
 const app=screen();let view=app.render();const destination=view.link.props.href;
 view.action.props.onPressIn();view=app.render();assert.equal(view.action.props.style.backgroundColor,app.palette.bluePressed);assert.equal(view.link.props.href,destination);
 view.action.props.onPressOut();view=app.render();assert.equal(view.action.props.style.backgroundColor,app.palette.blue);assert.equal(view.link.props.href,destination);
});
