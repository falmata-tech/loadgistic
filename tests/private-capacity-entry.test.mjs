import {settleServerTree} from './server-component-tree.mjs';
import * as networkReturn from '../src/lib/network-return-intent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {CAPACITY_FILTER_CHOICES,capacityFilterRecord} from '../src/lib/capacity-filter-values.js';
import {privatePhotoFilterValues} from '../src/lib/business-capacity/photo-filter.js';
import {profileVehicleNumber} from '../src/lib/vehicle-number.js';
import {capacityIntroduction} from '../src/lib/platform-copy.js';
import {PUBLIC_SITE_ORIGIN,publicPageMetadata,isPublicLanding,legacyDispatchQuery,isDispatchQuery} from '../src/lib/seo.js';
import {managePartnersHref} from '../src/lib/partner-workspace.js';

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
  dispatchAuthority:async(actor,team)=>{assert.equal(actor,user.id);assert.equal(team.id,user.selected_business_workspace.id);return {allowed:false,unavailable:false};},
  React:{Suspense:'Suspense'},NavigationLink:'NavigationLink',SurfaceSkeleton:'SurfaceSkeleton',
  ...networkReturn,PracticeEntry:'PracticeEntry',managePartnersHref,BusinessDocuments:'BusinessDocuments',TransporterDirectory:'Directory',Text:'Text',Localized:'Localized',Link:'Link',InviteTransporter:'InviteTransporter',PublicHeader:'PublicHeader',PublicSiteIdentity:'PublicSiteIdentity',PublicCapacityFeed:'PublicCapacityFeed',PrivateCapacityEntry:'PrivateCapacityEntry',
  getCurrentUser:async()=>user,getPrivateCapacityEntryUser:async()=>user,getWorkspaceAccess:async()=>({granted:true}),CAPACITY_FILTER_CHOICES,capacityFilterRecord,privatePhotoFilterValues,profileVehicleNumber,
  PublicWorkspaceHeader:'PublicWorkspaceHeader',X:'X',Network:'Network',PartnerPreview:'PartnerPreview',Search:'Search',Truck:'Truck',capacityIntroduction,redirect:path=>{calls.push(['redirect',path]);throw Error('REDIRECT:'+path);},
  listPublicCapacityCursor:async(...args)=>{calls.push(['public',...args]);return feed;},
  listBusinessCapacity:async(...args)=>{calls.push(['private',...args]);return feed;},publicPageMetadata,isPublicLanding,legacyDispatchQuery,isDispatchQuery,
  marketingMetadataCopy:async(title,description)=>({locale:'en',title,description})
 });return{module:{...module,default:props=>settleServerTree(module.default(props))},calls};
}

test('anonymous Private view stays selected and uses only the trusted sample Capacity port',async()=>{
 const h=page(null),tree=await h.module.default({searchParams:Promise.resolve({view:'private'})});
 assert.deepEqual(h.calls.map(call=>call[0]),['public']);assert.equal(nodes(tree).filter(value=>value.type==='PrivateCapacityEntry').length,1);
 const preview=nodes(tree).find(value=>value.type==='PublicCapacityFeed');
 assert.equal(preview.props.preview,true);
 assert.equal(preview.props.apiPath,'/api/public/capacity');
 assert.equal(preview.props.searchApiPath,undefined);
 const selected=nodes(tree).find(value=>value.type==='NavigationLink'&&value.props.href==='/?view=private');assert.equal(selected.props['aria-current'],'page');
 const header=nodes(tree).find(value=>value.type==='PublicHeader');
 assert.equal(header.props.user,null);
 assert.equal(header.props.signInFromCapacity,true);
 const intro=nodes(tree).find(value=>value.type==='PublicWorkspaceHeader');
 assert.equal(header.props.signUpHref,'/signup?audience=BUSINESS');
 assert.deepEqual(nodes(intro).filter(value=>value.type==='NavigationLink').map(node=>node.props.href),['/','/?view=partners','/?view=private']);
});

test('network tab metadata uses the relevant copy and reserves public search and social previews for Discover',async()=>{
 const h=page(null);
 const discovery=await h.module.generateMetadata({searchParams:Promise.resolve({view:'directory'})});
 assert.equal(discovery.title.absolute,capacityIntroduction.title+' | Loadgistic');
 assert.equal(discovery.description,capacityIntroduction.searchDescription);
 assert.equal(discovery.alternates.canonical,PUBLIC_SITE_ORIGIN+'/');
 assert.equal(discovery.openGraph.title,discovery.title.absolute);
 assert.equal(discovery.openGraph.description,discovery.description);
 assert.equal(discovery.twitter.title,discovery.title.absolute);
 for(const query of [{view:'private'},{view:'example'},{vehicle:'LG-VEH-O01'},{provider:'some-provider'},{status:'EMPTY'}]){
  const dispatch=await h.module.generateMetadata({searchParams:Promise.resolve({...query,email:'PRIVATE_EMAIL'})});
  assert.equal(dispatch.title.absolute,capacityIntroduction.privatePreviewTitle+' | Loadgistic');
  assert.equal(dispatch.description,capacityIntroduction.privatePreviewDescription);
  assert.equal(dispatch.robots.index,false);
  assert.equal(dispatch.alternates.canonical,null);
  assert.equal(dispatch.openGraph,null);
  assert.equal(dispatch.twitter,null);
  assert.doesNotMatch(JSON.stringify(dispatch),/PRIVATE_EMAIL/);
 }
});

