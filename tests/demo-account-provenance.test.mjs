import {formatWeekdayDate} from '../src/lib/date-calendar.js';
import * as publicTruckAuthority from '../src/lib/public-truck-authority.js';
import * as vehicleNumbers from '../src/lib/vehicle-number.js';
import {directoryContactLinks} from '../src/lib/directory-contact.js';
import {capacityCoverageLabel} from '../src/lib/capacity-coverage-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import {capacityLoadPreference} from '../src/lib/capacity-load-preferences.js';
import * as capacitySpace from '../src/lib/capacity-space-estimate.js';
import {capacityMatchMessages} from '../src/lib/capacity-offer-decision.js';
import {localizedSavedUpdate,localizedUpdateLabel} from '../src/lib/i18n/update-label.js';

const t=(message,values={})=>message.replace(/\{([^}]+)\}/g,(_,key)=>String(values[key]??''));
const badge={};
const badgeCode=ts.transpileModule(readFileSync('src/components/example-badge.tsx','utf8'),{
 compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText;
const badgeImports={'react/jsx-runtime':jsxRuntime,'./localization':{Text:({message})=>message},'./example-badge.module.css':{badge:'badge'}};
new Function('require','exports',badgeCode)(key=>badgeImports[key],badge);
const dependencies={
 '@/lib/date-calendar.js':{formatWeekdayDate},
 '@/lib/use-trip-time-reached':{useTripTimeReached:value=>Date.parse(value)<=Date.now()},
 '@/lib/public-truck-authority.js':publicTruckAuthority,
 react:{__esModule:true,default:React},
 './dispatch-vehicle-card.module.css':{__esModule:true,default:{}},
 './dispatch-readiness':{DispatchReadiness:({reading})=>t(reading.label,reading.values)},
 './dispatch-assignment-preview':{DispatchAssignmentPreview:()=>null},
 './tracking-detail-dialog':{TrackingDetailDialog:()=>null},
 '@/components/example-badge':badge,
 '@/lib/vehicle-number.js':vehicleNumbers,
 '@/lib/directory-contact.js':{directoryContactLinks},
 './profile-origin-navigation':{ProfileOriginLink:({href,children})=>jsxRuntime.jsx('a',{href,children})},
 '@/lib/capacity-coverage-label.js':{capacityCoverageLabel},'./capacity-coverage-indicators':{CapacityCoverageIndicators:()=>null},
 'react/jsx-runtime':jsxRuntime,'next/link':{__esModule:true,default:'a'},
 'lucide-react':{ArrowLeft:()=>null,X:()=>null,Gauge:()=>null,ChevronRight:()=>null,LockKeyhole:()=>null,ArrowUpRight:()=>null,ClipboardCheck:()=>null,FileText:()=>null,Phone:()=>null,Truck:()=>null},
 './localization':{Text:({message,values})=>t(message,values),useTranslation:()=>({t})},
 '@/lib/capacity-sharing':{capacitySharingLabel:()=>''},'@/lib/i18n/update-label.js':{localizedUpdateLabel,localizedSavedUpdate},'@/lib/capacity-offer-decision.js':{capacityMatchMessages},
 '@/lib/capacity-load-preferences':{capacityLoadPreference},'@/lib/capacity-space-estimate.js':capacitySpace,
 './truck-document-summary':{TruckDocumentSummary:()=>null},
 '@/lib/vehicle-configurations':{vehicleConfigurationImage:()=>'/vehicle-configurations/cargo-van.jpg'},
 './public-truck-presentation.module.css':{__esModule:true,default:{summary:'summary'}},
 './public-identity-image':{PublicIdentityImage:()=>null},
 './public-identity-image.module.css':{__esModule:true,default:{mapPerson:'person'}},
 './capacity-map-inspector.module.css':{__esModule:true,default:{vehicleHeader:'header'}},
 './partial-load-warning':{PartialLoadWarning:()=>null},'./truck-authority':{TruckAuthorityBadges:()=>null},'./example-cargo-photo':{ExampleCargoPhoto:()=>null},'./cargo-space-photo-panel':{BusinessCargoSpacePhoto:()=>null}
};
const summary={};
const summaryCode=ts.transpileModule(readFileSync('src/components/map-vehicle-summary.tsx','utf8'),{
 compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText;
new Function('require','exports',summaryCode)(key=>key==='./example-badge'?badge:dependencies[key],summary);
dependencies['./map-vehicle-summary']=summary;
const compiled=ts.transpileModule(readFileSync('src/components/map-truck-details.tsx','utf8'),{
 compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText;
const exported={};
new Function('require','exports',compiled)(name=>{
 assert.ok(Object.hasOwn(dependencies,name),'Unexpected component dependency '+name);return dependencies[name];
},exported);
test('Dispatch discloses unreviewed authority even when the vehicle can be shared',()=>{
 for(const compact of [true,false]){
  const render=authority=>renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{actions:{...actions,compact},truck:{...base,authority}}));
  assert.match(render({externallyShareable:true}),/Unverified vehicle/);
  assert.doesNotMatch(render({permission:{verified:true}}),/Unverified vehicle/);
 }
});
const actions={compact:false,dismiss:()=>{},signals:null,inspecting:false};
const base={provider_name:'Public provider',provider_handle:'public-provider',status:'EMPTY',assigned_driver_first_name:'Assigned',capacity_updated_label:'Updated today',location_updated_label:'Location updated today'};

test('a reservation is time limited, private and independent of who sees capacity',()=>{
 const end=new Date(Date.now()+86400000).toISOString();
 for(const compact of [true,false]){
  const render=(privateProfile,truck)=>renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{
    actions:{...actions,compact},privateProfile,truck:{...base,dedicated_until:end,...truck}
  }));
  assert.match(render(true,{}),/Reserved for your team until .* (AM|PM) EAT/);
  assert.doesNotMatch(render(true,{}),/Capacity shared only with your team/);
  assert.doesNotMatch(render(false,{}),/Reserved for your team/);
  for(const change of [{dispatch_unavailable:true},{dedicated_until:'invalid'},{dedicated_until:'2020-01-01T00:00:00Z'}]){
   assert.doesNotMatch(render(true,change),/Reserved for your team/);
  }
 }
});
test('Plan shift replaces only the active private reservation label and never duplicates it',()=>{
 const end=new Date(Date.now()+3600000).toISOString();
 for(const compact of [true,false]){
  const render=(privateProfile,patch={},inspecting=false)=>renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{
    actions:{...actions,compact,inspecting},privateProfile,truck:{...base,dedicated_until:end,...patch},
    planShift:label=>jsxRuntime.jsx('button',{children:label+' · Plan shift'}),
  }));
  const active=render(true);
  assert.equal(active.split('Reserved for your team').length,2);
  assert.match(active,/Plan shift/);
  assert.doesNotMatch(render(false),/Plan shift/);
  assert.doesNotMatch(render(true,{},true),/Plan shift/);
  assert.doesNotMatch(render(true,{dispatch_unavailable:true}),/Plan shift/);
  assert.doesNotMatch(render(true,{dedicated_until:'2020-01-01T00:00Z'}),/Plan shift/);
 }
});
test('an unavailable shared vehicle keeps its details without promising assignment or disclosing the reason',()=>{
 for(const compact of [true,false]){
  const render=blocked=>renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{
   actions:{...actions,compact},privateProfile:true,truck:{...base,dispatch_unavailable:blocked},
   workload:'team job list',startTrackingHref:'/assign-now',
  }));
  const locked=render(true);
  assert.match(locked,/Unavailable for new shipments/);
  assert.doesNotMatch(locked,/team job list|assign-now|Assign shipment|dedicated/i);
  assert.match(render(false),/assign-now/);
 }
});

