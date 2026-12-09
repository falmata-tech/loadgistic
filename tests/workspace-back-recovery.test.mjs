import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

function mount(storage){
 let previous=null,cursor=0;
 const calls=[],effects=[];
 const React={useState:()=>[previous,value=>previous=value],useEffect:effect=>{if(cursor++===0)effects.push(effect);}};
 const node=(type,props)=>({type,props});
 const input=ts.createSourceFile('back.tsx',readFileSync('src/components/workspace-back-button.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(input,input.statements.filter(n=>!ts.isImportDeclaration(n))));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const exports={};
 new Function('require','React','Localized','Text','ArrowLeft','usePathname','useSearchParams','useRouter','sessionStorage','window','exports',code)(
  ()=>({jsx:node,jsxs:node}),React,'Localized','Text','ArrowLeft',()=>'/app/fleet/new',()=>new URLSearchParams(),
  ()=>({back:()=>calls.push('back'),push:path=>calls.push(path)}),storage,{history:{length:3}},exports);
 const render=()=>exports.WorkspaceBackButton();
 render();effects.splice(0).forEach(effect=>effect());
 return {tree:render(),calls};
}
for(const denied of ['read','write'])test(`workspace Back keeps its safe return when storage ${denied} is denied`,()=>{
 const h=mount({getItem(){if(denied==='read')throw new DOMException('Blocked','SecurityError');return '/app/home/vehicles?page=2';},setItem(){if(denied==='write')throw new DOMException('Blocked','QuotaExceededError');}});
 assert.equal(h.tree.props.href,'/app/home/vehicles');
 h.tree.props.onClick({preventDefault(){}});
 assert.deepEqual(h.calls,['/app/home/vehicles']);
});
test('available workspace storage retains the established history Back behavior',()=>{
 const h=mount({getItem:()=>'/app/home/vehicles?page=2',setItem(){}});
 h.tree.props.onClick({preventDefault(){}});
 assert.deepEqual(h.calls,['back']);
});
