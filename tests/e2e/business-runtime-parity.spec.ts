import {approveLocalBusinessDocuments} from './business-verification-helper';
import {exercisePublicDirectoryFilters} from './directory-filter-helper';
import {capacityRouteStyle} from '../../src/lib/capacity-route-style.js';
import {expectGeographicCallout} from './map-marker-placement-helper';
import {createRegisteredTrackingShipment as createProviderShipment,cleanupTrackingOwnerFixtures,registeredTrackingOwner} from './tracking-session-fixtures';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import type {BrowserContext,Page} from 'playwright-core';
import {test,expect as baseExpect} from './browser-test';
import {auditDeleteVehicles,auditFleetProvider,auditIdentity,auditOpenTrackingOwnerShipment,auditOpenShipmentTask,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {localSupportLogin} from './provider-support-helper';
import {capacityDetails,capacityIdentity,chooseCapacityOptions,chooseTruckConfiguration,openDispatchSignals,dispatchVehicleDetails,closeCompactDispatchSheet} from './capacity-drawer-helper';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';
import {setProviderVehiclePublication} from '../../src/lib/provider-authority.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {localFleetPublication} from './provider-publication-helper';


// Ordinary disposable accounts prove the real Network path. Play-review
// workspaces are deliberately invisible there and must stay isolated.
test.use({...(process.env.LOADGISTIC_RUN_BUSINESS_RUNTIME_PARITY==='1'?{channel:'chrome',headless:false}:{}),trace:'off',video:'off',screenshot:'off',actionTimeout:20_000,navigationTimeout:90_000});
const expect=baseExpect.configure({timeout:30_000});
const web='http://127.0.0.1:3100',expo='http://localhost:8084';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
function cleanupLocalBusinessWorkspace(owned:{workspaceId:string;ownerId:string;staffId:string;providerId:string;organizationId:string;connectionId:string;grantId:string;vehicleId:string},handle:string){
 if(process.env.NEXT_PUBLIC_SUPABASE_URL!=='http://127.0.0.1:55321')throw Error('LOCAL_BUSINESS_FIXTURE_REQUIRED');
 const savedLaneOnly=/^pilot-saved-lane-[0-9a-f]{8}$/.test(handle);
 const teamAudit=/^team-audit-broker-[0-9a-f]{8}$/.test(handle);
 const standalone=savedLaneOnly||teamAudit;
 const wrongStandaloneMembers=savedLaneOnly?owned.ownerId!==owned.staffId:owned.ownerId===owned.staffId;
 if(!uuid.test(owned.workspaceId)||!uuid.test(owned.ownerId)||!uuid.test(owned.staffId)
  ||(standalone
   ? wrongStandaloneMembers||Boolean(owned.providerId||owned.organizationId||owned.vehicleId||owned.connectionId||owned.grantId)
   : !/^journey-broker-[0-9a-f]{8}$/.test(handle)||!uuid.test(owned.providerId)||!uuid.test(owned.organizationId))
  ||owned.vehicleId&&!uuid.test(owned.vehicleId)||owned.connectionId&&!uuid.test(owned.connectionId)
  ||owned.grantId&&(!uuid.test(owned.grantId)||!uuid.test(owned.vehicleId)||!uuid.test(owned.connectionId)))
  throw Error('INVALID_BUSINESS_FIXTURE_SCOPE');
 const name=savedLaneOnly?'Synthetic saved lane':`${teamAudit?'Team audit broker':'Journey broker'} ${handle.slice(-8)}`;
 const exactConnection=standalone?'false':`requester_id='${owned.workspaceId}'::uuid and requested_by='${owned.ownerId}'::uuid and recipient_id='${owned.organizationId}'::uuid`;
 const connectionDiscovery=`select case when count(*)=0 then ''
  when count(*)=1 and bool_and(${exactConnection})
  then max(id::text) else 'INVALID_SCOPE' end from public.account_connections
  where requester_id='${owned.workspaceId}'::uuid or recipient_id='${owned.workspaceId}'::uuid;`;
 let discoveredConnection='';
 try{discoveredConnection=execFileSync('docker',['exec','supabase_db_loadgistic-local','psql','-X','-q','-t','-A','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',connectionDiscovery],
  {timeout:20_000,stdio:['pipe','pipe','pipe'],encoding:'utf8'}).trim();}
 catch{throw Error('EXACT_LOCAL_CONNECTION_DISCOVERY_FAILED');}
 if(discoveredConnection&&(!uuid.test(discoveredConnection)||owned.connectionId&&owned.connectionId!==discoveredConnection))throw Error('EXACT_SYNTHETIC_CONNECTION_REQUIRED');
 if(discoveredConnection)owned.connectionId=discoveredConnection;
 const exactGrant=owned.connectionId&&owned.vehicleId
  ?`connection_id='${owned.connectionId}'::uuid and vehicle_id='${owned.vehicleId}'::uuid`:'false';
 const discovery=`select case when count(*)=0 then ''
  when count(*)=1 and bool_and(${exactGrant}) then max(id::text)
  else 'INVALID_SCOPE' end from public.account_capacity_grants where recipient_id='${owned.workspaceId}'::uuid;`;
 let discovered='';
 try{discovered=execFileSync('docker',['exec','supabase_db_loadgistic-local','psql','-X','-q','-t','-A','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',discovery],
  {timeout:20_000,stdio:['pipe','pipe','pipe'],encoding:'utf8'}).trim();}
 catch{throw Error('EXACT_LOCAL_GRANT_DISCOVERY_FAILED');}
 if(discovered&&(!uuid.test(discovered)||owned.grantId&&owned.grantId!==discovered))throw Error('EXACT_SYNTHETIC_GRANT_REQUIRED');
 if(discovered)owned.grantId=discovered;
 const sql=`begin;set local lock_timeout='5s';set local statement_timeout='20s';
 do $cleanup$ declare w uuid:='${owned.workspaceId}'; c uuid:=nullif('${owned.connectionId}','')::uuid;
 g uuid:=nullif('${owned.grantId}','')::uuid;v uuid:=nullif('${owned.vehicleId}','')::uuid;removed integer;
 begin
  perform 1 from public.business_workspaces where id=w and handle='${handle}' and name='${name}' for update;
  if not found then raise exception 'EXACT_SYNTHETIC_WORKSPACE_REQUIRED';end if;
  if not exists(select 1 from public.business_workspace_members where workspace_id=w and user_id='${owned.ownerId}'::uuid and role='OWNER')
    or exists(select 1 from public.business_workspace_members where workspace_id=w and user_id not in('${owned.ownerId}'::uuid,'${owned.staffId}'::uuid))
  then raise exception 'SYNTHETIC_MEMBERS_CHANGED';end if;
  if exists(select 1 from public.account_connections where (requester_id=w or recipient_id=w) and id is distinct from c)
    or exists(select 1 from public.account_capacity_grants where recipient_id=w and id is distinct from g)
    or exists(select 1 from public.tracking_sharing_controls where business_workspace_id=w)
  then raise exception 'SYNTHETIC_WORKSPACE_STILL_REFERENCED';end if;
  if g is not null then
   perform 1 from public.account_capacity_grants where id=g and connection_id=c and vehicle_id=v and recipient_id=w;
   if not found then raise exception 'EXACT_SYNTHETIC_GRANT_REQUIRED';end if;
   delete from public.audit_logs where entity_id=g;
   delete from public.account_capacity_grants where id=g and connection_id=c and vehicle_id=v and recipient_id=w;
  end if;
  if c is not null then
   perform 1 from public.account_connections where id=c and (requester_id=w or recipient_id=w);
   if not found then raise exception 'EXACT_SYNTHETIC_CONNECTION_REQUIRED';end if;
   delete from public.audit_logs where entity_id=c;
   delete from public.account_connections where id=c and (requester_id=w or recipient_id=w);
  end if;
  with requests as (
    delete from public.verification_requests v using public.business_verification_contexts x
    where x.workspace_id=w and x.request_id=v.id and v.subject_id=w and v.submitted_by='${owned.ownerId}'::uuid
     and (v.document_name='Synthetic freight broker licence'
       or v.verification_type in('IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS')
        and v.document_name='Fictional local '||v.verification_type::text)
    returning v.id
  ) delete from public.audit_logs using requests
    where audit_logs.entity_type='verification_request' and audit_logs.entity_id=requests.id;
  delete from public.business_workspace_selections where workspace_id=w;
  delete from public.business_workspace_audit where workspace_id=w;
  delete from public.business_workspace_invitations where workspace_id=w;
  delete from public.business_workspace_members where workspace_id=w;
  delete from public.business_workspaces where id=w and handle='${handle}';
  get diagnostics removed=row_count;if removed<>1 then raise exception 'SYNTHETIC_WORKSPACE_DELETE_COUNT';end if;
 end $cleanup$;commit;`;
 try{execFileSync('docker',['exec','supabase_db_loadgistic-local','psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:20_000,stdio:'pipe'});}
 catch{throw Error('EXACT_LOCAL_WORKSPACE_CLEANUP_FAILED');}
}
async function nativeLogin(page:Page,email:string,atSignIn=false){
 if(!atSignIn)await page.goto(expo+'/account',{waitUntil:'domcontentloaded'});
 await page.getByLabel('Email',{exact:true}).fill(email);
 const since=Date.now();await page.getByRole('button',{name:'Send code',exact:true}).click();
 await expect(page.getByLabel('Sign-in code',{exact:true})).toBeVisible();
 await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
 const signed=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/verify'&&response.request().method()==='POST');
 await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
 const response=await signed;expect(response.status()).toBe(200);
 const body=await response.json() as {accessToken?:string};
 expect(typeof body.accessToken==='string'&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(body.accessToken)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>Boolean(sessionStorage.getItem('loadgistic.account.refresh.v1')))).toBe(true);
 return body.accessToken!;
}
async function webLogin(page:Page,email:string,kind:'provider'|'customer'){
 await page.goto('/login',{waitUntil:'domcontentloaded'});
 const form=page.getByTestId('email-code-request-form');
 await form.getByLabel('Email',{exact:true}).fill(email);
 const since=Date.now();await form.getByRole('button',{name:'Email me a code',exact:true}).click({noWaitAfter:true});
 await expect(page.getByTestId('email-code-form')).toBeVisible({timeout:60_000});
 await page.getByLabel('Six-digit code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic signup code','Your Loadgistic sign-in code']));
 await page.getByRole('button',{name:'Continue',exact:true}).click({noWaitAfter:true});
 await expect(page).toHaveURL(url=>kind==='customer'
  ?url.pathname==='/'&&url.searchParams.get('view')==='private'
  :url.pathname==='/app/home',{timeout:90_000});
 await page.waitForLoadState('load');
}
async function ensureWebConsent(page:Page,expectedActor?:string){
 // The capacity redirect can discard the shell's in-flight response body.
 // Read the cookie-bound result from the settled destination.
 const policy=await page.request.get('/api/account/policy');
 expect(policy.status()).toBe(200);
 const consentState=await policy.json();
 if(expectedActor)expect(consentState).toMatchObject({actorId:expectedActor,accepted:true});
 if(!consentState.accepted){
  const consent=page.locator('dialog').filter({hasText:'Before you share'});
  await expect(consent).toBeVisible();
  await consent.getByRole('checkbox',{name:'I agree to the Terms and content rules.'}).check();
  await consent.getByRole('button',{name:'Accept and continue'}).click();
  await expect(consent).toBeHidden();
 }
}
async function createCustomer(service:ReturnType<typeof localAuditService>,email:string,firstName:string){
 const identity=await registeredTrackingOwner(service,email);if(!identity.created)throw Error('NEW_JOURNEY_CUSTOMER_REQUIRED');const id=identity.id;
 checked(await service.from('profiles').update({first_name:firstName,full_name:firstName}).eq('id',id));
 return id;
}

async function approveSyntheticBroker(service:ReturnType<typeof localAuditService>,actor:string,workspaceId:string){
 await approveLocalBusinessDocuments(service,actor,workspaceId);
}

test('a broker saves a private lane in Chrome and reopens it in Expo',async({browser},info)=>{
 test.skip(process.env.LOADGISTIC_RUN_BUSINESS_RUNTIME_PARITY!=='1','Local opt-in requires web and Expo previews.');
 test.skip(info.project.name!=='desktop-chromium','The two clients use explicit phone-sized contexts.');
 test.setTimeout(180_000);
 const service=localAuditService(),suffix=randomUUID().slice(0,8),handle='pilot-saved-lane-'+suffix;
 const email='pilot-saved-lane-'+suffix+'@loadgistic.local',actor=await createCustomer(service,email,'Synthetic lane tester');
 const workspace=checked(await service.rpc('business_workspace_create',{actor_user_id:actor,command:{kind:'BROKER',name:'Synthetic saved lane',handle}}));
 writeFileSync(info.outputPath('saved-lane-fixture.json'),JSON.stringify({handle,workspaceId:workspace.id,ownerId:actor}),{mode:0o600});
 const fixtureIp=40+Number.parseInt(suffix.slice(0,2),16)%60;
 const webContext=await browser.newContext({baseURL:web,viewport:{width:390,height:844},isMobile:true,hasTouch:true,extraHTTPHeaders:{'x-forwarded-for':`127.0.0.${fixtureIp}`}});
 const expoContext=await browser.newContext({baseURL:expo,viewport:{width:390,height:844},isMobile:true,hasTouch:true,extraHTTPHeaders:{'x-forwarded-for':`127.0.1.${fixtureIp}`}});
 let testFailure:unknown=null;
 try{
  const webPage=await webContext.newPage(),nativePage=await expoContext.newPage();
  await webPage.setViewportSize({width:1440,height:900});
  await webPage.goto('/',{waitUntil:'domcontentloaded'});
  await expect(webPage.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Discover Transporters',exact:true})).toBeVisible();
  await webPage.screenshot({path:info.outputPath('example-network-desktop.png')});
  await webPage.setViewportSize({width:390,height:844});
  await expect(webPage.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Discover Transporters',exact:true})).toBeVisible();
  await webPage.screenshot({path:info.outputPath('example-network-phone.png')});
  await approveSyntheticBroker(service,actor,workspace.id);
  await webLogin(webPage,email,'customer');
  await ensureWebConsent(webPage);
  await webPage.goto('/');
  await expect(webPage).toHaveURL(url=>url.searchParams.get('view')==='private');
  await expect(webPage.getByTestId('capacity-feed-state')).toContainText('No vehicles are shared with this account yet.');
  await webPage.getByRole('link',{name:'Manage partners',exact:true}).click();
  await expect(webPage.getByRole('heading',{name:'Manage partners',level:1})).toBeVisible();
  // Registered synthetic owners intentionally cannot issue partner invites.
  await expect(webPage.getByRole('button',{name:'Invite a transporter',exact:true})).toHaveCount(0);
  await webPage.goBack();
  await expect(webPage.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Discover Transporters',exact:true})).toBeVisible();
  await webPage.screenshot({path:info.outputPath('private-network-empty-phone.png')});
  await webPage.goto('/?view=open&status=FULL&locationSource=GPS&origin=private-only');
  await expect(webPage.getByRole('link',{name:'Discover Transporters',exact:true})).toHaveAttribute('aria-current','page');
  await exercisePublicDirectoryFilters(webPage);
  await webPage.getByRole('link',{name:'Dispatch workflow',exact:true}).click();
  await expect(webPage.getByRole('button',{name:'Vehicle filters',exact:true})).toBeVisible();
  await expect(webPage.getByTestId('transporter-directory')).toHaveCount(0);
  await webPage.goto('/?view=private&originPlaceRef=builtin%3Aaddis+ababa&destinationPlaceRef=builtin%3Aadama&minAvailablePercent=25');
  await webPage.getByRole('button',{name:'Saved lanes',exact:true}).click();
  await webPage.getByLabel('Lane name',{exact:true}).fill('Weekly corridor');
  const saved=webPage.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/saved-lanes')&&response.request().method()==='POST');
  await webPage.getByRole('button',{name:'Save this search',exact:true}).click();
  const savedResponse=await saved;expect(savedResponse.status()).toBe(200);
  expect((await savedResponse.json()).find((lane:{name:string})=>lane.name==='Weekly corridor').filters).toMatchObject({minAvailablePercent:'25',originPlaceRef:'builtin:addis ababa',destinationPlaceRef:'builtin:adama'});
  await expect(webPage.getByRole('link',{name:'Weekly corridor',exact:true})).toBeVisible();
  await webPage.screenshot({path:info.outputPath('web-saved-lane-390.png')});
  await webPage.getByRole('dialog',{name:'Saved lanes'}).getByRole('button',{name:'Close',exact:true}).click();
  await nativeLogin(nativePage,email);
  await nativePage.goto('/?view=open&status=FULL&locationSource=GPS&origin=private-only',{waitUntil:'domcontentloaded'});
  await expect(nativePage.getByRole('tab',{name:'Discover Transporters',exact:true})).toHaveAttribute('aria-selected','true');
  await exercisePublicDirectoryFilters(nativePage,true);
  await nativePage.getByRole('tab',{name:'Dispatch workflow',exact:true}).click();
  await expect(nativePage.getByRole('button',{name:'Vehicle filters',exact:true})).toBeVisible();
  await expect(nativePage.getByTestId('transporter-directory')).toHaveCount(0);
  const loaded=nativePage.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/saved-lanes')&&response.request().method()==='GET');
  await nativePage.getByRole('button',{name:'Saved lanes',exact:true}).click();
  expect((await loaded).status()).toBe(200);
  await nativePage.getByRole('button',{name:'Weekly corridor',exact:true}).click();
  await expect(nativePage).toHaveURL(url=>url.searchParams.get('originPlaceRef')==='builtin:addis ababa'&&url.searchParams.get('view')==='private'&&url.searchParams.get('minAvailablePercent')==='25'&&url.searchParams.get('workspace')===workspace.id);
  await nativePage.screenshot({path:info.outputPath('expo-reopened-lane-390.png')});

  await webPage.goto('/?view=directory');
  const webExamples=webPage.getByRole('switch',{name:'Show example listings'});
  await expect(webExamples).toHaveCount(0);
  await webPage.goto('/app/business/account');
  await webPage.getByRole('button',{name:'Your account',exact:true}).click();
  await expect(webExamples).toBeChecked();
  const visibilitySaved=(target:Page)=>target.waitForResponse(response=>new URL(response.url()).pathname==='/api/account/example-visibility'&&response.request().method()==='POST');
  const webSaved=visibilitySaved(webPage);
  await webExamples.click();
  expect((await webSaved).status()).toBe(200);
  await expect(webExamples).not.toBeChecked();
  await webPage.goto('/?view=private');
  await expect(webPage.getByRole('link',{name:'View dispatch map'})).toHaveCount(0);
  await nativePage.goto('/?view=directory');
  const nativeExamples=nativePage.getByRole('switch',{name:'Show example listings'});
  await expect(nativeExamples).toHaveCount(0);
  await nativePage.goto('/business-account');
  await nativePage.getByRole('button',{name:'Account details',exact:true}).click();
  await expect(nativeExamples).not.toBeChecked();
  const nativeSaved=visibilitySaved(nativePage);
  await nativeExamples.click();
  expect((await nativeSaved).status()).toBe(200);
  await expect(nativeExamples).toBeChecked();
  await nativePage.goto('/business-account');
  await nativePage.getByRole('button',{name:'Account details',exact:true}).click();
  await expect(nativeExamples).toBeChecked();
  await webPage.goto('/?view=private');
  await expect(webPage.getByRole('link',{name:'View dispatch map'})).toBeVisible();
 }catch(error){
  testFailure=error;
  throw error;
 }finally{
  await webContext.close();
  await expoContext.close();
  try{
   cleanupLocalBusinessWorkspace({workspaceId:workspace.id,ownerId:actor,staffId:actor,providerId:'',organizationId:'',connectionId:'',grantId:'',vehicleId:''},handle);
   checked(await service.from('audit_logs').delete().eq('actor_user_id',actor));
   checked(await service.auth.admin.deleteUser(actor));
  }catch(error){
   if(!testFailure)throw error;
   test.info().annotations.push({type:'cleanup',description:'Exact saved-lane fixture cleanup did not complete.'});
  }
 }
});

test('broker owner and staff find one connected vehicle and shipment on phone web and Expo',async({browser},info)=>{
 test.skip(process.env.LOADGISTIC_RUN_BUSINESS_RUNTIME_PARITY!=='1','Local opt-in requires web and Expo previews.');
 test.skip(info.project.name!=='desktop-chromium','One serialized browser uses explicit phone contexts for both apps.');
 test.setTimeout(600_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),ownerEmail=`journey-owner-${nonce}@loadgistic.local`,staffEmail=`journey-staff-${nonce}@loadgistic.local`;
 const owned={providerId:'',organizationId:'',vehicleId:'',ownerId:'',staffId:'',workspaceId:'',invitationId:'',connectionId:'',grantId:'',shipmentId:''};
 const proof={stage:'SETUP',connected:false,grantValid:false,webCapacity:false,nativeCapacity:false,nativeProviderShare:false,webTracking:false,nativeTracking:false,staffRead:false,staffDenied:false,cleaned:false};
 const record=()=>writeFileSync(info.outputPath('business-runtime-parity.json'),JSON.stringify(proof,null,2),{mode:0o600});
 const manifest=()=>writeFileSync(info.outputPath('business-runtime-owned.json'),JSON.stringify(owned,null,2),{mode:0o600});
 const contexts:BrowserContext[]=[];let initialFailure:unknown=null,cleanupFailure:unknown=null;
 let publication:ReturnType<typeof localFleetPublication>|undefined;
 const localIpBase=120+Number.parseInt(nonce.slice(0,2),16)%50;
 const phone=async(baseURL:string)=>{
  const context=await browser.newContext({baseURL,viewport:{width:390,height:844},isMobile:true,hasTouch:true,
   extraHTTPHeaders:{'x-forwarded-for':`127.0.0.${localIpBase+contexts.length}`}});
  contexts.push(context);return context.newPage();
 };
 const place=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id as string;
 try{
  const preview=await fetch(`${expo}/api/mobile/auth/request`,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(10_000)});
  expect(preview.status).toBe(400);
  expect(preview.headers.get('content-type')).toContain('application/json');
  expect(await preview.json()).toMatchObject({error:{code:'INVALID_INPUT'}});
  proof.stage='SYNTHETIC_IDENTITIES';record();
  const provider=await auditFleetProvider(service,'broker-parity',{managedExample:true});
  publication=localFleetPublication(service,provider);
  owned.providerId=provider.id;owned.organizationId=provider.organization_id;manifest();
  owned.ownerId=await createCustomer(service,ownerEmail,'Journey owner');manifest();
  owned.staffId=await createCustomer(service,staffEmail,'Journey staff');manifest();
  const workspace=checked(await service.rpc('business_workspace_create',{actor_user_id:owned.ownerId,command:{name:`Journey broker ${nonce}`,handle:`journey-broker-${nonce}`,kind:'BROKER'}}));
  owned.workspaceId=workspace.id;manifest();expect(owned.workspaceId).toMatch(uuid);
  await approveSyntheticBroker(service,owned.ownerId,owned.workspaceId);
  const invited=checked(await service.rpc('business_workspace_command',{actor_user_id:owned.ownerId,target_workspace_id:owned.workspaceId,
   command:{action:'INVITE',expectedVersion:workspace.version,email:staffEmail,role:'STAFF',capacity:true,tracking:true}}));
  owned.invitationId=invited.invitationId;manifest();expect(owned.invitationId).toMatch(uuid);
  checked(await service.rpc('business_workspace_accept_invitation',{actor_user_id:owned.staffId,invitation_id:owned.invitationId}));
  checked(await service.from('company_pages').update({published:true}).eq('organization_id',owned.organizationId));
  const vehicle=await createProviderVehicle(provider,{useBasis:'OWNED',make:'Isuzu',model:'Journey',plate:`JRN-${nonce}`,cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false});
  owned.vehicleId=vehicle.id;manifest();
  expect(checked(await service.rpc('set_provider_driving_mode',{actor_user_id:owned.providerId,requested_drives_truck:true}))).toBe(true);
  await updateFleetDriverAccess(provider,owned.providerId,{vehicleId:owned.vehicleId,canManageCapacity:true,canManageTracking:true});
  await setProviderVehiclePublication(provider,owned.vehicleId,'LIVE');
  await publication.confirmOwnership(owned.vehicleId);
  const route=[await place('addis ababa'),await place('adama'),await place('dire dawa')];
  await publishProviderCapacity(provider,{vehicleId:owned.vehicleId,status:'PARTIAL',availablePercent:40,acceptedLoads:'PTL',availabilityGeometry:'ROUTE',
   visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:10,
   currentRoutePlaces:route.slice(0,2).map(placeRef=>({placeRef}))});
  proof.stage='NETWORK_SHARE';record();
  const providerWeb=await phone(web);await webLogin(providerWeb,provider.email,'provider');
  await providerWeb.goto('/app/network');
  await ensureWebConsent(providerWeb,owned.providerId);
  const ownerWeb=await phone(web);await webLogin(ownerWeb,ownerEmail,'customer');
  await ownerWeb.goto('/app/network');
  await ensureWebConsent(ownerWeb,owned.ownerId);
  await expect(ownerWeb.getByRole('heading',{name:'Manage partners',level:1})).toBeVisible();
  await expect(ownerWeb.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:'Manage partners',exact:true})).toHaveAttribute('aria-current','page');
  await ownerWeb.goto('/app/network?'+new URLSearchParams({partners:'find',partnerQuery:`Audit fleet ${provider.suffix}`}));
  await ownerWeb.getByLabel('Find transport accounts',{exact:true}).fill(`Audit fleet ${provider.suffix}`);
  await expect(ownerWeb.getByText(`Audit fleet ${provider.suffix}`,{exact:true}).first()).toBeVisible();
  await ownerWeb.getByRole('button',{name:'Request connection',exact:true}).click();
  await expect(ownerWeb.getByRole('status').filter({hasText:/^Request sent$/})).toBeVisible();
  owned.connectionId=checked(await service.from('account_connections').select('id').eq('requested_by',owned.ownerId).eq('recipient_id',owned.organizationId).single()).id;manifest();
  await providerWeb.getByRole('tab',{name:'Connections',exact:true}).click();
  await expect(providerWeb.getByText(`Journey broker ${nonce}`,{exact:true})).toBeVisible();
  await providerWeb.getByRole('button',{name:'Accept',exact:true}).click();
  await expect.poll(async()=>checked(await service.from('account_connections').select('status').eq('id',owned.connectionId).single()).status).toBe('ACCEPTED');
  await providerWeb.getByRole('tab',{name:'Vehicle sharing',exact:true}).click();
  await expect(providerWeb.getByRole('heading',{name:'Who can see this vehicle',exact:true})).toBeVisible();
  await expect(providerWeb.locator('button[data-vehicle-sharing]')).toHaveCount(0);
  await expect(providerWeb.getByRole('heading',{name:'Isuzu Journey',exact:true})).toBeVisible();
  await providerWeb.getByRole('button',{name:'Share with connection',exact:true}).click();
  const shareVehicle=providerWeb.getByRole('dialog',{name:'Share vehicle'});
  await expect(shareVehicle).toBeVisible();
  await providerWeb.screenshot({path:info.outputPath('vehicle-share-recipient.png')});
  const recipient=shareVehicle.getByRole('combobox',{name:'Share with connection'});
  await expect(recipient.getByRole('option',{name:new RegExp('Journey broker '+nonce)})).toHaveAttribute('value',owned.connectionId);
  await recipient.selectOption(owned.connectionId);
  const shareResponse=providerWeb.waitForResponse(response=>new URL(response.url()).pathname==='/api/account-vehicle-shares'&&response.request().method()==='POST');
  await shareVehicle.getByRole('button',{name:'Share vehicle',exact:true}).click();
  const response=await shareResponse;
  if(response.status()!==200){
   await expect(shareVehicle.getByRole('alert')).toBeVisible();
   throw Error(`SHARE_VEHICLE_HTTP_${response.status()}: ${await shareVehicle.getByRole('alert').innerText()}`);
  }
  await expect.poll(async()=>{
   const result=await service.from('account_capacity_grants').select('id').eq('connection_id',owned.connectionId).eq('vehicle_id',owned.vehicleId).eq('recipient_id',owned.workspaceId).maybeSingle();
   if(result.error)throw result.error;
   if(result.data){owned.grantId=result.data.id;manifest();}
   return result.data?.id??null;
  }).toMatch(uuid);
  await expect(providerWeb).toHaveURL(/\/app\/network\?view=vehicles/);
  proof.connected=true;record();
  const shipment=await createProviderShipment(provider,{vehicleId:owned.vehicleId,originPlaceRef:route[0],passingPlaceRef:route[1],
   destinationPlaceRef:route[2],expectedDeliveryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),
   cargoSummary:`Journey cargo ${nonce}`,customerEmail:ownerEmail,trackingMode:'LOCATION_AND_STATUS'});
  owned.shipmentId=shipment.id;manifest();
  const partialWarning='Loadgistic has no verified Tracking records for the other loads on this vehicle.';
  const otherLoadSummary='Other loads · business licenses verified';
  const verifiedOtherLoads='The logistics teams responsible for other tracked loads on this vehicle have verified business licenses.';
  await providerWeb.goto(`/app/provider-shipments/${owned.shipmentId}`);
  await expect(providerWeb.getByRole('region',{name:'Shipment progress',exact:true})).toBeVisible();
  await auditOpenShipmentTask(providerWeb,'Shipment progress');const providerProgress=providerWeb.getByRole('dialog',{name:'Shipment progress',exact:true});await expect(providerProgress).toBeVisible();
  await expect(providerWeb.getByText(partialWarning)).toHaveCount(0);await providerProgress.getByRole('button',{name:'Overview',exact:true}).click();await expect(providerProgress).not.toBeVisible();await expect(providerWeb.getByRole('region',{name:'Shipment progress',exact:true})).toBeVisible();
  await providerWeb.context().close();
  checked(await service.from('provider_shipment_events').insert({shipment_id:owned.shipmentId,status:'CREATED',event_type:'LOCATION',
   location_area:'Journey pickup area',location_lat:9.03,location_lng:38.76,location_precision_km:10,location_source:'DEVICE_OBSCURED',created_by:owned.providerId}));

  checked(await service.rpc('update_provider_tracking_status',{actor_user_id:owned.providerId,target_shipment_id:owned.shipmentId,
   command:{next_status:'LOADING',proof:{path:`supabase://shipment-proof/${owned.shipmentId}/loading.jpg`,original_name:'loading.jpg',mime_type:'image/jpeg'}}}));
  proof.stage='TRACKING_ATTACH';record();
  await auditOpenTrackingOwnerShipment(ownerWeb,owned.shipmentId);
  await ownerWeb.getByRole('button',{name:'Customer links',exact:true}).click();
  await expect(ownerWeb.getByRole('button',{name:'Team access',exact:true})).toHaveCount(0);
  await expect(ownerWeb.getByRole('button',{name:'Create customer link',exact:true})).toBeVisible();
  expect(checked(await service.from('tracking_sharing_controls').select('business_workspace_id').eq('shipment_id',owned.shipmentId).single()).business_workspace_id).toBe(owned.workspaceId);

  proof.stage='WEB_PHONE';record();
  await ownerWeb.goto('/?view=open&status=FULL&locationSource=GPS',{waitUntil:'domcontentloaded'});
  await exercisePublicDirectoryFilters(ownerWeb);
  await ownerWeb.getByRole('link',{name:'Dispatch workflow',exact:true}).click();
  await expect(ownerWeb.locator('.leaflet-container')).toBeVisible();
  const privateApi=`/api/business-workspaces/${owned.workspaceId}/capacity`;
  const privateResult=await ownerWeb.request.get(privateApi);expect(privateResult.status()).toBe(200);
  expect((await privateResult.json()).items.some((item:{vehicle_id?:string;id?:string})=>item.vehicle_id===owned.vehicleId||item.id===owned.vehicleId)).toBe(true);
  proof.grantValid=true;record();
  await ownerWeb.getByRole('button',{name:'Search transporters',exact:true}).click();
  const webSearch=ownerWeb.getByRole('complementary',{name:'Transporter search'});
  await webSearch.getByRole('searchbox',{name:'Search transporters'}).fill(`Audit fleet ${provider.suffix}`);
  const webProfile=webSearch.locator('.capacity-result-card').filter({hasText:`Audit fleet ${provider.suffix}`}).first();
  await expect(webProfile).toBeVisible();
  await webProfile.getByRole('link',{name:'Show vehicles on map',exact:true}).click();
  await expect(ownerWeb).toHaveURL(url=>url.searchParams.get('provider')===provider.organization_id||url.searchParams.get('provider')===`broker-parity-${provider.suffix}`);
  await expect(ownerWeb.locator('.capacity-truck-map-marker').first()).toBeVisible();
  await ownerWeb.locator('.capacity-truck-map-marker').first().click();
  const webIdentity=capacityIdentity(ownerWeb);
  await expect(webIdentity).toBeVisible();
  await expect(webIdentity).not.toContainText(otherLoadSummary);
  await expect(webIdentity).not.toContainText(verifiedOtherLoads);
  await expect(ownerWeb.getByRole('button',{name:'Vehicle and driver',exact:true})).toHaveCount(0);
  await (await openDispatchSignals(ownerWeb)).getByRole('button',{name:'Current route',exact:true}).click();
  const webCurrentRoute=capacityDetails(ownerWeb,'Current route');
  await expect(webCurrentRoute.getByText(verifiedOtherLoads,{exact:false})).not.toBeVisible();
  await webCurrentRoute.getByText(otherLoadSummary,{exact:true}).click();
  await expect(webCurrentRoute.getByText(verifiedOtherLoads,{exact:false})).toBeVisible();
  await expect(ownerWeb.getByText('Confirm availability directly.',{exact:true})).toBeVisible();
  const routeTrackingLink=capacityDetails(ownerWeb,'Current route').getByRole('link',{name:'Assign shipment',exact:true});
  const routeTrackingHref=new URL((await routeTrackingLink.getAttribute('href'))!,web);
  expect(routeTrackingHref.searchParams.get('workspace')).toBe(owned.workspaceId);
  expect(routeTrackingHref.searchParams.get('vehicleId')).toBe(owned.vehicleId);
  expect(routeTrackingHref.searchParams.get('route')).toMatch(/^[0-9a-f-]{36}$/);
  const routeTracking=await ownerWeb.request.get(routeTrackingHref.href);
  expect(routeTracking.ok()).toBe(true);
  expect(await routeTracking.text()).toContain(routeTrackingHref.searchParams.get('vehicle'));

  await ownerWeb.getByRole('button',{name:'Close map signal details'}).click();
  await ownerWeb.getByRole('button',{name:/Vehicle filters/}).click();
  const webFilters=ownerWeb.getByRole('dialog',{name:'Vehicle filters'});
  await chooseCapacityOptions(webFilters,'status',['PARTIAL']);
  await chooseTruckConfiguration(webFilters,'Mini Box Truck');
  await webFilters.getByRole('button',{name:'Show vehicles'}).click();
  const filtered=await ownerWeb.request.get(`${privateApi}?status=PARTIAL&vehicleCategory=Mini%20Box%20Truck`);
  expect(filtered.status()).toBe(200);
  expect((await filtered.json()).items.some((item:{vehicle_id?:string;id?:string})=>item.vehicle_id===owned.vehicleId||item.id===owned.vehicleId)).toBe(true);
  await ownerWeb.goto('/?'+new URLSearchParams({view:'private',provider:`broker-parity-${provider.suffix}`,originPlaceRef:route[0],destinationPlaceRef:route[1],vehicleCategory:'Mini Box Truck'}));
  const laneName='Regular corridor';
  await ownerWeb.getByRole('button',{name:'Saved lanes',exact:true}).click();
  await ownerWeb.getByLabel('Lane name',{exact:true}).fill(laneName);
  await ownerWeb.getByRole('button',{name:'Save this search',exact:true}).click();
  await expect(ownerWeb.getByRole('link',{name:laneName,exact:true})).toBeVisible();
  await ownerWeb.screenshot({path:info.outputPath('saved-lanes-phone.png')});
  await ownerWeb.getByRole('dialog',{name:'Saved lanes'}).getByRole('button',{name:'Close',exact:true}).click();
  const matchingLane=await ownerWeb.request.get(`${privateApi}?originPlaceRef=${encodeURIComponent(route[0])}&destinationPlaceRef=${encodeURIComponent(route[1])}`);
  // This fixture publishes a current trip only. Future trips have their own scoped test below.
  expect((await matchingLane.json()).items.find((item:{vehicle_id:string})=>item.vehicle_id===owned.vehicleId)?.geographic_match_sources).toEqual(['Current route']);
  let releasePartners!:()=>void;
  const loadingPartners=new Promise<void>(resolve=>{releasePartners=resolve;});
  await ownerWeb.route(/\/api\/account-connections\?/,async route=>{await loadingPartners;await route.continue();},{times:1});
  const partners=ownerWeb.getByRole('main');
  try{
   await ownerWeb.goto('/app/network');await expect(partners).toBeVisible();
   await expect(partners.getByRole('status').filter({hasText:'Loading…'})).toBeVisible();
   await expect(partners.getByText('No connections',{exact:true})).toHaveCount(0);
  }finally{releasePartners();}
  await expect(ownerWeb.getByRole('heading',{name:'Connections',exact:true})).toBeVisible();
  await expect(ownerWeb.getByText(`Audit fleet ${provider.suffix}`)).toBeVisible();
  await ownerWeb.screenshot({path:info.outputPath('web-private-transport-partners.png')});
  await ownerWeb.getByRole('link',{name:'Shared vehicles',exact:true}).click();
  await expect(ownerWeb).toHaveURL(url=>url.searchParams.get('view')==='private'&&url.searchParams.get('provider')===`broker-parity-${provider.suffix}`);
  await expect(ownerWeb.locator('.capacity-truck-map-marker').first()).toBeVisible();
  await ownerWeb.goto(routeTrackingHref.href);
  await expect(ownerWeb.getByRole('combobox',{name:'Pickup city',exact:true})).toHaveValue(/Addis Ababa/);
  await expect(ownerWeb.getByRole('combobox',{name:'Delivery city',exact:true})).toHaveValue(/Adama/);
  await expect(ownerWeb.getByText('Tracking starts when the transporter accepts your request.',{exact:true})).toBeVisible();
  await expect(ownerWeb.getByRole('button',{name:'Continue to request',exact:true})).toBeVisible();
  await ownerWeb.getByRole('button',{name:'Cancel',exact:true}).click();
  await ownerWeb.getByRole('button',{name:'Shared shipments',exact:true}).click();
  await expect(ownerWeb.getByText(shipment.code,{exact:true})).toBeVisible();
  await ownerWeb.getByRole('link',{name:new RegExp(shipment.code)}).click();
  await expect(ownerWeb).toHaveURL(url=>url.pathname===`/app/business/tracking/${owned.shipmentId}`&&url.search===routeTrackingHref.search);
  await expect(ownerWeb.locator('.page-header')).toContainText(`Journey cargo ${nonce}`);
  await auditOpenShipmentTask(ownerWeb,'Shipment details');
  const ownerShipmentDetails=ownerWeb.getByRole('dialog',{name:'Shipment details',exact:true});
  await expect(ownerShipmentDetails.getByText(`Journey cargo ${nonce}`,{exact:true})).toBeVisible();
  await expect(ownerShipmentDetails.getByText(partialWarning)).toBeVisible();
  await ownerShipmentDetails.getByRole('button',{name:'Overview',exact:true}).click();
  await ownerWeb.getByRole('main').getByRole('link',{name:'Tracking',exact:true}).click();
  const sharedReturn=new URL(routeTrackingHref);sharedReturn.searchParams.set('collection','shared');
  await expect(ownerWeb).toHaveURL(sharedReturn.href);
  await expect(ownerWeb.getByRole('button',{name:'Shared shipments',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(ownerWeb.getByRole('combobox',{name:'Pickup city',exact:true})).toHaveCount(0);
  await expect(ownerWeb.getByRole('link',{name:new RegExp(shipment.code)})).toBeVisible();
  proof.webCapacity=true;proof.webTracking=true;record();
  await ownerWeb.context().close();

  proof.stage='EXPO_PHONE';record();
  const ownerExpo=await phone(expo),providerHandle='broker-parity-'+provider.suffix;
  const number=String(checked(await service.from('vehicles').select('platform_number').eq('id',vehicle.id).single()).platform_number).replace(/^LG-TRK-/,'LG-VEH-');
  await ownerExpo.goto('/transporter?'+new URLSearchParams({handle:providerHandle,vehicle:number}));
  await expect(ownerExpo.getByText('Vehicle capacity profile',{exact:true})).toHaveCount(0);
  const privateSignIn=ownerExpo.getByRole('link',{name:'Sign in',exact:true});
  await expect(privateSignIn).toHaveAttribute('href',/continue=/);
  await privateSignIn.click();
  await expect(ownerExpo).toHaveURL(url=>url.pathname==='/account'&&url.searchParams.get('continue')==='/@'+providerHandle+'?vehicle='+number);
  const ownerToken=await nativeLogin(ownerExpo,ownerEmail,true);
  await expect(ownerExpo).toHaveURL(url=>url.pathname==='/transporter'&&url.searchParams.get('handle')===providerHandle&&url.searchParams.get('vehicle')===number);
  await expect(ownerExpo.getByText('Vehicle capacity profile',{exact:true})).toBeVisible();
  await ownerExpo.goto('/?view=private');
  await expect(ownerExpo.getByTestId('capacity-map-workspace')).toBeVisible();
  await expect(ownerExpo.getByRole('button',{name:/Isuzu Journey/})).toBeVisible();
  await ownerExpo.getByRole('button',{name:'Saved lanes',exact:true}).click();
  await ownerExpo.getByRole('button',{name:laneName,exact:true}).click();
  await expect(ownerExpo).toHaveURL(url=>url.searchParams.get('originPlaceRef')===route[0]&&url.searchParams.get('view')==='private');
  await ownerExpo.goto('/?view=private');
  await ownerExpo.getByRole('button',{name:'Search transporters',exact:true}).click();
  const scopedSearch=ownerExpo.waitForResponse(response=>{
   const requestUrl=new URL(response.url());
   return requestUrl.pathname===`/api/business-workspaces/${owned.workspaceId}/capacity/discovery`&&requestUrl.searchParams.get('q')===`Audit fleet ${provider.suffix}`;
  });
  await ownerExpo.getByRole('textbox',{name:'Search transporters',exact:true}).fill(`Audit fleet ${provider.suffix}`);
  const searchRead=await scopedSearch;
  expect(searchRead.status(),'Connected fleet discovery').toBe(200);
  expect(searchRead.headers()['content-type']).toContain('application/json');
  const searchPage=await searchRead.json();expect(searchPage.items).toEqual(expect.arrayContaining([expect.objectContaining({accountName:`Audit fleet ${provider.suffix}`,handle:providerHandle})]));
  await expect(ownerExpo.getByText(`Audit fleet ${provider.suffix}`,{exact:true}).first()).toBeVisible();
  await ownerExpo.getByRole('button',{name:'Show vehicles on map',exact:true}).first().click();
  await expect(ownerExpo.getByRole('button',{name:/Isuzu Journey/})).toBeVisible();
  await ownerExpo.getByRole('button',{name:/Isuzu Journey/}).click();
  const expoVehicle=ownerExpo.getByTestId('capacity-vehicle-header');
  await expect(expoVehicle.getByRole('button',{name:/^Vehicle details.*Isuzu Journey/})).toBeVisible();
  const nativeVehicleHref=new URL((await expoVehicle.getByRole('link',{name:'Assign shipment',exact:true}).getAttribute('href'))!,expo);
  expect(nativeVehicleHref.pathname).toBe('/business-tracking');
  expect(nativeVehicleHref.searchParams.get('workspace')).toBe(owned.workspaceId);
  expect(nativeVehicleHref.searchParams.get('route')).toBeNull();
  await expect(ownerExpo.getByRole('button',{name:'Vehicle and driver',exact:true})).toHaveCount(0);
  const expoSignals=ownerExpo.getByTestId('capacity-phone-signals');
  await expoVehicle.getByRole('button',{name:'Capacity signals',exact:true}).click();
  await expoSignals.getByRole('button',{name:'Current Location',exact:true}).click();
  await expect(ownerExpo.getByRole('heading',{name:'Current Location',exact:true})).toBeVisible();
  await expect(ownerExpo.getByText(/^(Last reported area|Approximate, not live)$/)).toBeVisible();
  await ownerExpo.getByRole('button',{name:'Close map signal details'}).last().click();
  await expect(expoVehicle.getByRole('button',{name:'General vehicle photo',exact:true})).toHaveCount(0);
  await expect(ownerExpo.getByTestId('business-cargo-space-photo')).toHaveCount(0);
  await expect(ownerExpo.getByText(otherLoadSummary,{exact:true})).toHaveCount(0);
  await expect(ownerExpo.getByText(verifiedOtherLoads,{exact:false})).toHaveCount(0);
  await expoVehicle.getByRole('button',{name:'Capacity signals',exact:true}).click();
  await expoSignals.getByRole('button',{name:/^Current route/}).click();
  const expoTrust=ownerExpo.getByRole('button',{name:otherLoadSummary,exact:true});
  await expect(ownerExpo.getByText(verifiedOtherLoads,{exact:false})).toHaveCount(0);
  await expoTrust.click();
  await expect(ownerExpo.getByText(verifiedOtherLoads,{exact:false})).toBeVisible();
  await expoTrust.click();
  await expect(ownerExpo.getByText(verifiedOtherLoads,{exact:false})).toHaveCount(0);
  await expect(ownerExpo.getByText('Confirm availability directly.',{exact:true})).toBeVisible();
  const nativeRouteHref=new URL((await ownerExpo.getByTestId('business-cargo-space-photo').getByRole('link',{name:'Assign shipment',exact:true}).getAttribute('href'))!,expo);
  expect(nativeRouteHref.pathname).toBe('/business-tracking');
  expect(nativeRouteHref.searchParams.get('workspace')).toBe(owned.workspaceId);
  expect(nativeRouteHref.searchParams.get('route')).toBe(routeTrackingHref.searchParams.get('route'));

  await ownerExpo.getByRole('button',{name:'Close map signal details'}).last().click();
  await ownerExpo.getByRole('button',{name:'Back to map',exact:true}).click();
  await ownerExpo.getByRole('button',{name:'Vehicle filters',exact:true}).click();
  await ownerExpo.getByRole('checkbox',{name:'Partly loaded',exact:true}).click();
  await ownerExpo.getByRole('button',{name:'Show vehicles',exact:true}).click();
  await expect(ownerExpo.getByRole('button',{name:/Isuzu Journey/})).toBeVisible();
  await ownerExpo.goto('/directory');
  await expect(ownerExpo).toHaveURL(url=>url.pathname==='/network'&&!url.search);
  await expect(ownerExpo.getByRole('heading',{name:'Manage partners',exact:true})).toBeVisible();

  // This managed workspace cannot send external invitations. Its only
  // collection is already open and has no redundant tab switcher.
  const checkExpoPartners=async()=>{
   await expect(ownerExpo.getByRole('heading',{name:'Manage partners',exact:true})).toBeVisible();
   await expect(ownerExpo.getByText('Connections',{exact:true})).toBeVisible();
   await expect(ownerExpo.getByRole('tab',{name:'Invitations',exact:true})).toHaveCount(0);
   await expect(ownerExpo.getByRole('link',{name:'Shared vehicles',exact:true})).toHaveAttribute('href',new RegExp(providerHandle));
  };
  await checkExpoPartners();
  await expect(ownerExpo.getByText(`Audit fleet ${provider.suffix}`).filter({visible:true}).first()).toBeVisible();
  const partnerTracking=ownerExpo.getByRole('link',{name:'Open Tracking',exact:true});
  await expect(partnerTracking).toHaveAttribute('href',new RegExp(owned.connectionId));
  await ownerExpo.screenshot({path:info.outputPath('native-private-transport-partners.png')});

  await partnerTracking.click();
  await expect(ownerExpo).toHaveURL(url=>url.pathname==='/business-tracking'&&url.searchParams.get('connection')===owned.connectionId);
  await expect(ownerExpo.getByRole('heading',{name:'Manage partners',exact:true})).toBeHidden();
  await ownerExpo.getByRole('button',{name:'Back · Manage partners',exact:true}).click();
  await checkExpoPartners();
  await ownerExpo.getByRole('link',{name:'Shared vehicles',exact:true}).click();
  await expect(ownerExpo).toHaveURL(url=>url.searchParams.get('view')==='private'&&url.searchParams.get('provider')===`broker-parity-${provider.suffix}`);
  await expect(ownerExpo.getByRole('button',{name:/Isuzu Journey/})).toBeVisible();
  await expect(ownerExpo.getByRole('heading',{name:'Manage partners',exact:true})).toBeHidden();
  await ownerExpo.getByRole('button',{name:'Back · Manage partners',exact:true}).click();
  await checkExpoPartners();
  await ownerExpo.goto('/business-tracking');
  // Tracking sessions can contain the same cargo in a retained, hidden pane.
  // Select the exact shared shipment and verify its ID in both roles.
  const openSharedShipment=async(page:Page)=>{
   await page.getByRole('tab',{name:'Shared shipments',exact:true}).click();
   const row=page.getByTestId('shared-tracking-list').getByRole('button',{name:/Addis Ababa.*Dire Dawa/i});
   await expect(row.getByText(`Journey cargo ${nonce}`,{exact:true})).toBeVisible();
   await row.click();
   await expect(page).toHaveURL(url=>url.pathname==='/business-shipment'&&url.searchParams.get('id')===owned.shipmentId&&url.searchParams.get('workspace')===owned.workspaceId);
   await expect(page.getByTestId('tracking-owner-workspace').getByText(`Journey cargo ${nonce}`,{exact:true})).toBeVisible();
  };
  await openSharedShipment(ownerExpo);
  const ownerDetail=await ownerExpo.request.get(`${expo}/api/business-workspaces/${owned.workspaceId}/tracking/${owned.shipmentId}`,{headers:{Authorization:`Bearer ${ownerToken}`}});
  expect(ownerDetail.status()).toBe(200);
  expect(await ownerDetail.json()).toMatchObject({canViewLocation:true,partialLoadOwners:'UNCONFIRMED'});
  await ownerExpo.getByRole('button',{name:'Shipment details',exact:true}).click();
  await expect(ownerExpo.getByText(partialWarning)).toBeVisible();
  await ownerExpo.goto(nativeRouteHref.href);
  await expect(ownerExpo.getByRole('button',{name:/^Addis Ababa, Ethiopia/})).toBeVisible();
  await expect(ownerExpo.getByRole('button',{name:/^Adama, Ethiopia/})).toBeVisible();
  await expect(ownerExpo.getByText('Tracking starts when the transporter accepts your request.',{exact:true})).toBeVisible();
  await expect(ownerExpo.getByRole('button',{name:'Continue to request',exact:true})).toBeVisible();
  proof.nativeCapacity=true;proof.nativeTracking=true;record();
  await ownerExpo.context().close();
  const providerExpo=await phone(expo);await nativeLogin(providerExpo,provider.email);
  await providerExpo.goto('/network');
  await providerExpo.getByRole('tab',{name:'Vehicle sharing',exact:true}).click();
  await expect(providerExpo.getByText(`Journey broker ${nonce}`,{exact:true}).filter({visible:true}).first()).toBeVisible();
  await providerExpo.goto(`/shipment-detail?id=${owned.shipmentId}`);
  await expect(providerExpo.getByText(`Journey cargo ${nonce}`,{exact:true})).toBeVisible();
  await expect(providerExpo.getByText(partialWarning)).toHaveCount(0);
  proof.nativeProviderShare=true;record();await providerExpo.context().close();

  proof.stage='STAFF_PERMISSION';record();
  const staffWeb=await phone(web);await webLogin(staffWeb,staffEmail,'customer');
  await staffWeb.goto('/app/business/tracking');
  await ensureWebConsent(staffWeb,owned.staffId);
  await staffWeb.getByRole('button',{name:'Shared shipments',exact:true}).click();
  await expect(staffWeb.getByText(shipment.code,{exact:true})).toBeVisible();
  await staffWeb.goto(`/app/business/tracking/${owned.shipmentId}`);
  await expect(staffWeb.locator('.page-header')).toContainText(`Journey cargo ${nonce}`);
  await auditOpenShipmentTask(staffWeb,'Shipment details');
  const staffShipmentDetails=staffWeb.getByRole('dialog',{name:'Shipment details',exact:true});
  await expect(staffShipmentDetails.getByText(`Journey cargo ${nonce}`,{exact:true})).toBeVisible();
  await staffShipmentDetails.getByRole('button',{name:'Overview',exact:true}).click();
  await expect(staffWeb.locator('.tracking-truck-marker')).toHaveCount(0);
  const staffExpo=await phone(expo),staffToken=await nativeLogin(staffExpo,staffEmail);
  await staffExpo.goto('/?view=private');
  await expect(staffExpo.getByRole('button',{name:/Isuzu Journey/})).toBeVisible();
  await staffExpo.goto('/business-tracking');
  await openSharedShipment(staffExpo);
  const staffDetail=await staffExpo.request.get(`${expo}/api/business-workspaces/${owned.workspaceId}/tracking/${owned.shipmentId}`,{headers:{Authorization:`Bearer ${staffToken}`}});
  expect(staffDetail.status()).toBe(200);
  const detail=await staffDetail.json();expect(detail.canViewLocation).toBe(false);expect(detail.location).toBeNull();
  const directory=await staffWeb.request.get(`/api/business-workspaces/${owned.workspaceId}`);
  expect(directory.status()).toBe(200);
  const {workspace:currentWorkspace}=await directory.json();
  const denied=await staffWeb.request.post(`/api/business-workspaces/${owned.workspaceId}`,{headers:{Origin:web,'Sec-Fetch-Site':'same-origin'},data:{action:'INVITE',expectedVersion:currentWorkspace.version,
   email:`denied-${nonce}@loadgistic.local`,role:'STAFF',capacity:true,tracking:true}});
  expect(denied.status()).toBe(403);expect(await denied.json()).toMatchObject({error:{code:'BUSINESS_FORBIDDEN'}});
  proof.staffRead=true;proof.staffDenied=true;record();
  await staffWeb.context().close();await staffExpo.context().close();
 }catch(error){initialFailure=error;record();}
 finally{
  await Promise.allSettled(contexts.map(context=>context.close()));
  test.setTimeout(info.timeout+45_000);
  try{
   if(!initialFailure)proof.stage='CLEANUP';
   record();
   if(owned.shipmentId){
    checked(await service.from('tracking_sharing_audit').delete().eq('shipment_id',owned.shipmentId));
    checked(await service.from('access_email_deliveries').delete().eq('entity_id',owned.shipmentId));
    checked(await service.from('audit_logs').delete().eq('entity_id',owned.shipmentId));
    checked(await service.from('provider_shipments').delete().eq('id',owned.shipmentId));
   }
   if(owned.workspaceId){cleanupLocalBusinessWorkspace(owned,`journey-broker-${nonce}`);manifest();}
   await publication?.cleanup();
   if(owned.vehicleId){
    checked(await service.from('audit_logs').delete().eq('entity_id',owned.vehicleId));
    checked(await auditDeleteVehicles(service,'id',owned.vehicleId));
   }
   for(const id of [owned.ownerId,owned.staffId,owned.providerId].filter(Boolean)){
    checked(await service.from('audit_logs').delete().eq('actor_user_id',id));
    checked(await service.auth.admin.deleteUser(id));
   }
   if(owned.organizationId)checked(await service.from('organizations').delete().eq('id',owned.organizationId));
   if(owned.vehicleId)expect(checked(await service.from('vehicles').select('id').eq('id',owned.vehicleId))).toHaveLength(0);
   if(owned.connectionId)expect(checked(await service.from('account_connections').select('id').eq('id',owned.connectionId))).toHaveLength(0);
   if(owned.grantId)expect(checked(await service.from('account_capacity_grants').select('id').eq('id',owned.grantId))).toHaveLength(0);
   if(owned.shipmentId)expect(checked(await service.from('provider_shipments').select('id').eq('id',owned.shipmentId))).toHaveLength(0);
   for(const id of [owned.ownerId,owned.staffId,owned.providerId].filter(Boolean))
    expect(checked(await service.from('profiles').select('id').eq('id',id))).toHaveLength(0);
   proof.cleaned=true;
   if(!initialFailure)proof.stage='COMPLETE';
   record();
  }catch(error){cleanupFailure=error;record();}
 }
 if(initialFailure||cleanupFailure)throw new AggregateError([initialFailure,cleanupFailure].filter(Boolean),'BUSINESS_RUNTIME_PARITY_FAILED');
});

test('revoked broker teammates retain Tracking and restored workspace admins retain role boundaries',async({browser},info)=>{
 test.skip(process.env.LOADGISTIC_RUN_BUSINESS_RUNTIME_PARITY!=='1','Local opt-in requires web and Expo previews.');
 test.skip(info.project.name!=='desktop-chromium','The test uses explicit phone-sized contexts.');
 test.setTimeout(240_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),handle=`team-audit-broker-${nonce}`;
 const ownerEmail=`team-audit-owner-${nonce}@loadgistic.local`,staffEmail=`team-audit-staff-${nonce}@loadgistic.local`;
 const owned={workspaceId:'',ownerId:'',staffId:'',providerId:'',organizationId:'',connectionId:'',grantId:'',vehicleId:''};
 const contexts:BrowserContext[]=[];
 const ipBase=140+(parseInt(nonce.slice(-2),16)%70);
 const phone=async(baseURL:string)=>{
  const context=await browser.newContext({baseURL,viewport:{width:390,height:844},isMobile:true,hasTouch:true,
   extraHTTPHeaders:{'x-forwarded-for':`127.0.0.${ipBase+contexts.length}`}});
  contexts.push(context);return context.newPage();
 };
 const proof={ownerLicence:false,permittedStaff:false,webRevoked:false,nativeRevoked:false,admin:false,cleaned:false};
 const record=()=>writeFileSync(info.outputPath('broker-team-scope.json'),JSON.stringify(proof,null,2),{mode:0o600});
 const licence='Submit all three business documents for review to activate your network.';
 const deniedCopy='Your team access does not include that page. Contact your workspace admin.';
 try{
  owned.ownerId=await createCustomer(service,ownerEmail,'Team owner');
  owned.staffId=await createCustomer(service,staffEmail,'Team member');
  const workspace=checked(await service.rpc('business_workspace_create',{actor_user_id:owned.ownerId,
   command:{name:`Team audit broker ${nonce}`,handle,kind:'BROKER'}}));
  owned.workspaceId=workspace.id;
  const api=`/api/business-workspaces/${workspace.id}`;
  const owner=await phone(expo);await nativeLogin(owner,ownerEmail);
  await owner.goto('/?view=private');
  await expect(owner.getByText(licence,{exact:true})).toBeVisible();
  await expect(owner.getByRole('button',{name:'Submit document',exact:true})).toBeVisible();
  proof.ownerLicence=true;record();
  await approveSyntheticBroker(service,owned.ownerId,workspace.id);
  const invited=checked(await service.rpc('business_workspace_command',{actor_user_id:owned.ownerId,target_workspace_id:workspace.id,
   command:{action:'INVITE',expectedVersion:workspace.version,email:staffEmail,role:'STAFF',capacity:true,tracking:true}}));
  checked(await service.rpc('business_workspace_accept_invitation',{actor_user_id:owned.staffId,invitation_id:invited.invitationId}));
  const staff=await phone(expo),staffToken=await nativeLogin(staff,staffEmail);
  const staffWeb=await phone(web),signOutStaffWeb=await localSupportLogin(staffWeb,owned.staffId);
  try{
   const staffRead=async(path:string)=>staff.request.get(api+path,{headers:{Authorization:`Bearer ${staffToken}`}});
   await staff.goto('/?view=private');
   await expect(staff.getByTestId('capacity-map-workspace')).toBeVisible();
   expect((await staffRead('/capacity')).status()).toBe(200);
   await staffWeb.goto('/?view=private');
   await expect(staffWeb.locator('.leaflet-container')).toBeVisible();
   proof.permittedStaff=true;record();

   await owner.goto('/business-account');
   await owner.getByRole('button',{name:'Team',exact:true}).click();
   const editMember=async(promote:boolean)=>{
    await owner.getByRole('button',{name:'Edit access',exact:true}).click();
    const capacity=owner.getByRole('switch',{name:'View shared capacity',exact:true});
    await expect(capacity).toHaveAttribute('aria-checked',promote?'false':'true');
    await capacity.click();
    if(promote)await owner.getByRole('radio',{name:'Workspace admin',exact:true}).click();
    const saved=owner.waitForResponse(response=>new URL(response.url()).pathname===api&&response.request().method()==='POST');
    await owner.getByRole('button',{name:'Save changes',exact:true}).click();
    expect((await saved).status()).toBe(200);
    await expect(owner.getByRole('button',{name:'Invite teammate',exact:true})).toBeVisible();
   };
   await editMember(false);
   expect((await staffRead('/capacity')).status()).toBe(403);
   expect((await staffRead('/tracking')).status()).toBe(200);
   await staff.goto('/?view=private');
   await expect(staff.getByText(deniedCopy,{exact:true})).toBeVisible();
   await expect(staff.getByRole('link',{name:'Account',exact:true})).toHaveAttribute('href','/business-account');
   await expect(staff.getByRole('button',{name:'Submit document',exact:true})).toHaveCount(0);
   await expect(staff.getByTestId('capacity-map-workspace')).toHaveCount(0);
   await staff.screenshot({path:info.outputPath('broker-staff-native-capacity-revoked.png')});
   await staff.goto('/business-tracking');
   await expect(staff.getByRole('heading',{name:'Tracking',exact:true})).toBeVisible();
   proof.nativeRevoked=true;record();

   await staffWeb.goto('/?view=private');
   const webCapacity=staffWeb.getByRole('region',{name:'Dispatch workflow',exact:true});
   await expect(webCapacity).toContainText(deniedCopy);
   await expect(webCapacity.getByRole('link',{name:'Account',exact:true})).toHaveAttribute('href','/app/business/account');
   await expect(webCapacity.getByRole('button',{name:'Submit document',exact:true})).toHaveCount(0);
   await expect(staffWeb.locator('.leaflet-container')).toHaveCount(0);
   await staffWeb.screenshot({path:info.outputPath('broker-staff-web-capacity-revoked.png')});
   proof.webRevoked=true;record();

   await editMember(true);
   await staff.goto('/?view=private');
   await expect(staff.getByTestId('capacity-map-workspace')).toBeVisible();
   expect((await staffRead('/capacity')).status()).toBe(200);
   expect((await staffRead('/tracking')).status()).toBe(200);
   const directory=await staffRead('');
   expect(directory.status()).toBe(200);
   expect(await directory.json()).toMatchObject({workspace:{membershipRole:'ADMIN',permissions:{team:true,owner:false}}});
   await staff.goto('/business-account');
   await expect(staff.getByRole('button',{name:'Team',exact:true})).toBeVisible();
   await expect(staff.getByRole('button',{name:'Documents',exact:true})).toHaveCount(0);
   await staff.getByRole('button',{name:'Team',exact:true}).click();
   await expect(staff.getByRole('button',{name:'Edit access',exact:true})).toHaveCount(0);
   await expect(staff.getByRole('button',{name:'Transfer ownership',exact:true})).toHaveCount(0);
   await staff.getByRole('button',{name:'Invite teammate',exact:true}).click();
   await expect(staff.getByRole('radio',{name:'Workspace admin',exact:true})).toHaveCount(0);
   const invitationEmail=`team-audit-invite-${nonce}@loadgistic.local`;
   await staff.getByLabel('Email',{exact:true}).fill(invitationEmail);
   const invitation=staff.waitForResponse(response=>new URL(response.url()).pathname===api&&response.request().method()==='POST');
   await staff.getByRole('button',{name:'Send invitation',exact:true}).click();
   const response=await invitation;
   expect(response.status()).toBe(200);
   expect(response.request().postDataJSON()).toMatchObject({action:'INVITE',email:invitationEmail,role:'STAFF'});
   await expect(staff.getByText(invitationEmail,{exact:true})).toBeVisible();
   await staff.screenshot({path:info.outputPath('broker-workspace-admin-team.png')});
   proof.admin=true;record();
  }finally{await signOutStaffWeb();}
 }finally{
  await Promise.allSettled(contexts.map(context=>context.close()));
  if(owned.workspaceId)cleanupLocalBusinessWorkspace(owned,handle);
  for(const id of [owned.ownerId,owned.staffId].filter(Boolean)){
   checked(await service.from('audit_logs').delete().eq('actor_user_id',id));
   checked(await service.auth.admin.deleteUser(id));
  }
  proof.cleaned=true;record();
 }
});

// Only newly created local CUSTOMER fixtures are removed after shipment/proof cleanup.
test.afterEach(async()=>{await cleanupTrackingOwnerFixtures();});

test('a private broker sees current space and the reserved estimate on the matching planned route',async({page},info)=>{
 test.setTimeout(180_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8);
 const owned={workspaceId:'',ownerId:'',staffId:'',providerId:'',organizationId:'',connectionId:'',grantId:'',vehicleId:''};
 let corridorId='';
 let publication:ReturnType<typeof localFleetPublication>|undefined;
 const handle='journey-broker-'+nonce;
 const place=async(name:string)=>checked(await service.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id as string;
 const {localSupportLogin}=await import('./provider-support-helper');
 try{
  await page.setViewportSize(info.project.name==='mobile-chromium'?{width:320,height:700}:{width:1280,height:850});
  const provider=await auditFleetProvider(service,'map-routes',{managedExample:true});
  publication=localFleetPublication(service,provider);
  owned.providerId=provider.id;owned.organizationId=provider.organization_id;
  checked(await service.from('company_pages').update({published:true}).eq('organization_id',owned.organizationId));
  owned.ownerId=await createCustomer(service,'map-routes-'+nonce+'@loadgistic.local','Route broker');owned.staffId=owned.ownerId;
  const workspace=checked(await service.rpc('business_workspace_create',{actor_user_id:owned.ownerId,command:{name:'Journey broker '+nonce,handle,kind:'BROKER'}}));
  owned.workspaceId=workspace.id;await approveSyntheticBroker(service,owned.ownerId,workspace.id);
  await localSupportLogin(page,owned.ownerId);
  const endpoint='/api/business-workspaces/'+owned.workspaceId+'/capacity';
  expect((await (await page.request.get(endpoint)).json()).items).toEqual([]);
  await page.goto('/?view=private');await expect(page.getByTestId('capacity-feed-state')).toContainText('No vehicles are shared with this account yet.');
  const vehicle=await createProviderVehicle(provider,{useBasis:'OWNED',make:'Isuzu',model:'Route tester',plate:'MAP-'+nonce,cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false});
  owned.vehicleId=vehicle.id;
  checked(await service.rpc('set_provider_driving_mode',{actor_user_id:provider.id,requested_drives_truck:true}));
  await updateFleetDriverAccess(provider,provider.id,{vehicleId:vehicle.id,canManageCapacity:true,canManageTracking:true});
  await setProviderVehiclePublication(provider,vehicle.id,'LIVE');
  const [a,b,c]=await Promise.all(['addis ababa','adama','dire dawa'].map(place));
  const points=(...refs:string[])=>refs.map(placeRef=>({placeRef}));
  const reportInput={vehicleId:vehicle.id,status:'PARTIAL',availablePercent:40,acceptedLoads:'PTL',availabilityGeometry:'ROUTE',visibility:'PRIVATE',
   locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:10,currentRoutePlaces:points(a,b,c)};
  await publishProviderCapacity(provider,reportInput);
  const trip={actor_user_id:provider.id,vehicle:vehicle.id};
  const plan=checked(await service.rpc('vehicle_trip_workspace',trip));
  const hourAhead=(hours:number)=>new Date(Date.now()+hours*3_600_000).toISOString();
  checked(await service.rpc('vehicle_trip_workspace',{...trip,command:{assignment:plan.assignment,revision:plan.revision,legs:[
   {points:points(c,b,a),starts:hourAhead(36),ends:hourAhead(44),inquiries:false,reserved:100}]}}));
  corridorId=checked(await service.rpc('manage_transporter_corridor',{actor_user_id:provider.id,command:{action:'ADD',points:points(a,b),vehicles:[vehicle.id]}}));
  owned.connectionId=checked(await service.rpc('request_account_connection',{actor_user_id:owned.ownerId,target_kind:'ORGANIZATION',target_id:owned.organizationId})).id;
  checked(await service.rpc('decide_account_connection',{actor_user_id:provider.id,target_connection_id:owned.connectionId,decision:'ACCEPT'}));
  const grantCommand={actor_user_id:provider.id,target_connection_id:owned.connectionId,target_vehicle_id:vehicle.id};
  expect((await service.rpc('grant_account_capacity_access',grantCommand)).error?.message).toBe('PROVIDER_VERIFICATION_REQUIRED');
  await publication.confirmOwnership(vehicle.id);
  owned.grantId=checked(await service.rpc('grant_account_capacity_access',grantCommand)).id;
  const read=await page.request.get(endpoint+'?routeScope=PLANNED&status=FULL');expect(read.ok()).toBe(true);
  const [item]=(await read.json()).items;
  expect(item?.vehicle_id).toBe(vehicle.id);expect(item.matched_routes).toEqual([item.planned_legs[0].route_id]);
  expect(item.available_percent).toBe(40);
  const filteredRouteIds=async(criteria:Record<string,string>)=>{
   const response=await page.request.get(endpoint+'?'+new URLSearchParams(criteria));
   expect(response.ok()).toBe(true);
   const result=await response.json();expect(result.filterError||'').toBe('');
   return result.items.flatMap((row:{vehicle_id:string;matched_routes:string[]})=>{expect(row.vehicle_id).toBe(vehicle.id);return row.matched_routes;});
  };
  expect(await filteredRouteIds({routeScope:'CURRENT',status:'PARTIAL',minAvailablePercent:'25',vehicleCategory:'Mini Box Truck'})).toEqual(['current']);
  expect(await filteredRouteIds({routeScope:'CURRENT',status:'PARTIAL',minAvailablePercent:'50'})).toEqual([]);
  expect(await filteredRouteIds({routeScope:'PLANNED',status:'FULL',minAvailablePercent:'25'})).toEqual([]);
  const withinPlanned={routeScope:'PLANNED',status:'FULL',departAfter:hourAhead(24),arriveBy:hourAhead(48)};
  expect(await filteredRouteIds({...withinPlanned,originPlaceRef:c,destinationPlaceRef:a,directionMode:'DIRECT'})).toEqual([item.planned_legs[0].route_id]);
  expect(await filteredRouteIds({...withinPlanned,originPlaceRef:a,destinationPlaceRef:c,directionMode:'DIRECT'})).toEqual([]);
  expect(await filteredRouteIds({...withinPlanned,originPlaceRef:a,destinationPlaceRef:c,directionMode:'EITHER'})).toEqual([item.planned_legs[0].route_id]);
  expect(await filteredRouteIds({...withinPlanned,arriveBy:hourAhead(40)})).toEqual([]);
  const issuedNumber=String(item.platform_number).replace(/^LG-TRK-/,'LG-VEH-');
  expect(issuedNumber).toMatch(/^LG-VEH-[A-Z0-9-]+$/);
  await page.goto('/?view=private&vehicle='+encodeURIComponent(issuedNumber));
  const deepLinkMarker=page.locator('.capacity-truck-map-marker.selected');
  await expect(deepLinkMarker).toHaveAccessibleName(new RegExp(
   'Mini Box Truck.*Isuzu Route tester.*'+issuedNumber+'.*Audit fleet '+provider.suffix+'.*Current route.*Available space: 40%.*Planned route'
  ));
  await expect(page.locator('.capacity-truck-map-marker')).toHaveCount(1);
  const selectedVehicle=capacityIdentity(page);
  await expect(selectedVehicle).toBeVisible();
  await expect(selectedVehicle).toContainText('Isuzu Route tester');
  await expect((await dispatchVehicleDetails(page)).getByRole('link',{name:'Vehicle capacity profile',exact:true})).toHaveAttribute('href',new RegExp('[?&]vehicle='+issuedNumber+'(?:#vehicle)?$'));
  await closeCompactDispatchSheet(page);
  const choices=await page.request.get(endpoint+'/providers');expect(choices.ok()).toBe(true);
  expect((await choices.json()).items).toEqual([{handle:item.provider_handle,name:item.provider_name}]);
  await page.goto('/?view=private');
  await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
  const preferredFilters=page.getByRole('dialog',{name:'Vehicle filters'});
  await preferredFilters.locator('[data-filter-section="providers"] > summary').click();
  await preferredFilters.getByRole('checkbox',{name:new RegExp('@'+item.provider_handle)}).check();
  await page.screenshot({path:info.outputPath('dispatch-filter-provider-choices.png'),scale:'css'});
  await preferredFilters.locator('[data-filter-section="availability"] > summary').click();
  await preferredFilters.getByRole('combobox',{name:'Search by',exact:true}).selectOption('PREFERRED');
  await expect(preferredFilters.getByRole('button',{name:'Area',exact:true})).toBeVisible();
  await expect(preferredFilters.getByRole('group',{name:'Vehicle availability',exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('dispatch-preferred-filters.png'),scale:'css'});
  await preferredFilters.getByRole('button',{name:'Show vehicles',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('providers')===item.provider_handle&&url.searchParams.get('routeScope')==='PREFERRED'&&url.searchParams.get('geometry')==='ROUTE');
  const preferredMarker=page.locator('.capacity-truck-map-marker.preferred');
  await expect(preferredMarker).toHaveAccessibleName(/Preferred route · Addis Ababa ↔ Adama/);
  await expect(preferredMarker.locator('.vehicle-marker-space,.capacity-marker-source')).toHaveCount(0);
  await preferredMarker.click();
  const preferredDetails=await openDispatchSignals(page);
  await expect(preferredDetails.getByRole('button',{name:'Preferred routes',exact:true})).toBeVisible();
  await expect(preferredDetails.getByRole('button',{name:'Current Route',exact:false})).toHaveCount(0);
  await expect(preferredDetails.getByRole('button',{name:'Current Location',exact:true})).toHaveCount(0);
  await page.goto('/?view=private');
  await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
  const filters=page.getByRole('dialog',{name:'Vehicle filters'});
  await filters.locator('[data-filter-section="availability"] > summary').click();
  await filters.getByRole('combobox',{name:'Search by',exact:true}).selectOption('PLANNED');
  await expect(filters.getByRole('checkbox',{name:'Fully reserved',exact:true})).toHaveCount(0);
  await filters.getByRole('button',{name:'Show vehicles',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('routeScope')==='PLANNED'&&!url.searchParams.get('status'));
  // An existing saved URL can still inspect a fully reserved trip.
  await page.goto('/?view=private&routeScope=PLANNED&status=FULL');
  const marker=page.locator('.capacity-truck-map-marker').first();
  await expect(marker).toHaveAccessibleName(/Available space: 40%/);await marker.click();
  await expectGeographicCallout(page.locator('.capacity-truck-map-marker.selected'));
  await page.screenshot({path:info.outputPath('private-capacity-pin.png'),scale:'css'});
  const panel=await openDispatchSignals(page),schedule=panel.getByRole('button',{name:'Planned route',exact:true});
  await expect(schedule).toBeVisible();
  expect(await panel.getByRole('button').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')))).toEqual(['Current Location','Current route','Planned route','Preferred routes']);
  await expect(panel.getByText('Matches filters',{exact:true})).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  await closeCompactDispatchSheet(page);
  const currentPath=page.locator('.map-current-route').first(),reversePath=page.locator('.map-planned-leg').first();
  expect(await currentPath.getAttribute('d')).not.toEqual(await reversePath.getAttribute('d'));
  const legLines=page.locator('.map-planned-leg');
  await expect(currentPath).toHaveAttribute('stroke',capacityRouteStyle('current').color);
  await expect(legLines.nth(0)).toHaveAttribute('stroke',capacityRouteStyle('leg',0).color);
  await expect(legLines).toHaveCount(1);
  await expect(page.locator('.map-regular-corridor').first()).toHaveAttribute('stroke',capacityRouteStyle('regular').color);
  await expect(page.locator('.capacity-route-index')).toHaveCount(0);

  const dialog=capacityDetails(page);
  const close=async()=>dialog.getByRole('button',{name:'Close map signal details',exact:true}).click();
  const dispatchTarget=async(routeId:string)=>{
   const action=dialog.getByRole('link',{name:'Assign shipment',exact:true});
   await expect(action).toBeVisible();
   const target=new URL((await action.getAttribute('href'))!,page.url());
   expect(target.pathname).toBe('/app/business/tracking');
   expect(Object.fromEntries(target.searchParams)).toEqual({workspace:owned.workspaceId,vehicle:issuedNumber,vehicleId:vehicle.id,route:routeId});
  };
  await expect(selectedVehicle).toContainText('Isuzu Route tester');
  await expect(selectedVehicle).not.toContainText('Available space: 40%');
  const savedMap=new URL(page.url());
  const detailLink=(await dispatchVehicleDetails(page)).getByRole('link',{name:'Vehicle capacity profile',exact:true});
  const profileHref=(id:string)=>`/@${item.provider_handle}?${item.platform_number?'vehicle='+item.platform_number.replace(/^LG-TRK-/,'LG-VEH-'):'truck='+id}#vehicle`;
  await expect(detailLink).toHaveAttribute('href',profileHref(item.id));
  // These are document navigations. Give them the same budget as restoring
  // the selected map record while keeping the normal in-page action limit.
  await detailLink.click({timeout:45_000});
  const backToNetwork=page.getByRole('main').getByRole('link',{name:'Dispatch workflow',exact:true});
  await expect(backToNetwork).toBeVisible({timeout:45_000});
  // The selected report ID can change while the user inspects the profile.
  // A return must resolve the same authorized truck and keep its filtered map.
  await publishProviderCapacity(provider,reportInput);
  const fresh=await page.request.get(endpoint+'?routeScope=PLANNED&status=FULL');
  expect(fresh.ok()).toBe(true);
  const newReport=(await fresh.json()).items.find((row:{vehicle_id:string})=>row.vehicle_id===vehicle.id);
  expect(newReport.id).not.toBe(item.id);
  await backToNetwork.click({timeout:45_000});
  await expect(page).toHaveURL((url:URL)=>url.pathname===savedMap.pathname&&url.searchParams.get('status')==='FULL'&&url.searchParams.get('routeScope')==='PLANNED');
  await expect(selectedVehicle).toBeVisible({timeout:45_000});
  await dispatchVehicleDetails(page);
  await expect(detailLink).toHaveAttribute('href',profileHref(newReport.id));
  await closeCompactDispatchSheet(page);
  await expect(dialog).toHaveCount(0);
  await openDispatchSignals(page);await schedule.click();
  await expect(dialog).toHaveAccessibleName('Planned route');
  await expect(dialog.getByRole('navigation',{name:'Planned routes'})).toHaveCount(0);
  await expect(dialog).toContainText('Estimated space available: 0%');
  await expect(dialog.getByRole('button',{name:'Request photo',exact:true})).toHaveCount(0);
  const currentTrip=panel.getByRole('button',{name:'Current route',exact:true});
  await page.screenshot({path:info.outputPath('matched-route-selection.png')});
  await close();
  await openDispatchSignals(page);
  await expect(currentTrip).toContainText('40%');await expect(currentTrip).not.toContainText('Matches filters');
  await currentTrip.click();
  await expect(dialog).toHaveAccessibleName('Current route');
  await expect(dialog).toContainText('Available space: 40%');
  expect(await dialog.locator('.signal-route-stops .route-stop-label').allTextContents()).toEqual(item.current_route_points.map((p:{label:string})=>p.label));
  await dispatchTarget(newReport.current_route_id);
  await close();await openDispatchSignals(page);await schedule.click();
  await expect(dialog).toHaveAccessibleName('Planned route');
  await expect(dialog).toContainText('Estimated space available: 0%');await expect(dialog).toContainText('Estimate updated');
  expect(await dialog.locator('.signal-route-stops .route-stop-label').allTextContents()).toEqual(item.planned_legs[0].route_points.map((p:{label:string})=>p.label));
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await expect(dialog.getByText('Loading photo',{exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('route-capacity-map.png')});
  await expect(page.locator('.map-planned-leg')).toHaveCount(1);
  await expect(page.locator('.map-current-route,.map-location-radius,.map-regular-corridor')).toHaveCount(0);
  await dispatchTarget(newReport.planned_legs[0].route_id);
  await expect(dialog.getByRole('button',{name:'Request photo',exact:true})).toHaveCount(0);
  await close();
  await openDispatchSignals(page);
  await panel.getByRole('button',{name:'Preferred routes',exact:true}).click();
  await expect(dialog).toContainText('Both directions');await expect(dialog).not.toContainText(/%|reserved|available space/i);await close();

  if(info.project.name==='mobile-chromium'){
   for(const locale of ['am','om','so']){
    const messages=JSON.parse(readFileSync('src/lib/i18n/messages/'+locale+'.json','utf8'));
    await page.locator('header select').first().selectOption(locale);
    await openDispatchSignals(page);
    await page.getByRole('group',{name:messages['Map details']}).getByRole('button',{name:messages['Planned route'],exact:true}).click();
    await expect(dialog).toHaveAccessibleName(messages['Planned route']);
    await expect(dialog).toContainText(messages['Estimated space available: {percent}%'].replace('{percent}','0'));
    await expect.poll(()=>dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await dialog.getByRole('button',{name:messages['Close map signal details'],exact:true}).click();
   }
  }
  if(process.env.LOADGISTIC_E2E_ROUTE_EXPO==='1'&&info.project.name==='desktop-chromium'){
   await page.setViewportSize({width:320,height:700});
   const preview=await page.request.post(expo+'/api/mobile/auth/request',{data:{},timeout:45_000});expect(preview.status()).toBe(400);
   await nativeLogin(page,'map-routes-'+nonce+'@loadgistic.local');
   await page.goto(expo+'/?view=private',{waitUntil:'domcontentloaded'});
   await expect(page.getByRole('button',{name:/Isuzu Route tester/})).toBeVisible({timeout:60_000});
   await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
   const providerOptions=page.waitForResponse(response=>new URL(response.url()).pathname===endpoint+'/providers'&&response.request().method()==='GET');
   await page.getByRole('button',{name:'Transporters',exact:true}).click();
   const providerResponse=await providerOptions;expect(providerResponse.ok()).toBe(true);
   expect((await providerResponse.json()).items).toEqual([{handle:item.provider_handle,name:item.provider_name}]);
   await page.getByRole('checkbox',{name:new RegExp('@'+item.provider_handle)}).click();
   await page.screenshot({path:info.outputPath('expo-dispatch-provider-choices.png'),scale:'css'});
   await page.getByRole('button',{name:'Routes and preferred areas',exact:true}).click();
   await page.getByRole('radio',{name:'Preferred coverage',exact:true}).click();
   await expect(page.getByRole('radio',{name:'Area',exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Show vehicles',exact:true}).click();
   const preferredPin=page.getByRole('button',{name:/Isuzu Route tester.*Preferred coverage/});
   await expect(preferredPin).toBeVisible();
   await preferredPin.click();
   const nativeSignals=page.getByTestId('capacity-vehicle-header').getByRole('button',{name:'Capacity signals',exact:true});
   await nativeSignals.click();
   await expect(page.getByRole('button',{name:'Preferred routes',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:'Current route',exact:true})).toHaveCount(0);
   await expect(page.getByRole('button',{name:'Current Location',exact:true})).toHaveCount(0);
   await page.screenshot({path:info.outputPath('expo-dispatch-preferred-vehicle.png'),scale:'css'});
   await page.goto(expo+'/?view=private',{waitUntil:'domcontentloaded'});
   await expect(page.getByRole('button',{name:/Isuzu Route tester/})).toBeVisible({timeout:60_000});
   await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
   await page.getByRole('button',{name:'Routes and preferred areas',exact:true}).click();
   await page.getByRole('radio',{name:'Planned route',exact:true}).click();
   await expect(page.getByRole('checkbox',{name:'Fully reserved',exact:true})).toHaveCount(0);
   await page.getByRole('button',{name:'Show vehicles',exact:true}).click();
   await page.goto(expo+'/?view=private&routeScope=PLANNED&status=FULL',{waitUntil:'domcontentloaded'});
   const nativeTruck=page.getByRole('button',{name:/Isuzu Route tester.*Available space: 40%/});
   await expect(nativeTruck).toBeVisible();await nativeTruck.click();
   await nativeSignals.click();
   await page.getByRole('button',{name:'Planned route',exact:true}).click();
   await expect(page.getByTestId('planned-routes-list')).toHaveCount(0);
   await expect(page.getByTestId('business-cargo-space-photo')).toHaveCount(0);
   await expect(page.getByRole('heading',{name:'Planned route',exact:true})).toBeVisible();
   const reserved=page.getByText('Estimated space available: 0%',{exact:true});
   await expect(reserved).toBeVisible();
   await expect(page.getByText('No photo yet',{exact:true})).toHaveCount(0);
   await expect.poll(()=>reserved.evaluate(el=>{
    let opacity=1;for(let node:Element|null=el;node;node=node.parentElement)opacity*=Number(getComputedStyle(node).opacity);
    return opacity;
   })).toBeGreaterThan(.98);
   await page.screenshot({path:info.outputPath('expo-route-capacity-map.png'),animations:'disabled'});
   await expect(page.getByRole('button',{name:'Request photo',exact:true})).toHaveCount(0);
   const nativeAction=page.getByRole('link',{name:'Assign shipment',exact:true}).last();
   const nativeTarget=new URL((await nativeAction.getAttribute('href'))!,expo);
   expect(nativeTarget.pathname).toBe('/business-tracking');
   expect(Object.fromEntries(nativeTarget.searchParams)).toEqual({workspace:owned.workspaceId,vehicle:issuedNumber,vehicleId:vehicle.id,route:item.planned_legs[0].route_id});
   await page.getByRole('button',{name:'Close map signal details',exact:true}).click();
   await nativeSignals.click();
   await expect(page.getByRole('button',{name:'Planned route',exact:true})).toBeVisible();
  }
  const grant=checked(await service.from('account_capacity_grants').select('revision').eq('id',owned.grantId).single());
  checked(await service.rpc('revoke_account_capacity_access',{actor_user_id:owned.providerId,target_grant_id:owned.grantId,expected_revision:grant.revision}));
  for(const [key,value] of [['vehicle',item.platform_number],['truck',item.id]]){
   const params=new URLSearchParams({provider:item.provider_handle,example:'1'});params.set(key,value);
   const lost=await page.request.get(endpoint+'?'+params);expect(lost.ok()).toBe(true);expect((await lost.json()).items).toEqual([]);
   await page.goto('/@'+item.provider_handle+'?'+params+'#vehicle');
   await expect(page).toHaveURL(url=>url.pathname==='/@'+item.provider_handle&&!url.search);
   await expect(page.locator('#vehicle')).toHaveCount(0);
   await expect(page.locator('#fleet')).toBeVisible();
  }
 }finally{
  writeFileSync(info.outputPath('private-route-fixture.json'),JSON.stringify({handle,corridorId,...owned}),{mode:0o600});
  if(corridorId)checked(await service.from('profile_routes').delete().eq('id',corridorId).eq('created_by',owned.providerId).eq('organization_id',owned.organizationId));
  if(owned.workspaceId)cleanupLocalBusinessWorkspace(owned,handle);
  await publication?.cleanup();
  if(owned.vehicleId){checked(await service.from('audit_logs').delete().eq('entity_id',owned.vehicleId));checked(await auditDeleteVehicles(service,'id',owned.vehicleId));}
  for(const id of [owned.ownerId,owned.providerId].filter(Boolean)){checked(await service.from('audit_logs').delete().eq('actor_user_id',id));checked(await service.auth.admin.deleteUser(id));}
  if(owned.organizationId)checked(await service.from('organizations').delete().eq('id',owned.organizationId));
 }
});

test('owner grants dispatch to one staff member and can withdraw it without removing read access',async({page,browser},info)=>{
 test.setTimeout(200_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),handle='team-audit-broker-'+nonce;
 const staffEmail='team-audit-staff-'+nonce+'@loadgistic.local';
 const owned={workspaceId:'',ownerId:'',staffId:'',providerId:'',organizationId:'',connectionId:'',grantId:'',vehicleId:''};
 const staffContext=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize()!});
 const logouts:(()=>Promise<unknown>)[]=[];
 try{
  owned.ownerId=await createCustomer(service,'team-audit-owner-'+nonce+'@loadgistic.local','Team owner');
  owned.staffId=await createCustomer(service,staffEmail,'Dispatch assistant');
  const workspace=checked(await service.rpc('business_workspace_create',{actor_user_id:owned.ownerId,
   command:{name:'Team audit broker '+nonce,handle,kind:'BROKER'}}));
  owned.workspaceId=workspace.id;
  await approveSyntheticBroker(service,owned.ownerId,workspace.id);
  const invitation=checked(await service.rpc('business_workspace_command',{actor_user_id:owned.ownerId,target_workspace_id:workspace.id,
   command:{action:'INVITE',expectedVersion:workspace.version,email:staffEmail,role:'STAFF',capacity:true,tracking:true}}));
  checked(await service.rpc('business_workspace_accept_invitation',{actor_user_id:owned.staffId,invitation_id:invitation.invitationId}));
  const staff=await staffContext.newPage();
  logouts.push(await localSupportLogin(page,owned.ownerId),await localSupportLogin(staff,owned.staffId));
  const checkStaff=async(enabled:boolean)=>{
   await staff.bringToFront();
   await staff.goto('/app/business/tracking',{waitUntil:'domcontentloaded'});
   await expect(staff.getByTestId('tracking-list-view')).toBeVisible();
   const create=staff.getByRole('button',{name:'Create Tracking session',exact:true});
   if(enabled){
    await create.click();
    await expect(staff.getByRole('combobox',{name:'Pickup city',exact:true})).toBeVisible();
    await expect(staff.locator('input[name="reportingWindowMinutes"]')).toHaveCount(0);
    await staff.screenshot({path:info.outputPath('staff-assign.png')});
   }else await expect(create).toHaveCount(0);
   await page.bringToFront();
  };
  await checkStaff(false);
  await page.goto('/app/business/account',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Team',exact:true}).click();
  await page.getByRole('button',{name:'Dispatch access',exact:true}).click();
  const toggle=page.getByRole('switch',{name:/Assign shipments/});
  for(const enable of [true,false]){
   await expect(toggle).toHaveAttribute('aria-checked',String(!enable));
   const request=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/tracking/dispatch-access'&&r.request().method()==='POST');
   await toggle.click();
   expect((await request).status()).toBe(200);
   await expect(toggle).toHaveAttribute('aria-checked',String(enable));
   await page.screenshot({path:info.outputPath('grant-'+enable+'.png')});
   await checkStaff(enable);
  }
 }finally{
  await Promise.allSettled(logouts.map(fn=>fn()));
  await staffContext.close();
  if(owned.workspaceId)cleanupLocalBusinessWorkspace(owned,handle);
  await cleanupTrackingOwnerFixtures();
 }
});