test('public identity appears on unfiltered Discovery only and repeated partner keys use the displayed tab',async()=>{
 const guest=page(null);
 for(const [query,expected] of [[{},true],[{view:'directory'},true],[{view:'directory',q:'Adama'},false],[{view:'private'},false],[{view:['partners','directory']},false]]){
  const tree=await guest.module.default({searchParams:Promise.resolve(query)});
  assert.equal(nodes(tree).some(item=>item.type==='PublicSiteIdentity'),expected);
 }
 const metadata=await guest.module.generateMetadata({searchParams:Promise.resolve({view:['partners','directory']})});
 assert.equal(metadata.title.absolute,'Manage partners | Loadgistic');
 assert.equal(metadata.alternates.canonical,null);
});

test('transporter preview titles describe the active workspace without putting partner links in search',async()=>{
 const preview=load('src/lib/transporter-preview.ts',{});
 const {generateMetadata}=load('src/app/for-transporters/page.tsx',{
  ...preview,publicPageMetadata,
  marketingMetadataCopy:async(title,description)=>({locale:'en',title,description})
 });
 const copy=preview.transporterPreviewCopy;
 for(const role of ['fleet','owner','driver','unknown']){
  const meta=await generateMetadata({searchParams:Promise.resolve({role})});
  const solo=role==='owner'||role==='driver';
  assert.equal(meta.title,solo?copy.driverHeadline:copy.title);
  assert.equal(meta.description,solo?copy.driverIntroduction:copy.description);
 }
 const partners=await generateMetadata({searchParams:Promise.resolve({view:['partners','fleet'],role:'owner'})});
 assert.equal(partners.title,'Manage partners');
 assert.equal(partners.alternates.canonical,null);
 assert.equal(partners.openGraph,null);
});

test('public map and authorized business Private map retain their existing data/identity scopes',async()=>{
 const publicPage=page(null),publicTree=await publicPage.module.default({searchParams:Promise.resolve({})});
 assert.deepEqual(publicPage.calls,[]);assert.ok(nodes(publicTree).some(value=>value.type==='Directory'));assert.equal(nodes(publicTree).some(value=>value.type==='PrivateCapacityEntry'),false);
 const user={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'synthetic-workspace',membershipRevision:4,permissions:{capacity:true}}};
 const privatePage=page(user),privateTree=await privatePage.module.default({searchParams:Promise.resolve({view:'private'})});
 assert.equal(privatePage.calls.length,1);assert.deepEqual(privatePage.calls[0].slice(0,3),['private',user.id,user.selected_business_workspace.id]);
 const feed=nodes(privateTree).find(value=>value.type==='PublicCapacityFeed');assert.equal(feed.props.apiPath,'/api/business-workspaces/synthetic-workspace/capacity');
 assert.equal(feed.props.trackingAllowed,false);
 assert.equal(nodes(privateTree).some(value=>value.type==='PrivateCapacityEntry'),false);
 const denied=page({...user,selected_business_workspace:null});await assert.rejects(denied.module.default({searchParams:Promise.resolve({view:'private'})}),/REDIRECT:\/app\/business\/account/);
 assert.equal(denied.calls.some(value=>value[0]==='private'),false);
});

test('Private preview keeps the interactive map and a return action only when provided',()=>{
 const component=load('src/components/private-capacity-entry.tsx',{Link:'Link',Text:'Text',Localized:'Localized',styles:{}});
 const tree=component.PrivateCapacityEntry({children:node('SampleFeed')}),all=nodes(tree);
 assert.ok(all.some(value=>value.type==='SampleFeed'));
 assert.deepEqual(all.filter(value=>value.type==='Link'),[]);
 assert.ok(all.some(value=>value.type==='Localized'&&value.props['aria-label']==='Dispatch map'));
 const signedIn=nodes(component.PrivateCapacityEntry({children:node('SampleFeed'),returnHref:'/?view=private'}));
 assert.deepEqual(signedIn.filter(value=>value.type==='Link').map(value=>value.props.href),['/?view=private']);
 assert.ok(signedIn.some(value=>value.type==='Text'&&value.props.message==='Back to your workspace'));
});

