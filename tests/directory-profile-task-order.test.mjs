import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as directory from '../src/lib/transporter-directory.ts';
import * as network from '../src/lib/network-return-intent.js';
const element=(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}});
const React={createElement:element,useId:()=> 'notice',useState:value=>[value,()=>{}],useRef:()=>({current:null}),useEffect(){},useLayoutEffect(){}};
const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
function render(handle,selected=false){
 const path='src/components/transporter-directory-card.tsx',parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 const icons=Object.fromEntries(['ArrowUpRight','CalendarDays','ChevronLeft','ChevronRight','Info','LocateFixed','MapPin','Maximize2','Minimize2','Network','Phone','MessageCircle','PackageCheck','Route','ShieldCheck','Users'].map(key=>[key,key]));
 const ports={React,...directory,...network,...icons,Text:'Text',ProfileOriginLink:'Link',RouteStops:'RouteStops',DirectoryRowArt:'DirectoryRowArt',directoryContactLinks:()=>({}),directoryEntryArt:()=>({}),useTranslation:()=>({locale:'en',t:key=>key}),s:{cardBody:'body',fleet:'fleet',routeSection:'coverage'}};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 const route=[{label:'A',point:[38,9]},{label:'B',point:[39,10]}],truck={id:'vehicle',name:'Box truck',number:'LG-VEH-TEST',configuration:'Medium Box Truck',ownership:true,licence:false,permission:false,routes:[route],areas:[]};
 const provider={handle:'fleet-one',name:'Known fleet',company:true,city:'Adama',base:[39,9],history:{brokers:3,deliveries:5},providerDocuments:['National ID'],serviceRoutes:[route],trucks:[truck]};
 return nodes(exports.DirectoryCard({provider,truck:selected?truck:undefined,handle,viewerHandle:null,business:false,signedIn:false,canRequestConnection:false,canStartTracking:false,backTrail:null,close(){},returnToSearch(){},choose(){},onProfile(){},initialScroll:0,onScroll(){}}));
}
test('a provider profile puts its vehicle list before coverage and avoids repeating its account facts inside the map',()=>{
 const tree=render('fleet-one'),fleet=tree.findIndex(node=>node.props['data-testid']==='directory-fleet-list'),coverage=tree.findIndex(node=>node.props.className==='coverage');assert.ok(fleet>=0&&coverage>fleet);assert.equal(tree.some(node=>node.props['data-testid']==='directory-provider-facts'),false);
});
test('discovery retains the full provider facts and its research order outside the scoped profile',()=>{
 const tree=render(''),facts=tree.findIndex(node=>node.props['data-testid']==='directory-provider-facts'),fleet=tree.findIndex(node=>node.props['data-testid']==='directory-fleet-list'),coverage=tree.findIndex(node=>node.props.className==='coverage');assert.ok(facts>=0&&coverage>facts&&fleet>coverage);
});
test('the scoped vehicle keeps its own reviewed facts and dispatch preview without another copy of provider account facts',()=>{
 const tree=render('fleet-one',true);assert.equal(tree.some(node=>node.props['data-testid']==='directory-provider-facts'),false);assert.ok(tree.some(node=>node.props['data-testid']==='directory-connect-notice'));assert.ok(tree.some(node=>node.props.children?.includes('Verified ownership')));
});
