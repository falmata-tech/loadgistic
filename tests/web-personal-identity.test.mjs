import * as usernameInput from '../src/lib/username-input.js';
import * as networkReturn from '../src/lib/network-return-intent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as vehicleNumbers from '../src/lib/vehicle-number.js';
import * as seo from '../src/lib/seo.js';
import * as businessContext from '../src/lib/identity/business-context.js';
import * as username from '../src/lib/account-username.js';
import {browserRequest} from '../src/lib/browser-request.ts';
import {normalizePersonalName} from '../src/lib/personal-identity.js';
import * as transporterKinds from '../src/lib/transporter-kind.js';
import * as transporterSignupChoices from '../src/lib/transporter-signup-choices.js';
import {coverPosterPath} from '../src/lib/provider-cover-video.js';
import {providerStory} from '../src/lib/provider-story.js';

const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
function view(path,extra={}){
 const states=[],refs=[],effects=[];let si=0,ri=0;
 const react={cache:callback=>callback,useState(value){const n=si++;if(!(n in states))states[n]=value;return[states[n],value=>{states[n]=typeof value==='function'?value(states[n]):value;}];},useRef(value){const n=ri++;return refs[n]||(refs[n]={current:value});}};
 react.useEffect=callback=>effects.push(callback);
 const element=(type,props,key)=>typeof type==='function'?type(props||{}):({type,props:props||{},...(key===undefined?{}:{key})}),ports={'@/lib/username-input.js':usernameInput,'@/lib/vehicle-number.js':vehicleNumbers,react:{__esModule:true,default:react,...react},'@/components/display-date':{DisplayDate:'DisplayDate'},'react/jsx-runtime':{jsx:element,jsxs:element},'next/navigation':{useRouter:()=>({refresh(){}})},'lucide-react':new Proxy({},{get:(_target,key)=>key}),'@/lib/seo.js':seo,'./public-handle-input':{PublicHandleInput:props=>view('src/components/public-handle-input.tsx').render('PublicHandleInput',props)},'@/components/localization':{Localized:'Localized',Text:'Text'},'./public-identity-image.module.css':{default:{image:'identity-image',company:'company',person:'person',small:'small',normal:'normal',large:'large'}},...extra};
 ports['@/components/example-badge']={ExampleBadge:'ExampleBadge'};
 ports['@/lib/network-return-intent.js']=networkReturn;
 ports['@/lib/browser-request']={browserRequest};
 ports['@/lib/personal-identity.js']={normalizePersonalName};
 ports['@/lib/transporter-kind.js']=transporterKinds;
 ports['@/lib/transporter-signup-choices.js']=transporterSignupChoices;
 ports['./localization']={useTranslation:()=>({t:message=>message})};
 const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const exports={};new Function('require','exports',code)(key=>{assert.ok(key in ports,'Unexpected import '+key);return ports[key];},exports);
 return{render(name,props){si=ri=0;return exports[name](props);},hydrate(){while(effects.length)effects.shift()();}};
}
const actor={accountId:'local-test-actor',name:'Retained private family name',firstName:'Mary Jane',lastName:'',phone:'+251911000001',publicCallbackPhone:'+251911000002',canEditPublicContact:true};
test('provider identity labels and search help have native copy in every supported non-English language',()=>{
 const keys=['Account name','Account manager','Handle','Use your name or a name for your transport work.','Only your first name is shown as Account manager.','Name, manager or @username','Search by name, manager, @username or city.','No transporters match this search. Try a name, manager, @username or city.'];
 for(const locale of ['am','om']){const messages=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));for(const key of keys){assert.equal(typeof messages[key],'string',`${locale}:${key}`);assert.ok(messages[key].trim()&&messages[key]!==key,`${locale}:${key}`);}}
});
test('web account separates explicit public first name, private surname and private/public phones',()=>{
 const tree=view('src/components/account-details-form.tsx').render('AccountDetailsForm',actor),inputs=nodes(tree).filter(node=>node.type==='input'),byName=new Map(inputs.map(node=>[node.props.name,node.props]));
 for(const name of ['firstName','lastName','phone','publicCallbackPhone'])assert.ok(byName.has(name),name+' editor missing');
 assert.equal(byName.get('firstName').defaultValue,'Mary Jane');assert.equal(byName.get('lastName').defaultValue,'','Historical family name must not be guessed');
 assert.equal(byName.get('phone').defaultValue,actor.phone);assert.equal(byName.get('publicCallbackPhone').defaultValue,actor.publicCallbackPhone);
 assert.equal(byName.has('name'),false,'Retained private full name must not be resubmitted as new structured authority');
});
test('web account sends compound first name and an explicit callback clear through its actual submit handler',async()=>{
 const tree=view('src/components/account-details-form.tsx').render('AccountDetailsForm',actor),form=nodes(tree).find(node=>node.props.onSubmit),previousFetch=globalThis.fetch,previousFormData=globalThis.FormData,previousInput=globalThis.HTMLInputElement,calls=[];
 globalThis.HTMLInputElement=class{value='0';};const marker=new globalThis.HTMLInputElement(),element={elements:{namedItem:()=>marker}};
 globalThis.FormData=class{constructor(){this.fields=new Map([['firstName','Mary Jane'],['lastName','Bekele'],['phone',actor.phone],['publicCallbackPhone','']]);}get(key){return this.fields.get(key)??null;}has(key){return this.fields.has(key);}};
 globalThis.fetch=async(path,options)=>{calls.push([path,JSON.parse(options.body)]);return{ok:true,json:async()=>({ok:true})};};
 try{nodes(tree).find(node=>node.type==='input'&&node.props.name==='publicCallbackPhone').props.onChange({currentTarget:{form:element}});assert.equal(marker.value,'1');await form.props.onSubmit({preventDefault(){},currentTarget:element});assert.deepEqual(calls,[['/api/account/details',{expectedAccountId:actor.accountId,firstName:'Mary Jane',lastName:'Bekele',phone:actor.phone,publicCallbackPhone:''}]]);assert.equal(marker.value,'0');}finally{globalThis.fetch=previousFetch;globalThis.FormData=previousFormData;if(previousInput===undefined)delete globalThis.HTMLInputElement;else globalThis.HTMLInputElement=previousInput;}
});
test('untouched historical blank callback is omitted, while an explicit repeated blank remains authoritative',async()=>{
 const previousFetch=globalThis.fetch,previousFormData=globalThis.FormData,previousInput=globalThis.HTMLInputElement,calls=[];
 globalThis.HTMLInputElement=class{value='0';};const marker=new globalThis.HTMLInputElement(),element={elements:{namedItem:()=>marker}};
 globalThis.FormData=class{get(key){return{firstName:'Mary Jane',lastName:'',phone:actor.phone,publicCallbackPhone:''}[key]??null;}};
 globalThis.fetch=async(_path,options)=>{calls.push(JSON.parse(options.body));return{ok:true,json:async()=>({ok:true})};};
 try{
  const runtime=view('src/components/account-details-form.tsx'),tree=runtime.render('AccountDetailsForm',{...actor,publicCallbackPhone:''}),form=nodes(tree).find(node=>node.props.onSubmit);
  await form.props.onSubmit({preventDefault(){},currentTarget:element});assert.equal('publicCallbackPhone'in calls[0],false);
  nodes(tree).find(node=>node.type==='input'&&node.props.name==='publicCallbackPhone').props.onChange({currentTarget:{form:element}});
  await form.props.onSubmit({preventDefault(){},currentTarget:element});assert.equal(calls[1].publicCallbackPhone,'');
 }finally{globalThis.fetch=previousFetch;globalThis.FormData=previousFormData;if(previousInput===undefined)delete globalThis.HTMLInputElement;else globalThis.HTMLInputElement=previousInput;}
});
test('a company account keeps its separate business callback out of personal account submission',async()=>{
 const tree=view('src/components/account-details-form.tsx').render('AccountDetailsForm',{...actor,canEditPublicContact:false});
 assert.equal(nodes(tree).some(node=>node.type==='input'&&node.props.name==='publicCallbackPhone'),false);
});
test('web identity image keeps company/person blanks distinct and failed photos fall back without stock portraits',()=>{
 const runtime=view('src/components/public-identity-image.tsx');
 const company=runtime.render('PublicIdentityImage',{kind:'company',label:'Transport company'}),person=runtime.render('PublicIdentityImage',{kind:'person',label:'Driver'});
 assert.ok(nodes(company).some(node=>node.type==='Building2'));assert.ok(nodes(person).some(node=>node.type==='UserRound'));
 const unnamed=runtime.render('PublicIdentityImage',{kind:'person',label:''});assert.equal(unnamed.props.role,undefined);assert.equal(unnamed.props['aria-hidden'],true);
 let tree=runtime.render('PublicIdentityImage',{kind:'person',label:'Driver',path:'/api/public/driver-portraits/00000000-0000-4000-8000-000000000001'}),photo=nodes(tree).find(node=>node.type==='img');assert.ok(photo);photo.props.onError();
 tree=runtime.render('PublicIdentityImage',{kind:'person',label:'Driver',path:photo.props.src});assert.equal(nodes(tree).some(node=>node.type==='img'),false);assert.ok(nodes(tree).some(node=>node.type==='UserRound'));
});
function profilePorts(provider){
 return {'@/lib/tracking-sessions/dispatch-access':{dispatchAuthority:async(actor,workspace)=>{
  assert.equal(actor,workspace.actorId);
  return {allowed:false,unavailable:false};
 }},'@/lib/server/demo-dispatch-providers':{readDemoDispatchProviders:async()=>[]},'@/lib/partner-workspace.js':{managePartnersHref:()=>'/app/network'},'@/lib/account-directory':{},'@/lib/provider-story.js':{providerStory},'@/lib/provider-cover-video.js':{coverPosterPath},'@/components/record-task-dialog':{RecordTaskDialog:'RecordTaskDialog'},'@/components/provider-profile-record.module.css':{default:{}},'@/lib/account-username.js':username,'@/lib/identity/business-context.js':businessContext,'@/components/profile-origin-navigation':{ProfileReturnLink:'ProfileReturnLink'},'@/components/map-truck-details':{MapTruckDetails:'MapTruckDetails'},'@/lib/business-capacity/supabase':{},'@/lib/capacity-market.js':{},'@/components/transporter-directory':{TransporterDirectory:'Directory'},'@/components/public-capacity-feed':{PublicCapacityFeed:'PublicCapacityFeed'},'next/navigation':{notFound(){throw Error('NOT_FOUND');},redirect(path){throw Error('REDIRECT '+path);}},'next/link':{__esModule:true,default:'Link'},'@/components/public-header':{PublicHeader:'PublicHeader'},'@/components/truck-authority':{ProviderTruckSummary:'ProviderTruckSummary'},'@/components/provider-intro-video':{ProviderIntroVideo:'ProviderIntroVideo'},'@/components/verification-badges':{VerificationBadges:'VerificationBadges'},'@/components/content-safety':{ContentSafety:'ContentSafety'},'@/components/public-identity-image':{PublicIdentityImage:'PublicIdentityImage'},'@/lib/public-provider.js':{getPublicProvider:async()=>provider}};
}

