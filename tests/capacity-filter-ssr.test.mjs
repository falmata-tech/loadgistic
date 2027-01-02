import {settleServerTree} from './server-component-tree.mjs';
import * as networkReturn from '../src/lib/network-return-intent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {savedLaneFilters} from '../src/lib/broker-saved-lanes.js';
import {usernameOnboardingUrl} from '../src/lib/account-username.js';
import {profileVehicleNumber} from '../src/lib/vehicle-number.js';
import * as filters from '../src/lib/capacity-filter-values.js';
import {isPublicLanding,legacyDispatchQuery} from '../src/lib/seo.js';
import * as privatePhotoFilters from '../src/lib/business-capacity/photo-filter.js';
import {managePartnersHref} from '../src/lib/partner-workspace.js';
function page({admin=false,actor=null,authError=null,capacityError=null,capacityWait=null,workspaceGranted=true,dispatchAuthority=async()=>({allowed:false,unavailable:false})}={}){
 const calls=[],authCalls=[],accessCalls=[];
 const source=readFileSync(new URL(admin?'../src/app/admin/capacity-network/page.tsx':'../src/app/(market)/page.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const node=(type,props)=>({type,props:props||{}}),imports={
  '@/lib/tracking-sessions/dispatch-access':{dispatchAuthority},
  'react':{default:{Suspense:'Suspense'}},'@/components/navigation-link':{NavigationLink:'Link'},'@/components/loading-state':{SurfaceSkeleton:'SurfaceSkeleton'},
  'react/jsx-runtime':{jsx:node,jsxs:node},'@/components/public-workspace-header':{PublicWorkspaceHeader:'PublicWorkspaceHeader'},'@/components/localization':{Text:'Text',Localized:'Localized'},'@/components/flash':{Flash:'Flash'},
  '@/lib/auth':{getPrivateCapacityEntryUser:async()=>{authCalls.push('private entry');if(authError)throw authError;return actor;},getCurrentUser:async options=>{authCalls.push(options);if(authError)throw authError;return actor;},requireUser:async(roles,options)=>{authCalls.push({roles,options});if(authError)throw authError;return actor;}},
  '@/lib/workspace.js':{getWorkspaceAccess:async user=>{accessCalls.push(user);return{granted:workspaceGranted};}},
  '@/lib/private-capacity.js':{listAccountCapacity:async(_user,query)=>{calls.push(query);return{items:[],hasMore:false,nextCursor:null,pageSize:100};}},
  '@/lib/business-capacity/supabase':{listBusinessCapacity:async(_user,_workspace,query)=>{calls.push(query);if(capacityError)throw capacityError;await capacityWait;return{items:[],hasMore:false,nextCursor:null,pageSize:100};}},
  '@/lib/business-capacity/photo-filter.js':privatePhotoFilters,'@/lib/vehicle-number.js':{profileVehicleNumber},
  '@/lib/capacity-market.js':{listPublicCapacityCursor:async query=>{calls.push(query);if(capacityError)throw capacityError;await capacityWait;return{items:[]};}},
  '@/lib/account-username.js':{usernameOnboardingUrl},'@/lib/auth-flow.js':{localAuthInboxUrl:()=>null},'@/components/public-header':{PublicHeader:'PublicHeader'},'@/components/public-site-identity':{PublicSiteIdentity:'PublicSiteIdentity'},
  'next/link':{__esModule:true,default:'Link'},'@/components/invite-transporter':{InviteTransporter:'Invite'},'@/lib/network-return-intent.js':networkReturn,'@/lib/partner-workspace.js':{managePartnersHref},'@/components/broker-saved-lanes':{BrokerSavedLanes:'SavedLanes'},'@/lib/broker-saved-lanes.js':{savedLaneFilters},'@/components/transporter-directory':{TransporterDirectory:'Directory'},'@/components/public-capacity-feed':{PublicCapacityFeed:'Feed'},'@/components/private-capacity-entry':{PrivateCapacityEntry:'PrivateEntry'},'@/lib/platform-copy.js':{capacityIntroduction:{}},'@/lib/capacity-filter-values.js':filters,
  '@/lib/seo.js':{publicPageMetadata:()=>({}),isPublicLanding,legacyDispatchQuery},'@/lib/i18n/marketing-metadata':{},'next/navigation':{notFound:()=>{throw new Error('SYNTHETIC_NOT_FOUND');},redirect:path=>{throw new Error(`SYNTHETIC_REDIRECT:${path}`);}},
  '@/components/partner-preview':{PartnerPreview:'PartnerPreview'},'@/components/practice-entry':{PracticeEntry:'PracticeEntry'},'@/components/business-documents':{BusinessDocuments:'BusinessDocuments'},
  'lucide-react':{Network:'Network'},'@/components/page-header':{PageHeader:'Header'}
 };
 const exports={};new Function('require','exports',compiled)(name=>{assert.ok(name in imports, name);return imports[name];},exports);
 const shell=query=>exports.default({searchParams:Promise.resolve(query)});
 return{calls,authCalls,accessCalls,shell,render:query=>settleServerTree(shell(query))};
}
function find(tree){if(Array.isArray(tree))return tree.map(find).find(Boolean);if(!tree||typeof tree!=='object')return;if(tree.type==='Feed')return tree;return find(tree.props?.children);}
function businessPage(){
 const source=readFileSync(new URL('../src/app/app/business/capacity/page.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const imports={'next/navigation':{redirect:path=>{throw new Error(`SYNTHETIC_REDIRECT:${path}`);}},'@/lib/capacity-filter-values.js':filters};
 const exports={};new Function('require','exports',compiled)(name=>{assert.ok(name in imports,name);return imports[name];},exports);
 return{render:query=>exports.default({searchParams:Promise.resolve(query)})};
}
test('public SSR canonicalizes valid groups before its one map request',async()=>{
 const current=page(),feed=find(await current.render({view:'private',status:'PARTIAL,EMPTY',locationSource:'MOBILE,GPS'}));
 assert.equal(current.calls.length,1);assert.equal(current.calls[0].status,'EMPTY,PARTIAL');assert.equal(feed.props.query.locationSource,'GPS,MOBILE');
});
test('ordinary authorized provider entry opens work Home while private-only and retired-filter links do not imply Market intent',async()=>{
 for(const role of ['TRANSPORTER','DRIVER'])for(const query of [{},{view:'private'},{loadType:'FTL'},{view:'private',loadType:'PTL'}]){
  const current=page({actor:{id:'provider',role,active:true}});
  await assert.rejects(current.render(query),/^Error: SYNTHETIC_REDIRECT:\/app\/home$/);
  assert.equal(current.calls.length,0,'entry does not fetch a second public board');
 }
});
test('active authorized providers enter existing Home market with all public query values and duplicates preserved',async()=>{
 const query={view:['private','public','public'],loadType:['FTL','PTL'],status:['EMPTY','PARTIAL'],q:['Addis','Adama'],ownerDocs:['APPROVED','MISSING'],extra:['first','second'],empty:'',undefinedValue:undefined};
 for(const role of ['TRANSPORTER','DRIVER']){
  const actor={id:'provider',role,active:true},current=page({actor});let target;
  await assert.rejects(current.render(query),error=>{target=error.message.replace('SYNTHETIC_REDIRECT:','');return target.startsWith('/app/home/market?');});
  const url=new URL(target,'http://local.test');
  for(const key of ['status','q','ownerDocs','extra'])assert.deepEqual(url.searchParams.getAll(key),query[key]);
  assert.deepEqual(url.searchParams.getAll('view'),['public','public']);assert.equal(url.searchParams.get('empty'),'');assert.equal(url.searchParams.has('loadType'),false);assert.equal(url.searchParams.has('undefinedValue'),false);
  assert.equal(current.calls.length,0,'entry does not fetch a second public board');assert.deepEqual(current.accessCalls,[actor]);assert.deepEqual(current.authCalls,['private entry']);
 }
});
test('limited and inactive providers retain public entry while visitors and other roles never inherit provider redirects',async()=>{
 for(const actor of [null,{id:'admin',role:'ADMIN',active:true},{id:'staff',role:'SUPPORT',active:true},{id:'inactive',role:'DRIVER',active:false}]){
  const current=page({actor}),feed=find(await current.render({status:'EMPTY'}));assert.equal(Boolean(feed),!actor);assert.equal(current.calls.length,actor?0:1);assert.equal(current.accessCalls.length,0);
 }
 for(const role of ['TRANSPORTER','DRIVER']){const actor={id:'limited',role,active:true},current=page({actor,workspaceGranted:false});assert.equal(find(await current.render({status:'EMPTY'})),undefined);assert.equal(current.calls.length,0);assert.deepEqual(current.accessCalls,[actor]);}
});
test('public and signed-in business Capacity preserve canonical area location and radius',async()=>{
 const area={currentAreaPlaceRef:'ethiopia-adama',currentArea:'Adama',currentAreaRadiusKm:'50',status:'PARTIAL'};
 const publicPage=page(),publicFeed=find(await publicPage.render({...area,view:'private'}));
 assert.equal(publicPage.calls.length,1);for(const key of ['currentAreaPlaceRef','currentArea','currentAreaRadiusKm'])assert.equal(publicPage.calls[0][key],area[key]);
 assert.equal(publicFeed.props.query.currentAreaPlaceRef,area.currentAreaPlaceRef);
 const actor={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'synthetic-business',membershipRevision:1,permissions:{capacity:true}}};
 const business=page({actor}),businessFeed=find(await business.render({...area,view:'private'}));
 assert.equal(business.calls.length,1);for(const key of ['currentAreaPlaceRef','currentArea','currentAreaRadiusKm'])assert.equal(business.calls[0][key],area[key]);
 assert.equal(businessFeed.props.query.currentAreaPlaceRef,area.currentAreaPlaceRef);
});
test('private Capacity uses the current team dispatch grant, never a visitor grant',async()=>{
 const workspace={id:'synthetic-business',membershipRevision:1,permissions:{capacity:true,tracking:true,team:false}};
 const actor={id:'synthetic-staff',role:'CUSTOMER',active:true,selected_business_workspace:workspace};
 const calls=[];
 const dispatchAuthority=async(id,scope)=>{calls.push([id,scope.id]);return{allowed:true,unavailable:false};};
 const query={view:'private'};
 const visitor=find(await page({dispatchAuthority}).render(query));
 assert.ok(!visitor.props.trackingAllowed);
 assert.equal(find(await page({actor}).render(query)).props.trackingAllowed,false);
 assert.equal(find(await page({actor,dispatchAuthority}).render(query)).props.trackingAllowed,true);
 assert.deepEqual(calls,[[actor.id,workspace.id]]);
});
test('old Space needed links cannot leave an invisible map filter active',async()=>{
 const current=page(),feed=find(await current.render({view:'private',status:'PARTIAL',loadType:'FTL'}));
 assert.equal(current.calls.length,1);
 assert.equal(current.calls[0].status,'PARTIAL');
 assert.equal(current.calls[0].loadType,undefined);
 assert.equal(feed.props.query.loadType,undefined);
 assert.equal(feed.props.initial.filterError,undefined);
});
test('private photo age reaches the business query and controls without entering the anonymous preview',async()=>{
 const actor={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'synthetic-business',membershipRevision:1,permissions:{capacity:true}}};
 const query={view:'private',photoMaxAgeHours:'12'};
 const business=page({actor}),feed=find(await business.render(query));
 assert.equal(business.calls.length,1);
 for(const source of [business.calls[0],feed.props.query]){
  assert.equal(source.photoPresent,'true');
  assert.equal(source.photoMaxAgeHours,'12');
 }
 const visitor=page(),preview=find(await visitor.render(query));
 assert.equal(visitor.calls.length,1);
 for(const source of [visitor.calls[0],preview.props.query]){
  assert.equal('photoPresent' in source,false);
  assert.equal('photoMaxAgeHours' in source,false);
 }
 const invalid=page({actor}),rejected=find(await invalid.render({...query,photoMaxAgeHours:'1'}));
 assert.equal(invalid.calls.length,0);
 assert.ok(rejected.props.initial.filterError);
});
test('signed-out private Capacity keeps its account entry with only the public sample feed',async()=>{
 const current=page(),tree=await current.render({view:'private',status:'EMPTY'});
 const entries=value=>!value?[]:Array.isArray(value)?value.flatMap(entries):typeof value==='object'?[value,...entries(value.props?.children)]:[];
 assert.equal(find(tree).props.preview,true);assert.equal(entries(tree).filter(value=>value.type==='PrivateEntry').length,1);
 assert.equal(current.calls.length,1);assert.equal(current.accessCalls.length,0);assert.deepEqual(current.authCalls,['private entry']);
});
test('Dispatch licences stay scoped to the selected broker owner without opening partners or requesting vehicle records',async()=>{
 const entries=value=>!value?[]:Array.isArray(value)?value.flatMap(entries):typeof value==='object'?[value,...entries(value.props?.children)]:[];
 for(const owner of [true,false]){
  const workspace={id:'synthetic-broker',kind:'BROKER',membershipRevision:2,permissions:{capacity:false,owner}};
  const current=page({actor:{id:'synthetic-customer',role:'CUSTOMER',active:true,selected_business_workspace:workspace}});
  const tree=await current.render({view:'private',workspace:workspace.id}),rendered=entries(tree);
  const action=rendered.find(node=>node.type==='BusinessDocuments');
  if(owner)assert.deepEqual(action.props,{workspaceId:workspace.id,canManage:true,verificationRequired:true,activation:true});
  else assert.equal(action,undefined);
  assert.equal(rendered.some(node=>node.type==='BusinessPartners'),false);
  assert.equal(find(tree),undefined);
  assert.equal(current.calls.length,0);
 }
});
test('business Capacity opens the private map and ignores an old Space needed link',async()=>{
 const legacy=businessPage();
 await assert.rejects(legacy.render({status:'PARTIAL',loadType:'FTL',locationSource:'MOBILE,GPS',q:'separate profile search'}),/SYNTHETIC_REDIRECT:\/\?/);
 const actor={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'synthetic-business',membershipRevision:1,permissions:{capacity:true}}};
 const current=page({actor}),feed=find(await current.render({view:'private',status:'PARTIAL',loadType:'FTL',locationSource:'MOBILE,GPS',q:'separate profile search'}));
 assert.equal(current.calls.length,1);
 assert.equal(current.calls[0].status,'PARTIAL');
 assert.equal(current.calls[0].locationSource,'GPS,MOBILE');
 assert.equal(current.calls[0].loadType,undefined);
 assert.equal(current.calls[0].q,'');
 assert.equal(feed.props.query.loadType,undefined);
 assert.equal(feed.props.apiPath,'/api/business-workspaces/synthetic-business/capacity');
});
test('SSR repeated arrays and unknown selections remain denied through hydration instead of selecting a first value',async()=>{
 for(const query of [{status:['EMPTY','PARTIAL']},{vehicleCategory:['Cargo van','Mini Box Truck']},{q:['first','second']},{vehicleCategory:'Cargo van,unsupported'},{locationSource:'MANUAL'},{locationSource:'GPS,MANUAL'}]){
  const current=page(),feed=find(await current.render({...query,view:'private'}));assert.equal(current.calls.length,0);assert.ok(feed.props.initial.filterError);
  assert.throws(()=>filters.canonicalCapacityFilters(feed.props.query));
 }
});

