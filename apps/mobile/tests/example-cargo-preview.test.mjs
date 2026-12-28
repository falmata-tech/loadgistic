import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

test('the sample photo opens and closes locally, and only guest requests open sign-in',()=>{
 let shown=false;const navigations=[];
 const jsx=(type,props)=>({type,props});
 const imports={'react/jsx-runtime':{jsx,jsxs:jsx},react:{useState:()=>[shown,next=>{shown=next;}]},'react-native':{View:'View',Image:'Image',StyleSheet:{create:styles=>styles}},
  'expo-router':{router:{push:href=>navigations.push(href)}},'../api/http':{apiOrigin:'http://127.0.0.1'},'./ui':{Button:'Button'},'../localization/provider':{useLanguage:()=>({t:text=>text})}};
 const source=readFileSync(new URL('../src/components/example-cargo-photo.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 new Function('require','exports',code)(name=>{assert.ok(name in imports);return imports[name];},exports);
 const render=()=>exports.ExampleCargoPhoto({onOpenSignIn:()=>navigations.push('close-detail')}).props;
 const readOnly=exports.ExampleCargoPhoto({}).props.children.find(node=>node?.props.style.flexWrap==='wrap').props.children.filter(Boolean);
 assert.deepEqual(readOnly.map(node=>node.props.message),['View photo']);
 assert.equal(render().role,'group');assert.equal(render().accessibilityLabel,'Current trip photo');
 const children=()=>render().children.filter(Boolean);
 const actions=()=>children().find(n=>n.props.style.flexWrap==='wrap').props.children;
 assert.ok(actions().every(n=>n.props.compact));
 actions().find(n=>n.props.message==='View photo').props.onPress();
 const image=children().find(n=>n.type==='Image');assert.equal(image.props.accessibilityLabel,'Cargo space');assert.match(image.props.source.uri,/\/marketing\/example-cargo-space\.jpg$/);
 actions().find(n=>n.props.message==='Close photo').props.onPress();assert.ok(!children().some(n=>n.type==='Image'));
 actions().find(n=>n.props.message==='Request a new photo').props.onPress();
 assert.deepEqual(navigations,['close-detail','/account?from=capacity']);assert.ok(actions().some(n=>n.props.message==='Request a new photo'));
});