test('a gated logistics profile keeps one sign-in with its return while examples and errors retain the header',async()=>{
 const handle='synthetic-team';
 let result={items:[]};
 const runtime=view('src/app/for-transporters/logistics-providers/[handle]/page.tsx',{
  ...profilePorts(null),
  '@/lib/auth':{getCurrentUser:async()=>null},
  '@/lib/logistics-public-profile/server':{readLogisticsDirectory:async()=>{if(!result)throw Error('Offline');return result;}},
  '@/lib/logistics-directory-links':await import('../src/lib/logistics-directory-links.ts'),
  '@/lib/i18n/marketing-routing.js':await import('../src/lib/i18n/marketing-routing.js'),
  '@/lib/known-account-links.js':await import('../src/lib/known-account-links.js'),
  '@/lib/i18n/core.js':{LOCALE_COOKIE:'locale',supportedLocale:()=> 'en'},
  'next/headers':{cookies:async()=>new Map()},
  '@/components/public-logistics-connect':{},'@/lib/provider-workspace.js':{},
  '@/components/logistics-choices':{OfferingSummary:'OfferingSummary'},'../directory.module.css':{default:{}}
 });
 const render=async()=>nodes(await runtime.render('default',{params:Promise.resolve({handle}),searchParams:Promise.resolve({})}));
 const gated=await render();
 assert.equal(gated.find(node=>node.type==='PublicHeader').props.hideSignInAction,true);
 assert.deepEqual(gated.filter(node=>node.props.href?.startsWith('/login')).map(node=>node.props.href),[
  networkReturn.networkLoginHref(networkReturn.networkProviderIntent(handle),'partner-discovery')
 ]);
 result={items:[{handle,name:'Example team',example:true}]};
 const example=await render();
 assert.equal(example.find(node=>node.type==='PublicHeader').props.hideSignInAction,false);
 assert.equal(example.find(node=>node.props.href?.startsWith('/login')).props.href,'/login?from=partner-discovery');
 result=null;
 const failed=await render();
 assert.equal(failed.find(node=>node.type==='PublicHeader').props.hideSignInAction,false);
 assert.ok(failed.some(node=>node.props.message==='Try again'));
});

