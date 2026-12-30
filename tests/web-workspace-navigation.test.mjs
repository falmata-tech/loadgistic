import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {workspaceUsername} from '../src/lib/account-username.js';
import {getManagedWorkspaceAccess} from '../src/lib/identity/workspace-access.js';
import {providerWorkspaceCapabilities} from '../src/lib/provider-workspace.js';
import * as marketingRouting from '../src/lib/i18n/marketing-routing.js';
import * as navigation from '../src/components/site-navigation.ts';
import {
 activeSiteDestination,accountHref,memberDestinations,phonePrimaryDestinations,publicDestinations,visitorDestinations
} from '../src/components/site-navigation.ts';

const provider={id:'owner',role:'TRANSPORTER',name:'Provider',canManageFleet:true,drivesTruck:true};
const driver={id:'driver',role:'DRIVER',name:'Driver',canManageFleet:false,drivesTruck:true};

test('active personal shippers and receivers find Tracking, Support and Account without a business grant',()=>{
 for(const role of ['SHIPPER','RECEIVER']){
  const user={id:'personal-owner',name:'Synthetic owner',role,platformRole:role,active:true,capacityAllowed:true,trackingAllowed:true,canManageFleet:true};
  assert.deepEqual(memberDestinations(user).map(item=>item.href),['/app/tracking','/app/support','/app/more']);
  assert.deepEqual(phonePrimaryDestinations(user).map(item=>item.href),['/','/app/tracking']);
  assert.equal(activeSiteDestination('/app/tracking/synthetic-session',user),'my-tracking');assert.equal(accountHref(user),'/app/more');
  for(const forbidden of ['/app/provider-shipments','/app/fleet','/app/network','/app/business/tracking','/admin'])assert.equal(memberDestinations(user).some(item=>item.href===forbidden),false);
  assert.deepEqual(memberDestinations({...user,active:false}),[]);
  assert.deepEqual(memberDestinations({...user,platformRole:'ADMIN'}),[]);
 }
});

function sourceModule(file,ports){
 const parsed=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 const node=(type,props)=>({type,props:props||{}});
 new Function('require',...Object.keys(ports),'exports',code)(name=>{assert.equal(name,'react/jsx-runtime');return{jsx:node,jsxs:node};},...Object.values(ports),exports);return exports;
}

test('personal account stays signed in in the actual header and can reach the ordinary policy consent',async()=>{
 for(const role of ['SHIPPER','RECEIVER']){
  const user={id:'synthetic-owner',name:'Synthetic owner',role,platform_role:role,active:true},state={current:user};
  const auth=sourceModule('src/lib/auth.ts',{cache:read=>read,createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user:{id:user.id}},error:null})}}),getManagedCurrentUser:async()=>state.current,getManagedWorkspaceAccess});
  assert.equal(await auth.getCurrentUser(),user);
  const header=sourceModule('src/components/public-header.tsx',{getCurrentUser:auth.getCurrentUser,providerWorkspaceCapabilities,workspaceUsername,SiteTopbar:'SiteTopbar',PublicMobileNav:'PublicMobileNav'});
  const actualHeader=await header.PublicHeader();
  for(const item of nodes(actualHeader).filter(item=>['SiteTopbar','PublicMobileNav'].includes(item.type))){assert.equal(item.props.user.id,user.id);assert.equal(item.props.user.platformRole,role);}
  const shell=sourceModule('src/components/app-shell.tsx',{providerWorkspaceCapabilities,workspaceUsername,SiteTopbar:'SiteTopbar',PublicMobileNav:'PublicMobileNav',ContentPolicyConsent:'ContentPolicyConsent',WorkspaceBackButton:'WorkspaceBackButton'});
  assert.equal(nodes(shell.AppShell({user,children:'Saved shipment'})).filter(item=>item.type==='ContentPolicyConsent'&&item.props.actorId===user.id).length,1);
  assert.equal(nodes(shell.AppShell({user:{...user,platform_role:'ADMIN'},children:null})).some(item=>item.type==='ContentPolicyConsent'),false);
  state.current={...user,active:false};assert.equal(await auth.getCurrentUser(),null);
 }
});