test('retired admin capacity page does not read or render capacity',async()=>{
 const current=page({admin:true});
 assert.throws(()=>current.render({status:'EMPTY',locationSource:'GPS'}),/SYNTHETIC_NOT_FOUND/);
 assert.equal(current.calls.length,0);
 assert.equal(current.authCalls.length,0);
});

test('a map read failure renders the same map with in-place retry state',async()=>{
 const actor={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'synthetic-business',membershipRevision:1,permissions:{capacity:true}}};
 for(const [user,query,api] of [[null,{view:'private',status:'EMPTY'},'/api/public/capacity'],[actor,{view:'private',status:'EMPTY'},'/api/business-workspaces/synthetic-business/capacity']]){
  const current=page({actor:user,capacityError:new Error('INTERNAL_DETAILS')});
  const feed=find(await current.render(query));
  assert.equal(current.calls.length,1);
  assert.equal(feed.props.apiPath,api);
  assert.equal(feed.props.query.status,'EMPTY');
  assert.deepEqual(feed.props.initial.items,[]);
  assert.equal(feed.props.initial.filterError,undefined);
  assert.equal(feed.props.initial.loadError,'Could not finish loading vehicles. Please try again.');
 }
});

test('the signed-out shortlist stays separate from authenticated team groups and workspace changes',async()=>{
 const dispatchGroup='11111111-1111-4111-8111-111111111111';
 const query={view:'private',exampleGroup:'express'};
 const guest=page();
 const demo=find(await guest.render(query));
 assert.equal(demo.props.showExampleGroups,true);
 assert.equal(demo.props.query.exampleGroup,'express');
 assert.equal(guest.calls[0].exampleGroup,'express');
 const invalid=page();
 assert.ok(find(await invalid.render({...query,exampleGroup:'invalid'})).props.initial.filterError);
 assert.equal(invalid.calls.length,0);
 const actor={id:'operator',role:'CUSTOMER',active:true,selected_business_workspace:{id:'active',permissions:{capacity:true}}};
 const team=page({actor});
 const feed=find(await team.render({...query,dispatchGroup,workspace:'active'}));
 assert.ok(!feed.props.showExampleGroups);
 assert.equal(feed.props.query.exampleGroup,undefined);
 assert.equal(team.calls[0].exampleGroup,undefined);
 assert.equal(team.calls[0].dispatchGroup,dispatchGroup);
 assert.equal(find(await team.render({...query,dispatchGroup,workspace:'old'})),undefined);
 assert.equal(team.calls.length,1);
});