test('guest profiles require a managed demo while members see the permitted identity, story and cover video',async()=>{
 const provider={provider_kind:'SELF_MANAGED_DRIVER',provider_kind_label:'Independent driver',name:'Public first name',handle:'existing-handle',headline:'PRIVATE-HEADLINE',about:'PRIVATE-ABOUT',contact_phone:'+251911000002',contact_whatsapp:'+251911000003',contact_email:'personal@example.test',contact_website:'https://personal.example.test',youtube_video_id:'abc123Def45',city:'City',fleet_page:{total:0,page:1,pageSize:12,pageCount:1},reviews:[],review_count:0,verification_badges:[]};
 const ports=profilePorts(provider);
 let viewer=null;
 const runtime=view('src/app/providers/[handle]/page.tsx',{
  ...ports,'@/lib/auth':{getCurrentUser:async()=>viewer}
 }),props={params:Promise.resolve({handle:provider.handle}),searchParams:Promise.resolve({})};
 const restricted=await runtime.render('default',props);
 assert.ok(nodes(restricted).some(node=>node.props.message==='Sign in to view this profile.'));
 assert.equal(nodes(restricted).find(node=>node.type==='PublicHeader').props.hideSignInAction,true);
 assert.deepEqual(nodes(restricted).filter(node=>node.props.href?.startsWith('/login')).map(node=>node.props.href),[
  networkReturn.networkLoginHref('/@'+provider.handle)
 ]);
 assert.ok(!JSON.stringify(restricted).includes(provider.contact_phone));
 assert.ok(!JSON.stringify(restricted).includes(provider.name));
 assert.deepEqual(await runtime.render('generateMetadata',props),seo.privatePageMetadata('Transporter profile'));
 viewer={id:'reader',role:'TRANSPORTER'};
 let tree=await runtime.render('default',props),serialized=JSON.stringify(tree);
 for(const value of [provider.headline,provider.about,provider.contact_whatsapp,provider.contact_email,provider.contact_website,provider.youtube_video_id])assert.ok(!serialized.includes(value),'Personal extra field rendered: '+value);
 assert.ok(serialized.includes(provider.contact_phone));assert.ok(serialized.includes(provider.name));
 provider.account_name='Chosen public account';provider.manager_name='Mary';provider.full_name='PRIVATE-FATHER-NAME';
 tree=await runtime.render('default',props);serialized=JSON.stringify(tree);
 assert.equal(nodes(tree).find(node=>node.type==='h1').props.children,'Chosen public account');assert.ok(serialized.includes('Mary'));assert.ok(serialized.includes('Account manager'));assert.ok(!serialized.includes(provider.full_name));
 provider.provider_kind='FLEET_TRANSPORTER';tree=await runtime.render('default',props);serialized=JSON.stringify(tree);
 assert.equal(nodes(tree).find(node=>node.type==='PublicIdentityImage').props.label,`${provider.name} transporter profile`);
 assert.equal(nodes(tree).some(node=>node.type==='Directory'),true);
 assert.equal(nodes(tree).some(node=>node.props.href==='#fleet'),false);
 provider.account_is_demo=true;
 viewer.hide_examples=true;
 await assert.rejects(runtime.render('default',props),/NOT_FOUND/);
 viewer=null;
 const demoTree=await runtime.render('default',props);
 assert.deepEqual(nodes(demoTree).filter(node=>node.type==='Directory').map(node=>node.props.handle),[provider.handle]);
 assert.ok(nodes(demoTree).some(node=>node.type==='ExampleBadge'));
 assert.equal(JSON.stringify(demoTree).includes(provider.contact_phone),false);
 viewer={id:'reader',role:'TRANSPORTER'};
 provider.account_is_demo=false;
 assert.ok(!nodes(tree).some(node=>node.props.className==='provider-fleet-disclosure'));
 const tasks=nodes(tree).filter(node=>node.type==='RecordTaskDialog');
 assert.ok(JSON.stringify(nodes(tree).find(node=>node.props.className?.startsWith('provider-profile-about '))).includes(provider.about));
 assert.ok(!tasks.some(node=>node.props.triggerLabel==='Read full story'));
 assert.ok(nodes(tasks.find(node=>node.props.title==='Account documents')).some(node=>node.type==='Text'&&node.props.message==='No reviewed account documents yet.'));
 assert.equal(nodes(tree).find(node=>node.type==='ProviderIntroVideo').props.videoId,provider.youtube_video_id);

 for(const value of [provider.headline,provider.about,provider.contact_whatsapp.replace(/\D/g,''),provider.contact_email,provider.contact_website,provider.youtube_video_id])assert.ok(serialized.includes(value),'Company field removed: '+value);
 provider.about=('ከተማ እና ጭነት Road freight across our established service area. '.repeat(8)+'\n\nThe full story preserves this last paragraph.').trim();
 tree=await runtime.render('default',props);
 const story=nodes(tree).find(node=>node.props.className?.startsWith('provider-profile-about '));
 const preview=nodes(story).find(node=>node.type==='p').props.children;
 assert.ok(preview.endsWith('…')&&Array.from(preview).length<=221);
 const full=nodes(story).find(node=>node.type==='RecordTaskDialog');
 assert.equal(full.props.triggerLabel,'Read full story');
 assert.equal(full.props.keepMounted,false);
 assert.equal(full.props.children.props.children,provider.about);
});
test('web signup separates chosen public identity from private manager details and driving choice',()=>{
 const runtime=view('src/components/provider-signup-details-form.tsx');let tree=runtime.render('ProviderSignupDetailsForm',{});
 const fields=()=>new Map(nodes(tree).filter(node=>node.type==='input').map(node=>[node.props.name,node.props]));
 const choices=()=>nodes(tree).filter(node=>node.type==='input'&&node.props.name==='transporterType');
 assert.equal(fields().get('applicationType').value,'TRANSPORT_PROVIDER');assert.equal(fields().get('accountName').required,true);assert.equal(fields().get('accountName').autoComplete,'nickname');assert.equal(fields().get('handle').required,true);assert.equal(fields().get('handle').autoComplete,'username');assert.equal(fields().has('businessName'),false);assert.equal(fields().has('managerName'),false);
 assert.equal(fields().has('drivesTruck'),false);
 assert.equal(fields().get('handle').pattern,String.raw`[a-z0-9][a-z0-9_\-]{1,63}`);assert.equal(fields().get('lastName').required,undefined);
 assert.deepEqual(choices().map(node=>node.props.value),['FLEET_TRANSPORTER','OWNER_OPERATOR','SELF_MANAGED_DRIVER']);
 assert.ok(choices().every(node=>node.props.required&&node.props.disabled&&!node.props.checked));
 runtime.hydrate();tree=runtime.render('ProviderSignupDetailsForm',{});
 choices()[0].props.onChange({currentTarget:{}});tree=runtime.render('ProviderSignupDetailsForm',{});assert.equal(fields().get('drivesTruck').disabled,false);
 choices()[1].props.onChange({currentTarget:{}});tree=runtime.render('ProviderSignupDetailsForm',{});assert.equal(fields().has('drivesTruck'),false);
 for(const key of ['firstName','lastName','phone'])assert.ok(fields().has(key));const form=nodes(tree).find(node=>node.type==='form');assert.equal(form.props.action,'/api/applications');assert.equal(form.props.method,'post');
});
test('comparing transporter types preserves separate fleet and driver username drafts',()=>{
 const old=globalThis.HTMLInputElement;
 try{
  globalThis.HTMLInputElement=class {};
  const input=new HTMLInputElement();input.value='solo-name';
  const viewState=view('src/components/provider-signup-details-form.tsx');
  const change=value=>{
   const tree=viewState.render('ProviderSignupDetailsForm',{username:'solo-name'});
   nodes(tree).find(node=>node.type==='input'&&node.props.value===value).props.onChange({currentTarget:{form:{elements:{namedItem:()=>input}}}});
   return input.value;
  };
  assert.equal(change('FLEET_TRANSPORTER'),'');
  input.value='freight-fleet';
  assert.equal(change('OWNER_OPERATOR'),'solo-name');
  input.value='revised-name';
  assert.equal(change('SELF_MANAGED_DRIVER'),'revised-name');
  assert.equal(change('FLEET_TRANSPORTER'),'freight-fleet');
  assert.equal(change('OWNER_OPERATOR'),'revised-name');
 }finally{if(old===undefined)delete globalThis.HTMLInputElement;else globalThis.HTMLInputElement=old;}
});