test('web details label example vehicles and suppress their contact actions',()=>{
 const contacts={assigned_driver_phone:'+12025550100',contact_phone:'+12025550101'};
 const html=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{actions,truck:{...base,...contacts,account_is_demo:true,location_is_demo:false}}));
 assert.match(html,/>Example vehicle</);assert.match(html,/>Transporter profile</);assert.match(html,/Public provider/);assert.match(html,/Assigned/);
 assert.doesNotMatch(html,/tel:|1202555010[01]/);
 const disclosed=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{actions,truck:{...base,...contacts,account_is_demo:true},examplesDisclosed:true}));
 assert.match(disclosed,/data-example="vehicle"/);
 assert.match(disclosed,/aria-label="Public provider vehicle summary"/);
 assert.match(disclosed,/>Example vehicle</);
 assert.doesNotMatch(disclosed,/tel:/);
 for(const account_is_demo of [false,undefined,null,'true',1]){
  const normal=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{actions,privateProfile:true,truck:{...base,...contacts,account_is_demo,location_is_demo:true,user_metadata:{is_demo:true}}}));
  assert.doesNotMatch(normal,/Example vehicle/);
  assert.match(normal,/href="tel:\+12025550100"/);
  assert.match(normal,/Call driver/);
  assert.doesNotMatch(normal,/tel:\+12025550101|Call transporter/);
 }
 const fallback=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{actions,truck:{...base,contact_phone:contacts.contact_phone}}));
 assert.match(fallback,/href="tel:\+12025550101"/);
 assert.match(fallback,/Call transporter/);
 assert.doesNotMatch(fallback,/Call driver/);
 const publicContact=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{actions,truck:{...base,...contacts}}));
 assert.doesNotMatch(publicContact,/12025550100|Call driver/);
});

