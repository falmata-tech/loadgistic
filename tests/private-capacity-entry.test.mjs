import * as networkReturn from '../src/lib/network-return-intent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {CAPACITY_FILTER_CHOICES,capacityFilterRecord} from '../src/lib/capacity-filter-values.js';
import {privatePhotoFilterValues} from '../src/lib/business-capacity/photo-filter.js';
import {profileVehicleNumber} from '../src/lib/vehicle-number.js';

const node=(type,props)=>({type,props:props||{}});
const nodes=value=>!value?[]:Array.isArray(value)?value.flatMap(nodes):typeof value==='object'?[value,...nodes(value.props?.children)]:[];
function load(file,ports){
 const parsed=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(value=>!ts.isImportDeclaration(value))));
 const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,exports={};
 new Function('require',...Object.keys(ports),'exports',code)(name=>{assert.equal(name,'react/jsx-runtime');return{jsx:node,jsxs:node};},...Object.values(ports),exports);return exports;
}
function page(user){
 const calls=[];const feed={items:[],hasMore:false,nextCursor:null,pageSize:14};
 const module=load('src/app/(market)/page.tsx',{
  ...networkReturn,BusinessPartners:'BusinessPartners',TransporterDirectory:'Directory',Text:'Text',Localized:'Localized',Link:'Link',InviteTransporter:'InviteTransporter',PublicHeader:'PublicHeader',PublicSiteIdentity:'PublicSiteIdentity',PublicCapacityFeed:'PublicCapacityFeed',PrivateCapacityEntry:'PrivateCapacityEntry',
  getCurrentUser:async()=>user,getPrivateCapacityEntryUser:async()=>user,getWorkspaceAccess:async()=>({granted:true}),CAPACITY_FILTER_CHOICES,capacityFilterRecord,privatePhotoFilterValues,profileVehicleNumber,
  capacityIntroduction:{title:'Capacity',webDescription:'Capacity overview'},redirect:path=>{calls.push(['redirect',path]);throw Error('REDIRECT:'+path);},
  listPublicCapacityCursor:async(...args)=>{calls.push(['public',...args]);return feed;},
  listBusinessCapacity:async(...args)=>{calls.push(['private',...args]);return feed;},publicPageMetadata:value=>value
 });return{module,calls};
}

test('anonymous Private view stays selected and uses only the trusted sample Capacity port',async()=>{
 const h=page(null),tree=await h.module.default({searchParams:Promise.resolve({view:'private'})});
 assert.deepEqual(h.calls.map(call=>call[0]),['public']);assert.equal(nodes(tree).filter(value=>value.type==='PrivateCapacityEntry').length,1);
 assert.equal(nodes(tree).some(value=>value.type==='PublicCapacityFeed'&&value.props.preview),true);
 const selected=nodes(tree).find(value=>value.type==='a'&&value.props.href==='/?view=private');assert.equal(selected.props['aria-current'],'page');
 const header=nodes(tree).find(value=>value.type==='PublicHeader');
 assert.equal(header.props.user,null);
 assert.equal(header.props.signInFromCapacity,true);
 const metadata=await h.module.generateMetadata({searchParams:Promise.resolve({view:'private'})});assert.equal(metadata.privateView,true);
});

test('public map and authorized business Private map retain their existing data/identity scopes',async()=>{
 const publicPage=page(null),publicTree=await publicPage.module.default({searchParams:Promise.resolve({})});
 assert.deepEqual(publicPage.calls,[]);assert.ok(nodes(publicTree).some(value=>value.type==='Directory'));assert.equal(nodes(publicTree).some(value=>value.type==='PrivateCapacityEntry'),false);
 const user={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'synthetic-workspace',membershipRevision:4,permissions:{capacity:true}}};
 const privatePage=page(user),privateTree=await privatePage.module.default({searchParams:Promise.resolve({view:'private'})});
 assert.equal(privatePage.calls.length,1);assert.deepEqual(privatePage.calls[0].slice(0,3),['private',user.id,user.selected_business_workspace.id]);
 const feed=nodes(privateTree).find(value=>value.type==='PublicCapacityFeed');assert.equal(feed.props.apiPath,'/api/business-workspaces/synthetic-workspace/capacity');
 assert.equal(nodes(privateTree).some(value=>value.type==='PrivateCapacityEntry'),false);
 const denied=page({...user,selected_business_workspace:null});await assert.rejects(denied.module.default({searchParams:Promise.resolve({view:'private'})}),/REDIRECT:\/app\/business\/account/);
 assert.equal(denied.calls.some(value=>value[0]==='private'),false);
});

test('Private preview contains the interactive sample and one signup action',()=>{
 const component=load('src/components/private-capacity-entry.tsx',{Link:'Link',Text:'Text',Localized:'Localized',styles:{}});
 const tree=component.PrivateCapacityEntry({children:node('SampleFeed')}),all=nodes(tree);
 assert.ok(all.some(value=>value.type==='SampleFeed'));
 assert.deepEqual(all.filter(value=>value.type==='Link').map(value=>value.props.href),['/signup?audience=BUSINESS']);
 assert.ok(all.some(value=>value.type==='Text'&&value.props.message==='Build your own network'));
 assert.ok(all.some(value=>value.type==='Localized'&&value.props['aria-label']==='Example Network'));
});

test('a signed-in broker goes directly to Private Network and sees licence guidance while review is pending',async()=>{
 const broker={id:'broker-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'broker',kind:'BROKER',permissions:{capacity:false,owner:true}}};
 const entry=page(broker);
 await assert.rejects(entry.module.default({searchParams:Promise.resolve({q:'partial'})}),/REDIRECT:\/\?view=private&q=partial/);
 assert.deepEqual(entry.calls,[['redirect','/?view=private&q=partial']]);
 const pending=page(broker),tree=await pending.module.default({searchParams:Promise.resolve({view:'private'})});
 assert.deepEqual(pending.calls,[]);
 assert.ok(nodes(tree).some(value=>value.props.message==='Submit your business licence to activate your network.'));
 assert.ok(!nodes(tree).some(value=>value.type==='PublicCapacityFeed'||value.props.message==='Example Network'));
});

test('broker teammates denied private capacity get account help without a licence action or vehicle data',async()=>{
 for(const membershipRole of ['STAFF','ADMIN']){
  const broker={id:'broker-teammate',role:'CUSTOMER',active:true,selected_business_workspace:{id:'broker',kind:'BROKER',membershipRole,permissions:{capacity:false,owner:false}}};
  const entry=page(broker),tree=await entry.module.default({searchParams:Promise.resolve({view:'private'})});
  const all=nodes(tree),documents=all.find(value=>value.props.message==='Open documents');
  assert.equal(documents,undefined);
  assert.ok(all.some(value=>value.props.message==='Your team access does not include that page. Contact your workspace admin.'));
  assert.ok(all.some(value=>value.type==='Link'&&value.props.href==='/app/business/account'&&value.props.children.props.message==='Account'));
  assert.ok(!all.some(value=>value.type==='PublicCapacityFeed'||value.props.message==='Example Network'));
  assert.deepEqual(entry.calls,[]);
 }
});