test('public account identity and private manager fields remain editable before hydration',()=>{
 const runtime=view('src/components/provider-signup-details-form.tsx');let tree=runtime.render('ProviderSignupDetailsForm',{});
 for(const name of ['accountName','handle','firstName','lastName','phone']){const field=nodes(tree).find(node=>node.type==='input'&&node.props.name===name);assert.equal(field.props.value,undefined);assert.equal(field.props.disabled,undefined);}
 runtime.hydrate();tree=runtime.render('ProviderSignupDetailsForm',{});assert.ok(nodes(tree).some(node=>node.type==='input'&&node.props.name==='accountName'));
});
test('own custom-image previews vary by subject and version while personal profile fields stay bounded',async()=>{
 let page={id:'00000000-0000-4000-8000-000000000001',profile_image_is_custom:true,profile_image_url:'/api/public/providers/first/image?v=old',profile_image_updated_at:'2026-10-13T15:00:00Z',name:'First',published:false};
 const ports={'next/link':{__esModule:true,default:'Link'},'next/navigation':{redirect(){throw Error('REDIRECT');}},'@/lib/auth':{},'@/lib/verification.js':{getVerificationCenter:async()=>({subjects:[]})},'@/components/subject-documents':{SubjectDocuments:'SubjectDocuments'},'@/lib/provider-profile.js':{getOwnCompanyPage:async()=>page},'@/components/page-header':{PageHeader:'PageHeader'},'@/components/flash':{Flash:'Flash'},'@/components/ethiopia-place-input':{EthiopiaPlaceInput:'EthiopiaPlaceInput'},'@/lib/provider-regions.js':{PROVIDER_REGIONS:[]},'@/lib/upload-policy.js':{privateUploadMaxMebibytes:()=>8},'./public-identity-image':{PublicIdentityImage:'PublicIdentityImage'},'./workspace-task-dialog':{WorkspaceTaskDialog:'WorkspaceTaskDialog'},'./provider-corridors':{ProviderCorridors:'Corridors'},'./account-workspace.module.css':{default:{}}};
 ports['./provider-contact-options']={ProviderContactOptions:'ContactOptions'};
 const runtime=view('src/components/provider-profile-workspace.tsx',ports),user={provider_handle:'existing-person',driver_kind:'INDEPENDENT'};
 let tree=await runtime.render('ProviderProfileWorkspace',{user,embedded:true}),image=nodes(tree).find(node=>node.type==='PublicIdentityImage');
 const profileHeader=nodes(tree).find(node=>node.props?.['aria-labelledby']==='provider-profile-name');
 const tasks=nodes(profileHeader).filter(node=>node.type==='WorkspaceTaskDialog');
 const photo=tasks.find(node=>node.props.triggerLabel==='Change photo');
 const profile=tasks.find(node=>node.props.triggerLabel==='Edit profile');
 assert.ok(photo&&profile);
 assert.equal(nodes(photo).some(node=>node===profile),false);
 assert.equal(nodes(profile).some(node=>node===photo),false);
 const photoForms=nodes(photo).filter(node=>node.type==='form');
 assert.deepEqual(photoForms.map(form=>form.props.action),['/api/company-page/image','/api/company-page/image']);
 assert.deepEqual(nodes(profile).filter(node=>node.type==='form').map(form=>form.props.action),['/api/company-page']);
 assert.equal(nodes(profile).some(node=>node.props?.type==='file'),false);
 assert.equal(nodes(photo).some(node=>node.props?.name==='accountName'),false);
 assert.equal(nodes(tree).some(node=>node.type==='ContactOptions'),false);
 const first=image;assert.equal(image.props.path,`/api/company-page/image?v=${encodeURIComponent(page.profile_image_updated_at)}&preview=${page.id}`);assert.equal(image.key,`${page.id}:${page.profile_image_updated_at}`);
 const names=nodes(tree).filter(node=>['input','textarea','select'].includes(node.type)).map(node=>node.props.name);
 for(const name of ['headline','about','contactPhone','contactWhatsapp','contactEmail','contactWebsite'])assert.equal(names.includes(name),false);
 assert.ok(names.includes('published'));assert.ok(names.includes('baseRegionCode'));assert.ok(nodes(tree).some(node=>node.type==='EthiopiaPlaceInput'&&node.props.placeRefName==='basePlaceRef'));
 page={...page,id:'00000000-0000-4000-8000-000000000002'};tree=await runtime.render('ProviderProfileWorkspace',{user,embedded:true});image=nodes(tree).find(node=>node.type==='PublicIdentityImage');assert.notEqual(image.props.path,first.props.path);assert.notEqual(image.key,first.key);
 const second=image;page={...page,profile_image_updated_at:'2026-10-13T15:01:00Z'};tree=await runtime.render('ProviderProfileWorkspace',{user,embedded:true});image=nodes(tree).find(node=>node.type==='PublicIdentityImage');assert.notEqual(image.props.path,second.props.path);assert.notEqual(image.key,second.key);
 page={...page,profile_image_is_custom:false,profile_image_url:'/images/transporters/approved-preset.png',show_contact_phone:true,show_contact_website:true};tree=await runtime.render('ProviderProfileWorkspace',{user:{organization_id:'company',organization_handle:'existing-company'},embedded:true});image=nodes(tree).find(node=>node.type==='PublicIdentityImage');assert.equal(image.props.path,page.profile_image_url);assert.equal(image.props.kind,'company');
 const contacts=nodes(tree).find(node=>node.type==='ContactOptions');
 assert.equal(contacts.props.selected,2);
 const toggles=nodes(contacts).filter(node=>node.props?.type==='checkbox');
 assert.deepEqual(toggles.filter(node=>node.props.defaultChecked).map(node=>node.props.name),['showContactPhone','showContactWebsite']);
 assert.equal(toggles.length,4);
 const limits=Object.fromEntries(nodes(contacts).filter(node=>node.props?.maxLength).map(node=>[node.props.name,node.props.maxLength]));
 assert.deepEqual(limits,{contactPhone:80,contactWhatsapp:80,contactEmail:254,contactWebsite:500});
 for(const name of ['contactPhone','contactWhatsapp','contactEmail','contactWebsite'])assert.ok(nodes(tree).some(node=>['input','Localized'].includes(node.type)&&node.props.name===name));
 for(const name of ['headline','about'])assert.ok(nodes(tree).some(node=>node.type==='Localized'&&node.props.name===name));
});
test('signup waits for handlers before role selection or submission while name drafts stay editable',()=>{
 const runtime=view('src/components/provider-signup-details-form.tsx');let tree=runtime.render('ProviderSignupDetailsForm',{selectedType:'TRANSPORT_COMPANY'});
 for(const node of nodes(tree).filter(node=>node.type==='input'&&node.props.type==='radio'||node.type==='button'&&node.props.type==='submit'))assert.equal(node.props.disabled,true);
 assert.equal(nodes(tree).find(node=>node.type==='input'&&node.props.name==='firstName').props.disabled,undefined);
 runtime.hydrate();tree=runtime.render('ProviderSignupDetailsForm',{selectedType:'TRANSPORT_COMPANY'});
 for(const node of nodes(tree).filter(node=>node.type==='input'&&node.props.type==='radio'||node.type==='button'&&node.props.type==='submit'))assert.equal(node.props.disabled,false);
});