test('identity details point to the provider and keep route estimates and proof in the route inspector',()=>{
 const html=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{actions,truck:{...base,id:'signal',capacity_confirmation_needed:true,location_is_last_reported:true},privateProfile:true}));
 assert.match(html,/href="\/@public-provider\?truck=signal#vehicle"/);
 assert.doesNotMatch(html,/\/\@Assigned|Available space|Current route|Current trip photo|Last reported area/);
});

test('only the two trusted fixture namespaces identify an example account',async()=>{
 const {isExampleAccountMetadata}=await import('../src/lib/identity/example-account.js');
 const {nativePublicProvider}=await import('../src/lib/mobile/public-contract.js');
 for(const fixture_source of ['loadgistic','loadgistic-production-pilot-v1']){
  assert.equal(isExampleAccountMetadata({fixture_source}),true);
 }
 for(const metadata of [undefined,{fixture_source:'loadgistic-other'},{is_demo:true},{user_metadata:{fixture_source:'loadgistic'}}]){
  assert.equal(isExampleAccountMetadata(metadata),false);
 }
 assert.equal(nativePublicProvider({account_is_demo:true}).exampleAccount,true);
 for(const flag of ['true',1,false,null]){
  assert.equal(nativePublicProvider({account_is_demo:flag}).exampleAccount,false);
 }
});

test('compact example Dispatch offers partner actions without exposing a telephone number',()=>{
 const previewDispatchHref='/login?from=shared-capacity';
 const html=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{
  actions:{...actions,compact:true,signals:'Current route'},previewDispatchHref,
  truck:{...base,account_is_demo:true,assigned_driver_phone:'+12025550100',contact_phone:'+12025550101'}
 }));
 assert.equal(html.split('href="'+previewDispatchHref+'"').length-1,2);
 for(const label of ['Vehicle details','Call driver','Assign shipment','Capacity signals'])assert.ok(html.includes(label),label);
 assert.doesNotMatch(html,/tel:|1202555010|Connect with Transporter|Add to Network|Current route/);
});

test('a shared vehicle keeps the authorized tracking handoff and respects missing permissions',()=>{
 const truck={...base,id:'signal',platform_number:'LG-VEH-F0203',assigned_driver_phone:'+12025550100'};
 const props={truck,privateProfile:true,actions:{...actions,compact:true,signals:'Current route'}};
 const render=extra=>renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{...props,...extra}));
 const readOnly=render({previewDispatchHref:'/login?from=shared-capacity'});
 assert.match(readOnly,/href="tel:\+12025550100"/);
 assert.doesNotMatch(readOnly,/Start Tracking|Assign shipment|login\?|Connect with Transporter|Add to Network/);
 const authorized=render({startTrackingHref:'/app/business/tracking?vehicle=LG-VEH-F0203'});
 assert.match(authorized,/href="\/app\/business\/tracking\?vehicle=LG-VEH-F0203"/);
 assert.match(authorized,/Back to map/);
 assert.match(authorized,/Assign shipment/);
 assert.doesNotMatch(authorized,/Start Tracking/);
 const inspecting=render({startTrackingHref:'/app/business/tracking?vehicle=LG-VEH-F0203',actions:{...actions,compact:false,inspecting:true,routeTrackingVisible:true}});
 assert.doesNotMatch(inspecting,/Start Tracking|Assign shipment/);
 assert.match(inspecting,/href="tel:\+12025550100"/);
 const standalone=render({onProfile:true});
 assert.doesNotMatch(standalone,/Back to map|Back to results|Vehicle capacity profile/);
 const noPhone=render({truck:base});
 assert.match(noPhone,/Phone not published/);
 assert.doesNotMatch(noPhone,/tel:/);
});