test('an existing business can read its granted workspace without a personal username',async()=>{
 const current=page({actor:{id:'member',role:'CUSTOMER',active:true,username_chosen:false,selected_business_workspace:{id:'workspace',permissions:{capacity:true}}}});
 const feed=find(await current.render({view:'private'}));
 assert.equal(feed.props.apiPath,'/api/business-workspaces/workspace/capacity');
 assert.equal(current.calls.length,1);
});

test('vehicle-number map links retain one authorized identity across refresh and reject malformed identities',async()=>{
 const actor={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'synthetic-business',membershipRevision:1,permissions:{capacity:true}}};
 for(const user of [null,actor]){
  const session=page({actor:user});
  const feed=find(await session.render({view:'private',vehicle:'lg-trk-f0102',routeScope:'PLANNED'}));
  for(const query of [session.calls[0],feed.props.query]){assert.equal(query.vehicle,'LG-VEH-F0102');assert.equal(query.routeScope,'PLANNED');}
  for(const bad of [{vehicle:'bad'},{vehicle:['LG-VEH-F0102','LG-VEH-O05']},{truck:'invalid'},{provider:'?' }]){
   const invalid=page({actor:user});const response=find(await invalid.render({view:'private',...bad}));
   assert.ok(response.props.initial.filterError);assert.equal(invalid.calls.length,0);
  }
 }
});

