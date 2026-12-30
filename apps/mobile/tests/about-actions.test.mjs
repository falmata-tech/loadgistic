import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {platformAbout} from '../../../src/lib/platform-copy.js';

// Expo Router's asChild Slot merges object styles. A callback on its child
// cannot carry this link's base paint; inspect the actual screen's link props.
function screen(account={session:null,busy:false}){
 const state=[];let index=0;
 const hooks={useState(initial){const at=index++;if(!(at in state))state[at]=initial;return[state[at],value=>state[at]=typeof value==='function'?value(state[at]):value];}};
 const node=(type,props)=>({type,props:props||{}}),palette={blue:'#155eef',bluePressed:'#0d46bf',surface:'#ffffff',ink:'#0b1d3a',muted:'#526875',border:'#cbd5e1',borderSoft:'#e5eaf1',blueSoft:'#eaf1ff',controlBorder:'#b5c8e6'};
 const ports={react:hooks,'../session/provider':{useAccount:()=>account},'react/jsx-runtime':{jsx:node,jsxs:node},'expo-router':{Link:'Link'},'react-native':{useWindowDimensions:()=>({width:320}),Image:'Image',Pressable:'Pressable',Text:'Text',View:'View',StyleSheet:{create:value=>value,flatten:values=>Object.assign({},...[values].flat().filter(Boolean))}},'../components/ui':{Page:'Page',Title:'Title',Copy:'Copy',ErrorText:'ErrorText',palette},'../components/app-icon':{AppIcon:'AppIcon'},'expo-linking':{openURL:async()=>{}},'../localization/provider':{useLanguage:()=>({t:value=>value})},'../../../../src/lib/platform-copy.js':{platformAbout},'../../assets/transport-partnerships-v2.jpg':{uri:'fixture:transport-partnerships-v2.jpg'}};
 const code=ts.transpileModule(readFileSync('src/screens/about.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,exports={};
 new Function('require','exports',code)(path=>{assert.ok(path in ports,path);return ports[path];},exports);
 const all=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(all):[value,...all(value.props?.children)];
 return{palette,render(){index=0;const tree=exports.default(),nodes=all(tree),links=nodes.filter(row=>row.type==='Link'&&row.props.asChild),link=links[0];return{tree,nodes,links,link,action:link?.props.children};}};
}

test('About explains both audiences without disclosures and links directly to each signup',()=>{
 const app=screen(),view=app.render();
 assert.equal(view.links.length,2);
 assert.equal(view.nodes.some(row=>row.props.accessibilityState?.expanded!==undefined),false);
 for(const [index,section] of platformAbout.sections.entries()){
  assert.ok(view.nodes.some(node=>node.type==='Text'&&node.props.children===section.label));
  assert.ok(view.nodes.some(node=>node.type==='Text'&&node.props.children===section.summary));
  const link=view.links[index],action=link.props.children;
  assert.equal(link.props.href,section.id==='logistics'?'/signup?setup=business':'/signup');
  assert.equal(action.props.accessibilityRole,'link');
  assert.equal(typeof action.props.style,'object','asChild needs flattened styles');
  assert.equal(action.props.style.backgroundColor,app.palette.blue);
  assert.ok(action.props.style.minHeight>=44);
  const label=action.props.children.find(row=>row.type==='Text');
  assert.equal(label.props.children,section.action);
  assert.equal(label.props.style.color,app.palette.surface);
  assert.notEqual(label.props.style.color,action.props.style.backgroundColor);
 }
});

test('About keeps company and legal links but hides signup actions during session restore and signed-in use',()=>{
 for(const account of [{session:null,busy:true},{session:{user:{id:'member'}},busy:false}]){
  const view=screen(account).render();
  assert.equal(view.links.length,0);
  assert.deepEqual(view.nodes.filter(node=>node.type==='Link').map(node=>node.props.href),['/privacy','/delete-account']);
  assert.ok(view.nodes.some(node=>node.props.accessibilityLabel==='MarketVision Technology'));
  assert.ok(view.nodes.some(node=>node.type==='Text'&&node.props.children==='Terms'));
  for(const section of platformAbout.sections)assert.ok(view.nodes.some(node=>node.props.children===section.summary));
 }
});

test('About signup keeps visible pressed feedback without replacing its actual Link navigation',()=>{
 const app=screen();let view=app.render();const destination=view.link.props.href;
 view.action.props.onPressIn();view=app.render();assert.equal(view.action.props.style.backgroundColor,app.palette.bluePressed);assert.equal(view.link.props.href,destination);
 view.action.props.onPressOut();view=app.render();assert.equal(view.action.props.style.backgroundColor,app.palette.blue);assert.equal(view.link.props.href,destination);
});

test('About loads the reviewed bundled illustration with an actual accessible label and reserved frame',()=>{
 const app=screen(),view=app.render(),images=view.nodes.filter(row=>row.type==='Image');
 assert.equal(images.length,1);const image=images[0];assert.deepEqual(image.props.source,{uri:'fixture:transport-partnerships-v2.jpg'});assert.equal(image.props.accessible,true);assert.equal(image.props.accessibilityLabel,platformAbout.visualAlt);assert.ok(image.props.accessibilityLabel.trim());assert.equal(image.props.resizeMode,'cover');const frame=view.nodes.find(row=>row.type==='View'&&[row.props.children].flat().includes(image));assert.ok(frame);assert.equal(frame.props.style.width,'100%');assert.equal(frame.props.style.aspectRatio,2.5);assert.equal(frame.props.style.overflow,'hidden');assert.equal(image.props.style.position,'absolute');assert.equal(image.props.style.inset,0);assert.equal(image.props.style.width,'100%');assert.equal(image.props.style.height,'100%');
});
