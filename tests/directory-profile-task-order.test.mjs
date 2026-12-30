import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as directory from '../src/lib/transporter-directory.ts';
import * as network from '../src/lib/network-return-intent.js';
const element=(type,props,...children)=>typeof type==='function'?type({...props,children}):({type,props:{...props,children:children.flat(Infinity)}});
const React={createElement:element,useId:()=> 'notice',useState:value=>[value,()=>{}],useRef:()=>({current:null}),useEffect(){},useLayoutEffect(){}};
const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
const compile=(file,ports)=>{
 const path='src/components/'+file+'.tsx',parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 return exports;
};
const icons=Object.fromEntries(['ArrowUpRight','ArrowLeft','Truck','ChevronLeft','ChevronRight','CalendarClock','LocateFixed','LockKeyhole','ChevronDown','MapPin','Maximize2','Minimize2','Network','Phone','MessageCircle','PackageCheck','Route','ShieldCheck','Users'].map(key=>[key,key]));
const ports={React,managePartnersHref:(_v,_q,id)=>'/app/network?workspace='+id,card:{identity:'summary'},vehicleConfigurationImage:()=>'/truck',TrackingDetailDialog:'dialog',ExampleBadge:'ExampleBadge',...directory,...network,...icons,Text:'Text',ProfileOriginLink:'Link',RouteStops:'RouteStops',DirectoryRowArt:'DirectoryRowArt',directoryContactLinks:()=>({}),directoryEntryArt:()=>({}),useTranslation:()=>({locale:'en',t:key=>key}),s:{cardBody:'body',fleet:'fleet',routeSection:'coverage'}};
const {MapVehicleSummary}=compile('map-vehicle-summary',ports);
const {DirectoryCard}=compile('transporter-directory-card',{...ports,MapVehicleSummary});
function render(handle,selected=false,overrides={},vehicleOverrides={}){
 const route=[{label:'A',point:[38,9]},{label:'B',point:[39,10]}],truck={id:'vehicle',name:'Box truck',number:'LG-VEH-TEST',configuration:'Medium Box Truck',ownership:true,licence:false,permission:false,routes:[route],areas:[]};
 Object.assign(truck,vehicleOverrides);
 const provider={example:true,handle:'fleet-one',name:'Known fleet',company:true,city:'Adama',base:[39,9],history:{brokers:3,deliveries:5},providerDocuments:['National ID'],serviceRoutes:[route],trucks:[truck]};
 return nodes(DirectoryCard({provider,truck:selected?truck:undefined,handle,viewerHandle:null,business:false,signedIn:false,canRequestConnection:false,canStartTracking:false,backTrail:null,close(){},returnToSearch(){},choose(){},onProfile(){},initialScroll:0,onScroll(){},...overrides}));
}
test('a reviewed transporter ID never substitutes for proof in a vehicle row or selected card',()=>{
 for(const handle of ['','fleet-one'])for(const selected of [false,true]){
  const warning=vehicle=>render(handle,selected,{},vehicle).some(node=>node.props.message==='Unverified vehicle');
  assert.equal(warning({ownership:false}),true);
  assert.equal(warning({ownership:false,permission:true}),false);
  assert.equal(warning({ownership:true}),false);
 }
});
test('a provider profile puts its vehicle list before coverage and avoids repeating its account facts inside the map',()=>{
 const tree=render('fleet-one'),fleet=tree.findIndex(node=>node.props['data-testid']==='directory-fleet-list'),coverage=tree.findIndex(node=>node.props.className==='coverage');assert.ok(fleet>=0&&coverage>fleet);assert.equal(tree.some(node=>node.props['data-testid']==='directory-provider-facts'),false);
});
test('discovery retains the full provider facts and its research order outside the scoped profile',()=>{
 const tree=render(''),facts=tree.findIndex(node=>node.props['data-testid']==='directory-provider-facts'),fleet=tree.findIndex(node=>node.props['data-testid']==='directory-fleet-list'),coverage=tree.findIndex(node=>node.props.className==='coverage');assert.ok(facts>=0&&coverage>facts&&fleet>coverage);
});
test('the scoped vehicle keeps its own reviewed facts and locked signals without another copy of provider account facts',()=>{
 const tree=render('fleet-one',true);assert.equal(tree.some(node=>node.props['data-testid']==='directory-provider-facts'),false);assert.equal(tree.some(node=>node.props['data-testid']==='directory-connect-notice'),false);
 assert.deepEqual(tree.filter(node=>node.props['data-testid']?.startsWith('directory-signal-')).map(node=>node.props['aria-expanded']),[false,false,false,true]);assert.ok(tree.some(node=>node.props.children?.includes('Verified ownership')));
});

test('the phone card opens one public detail sheet and offers no private signal controls',()=>{
 const tree=render('',true,{compact:true});
 assert.equal(tree.filter(node=>node.props['aria-haspopup']==='dialog'&&node.props['aria-label']==='Vehicle details').length,1);
 assert.equal(tree.filter(node=>node.props.message==='Connect with Transporter').length,1);
 assert.equal(tree.some(node=>['Current Location','Current route','Planned route','Start Tracking','Assign shipment','Dispatch Vehicles'].includes(node.props.message)),false);
});
test('only a matching partner profile can send the viewer to the shared roster, never directly to a publicly listed vehicle',()=>{
 const partnerDispatchHref='/?view=private&provider=fleet-one';
 for(const handle of ['','another','fleet-one']){
  const tree=render(handle,true,{partnerDispatchHref,profileConnectHref:'/connect'});
  assert.equal(tree.filter(node=>node.props.href===partnerDispatchHref).length,Number(handle==='fleet-one'));
  assert.equal(tree.filter(node=>node.props.message==='Connect with Transporter').length,Number(!handle));
  assert.equal(tree.some(node=>node.props.href?.includes('LG-VEH-TEST')||['Start Tracking','Assign shipment'].includes(node.props.message)),false);
 }
});

test('the embedded map respects withheld connection actions and uses the server-approved destination when present',()=>{
 const links=overrides=>render('fleet-one',true,overrides).filter(node=>node.type==='a').map(node=>node.props.href);
 assert.deepEqual(links({}),[]);
 assert.deepEqual(links({profileConnectHref:'/login?continue=provider'}),['/login?continue=provider']);
});

test('pending profile and vehicle actions lead to the same scoped partner list',()=>{
 for(const selected of [false,true]){
  const tree=render('fleet-one',selected,{profilePending:true,profileConnectHref:'/wrong',signedIn:true,workspaceId:'one',business:true,canRequestConnection:true});
  assert.ok(tree.some(node=>node.props.href==='/app/network?workspace=one'));
  assert.ok(!tree.some(node=>node.props.href==='/wrong'));
 }
});