test('web handles normalize a pasted @name and case without changing canonical validation',()=>{
 const tree=view('src/components/public-handle-input.tsx').render('PublicHandleInput',{name:'handle',required:true}),input={value:'@Blue-ROAD'};tree.props.onInput({currentTarget:input});assert.equal(input.value,'blue-road');assert.equal(tree.props.minLength,2);assert.equal(tree.props.maxLength,64);assert.equal(tree.props.pattern,String.raw`[a-z0-9][a-z0-9_\-]{1,63}`);
});

test('the profile server retries a transient authorized vehicle read within its original audience and handle',async()=>{
 const provider={handle:'directory-test',account_is_demo:true,provider_kind:'FLEET_TRANSPORTER',name:'Example fleet',fleet_page:{total:0,page:1,pageSize:12,pageCount:1},reviews:[],review_count:0,verification_badges:[]};
 const workspace={id:'chosen-workspace',actorId:'actor',actorRole:'CUSTOMER',permissions:{capacity:true},membershipRevision:1};
 const authorized={id:'actor',active:true,role:'CUSTOMER',platform_role:'SHIPPER',username_chosen:true,selected_business_workspace:workspace,business_workspaces:[workspace]};
 const fallback='REDIRECT /@'+provider.handle+'#fleet';
 for(const [viewer,result,expected,readsExpected] of [
  [null,'BUSINESS_UNAVAILABLE',fallback,0],[{...authorized,role:'SUPPORT'},'sample',fallback,0],
  [{...authorized,username_chosen:false},'sample','private',1],
  [authorized,'BUSINESS_UNAVAILABLE','retry',1],[authorized,'BUSINESS_FORBIDDEN',fallback,1],[authorized,'missing',fallback,1],
  [authorized,'cross-provider',fallback,1],[authorized,'sample','private',1]
 ]){
  let reads=0;
  const read=async(actor,workspaceId,filters)=>{
   reads++;assert.equal(actor,'actor');assert.equal(workspaceId,workspace.id);
   assert.deepEqual(filters,{provider:provider.handle,vehicle:'LG-VEH-F0102'});
   if(result.startsWith('BUSINESS_'))throw Error(result);
   return {items:result==='missing'?[]:[{id:'report',provider_handle:result==='cross-provider'?'other-provider':provider.handle,platform_number:'LG-VEH-F0102',account_is_demo:true}]};
  };
  const runtime=view('src/app/providers/[handle]/page.tsx',{...profilePorts(provider),'@/lib/auth':{getCurrentUser:async()=>viewer},'@/lib/business-capacity/supabase':{listBusinessCapacity:read}});
  const render=()=>runtime.render('default',{params:Promise.resolve({handle:provider.handle}),searchParams:Promise.resolve({vehicle:'LG-TRK-F0102',example:'1'})});
  if(expected.startsWith('REDIRECT'))await assert.rejects(render(),error=>error.message.startsWith(expected));
  else{
   const feed=nodes(await render()).find(node=>node.type==='PublicCapacityFeed').props;
   assert.equal(feed.apiPath,'/api/business-workspaces/chosen-workspace/capacity');assert.deepEqual(feed.query,{provider:provider.handle,vehicle:'LG-VEH-F0102'});
   assert.equal(feed.trackingAllowed,false);
   assert.equal(feed.initial.items.length,expected==='retry'?0:1);assert.equal(Boolean(feed.initial.loadError),expected==='retry');
  }
  assert.equal(reads,readsExpected);
 }
});

