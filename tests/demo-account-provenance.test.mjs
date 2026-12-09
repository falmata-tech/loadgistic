import * as vehicleNumbers from '../src/lib/vehicle-number.js';
import {directoryContactLinks} from '../src/lib/directory-contact.js';
import {capacityCoverageLabel} from '../src/lib/capacity-coverage-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as jsxRuntime from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import {capacityLoadPreference} from '../src/lib/capacity-load-preferences.js';
import * as capacitySpace from '../src/lib/capacity-space-estimate.js';
import {capacityMatchMessages} from '../src/lib/capacity-offer-decision.js';
import {localizedSavedUpdate,localizedUpdateLabel} from '../src/lib/i18n/update-label.js';

const t=(message,values={})=>message.replace(/\{([^}]+)\}/g,(_,key)=>String(values[key]??''));
const dependencies={
 '@/lib/vehicle-number.js':vehicleNumbers,
 '@/lib/directory-contact.js':{directoryContactLinks},
 './profile-origin-navigation':{ProfileOriginLink:({href,children})=>jsxRuntime.jsx('a',{href,children})},
 '@/lib/capacity-coverage-label.js':{capacityCoverageLabel},'./capacity-coverage-indicators':{CapacityCoverageIndicators:()=>null},
 'react/jsx-runtime':jsxRuntime,'next/link':{__esModule:true,default:'a'},
 'lucide-react':{ArrowUpRight:()=>null,ClipboardCheck:()=>null,FileText:()=>null,Phone:()=>null,Truck:()=>null},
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
const compiled=ts.transpileModule(readFileSync('src/components/map-truck-details.tsx','utf8'),{
 compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText;
const exported={};
new Function('require','exports',compiled)(name=>{
 assert.ok(Object.hasOwn(dependencies,name),'Unexpected component dependency '+name);return dependencies[name];
},exported);
const base={provider_name:'Public provider',provider_handle:'public-provider',status:'EMPTY',assigned_driver_first_name:'Assigned',capacity_updated_label:'Updated today',location_updated_label:'Location updated today'};

test('web details label example vehicles and suppress their contact actions',()=>{
 const contacts={assigned_driver_phone:'+12025550100',contact_phone:'+12025550101'};
 const html=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{truck:{...base,...contacts,account_is_demo:true,location_is_demo:false}}));
 assert.match(html,/>Example vehicle</);assert.match(html,/>Transporter profile</);assert.match(html,/Public provider/);assert.match(html,/Assigned/);
 assert.doesNotMatch(html,/tel:|1202555010[01]/);
 const disclosed=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{truck:{...base,...contacts,account_is_demo:true},examplesDisclosed:true}));
 assert.doesNotMatch(disclosed,/>Example vehicle</);
 assert.match(disclosed,/aria-label="Public provider vehicle summary"/);
 assert.doesNotMatch(disclosed,/Example vehicle/);
 assert.doesNotMatch(disclosed,/tel:/);
 for(const account_is_demo of [false,undefined,null,'true',1]){
  const normal=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{privateProfile:true,truck:{...base,...contacts,account_is_demo,location_is_demo:true,user_metadata:{is_demo:true}}}));
  assert.doesNotMatch(normal,/Example vehicle/);
  assert.match(normal,/href="tel:\+12025550100"/);
  assert.match(normal,/Call driver/);
  assert.doesNotMatch(normal,/tel:\+12025550101|Call transporter/);
 }
 const fallback=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{truck:{...base,contact_phone:contacts.contact_phone}}));
 assert.match(fallback,/href="tel:\+12025550101"/);
 assert.match(fallback,/Call transporter/);
 assert.doesNotMatch(fallback,/Call driver/);
 const publicContact=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{truck:{...base,...contacts}}));
 assert.doesNotMatch(publicContact,/12025550100|Call driver/);
});

test('identity details point to the provider and keep route estimates and proof in the route inspector',()=>{
 const html=renderToStaticMarkup(jsxRuntime.jsx(exported.MapTruckIdentity,{truck:{...base,id:'signal',capacity_confirmation_needed:true,location_is_last_reported:true},privateProfile:true}));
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
