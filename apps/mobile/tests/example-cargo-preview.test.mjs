import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

test('the sample photo opens and closes locally, and requesting a new photo opens business registration',()=>{
 let shown=false;const navigations=[];
 const jsx=(type,props)=>({type,props});
 const imports={'react/jsx-runtime':{jsx,jsxs:jsx},react:{useState:()=>[shown,next=>{shown=next;}]},'react-native':{View:'View',Image:'Image'},
  'expo-router':{router:{push:href=>navigations.push(href)}},'../api/http':{apiOrigin:'http://127.0.0.1'},'./ui':{Button:'Button',Copy:'Copy'},'../localization/provider':{useLanguage:()=>({t:text=>text})}};
 const source=readFileSync(new URL('../src/components/example-cargo-photo.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 new Function('require','exports',code)(name=>{assert.ok(name in imports);return imports[name];},exports);
 const children=()=>exports.ExampleCargoPhoto({onOpenSignup:()=>navigations.push('close-detail')}).props.children.filter(Boolean);
 children().find(n=>n.props.message==='View photo').props.onPress();
 const image=children().find(n=>n.type==='Image');assert.equal(image.props.accessibilityLabel,'Cargo space');assert.match(image.props.source.uri,/\/marketing\/example-cargo-space\.jpg$/);
 children().find(n=>n.props.message==='Close photo').props.onPress();assert.ok(!children().some(n=>n.type==='Image'));
 children().find(n=>n.props.message==='Request a new photo').props.onPress();
 assert.deepEqual(navigations,['close-detail','/signup?from=capacity&setup=business']);assert.ok(children().some(n=>n.props.message==='Request a new photo'));
});