test('a historical personal alias on a business membership does not create a public profile or private alias redirect',async()=>{
 for(const role of ['CUSTOMER','SHIPPER','RECEIVER']){
  const viewer={id:'actor',active:true,role,username_chosen:true,username:'legacy-member'};
  const runtime=view('src/app/providers/[handle]/page.tsx',{...profilePorts(null),'@/lib/auth':{getCurrentUser:async()=>viewer}});
  await assert.rejects(runtime.render('default',{params:Promise.resolve({handle:'legacy-member'}),searchParams:Promise.resolve({})}),{message:'NOT_FOUND'});
 }
});
test('full transporter profiles avoid duplicate connection requests and keep workspace boundaries',async()=>{
 const provider={name:'Fleet A',handle:'fleet-a',provider_kind:'FLEET_TRANSPORTER',account_name:'Fleet A',account_is_demo:false,fleet_page:{total:0,page:1,pageSize:12,pageCount:1},reviews:[],review_count:0,verification_badges:[]};
 const workspace={id:'16000000-0000-4000-8000-000000000044',example:false,actorId:'actor',actorRole:'CUSTOMER',permissions:{capacity:true,team:true},membershipRevision:4};
 const viewer={id:'actor',active:true,role:'CUSTOMER',platform_role:'SHIPPER',selected_business_workspace:workspace,business_workspaces:[workspace]};
 for(const status of ['NEW','PENDING','ACCEPTED','UNAVAILABLE']){
  const runtime=view('src/app/providers/[handle]/page.tsx',{
   ...profilePorts(provider),'@/lib/auth':{getCurrentUser:async()=>viewer},
   '@/lib/account-directory':{accountDirectoryPort:(_,options)=>({
    transporterRelationship:async(actor,handle)=>{
     assert.equal(actor,'actor');assert.equal(handle,'fleet-a');assert.equal(options.scope.id,workspace.id);
     if(status==='UNAVAILABLE')throw Error('unavailable');
     return status;
    }
   })}
  });
  const tree=await runtime.render('default',{params:Promise.resolve({handle:provider.handle}),searchParams:Promise.resolve({})});
  const labels=nodes(tree).map(item=>item.props?.message);
  assert.equal(labels.includes('Add to Network'),status==='NEW');
  assert.equal(labels.includes('Connected'),status==='ACCEPTED');
  assert.equal(labels.includes('Pending'),status==='PENDING');
  assert.equal(labels.includes('Shared vehicles'),status==='ACCEPTED');
  assert.equal(nodes(tree).find(node=>node.type==='Directory').props.partnerDispatchHref,
    status==='ACCEPTED'?'/?view=private&provider=fleet-a&workspace='+workspace.id:undefined);
  assert.equal(labels.includes('Manage partners'),status==='PENDING'||status==='ACCEPTED');
  const directory=nodes(tree).find(node=>node.type==='Directory').props;
  // The same team permission allows a pending request to be managed.
  // A new request can only be initiated with a server-resolved destination.
  assert.equal(Boolean(directory.profileConnectHref),status==='NEW');
  assert.equal(directory.profilePending,status==='PENDING');
  if(status==='PENDING'||status==='NEW')assert.equal(directory.canRequestConnection,true);
 }
});