test('personal ACCOUNT_ACCESS cannot open the Shared Capacity data port without the existing scoped role',async()=>{
 for(const role of ['SHIPPER','RECEIVER']){
  let calls=0;const user={id:'synthetic-owner',email:'synthetic-owner@example.test',role,active:true};
  assert.equal(getManagedWorkspaceAccess(user).status,'ACCOUNT_ACCESS');
  const route=sourceModule('src/app/api/account-capacity/route.ts',{getCurrentUser:async()=>user,NextResponse:{json:Response.json.bind(Response)},listAccountCapacity:async()=>{calls++;throw Error('PRIVATE_PORT_MUST_NOT_OPEN');}});
  const response=await route.GET(new Request('https://loadgistic.example/api/account-capacity'));
  assert.equal(response.status,401);assert.equal(calls,0);assert.match(response.headers.get('cache-control'),/no-store/);
 }
});

test('one public shell gains account destinations after sign-in',()=>{
 assert.deepEqual(visitorDestinations.map(item=>[item.label,item.href]),[
  ['Logistics Teams','/'],['Transporters','/for-transporters']
 ]);
 assert.deepEqual(navigation.resourceDestinations.map(item=>item.href),['/about','/privacy','/terms']);
 assert.deepEqual(publicDestinations.map(item=>item.href),['/']);
 assert.deepEqual(memberDestinations(null),[]);
 assert.deepEqual(memberDestinations(provider).map(item=>item.href),[
  '/app/home','/app/home/vehicles','/app/network','/app/provider-shipments','/app/support','/app/more'
 ]);
 assert.deepEqual(memberDestinations(provider).map(item=>item.label),['Home','Manage vehicles','Manage partners','Tracking','Support','Account']);
 assert.deepEqual(phonePrimaryDestinations(provider).map(item=>item.label),['Home','Manage partners','Tracking']);
 assert.deepEqual(phonePrimaryDestinations(null).map(item=>item.label),['Logistics Teams','Transporters']);
 assert.equal(memberDestinations(driver).some(item=>item.label==='Manage vehicles'),false);
 assert.equal(memberDestinations(driver).some(item=>item.href==='/app/home'),true);
 assert.equal(accountHref(null),'/login');
 assert.equal(accountHref(provider),'/app/more');
});

test('public locale pages keep their existing navigation selection',()=>{
 assert.equal(activeSiteDestination('/browse/am',null),'capacity');
 assert.equal(activeSiteDestination('/browse/om/about',null),'about');
 assert.equal(activeSiteDestination('/browse/so/about',provider),'about');
 assert.equal(activeSiteDestination('/browse/om/track',null),'');
 assert.equal(activeSiteDestination('/for-transporters',null),'for-transporters');
 assert.equal(activeSiteDestination('/browse/om/for-transporters',null),'for-transporters');
 assert.equal(activeSiteDestination('/track/a-shared-link',null),'');
});

test('shipper and broker teams reach their network and permitted tracking',()=>{
 const user={id:'shipper',role:'CUSTOMER',name:'Shipper',trackingAllowed:true};
 assert.deepEqual(phonePrimaryDestinations(user).map(item=>item.href),['/','/app/network','/app/business/tracking']);
 assert.deepEqual(memberDestinations(user).map(item=>item.href),[
  '/app/network','/app/business/tracking','/app/support','/app/business/account'
 ]);
 assert.equal(activeSiteDestination('/app/network',user),'directory');
 assert.deepEqual(publicDestinations.map(item=>item.href),['/']);
 assert.equal(activeSiteDestination('/app/shared-capacity',user),'capacity');
 assert.equal(activeSiteDestination('/app/business/tracking',user),'my-tracking');
 assert.equal(accountHref(user),'/app/business/account');
});