test('explicit directory and historic open links ignore private criteria for a guest or licensed broker',async()=>{
 const actor={id:'licensed-owner',role:'CUSTOMER',active:true,selected_business_workspace:{id:'workspace',kind:'BROKER',permissions:{capacity:true}}};
 function components(node){return !node?[]:Array.isArray(node)?node.flatMap(components):typeof node==='object'?[node,...components(node.props?.children)]:[];}
 for(const user of [null,actor])for(const view of ['directory','open']){
  const current=page({actor:user}),tree=components(await current.render({view,status:['EMPTY','FULL'],locationSource:'GPS',photoPresent:'true',vehicleCategory:'Pickup truck',q:'public carrier'}));
  const directory=tree.find(node=>node.type==='Directory');
  assert.equal(directory.props.initialQuery,'public carrier');
  assert.equal(directory.props.business,Boolean(user));
  assert.ok(!tree.some(node=>['SavedLanes','Feed','PrivateEntry'].includes(node.type)));
  assert.deepEqual(current.calls,[]);
 }
});

test('an explicit directory visit takes a provider to its directory tab without private vehicle state',async()=>{
 for(const view of ['open','directory'])for(const role of ['DRIVER','TRANSPORTER']){
  const current=page({actor:{id:'active-provider',role,active:true}});
  await assert.rejects(current.render({view,q:'some provider',truck:'legacy',status:'FULL'}),{message:'SYNTHETIC_REDIRECT:/app/home/market?q=some+provider'});
  assert.deepEqual(current.calls,[]);
 }
});