test('a stale partner workspace link preserves its exact task without loading the wrong network',async()=>{
 const workspace='7c2cc023-fec4-418b-a594-9537ccffc34f';
 const user={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'other-workspace',membershipRevision:4,permissions:{capacity:true}}};
 const h=page(user);
 await assert.rejects(h.module.default({searchParams:Promise.resolve({view:'private',workspace,partners:'connections'})}),{message:`REDIRECT:/app/network?workspace=${workspace}`});
 assert.deepEqual(h.calls,[['redirect',`/app/network?workspace=${workspace}`]]);
 const invalid=page(user),tree=await invalid.module.default({searchParams:Promise.resolve({view:'private',workspace,partners:'find',partnerQuery:'https://untrusted.example'})});
 const link=nodes(tree).find(value=>value.type==='Link'&&value.props.children.props.message==='Switch workspace');
 assert.equal(link.props.href,'/workspaces');
 assert.deepEqual(invalid.calls,[]);
});

test('broker and enterprise owners see all document guidance without private data while review is pending',async()=>{
 for(const kind of ['BROKER','SHIPPER']){
 const broker={id:'broker-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'broker',kind,permissions:{capacity:false,owner:true}}};
 const entry=page(broker);
 await assert.rejects(entry.module.default({searchParams:Promise.resolve({q:'partial'})}),/REDIRECT:\/\?view=private&q=partial/);
 assert.deepEqual(entry.calls,[['redirect','/?view=private&q=partial']]);
 const pending=page(broker),tree=await pending.module.default({searchParams:Promise.resolve({view:'private'})});
 assert.deepEqual(pending.calls,[]);
 assert.deepEqual(nodes(tree).find(value=>value.type==='BusinessDocuments').props,{workspaceId:broker.selected_business_workspace.id,canManage:true,verificationRequired:true,activation:true});
 assert.equal(nodes(tree).some(value=>value.type==='BusinessPartners'),false);
 assert.ok(!nodes(tree).some(value=>value.type==='PublicCapacityFeed'||value.props.message==='Example Network'));
 }
});

test('broker teammates denied private capacity get account help without a licence action or vehicle data',async()=>{
 for(const membershipRole of ['STAFF','ADMIN']){
  const broker={id:'broker-teammate',role:'CUSTOMER',active:true,selected_business_workspace:{id:'broker',kind:'BROKER',membershipRole,permissions:{capacity:false,owner:false}}};
  const entry=page(broker),tree=await entry.module.default({searchParams:Promise.resolve({view:'private'})});
  const all=nodes(tree),documents=all.find(value=>value.type==='BusinessDocuments');
  assert.equal(documents,undefined);
  assert.ok(all.some(value=>value.props.message==='Your team access does not include that page. Contact your workspace admin.'));
  assert.ok(all.some(value=>value.type==='Link'&&value.props.href==='/app/business/account'&&value.props.children.props.message==='Account'));
  assert.ok(!all.some(value=>value.type==='PublicCapacityFeed'||value.props.message==='Example Network'));
  assert.deepEqual(entry.calls,[]);
 }
});

test('a bookmarked preview respects the signed-in visibility preference before reading data',async()=>{
 for(const [role,target] of [['CUSTOMER','/?view=private'],['TRANSPORTER','/app'],['DRIVER','/app']]){
  const h=page({role,active:true,hide_examples:true});
  await assert.rejects(h.module.default({searchParams:Promise.resolve({view:'example',truck:'old'})}),
   error=>error.message==='REDIRECT:'+target);
  assert.deepEqual(h.calls,[['redirect',target]]);
 }
});

test('the visitor partner tab is a separate read-only view and never replaces a member network',async()=>{
 const query={view:'partners'};
 const guest=page(null);
 const tree=await guest.module.default({searchParams:Promise.resolve(query)});
 assert.deepEqual(guest.calls,[]);
 assert.equal(nodes(tree).filter(item=>item.type==='PartnerPreview').length,1);
 assert.ok(!nodes(tree).some(item=>['PublicCapacityFeed','Directory'].includes(item.type)));
 const selected=nodes(tree).find(item=>item.type==='NavigationLink'&&item.props['aria-current']==='page');
 assert.equal(selected.props.href,'/?view=partners');
 const metadata=await guest.module.generateMetadata({searchParams:Promise.resolve(query)});
 assert.equal(metadata.robots.index,false);
 for(const role of ['CUSTOMER','TRANSPORTER','DRIVER']){
  const member=page({role,active:true});
  await assert.rejects(member.module.default({searchParams:Promise.resolve(query)}),/REDIRECT:\/app\/network/);
  assert.deepEqual(member.calls,[['redirect','/app/network']]);
 }
});