test('platform navigation follows actual grants without retired brokerage routes',()=>{
 const admin={id:'admin',role:'ADMIN',name:'Administrator'};
 const support={id:'support',role:'SUPPORT',name:'Support',canManageSupport:true,canManageOperations:true};
 const denied={id:'support-denied',role:'SUPPORT',name:'Support'};
 assert.equal(activeSiteDestination('/admin/support',admin),'support');
 assert.equal(activeSiteDestination('/support',support),'support');
 assert.deepEqual(phonePrimaryDestinations(admin).map(item=>item.label),['Admin','Accounts','Reviews']);
 assert.deepEqual(phonePrimaryDestinations(support).map(item=>item.label),['Support','Platform Records']);
 assert.deepEqual(phonePrimaryDestinations(denied),[]);
 assert.equal(memberDestinations(support).some(item=>item.href==='/admin/operations'),true);
 assert.equal(memberDestinations(denied).some(item=>item.href==='/admin/operations'),false);
 for(const user of [admin,support,denied]){
  const hrefs=memberDestinations(user).map(item=>item.href);
  assert.equal(hrefs.some(href=>href.startsWith('/brokerage')||href.startsWith('/admin/capacity-network')),false);
 }
});

test('capacity and provider details keep predictable return destinations',()=>{
 assert.equal(activeSiteDestination('/',provider),'capacity');
 assert.equal(activeSiteDestination('/providers/example',provider),'capacity');
 assert.equal(activeSiteDestination('/@example',null),'capacity');
 assert.equal(activeSiteDestination('/featured',null),'');
 assert.equal(activeSiteDestination('/app/network',provider),'directory');
 for(const path of ['/for-transporters/logistics-providers','/for-transporters/logistics-providers/northstar']){
  assert.equal(activeSiteDestination(path,provider),'directory');
  assert.equal(activeSiteDestination(path,null),'for-transporters');
 }
 assert.equal(activeSiteDestination('/app/home/market',provider),'my-work');
 assert.equal(activeSiteDestination('/app/home/vehicles',provider),'my-vehicles');
});