test('a dispatcher without team-management permission can follow a partner without managing it',async()=>{
 const provider={name:'Fleet A',handle:'fleet-a',provider_kind:'FLEET_TRANSPORTER',account_name:'Fleet A',account_is_demo:false,fleet_page:{total:1,page:1,pageSize:12,pageCount:1},reviews:[],review_count:0,verification_badges:[]};
 for(const capacity of [true,false]){
  const workspace={id:'16000000-0000-4000-8000-000000000044',example:false,actorId:'actor',actorRole:'CUSTOMER',permissions:{capacity,team:false},membershipRevision:4};
  const viewer={id:'actor',active:true,role:'CUSTOMER',platform_role:'SHIPPER',selected_business_workspace:workspace,business_workspaces:[workspace]};
  const requested=[];
  const runtime=view('src/app/providers/[handle]/page.tsx',{
   ...profilePorts(provider),'@/lib/auth':{getCurrentUser:async()=>viewer},
   '@/lib/account-directory':{accountDirectoryPort:(_,options)=>({
    transporterRelationship:async()=>{requested.push(options.scope.id);return 'ACCEPTED';}
   })}
  });
  const tree=await runtime.render('default',{params:{handle:provider.handle},searchParams:{from:'dispatch'}});
  const labels=nodes(tree).map(item=>item.props?.message);
  assert.deepEqual(requested,capacity?[workspace.id]:[]);
  assert.equal(labels.includes('Connected'),capacity);
  assert.equal(labels.includes('Shared vehicles'),capacity);
  assert.equal(labels.includes('Manage partners'),false);
  assert.equal(labels.includes('Add to Network'),false);
  assert.equal(nodes(tree).find(node=>node.type==='Directory').props.canRequestConnection,false);
 }
});