test('the legacy private workspace URL preserves duplicate filters for the destination to reject',async()=>{
 const previous=businessPage();
 await assert.rejects(previous.render({routeScope:['CURRENT','PLANNED'],view:['directory','open']}),error=>{
  const target=new URL(error.message.replace('SYNTHETIC_REDIRECT:',''),'http://localhost');
  assert.deepEqual(target.searchParams.getAll('view'),['private']);
  assert.deepEqual(target.searchParams.getAll('routeScope'),['CURRENT','PLANNED']);
  return true;
 });
 const current=page(),feed=find(await current.render({view:'private',routeScope:['CURRENT','PLANNED']}));
 assert.ok(feed.props.initial.filterError);assert.equal(current.calls.length,0);
});

test('slow dispatch data holds only the scoped map and empty-state actions, with one read',async()=>{
 let release;
 const capacityWait=new Promise(resolve=>{release=resolve;});
 const actor={id:'synthetic-owner',role:'CUSTOMER',active:true,selected_business_workspace:{
  id:'synthetic-team',membershipRevision:2,permissions:{capacity:true}
 }};
 const current=page({actor,capacityWait});
 const nodes=tree=>Array.isArray(tree)?tree.flatMap(nodes):tree?.props?[tree,...nodes(tree.props.children)]:[];
 try{
  const shell=await current.shell({view:'private'});
  const rendered=nodes(shell);
  assert.equal(rendered.find(node=>node.type==='PublicHeader').props.user.id,actor.id);
  assert.deepEqual(rendered.filter(node=>node.type==='Link').map(node=>node.props.href),['/?view=directory','/?view=private']);
  const regions=rendered.filter(node=>node.type==='Suspense');
  assert.equal(regions.length,2);
  assert.equal(regions[0].props.fallback,null);
  assert.equal(regions[1].props.fallback.props.kind,'map');
  assert.equal(current.calls.length,1);
  release();
  const map=regions[1].props.children,feed=await map.type(map.props);
  assert.equal(feed.type,'Feed');
  assert.equal(feed.props.apiPath,'/api/business-workspaces/synthetic-team/capacity');
  const actions=regions[0].props.children;
  assert.ok(nodes(await actions.type(actions.props)).some(node=>node.type==='PracticeEntry'));
  assert.equal(current.calls.length,1);
 }finally{release();}
});

test('leaving a partner vehicle preserves the team, group and proof criteria',async()=>{
 const id='11111111-1111-4111-8111-111111111111';
 const dispatchGroup='22222222-2222-4222-8222-222222222222';
 const actor={id:'member',role:'CUSTOMER',active:true,selected_business_workspace:{id,kind:'BROKER',membershipRevision:1,permissions:{capacity:true}}};
 const current=page({actor});
 const tree=await current.render({view:'private',workspace:id,provider:'partner',vehicle:'LG-VEH-F0102',dispatchGroup,routeScope:'CURRENT',photoMaxAgeHours:'24'});
 const entries=value=>!value?[]:Array.isArray(value)?value.flatMap(entries):typeof value==='object'?[value,...entries(value.props?.children)]:[];
 const path=entries(tree).find(node=>node.props?.['data-partner-scope']==='');
 const reset=entries(path).find(node=>node.type==='Link'&&node.props.href.startsWith('/?'));
 assert.ok(reset);
 assert.deepEqual(Object.fromEntries(new URL(reset.props.href,'http://localhost').searchParams),{
  view:'private',workspace:id,dispatchGroup,routeScope:'CURRENT',photoPresent:'true',photoMaxAgeHours:'24'
 });
});