const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
function renderNavigation(path,user){
 const node=(type,props)=>({type,props:props||{}}),react={useState:initial=>[initial,()=>{}],useRef:initial=>({current:initial}),useEffect(){}},icons=new Proxy({},{get:(_value,key)=>key});
 const ports={'./navigation-link':{NavigationLink:'Link'},'react/jsx-runtime':{jsx:node,jsxs:node},react:{__esModule:true,default:react},'next/link':{__esModule:true,default:'Link'},
  'next/navigation':{usePathname:()=>path,useRouter:()=>({replace(){assert.fail('no navigation during render');}})},'lucide-react':icons,
  './localization':{Localized:'Localized',Text:'Text',LanguagePicker:'LanguagePicker'},'./site-navigation':navigation,'./app-install':{AppInstallLink:'AppInstallLink',GooglePlayLink:'GooglePlayLink'},
  '../lib/i18n/marketing-routing.js':marketingRouting,
  './public-navigation.module.css':{__esModule:true,default:icons},'./logo':{Logo:'Logo'},'./chat-alerts':{ChatAlerts:'ChatAlerts'},'./staff-account':{StaffAccount:'StaffAccount'},'./partner-invite-resume':{PartnerInviteResume:'PartnerInviteResume'}};
 const load=file=>{const exports={},code=ts.transpileModule(readFileSync(new URL('../src/components/'+file,import.meta.url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','exports',code)(name=>{assert.ok(name in ports,'Unexpected navigation dependency '+name);return ports[name];},exports);return exports;};
 return{tree:load('public-mobile-nav.tsx').PublicMobileNav({user}),topbar:(options={})=>load('site-topbar.tsx').SiteTopbar({user,...options})};
}

test('an active assigned driver can receive photo tasks in both headers without capacity editing',async()=>{
 const ports={providerWorkspaceCapabilities,workspaceUsername,SiteTopbar:'SiteTopbar',PublicMobileNav:'PublicMobileNav'};
 const header=sourceModule('src/components/public-header.tsx',ports);
 const shell=sourceModule('src/components/app-shell.tsx',{...ports,ContentPolicyConsent:'ContentPolicyConsent',WorkspaceBackButton:'WorkspaceBackButton'});
 const driver={id:'active-driver',role:'DRIVER',driver_kind:'COMPANY',name:'Driver',active:true,drives_truck:true,
  current_driver_id:'active-driver',current_driven_vehicle_id:'vehicle',can_manage_tracking:false,can_manage_capacity:false};
 for(const [change,scope] of [[{},null],[{current_driver_id:'different'},undefined],[{current_driven_vehicle_id:null},undefined],
  [{drives_truck:false},undefined],[{username_chosen:false},undefined],[{current_driven_vehicle_id:null,can_manage_tracking:true},null]]){
  const user={...driver,...change};
  for(const tree of [await header.PublicHeader({user}),shell.AppShell({user})]){
   const nav=nodes(tree).find(node=>node.type==='SiteTopbar').props.user;
   const updates=nodes(renderNavigation('/app/home',nav).topbar()).find(node=>node.type==='ChatAlerts');
   assert.equal(updates.props.taskWorkspace,scope);
  }
 }
});

test('verified setup omits the sign-in action and keeps public navigation',async()=>{
 const header=sourceModule('src/components/public-header.tsx',{
  getCurrentUser:()=>assert.fail('Setup already verified the email'),providerWorkspaceCapabilities,workspaceUsername,SiteTopbar:'SiteTopbar',PublicMobileNav:'PublicMobileNav'
 });
 const setup=nodes(await header.PublicHeader({user:null,hideSignInAction:true}));
 const topbar=setup.find(node=>node.type==='SiteTopbar');
 assert.equal(setup.find(node=>node.type==='PublicMobileNav').props.user,null);
 assert.equal(topbar.props.hideSignInAction,true);
 const rendered=nodes(renderNavigation('/apply',null).topbar(topbar.props));
 assert.ok(rendered.some(node=>node.type==='Logo'&&node.props.href==='/'));
 assert.ok(rendered.some(node=>node.type==='LanguagePicker'));
 assert.equal(rendered.some(node=>node.props['data-testid']==='public-session-action'||['StaffAccount','ChatAlerts','PartnerInviteResume'].includes(node.type)),false);

 for(const [signInFromCapacity,expected] of [[false,'/login'],[true,'/login?from=shared-capacity']]){
  const guest=nodes(renderNavigation('/',null).topbar({signInFromCapacity,signUpHref:'/signup?audience=BUSINESS'}));
  assert.equal(guest.find(node=>node.props['aria-label']==='Sign up').props.href,'/signup?audience=BUSINESS');
  assert.equal(guest.find(node=>node.props['aria-label']==='Sign in').props.href,expected);
 }
 const signedIn=nodes(renderNavigation('/app/home',provider).topbar({signUpHref:'/signup'}));
 assert.equal(signedIn.some(node=>node.props['aria-label']==='Sign up'),false);
 assert.equal(signedIn.find(node=>node.type==='StaffAccount').props.href,'/app/more');
 assert.ok(signedIn.some(node=>node.type==='ChatAlerts'&&node.props.identity===provider.id));
 assert.ok(signedIn.some(node=>node.type==='PartnerInviteResume'));
});

function click(overrides={}){const event={button:0,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,defaultPrevented:false,currentTarget:{target:''},preventDefault(){this.defaultPrevented=true;},...overrides};return event;}
test('Home retains the default workspace and returns from an explicitly opened directory or fleet',()=>{
 for(const [user,path,keep,active] of [[provider,'/app/home',true,'my-work'],[provider,'/app/home/market',false,'my-work'],[provider,'/app/home/vehicles',false,'my-vehicles'],[{...provider,drivesTruck:false},'/app/home/vehicles',true,'my-work']]){
  assert.equal(activeSiteDestination(path,user),active);
  const links=nodes(renderNavigation(path,user).tree).filter(node=>node.type==='Link'&&node.props.href==='/app/home');assert.equal(links.length,2,'desktop rail and phone primary navigation share the handler');
  for(const link of links){assert.equal(link.props['aria-current'],active==='my-work'?'page':undefined);const event=click();link.props.onClick(event);assert.equal(event.defaultPrevented,keep);
   for(const change of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{button:1},{currentTarget:{target:'_blank'}}]){const modified=click(change);link.props.onClick(modified);assert.equal(modified.defaultPrevented,false);}}
 }
 for(const user of [provider,driver]){const home=nodes(renderNavigation('/app/network',user).tree).find(node=>node.type==='Link'&&node.props.href==='/app/home');assert.ok(home);const event=click();home.props.onClick(event);assert.equal(event.defaultPrevented,false,'Home from another task opens its work entry');}
});
test('Home remains active on deep records and Fleet aliases while ordinary activation returns to work Home',()=>{
 for(const user of [provider,driver])for(const path of ['/app/fleet','/app/fleet/vehicles','/app/fleet/drivers','/app/fleet/vehicles/owned-truck','/app/fleet/drivers/assigned-driver','/app/home/vehicles/owned-truck']){
  const active=user.canManageFleet?'my-vehicles':'my-work';
  assert.equal(activeSiteDestination(path,user),active);
  const links=nodes(renderNavigation(path,user).tree).filter(node=>node.type==='Link'&&node.props.href==='/app/home');assert.equal(links.length,2);
  for(const link of links){assert.equal(link.props['aria-current'],active==='my-work'?'page':undefined);const event=click();link.props.onClick(event);assert.equal(event.defaultPrevented,false,'Home must still provide a route out of a record');
   for(const change of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{button:1},{currentTarget:{target:'_blank'}}]){const modified=click(change);link.props.onClick(modified);assert.equal(modified.defaultPrevented,false);}}
 }
});
test('legacy app entry and provider brand target existing work Home while other brand roles retain root',()=>{
 const source=ts.transpileModule(readFileSync(new URL('../src/app/app/page.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 new Function('require','exports',source)(()=>({redirect:path=>{throw Error('REDIRECT:'+path);}}),exports);assert.throws(()=>exports.default(),/REDIRECT:\/app\/home$/);
 for(const user of [provider,driver])assert.equal(nodes(renderNavigation('/app/network',user).topbar()).find(node=>node.type==='Logo').props.href,'/app/home');
 for(const user of [null,{id:'broker',role:'CUSTOMER',name:'Broker'},{id:'admin',role:'ADMIN',name:'Admin'}])assert.equal(nodes(renderNavigation('/',user).topbar()).find(node=>node.type==='Logo').props.href,'/');
});

test('guest phone navigation puts the two audience workspaces first and marks More for utility pages',()=>{
 const tree=renderNavigation('/about',null).tree;
 const phone=nodes(tree).find(row=>row.props?.['aria-label']==='Mobile navigation');assert.ok(phone);
 const links=nodes(phone).filter(row=>row.type==='Link');assert.deepEqual(links.map(row=>row.props.href),['/','/for-transporters']);
 const more=nodes(phone).filter(row=>row.type==='button');assert.equal(more.length,1);assert.equal(more[0].props['aria-controls'],'site-more-menu');assert.equal(more[0].props['aria-haspopup'],'dialog');assert.equal(more[0].props['aria-expanded'],false);assert.equal(more[0].props.disabled,true,'An unhydrated menu cannot accept a dead click');
 assert.equal(more[0].props['aria-current'],'page');
 const rail=nodes(tree).find(row=>row.props?.['aria-label']==='Site navigation');
 const tracking=nodes(rail).find(row=>row.props.href==='/track');
 assert.equal(tracking,undefined);
 assert.equal(nodes(rail).find(row=>row.props.href==='/about').props['aria-current'],'page');
 assert.equal(nodes(tree).some(row=>row.props?.href?.startsWith('/app/')),false,'The visitor receives no private work destinations');
 for(const user of [provider,driver]){
  const shell=nodes(renderNavigation('/app/home',user).tree);
  for(const label of ['Mobile navigation','Site navigation']){
   const bar=shell.find(row=>row.props?.['aria-label']===label);
   assert.equal(nodes(bar).filter(row=>row.type==='button'&&row.props['aria-controls']==='site-more-menu').length,1);
  }
 }
});

test('guest audience links keep a directly opened marketing locale',()=>{
 const tree=renderNavigation('/browse/om/for-transporters',null).tree;
 const phone=nodes(tree).find(row=>row.props?.['aria-label']==='Mobile navigation');
 const links=nodes(phone).filter(row=>row.type==='Link');
 assert.deepEqual(links.map(row=>row.props.href),['/browse/om','/browse/om/for-transporters']);
 assert.equal(links[1].props['aria-current'],'page');
});


test('all desktop roles group work, utilities, resources and downloads once in reading order',()=>{
 const staff={id:'staff',role:'SUPPORT',name:'Desk'};
 const team={id:'team',role:'CUSTOMER',name:'Team'};
 for(const [user,work,account] of [
  [null,['/','/for-transporters'],[]],
  [driver,['/app/home','/app/network','/app/provider-shipments'],['/app/support','/app/more']],
  [provider,['/app/home','/app/home/vehicles','/app/network','/app/provider-shipments'],['/app/support','/app/more']],
  [{...provider,drivesTruck:false},['/app/home','/app/network','/app/provider-shipments'],['/app/support','/app/more']],
  [team,['/','/app/network'],['/app/support','/app/business/account']],
  [{...team,trackingAllowed:true},['/','/app/network','/app/business/tracking'],['/app/support','/app/business/account']],
  [{...team,role:'RECEIVER',active:true},['/','/app/tracking'],['/app/support','/app/more']],
  [{...staff,role:'ADMIN'},['/admin','/admin/operations','/admin/reviews','/admin/support'],['/']],
  [{...staff,canManageTrust:true},['/admin/reviews'],['/']],
  [{...staff,canManageSupport:true},['/support'],['/']],
  [{...staff,canManageOperations:true},['/admin/operations'],['/']],
  [staff,[],['/']],
 ]){
  const rail=nodes(renderNavigation('/privacy',user).tree).find(row=>row.props?.['aria-label']==='Site navigation');
  const groups=nodes(rail).filter(row=>row.props?.['data-nav-group']);
  const expected={work,account,resources:['/about','/privacy','/terms'],downloads:['AppInstallLink','GooglePlayLink']};
  assert.deepEqual(groups.map(group=>group.props['data-nav-group']),Object.keys(expected).filter(key=>expected[key].length));
  for(const group of groups){
   const links=nodes(group).filter(row=>['Link','AppInstallLink','GooglePlayLink'].includes(row.type));
   assert.deepEqual(links.map(row=>row.props.href||row.type),expected[group.props['data-nav-group']]);
  }
  assert.equal(nodes(rail).find(row=>row.props?.['aria-current']==='page')?.props.href,'/privacy');
 }
});

test('utility and nested staff pages retain the correct navigation selection',()=>{
 const admin={id:'staff',role:'ADMIN',name:'Admin'};
 for(const route of ['/admin/privacy','/admin/devices'])assert.equal(activeSiteDestination(route,admin),'accounts');
 assert.equal(activeSiteDestination('/admin/devices',{...admin,role:'SUPPORT'}),'');
 assert.equal(activeSiteDestination('/admin/attention',{...admin,role:'SUPPORT',canManageTrust:true}),'reviews');
 for(const route of ['/terms','/privacy','/install','/browse/am/install']){
  const view=nodes(renderNavigation(route,null).tree).find(row=>row.props?.['aria-label']==='Mobile navigation');
  assert.equal(nodes(view).find(row=>row.type==='button').props['aria-current'],'page');
 }
});