test('profile contact disclosure preserves edits and reveals invalid fields without suppressing native validation',()=>{
 const runtime=view('src/components/provider-contact-options.tsx',{
  './disclosure-summary':{DisclosureSummary:'DisclosureSummary'},
  './account-workspace.module.css':{default:{}},
 });
 const draft={type:'input',props:{name:'contactEmail',value:'unfinished@'}};
 const render=()=>runtime.render('ProviderContactOptions',{selected:1,children:draft});
 const disclosure=render();
 assert.equal(disclosure.type,'details');
 assert.equal(disclosure.props.open,undefined);
 assert.equal(disclosure.props.children[0].type,'DisclosureSummary');
 assert.equal(disclosure.props.children[1],draft);
 const currentTarget={open:false,querySelectorAll:selector=>{
  assert.equal(selector,'input[type="checkbox"]:checked');
  return {length:3};
 }};
 disclosure.props.onChange({currentTarget});
 const updated=render();
 assert.equal(updated.props.children[1],draft);
 assert.ok(nodes(updated).some(node=>node.type==='span'&&node.props.children.includes(3)));
 updated.props.onInvalidCapture({currentTarget});
 assert.equal(currentTarget.open,true);
 assert.equal(draft.props.value,'unfinished@');
});

test('a preview source cannot create a connection on a real or unlisted transporter profile',async()=>{
 const partner={name:'Fleet A',account_name:'Fleet A',handle:'fleet-a',provider_kind:'FLEET_TRANSPORTER',account_is_demo:true,
   fleet_page:{total:1,page:1,pageSize:12,pageCount:1},reviews:[],review_count:0,verification_badges:[]};
 for(const source of ['partners','dispatch','directory']){
  for(const listed of [true,false]){
   const reads=[];
   const runtime=view('src/app/providers/[handle]/page.tsx',{
    ...profilePorts(partner),'@/lib/auth':{getCurrentUser:async()=>null},
    '@/lib/server/demo-dispatch-providers':{readDemoDispatchProviders:async handle=>{
      reads.push(handle);return listed?[{handle,name:partner.name,vehicleCount:1}]:[];
    }}
   });
   const tree=await runtime.render('default',{params:{handle:partner.handle},searchParams:{from:source}});
   const preview=source!=='directory';
   assert.deepEqual(reads,preview?[partner.handle]:[]);
   assert.equal(nodes(tree).some(n=>n.props?.message==='Connected'),preview&&listed);
   const directory=nodes(tree).find(n=>n.type==='Directory').props;
   assert.equal(directory.partnerDispatchHref,preview&&listed?'/?view=private&provider=fleet-a':undefined);
   assert.equal(Boolean(directory.profileConnectHref),!preview);
  }
 }
 const runtime=view('src/app/providers/[handle]/page.tsx',{
  ...profilePorts({...partner,account_is_demo:false}),'@/lib/auth':{getCurrentUser:async()=>null},
  '@/lib/server/demo-dispatch-providers':{readDemoDispatchProviders:async()=>assert.fail('no visitor roster query on real profiles')}
 });
 const hidden=await runtime.render('default',{params:{handle:partner.handle},searchParams:{from:'dispatch'}});
 assert.equal(nodes(hidden).some(n=>n.props?.message==='Connected'||n.type==='Directory'),false);
});
