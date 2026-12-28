import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import type {BrowserContext,Page} from 'playwright-core';
import {test,expect} from './browser-test';
import {createAuditUser,acceptAuditContentPolicy,auditDeleteVehicles,auditFleetProvider,checked,localAuditService} from './audit-helpers';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {localSupportLogin} from './provider-support-helper';
import {localMailpitNumericCode} from './mailpit-helper';
import {localFleetPublication} from './provider-publication-helper';
import {createProviderVehicle,updateFleetDriverAccess} from '../../src/lib/fleet.js';
import {setProviderVehiclePublication} from '../../src/lib/provider-authority.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {capacityDetails,capacityIdentity,openCapacityFilterDialog,openDispatchSignals} from './capacity-drawer-helper';

// Each run creates its own local people, workspace, vehicle and private Storage
// object; no managed demo or hosted data is used.
test.use({headless:true,trace:'off',video:'off',screenshot:'only-on-failure',launchOptions:{
 args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'],
}});
const database=process.env.LOADGISTIC_E2E_DB_CONTAINER||'supabase_db_loadgistic-local';
if(!/^supabase_db_loadgistic-(?:local|review-[0-9]{8})$/.test(database))throw Error('LOCAL_PHOTO_DATABASE_REQUIRED');
const expo=process.env.LOADGISTIC_E2E_CARGO_EXPO==='1'?'http://localhost:8084':null;
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const photoPath=/^supabase:\/\/capacity-photo\/(capacity\/\d{4}-\d{2}-\d{2}\/[a-f0-9-]{36}\.jpg)$/;
type Owned={providerId:string;organizationId:string;driverId:string;vehicleId:string;ownerId:string;staffId:string;workspaceId:string;connectionId:string;grantId:string;photoId:string};

async function deleteExactBroker(db:ReturnType<typeof localAuditService>,owned:Owned,nonce:string){
 if(!owned.workspaceId)return;
 if(process.env.NEXT_PUBLIC_SUPABASE_URL!== 'http://127.0.0.1:55321'||!/^photo-broker-[0-9a-f]{8}$/.test(`photo-broker-${nonce}`))throw Error('LOCAL_PHOTO_FIXTURE_REQUIRED');
 for(const id of [owned.workspaceId,owned.ownerId,owned.staffId,owned.providerId,owned.organizationId,owned.vehicleId])
  if(id&&!uuid.test(id))throw Error('INVALID_PHOTO_FIXTURE_ID');
 const connections=checked(await db.from('account_connections').select('id,requester_id,requested_by,recipient_id')
  .eq('requester_id',owned.workspaceId));
 if(connections.length>1||connections.some((row:{id:string;requester_id:string;requested_by:string;recipient_id:string})=>
  row.requester_id!==owned.workspaceId||row.requested_by!==owned.ownerId||row.recipient_id!==owned.organizationId||
  Boolean(owned.connectionId&&row.id!==owned.connectionId)))throw Error('PHOTO_CONNECTION_SCOPE_CHANGED');
 if(connections[0])owned.connectionId=connections[0].id;
 const grants=checked(await db.from('account_capacity_grants').select('id,connection_id,vehicle_id,recipient_id')
  .eq('recipient_id',owned.workspaceId));
 if(grants.length>1||grants.some((row:{id:string;connection_id:string;vehicle_id:string;recipient_id:string})=>
  row.connection_id!==owned.connectionId||row.vehicle_id!==owned.vehicleId||row.recipient_id!==owned.workspaceId||
  Boolean(owned.grantId&&row.id!==owned.grantId)))throw Error('PHOTO_GRANT_SCOPE_CHANGED');
 if(grants[0])owned.grantId=grants[0].id;
 for(const id of [owned.connectionId,owned.grantId])if(id&&!uuid.test(id))throw Error('INVALID_PHOTO_FIXTURE_ID');
 const sql=`begin; set local lock_timeout='5s'; set local statement_timeout='20s';
 do $cleanup$ declare w uuid:='${owned.workspaceId}'; c uuid:=nullif('${owned.connectionId}','')::uuid;
 g uuid:=nullif('${owned.grantId}','')::uuid; v uuid:=nullif('${owned.vehicleId}','')::uuid;
 begin
  perform 1 from public.business_workspaces where id=w and handle='photo-broker-${nonce}' and name='Photo broker ${nonce}' for update;
  if not found then raise exception 'EXACT_PHOTO_WORKSPACE_REQUIRED'; end if;
  if not exists(select 1 from public.business_workspace_members where workspace_id=w and user_id='${owned.ownerId}'::uuid and role='OWNER')
   or exists(select 1 from public.business_workspace_members where workspace_id=w and user_id not in('${owned.ownerId}'::uuid,'${owned.staffId}'::uuid))
  then raise exception 'PHOTO_MEMBERS_CHANGED'; end if;
  if exists(select 1 from public.account_connections where (requester_id=w or recipient_id=w) and id is distinct from c)
   or exists(select 1 from public.account_capacity_grants where recipient_id=w and id is distinct from g)
   or exists(select 1 from public.tracking_sharing_controls where business_workspace_id=w)
  then raise exception 'PHOTO_WORKSPACE_REFERENCED'; end if;
  if g is not null then
   delete from public.audit_logs where entity_id=g;
   delete from public.account_capacity_grants where id=g and connection_id=c and vehicle_id=v and recipient_id=w;
   if not found then raise exception 'EXACT_PHOTO_GRANT_REQUIRED'; end if;
  end if;
  if c is not null then
   delete from public.audit_logs where entity_id=c;
   delete from public.account_connections where id=c and requester_id=w and recipient_id='${owned.organizationId}'::uuid;
   if not found then raise exception 'EXACT_PHOTO_CONNECTION_REQUIRED'; end if;
  end if;
  delete from public.verification_requests where subject_type='BUSINESS_WORKSPACE' and subject_id=w and submitted_by='${owned.ownerId}'::uuid;
  delete from public.business_workspace_selections where workspace_id=w;
  delete from public.business_workspace_audit where workspace_id=w;
  delete from public.business_workspace_invitations where workspace_id=w;
  delete from public.business_workspace_members where workspace_id=w;
  delete from public.business_workspaces where id=w and handle='photo-broker-${nonce}';
  if not found then raise exception 'EXACT_PHOTO_WORKSPACE_DELETE_REQUIRED'; end if;
 end $cleanup$; commit;`;
 execFileSync('docker',['exec',database,'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],{timeout:25_000,stdio:'pipe'});
}

async function deleteExactPhotos(db:ReturnType<typeof localAuditService>,owned:Owned){
 if(!owned.vehicleId)return;
 if(!uuid.test(owned.vehicleId))throw Error('INVALID_PHOTO_FIXTURE_ID');
 const rows=checked(await db.from('cargo_space_photos').select('id,vehicle_id,uploaded_by,storage_path').eq('vehicle_id',owned.vehicleId));
 if(rows.length&&!uuid.test(owned.driverId))throw Error('PHOTO_DRIVER_SCOPE_UNKNOWN');
 if(rows.length>1||rows.some((row:{id:string;vehicle_id:string;uploaded_by:string;storage_path:string})=>
  !uuid.test(row.id)||row.vehicle_id!==owned.vehicleId||row.uploaded_by!==owned.driverId||!photoPath.test(row.storage_path)||
  Boolean(owned.photoId&&row.id!==owned.photoId)))throw Error('PHOTO_STORAGE_SCOPE_CHANGED');
 for(const row of rows){
  const key=photoPath.exec(row.storage_path)![1];
  const existing=await db.storage.from('capacity-photo').exists(key);
  if(existing.data===true)checked(await db.storage.from('capacity-photo').remove([key]));
  else if(existing.error&&!['400','404'].includes(String(existing.error.status)))throw Error('PHOTO_STORAGE_EXISTENCE_UNKNOWN');
  const gone=await db.storage.from('capacity-photo').exists(key);
  if(gone.data!==false||gone.error&&!['400','404'].includes(String(gone.error.status)))throw Error('PHOTO_STORAGE_CLEANUP_UNVERIFIED');
 }
 const requests=checked(await db.from('cargo_space_photo_requests').select('id,workspace_id,requested_by').eq('vehicle_id',owned.vehicleId));
 if(requests.some((row:{id:string;workspace_id:string;requested_by:string})=>
  !uuid.test(row.id)||row.workspace_id!==owned.workspaceId||![owned.ownerId,owned.staffId].includes(row.requested_by)))
  throw Error('PHOTO_REQUEST_SCOPE_CHANGED');
 if(requests.length)checked(await db.from('cargo_space_photo_requests').delete().eq('vehicle_id',owned.vehicleId).eq('workspace_id',owned.workspaceId));
 checked(await db.from('cargo_space_photos').delete().eq('vehicle_id',owned.vehicleId));
 expect(checked(await db.from('cargo_space_photos').select('id').eq('vehicle_id',owned.vehicleId))).toHaveLength(0);
}

function verifyExactCleanup(owned:Owned){
 if(process.env.NEXT_PUBLIC_SUPABASE_URL!=='http://127.0.0.1:55321')throw Error('LOCAL_PHOTO_READBACK_REQUIRED');
 for(const id of Object.values(owned))if(id&&!uuid.test(id))throw Error('INVALID_PHOTO_FIXTURE_ID');
 const id=(value:string)=>`nullif('${value}','')::uuid`;
 const people=`array[${[owned.ownerId,owned.staffId,owned.driverId,owned.providerId].filter(Boolean).map(value=>`'${value}'::uuid`).join(',')}]::uuid[]`;
 const sql=`select jsonb_build_object(
  'workspace',(select count(*) from public.business_workspaces where id=${id(owned.workspaceId)}),
  'connection',(select count(*) from public.account_connections where id=${id(owned.connectionId)}),
  'grant',(select count(*) from public.account_capacity_grants where id=${id(owned.grantId)}),
  'vehicle',(select count(*) from public.vehicles where id=${id(owned.vehicleId)}),
  'photo',(select count(*) from public.cargo_space_photos where id=${id(owned.photoId)}),
  'photo_requests',(select count(*) from public.cargo_space_photo_requests where vehicle_id=${id(owned.vehicleId)}),
  'profiles',(select count(*) from public.profiles where id=any(${people})),
  'auth_users',(select count(*) from auth.users where id=any(${people})),
  'organization',(select count(*) from public.organizations where id=${id(owned.organizationId)}))::text;`;
 const raw=execFileSync('docker',['exec',database,'psql','-X','-q','-t','-A','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',sql],
  {timeout:20_000,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
 const counts=JSON.parse(raw) as Record<string,number>;
 expect(Object.keys(counts)).toHaveLength(9);
 expect(Object.values(counts)).toEqual(Array(9).fill(0));
}

async function openPrivatePanel(page:Page,workspaceId:string,vehicleId:string){
 const capacity=await page.request.get(`/api/business-workspaces/${workspaceId}/capacity`);
 expect(capacity.status()).toBe(200);
 const item=(await capacity.json() as {items:{id:string;vehicle_id:string}[]}).items.find(item=>item.vehicle_id===vehicleId);
 expect(item?.id).toMatch(uuid);
 await page.goto(`/?view=private&truck=${item!.id}`,{waitUntil:'domcontentloaded'});
 await (await openDispatchSignals(page)).getByRole('button',{name:'Current route',exact:true}).click();
 const sheet=capacityDetails(page,'Current route');await expect(sheet).toBeVisible();
 const panel=sheet.getByRole('region',{name:'Current trip photo',exact:true});
 await expect(panel).toBeVisible();
 return panel;
}

async function readPhoto(page:Page,panel:ReturnType<Page['getByRole']>,path:string){
 const fetched=page.waitForResponse(response=>new URL(response.url()).pathname===path&&response.request().resourceType()==='image',{timeout:30000});
 await panel.getByRole('button',{name:'Open photo',exact:true}).click();
 const file=await fetched;
 expect(file.status()).toBe(200);
 expect(await file.headerValue('content-type')).toMatch(/^image[/]jpeg/);
 expect(await file.headerValue('cache-control')).toMatch(/no-store/i);
 const image=panel.getByRole('img',{name:'Cargo space photo'});
 await expect(image).toHaveAttribute('src',path,{timeout:30000});
 await expect.poll(()=>image.evaluate((element:HTMLImageElement)=>element.complete&&element.naturalWidth>0)).toBe(true);
}

async function saveDriverPhoto(page:Page,panel:ReturnType<Page['locator']>){
 const send=async()=>{
  const received=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/capacity/cargo-space-photos'&&response.request().method()==='POST');
  await panel.getByRole('button',{name:'Save photo',exact:true}).click();
  return await received;
 };
 let response=await send();
 if(response.status()===503&&(await response.json()).error?.code==='BUSINESS_UNAVAILABLE'){
  // Identity verification failed before any upload ran. The driver can retry
  // the same selected file from the original form when Auth recovers.
  await expect(panel.getByRole('alert')).toContainText('Could not save the photo');
  await expect(panel.getByRole('img',{name:'Cargo space photo preview'})).toBeVisible();
  response=await send();
 }
 expect(response.status()).toBe(201);
 return (await response.json()).photo.id as string;
}

async function takeDriverPhoto(page:Page,panel:ReturnType<Page['locator']>,geolocation?:{latitude:number;longitude:number;accuracy:number}){
 await expect(panel.locator('input[type="file"]')).toHaveCount(0);
 await panel.getByRole('button',{name:'Open camera',exact:true}).click();
 const camera=page.getByRole('dialog',{name:'Take a cargo space photo',exact:true});
 await expect(camera).toBeVisible();
 const shutter=camera.getByRole('button',{name:'Take photo',exact:true});
 await expect(shutter).toBeEnabled({timeout:25000});
 if(geolocation){
  await page.context().setGeolocation(geolocation);
  const observed=await page.evaluate(()=>new Promise<string>(resolve=>navigator.geolocation.getCurrentPosition(
   position=>resolve(Date.now()-position.timestamp<=5000?'fresh':'stale'),error=>resolve(`browser-error-${error.code}`),{maximumAge:0,timeout:2000})));
  expect(observed).toBe('fresh');
 }
 await shutter.click();
 await expect(camera.getByRole('img',{name:'Cargo space photo preview'})).toBeVisible();
 return camera;
}

async function nativeLogin(page:Page,email:string){
 await page.goto('/account',{waitUntil:'domcontentloaded'});
 await page.getByLabel('Email',{exact:true}).fill(email,{timeout:30000});
 const since=Date.now();
 await page.getByRole('button',{name:'Send code',exact:true}).click();
 const code=page.getByLabel('Sign-in code',{exact:true});
 await expect(code).toBeVisible({timeout:30000});
 await code.fill(await localMailpitNumericCode(email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
 const signIn=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/verify'&&response.request().method()==='POST');
 await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
 expect((await signIn).status()).toBe(200);
}

test('private cargo photo request goes from a broker’s map to the assigned driver and back to permitted staff',async({browser,request,baseURL},info)=>{
 test.skip(info.project.name!=='desktop-chromium','One serialized browser run uses explicit phone-sized owner and staff contexts.');
 test.setTimeout(360_000);
 const db=localAuditService(),nonce=randomUUID().slice(0,8),started=Date.now();
 const providerCallback='+12025550181',driverCallback='+12025550182',privatePhone='+12025550183';
 const owned:Owned={providerId:'',organizationId:'',driverId:'',vehicleId:'',ownerId:'',staffId:'',workspaceId:'',connectionId:'',grantId:'',photoId:''};
 const contexts:BrowserContext[]=[],businessContexts:BrowserContext[]=[];let primary:unknown=null,cleanup:unknown=null;
 let publication:ReturnType<typeof localFleetPublication>|undefined;
 let lastWorkflowStage='SETUP';
 const manifest=()=>{if(!['CLEANUP','CLEAN','CLEANUP_FAILED'].includes(stage))lastWorkflowStage=stage;writeFileSync(info.outputPath('cargo-photo-owned.json'),JSON.stringify({nonce,stage,lastWorkflowStage,owned},null,2),{mode:0o600});};
 let stage='SETUP';manifest();
 const browserPage=async(width=390,origin=baseURL)=>{const context=await browser.newContext({baseURL:origin,viewport:{width,height:844},isMobile:width<600,hasTouch:width<600,
  extraHTTPHeaders:{'x-forwarded-for':`127.0.0.${240+contexts.length}`}});contexts.push(context);return context.newPage();};
 try{
  const provider=await auditFleetProvider(db,'photo-read');owned.providerId=provider.id;owned.organizationId=provider.organization_id;manifest();
  publication=localFleetPublication(db,provider);
  owned.ownerId=checked(await createAuditUser(db,{email:`photo-owner-${nonce}@loadgistic.local`,email_confirm:true})).user.id;manifest();
  checked(await db.from('profiles').update({role:'SHIPPER',active:true,first_name:'Photo owner',full_name:'Photo owner'}).eq('id',owned.ownerId));
  owned.staffId=checked(await createAuditUser(db,{email:`photo-staff-${nonce}@loadgistic.local`,email_confirm:true})).user.id;manifest();
  checked(await db.from('profiles').update({role:'SHIPPER',active:true,first_name:'Photo staff',full_name:'Photo staff'}).eq('id',owned.staffId));
  for(const id of [owned.ownerId,owned.staffId])checked(await db.rpc('accept_content_policy',{actor_user_id:id,policy_version:'2026-10-09'}));
  const workspace=checked(await db.rpc('business_workspace_create',{actor_user_id:owned.ownerId,
   command:{name:`Photo broker ${nonce}`,handle:`photo-broker-${nonce}`,kind:'BROKER'}}));
  owned.workspaceId=workspace.id;manifest();
  await approveLocalBusinessDocuments(db,owned.ownerId,owned.workspaceId);
  const invited=checked(await db.rpc('business_workspace_command',{actor_user_id:owned.ownerId,target_workspace_id:owned.workspaceId,
   command:{action:'INVITE',expectedVersion:workspace.version,email:`photo-staff-${nonce}@loadgistic.local`,role:'STAFF',capacity:true,tracking:false}}));
  checked(await db.rpc('business_workspace_accept_invitation',{actor_user_id:owned.staffId,invitation_id:invited.invitationId}));
  checked(await db.from('company_pages').update({published:true,contact_phone:providerCallback,show_contact_phone:true}).eq('organization_id',owned.organizationId));
  const vehicle=await createProviderVehicle(provider,{useBasis:'OWNED',make:'Isuzu',model:'Photo test',plate:`PIC-${nonce}`,
   cargoConfiguration:'Mini Box Truck',trailerInterchangeable:false});owned.vehicleId=vehicle.id;manifest();
  await publication.confirmOwnership(owned.vehicleId);
  owned.driverId=checked(await createAuditUser(db,{email:`photo-driver-${nonce}@loadgistic.local`,email_confirm:true})).user.id;manifest();
  checked(await db.from('profiles').update({role:'DRIVER',active:true,first_name:'Photo driver',full_name:'Photo driver',phone:privatePhone,public_callback_phone_configured:true}).eq('id',owned.driverId));
  checked(await db.from('organization_members').insert({organization_id:owned.organizationId,user_id:owned.driverId,membership_role:'DRIVER'}));
  checked(await db.from('drivers').insert({organization_id:owned.organizationId,user_id:owned.driverId,name:'Photo driver'}));
  await acceptAuditContentPolicy(db,owned.driverId);
  await updateFleetDriverAccess(provider,owned.driverId,{vehicleId:owned.vehicleId,canManageCapacity:true,canManageTracking:true});
  await setProviderVehiclePublication(provider,owned.vehicleId,'LIVE');
  const place=async(name:string)=>checked(await db.from('place_catalog').select('id').eq('normalized_name',name).limit(1).single()).id as string;
  await publishProviderCapacity({id:owned.driverId,role:'DRIVER',driver_kind:'COMPANY',organization_id:owned.organizationId},{vehicleId:owned.vehicleId,status:'PARTIAL',availablePercent:65,acceptedLoads:'PTL',availabilityGeometry:'ROUTE',
   visibility:'PRIVATE',locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:10,
   currentRoutePlaces:[await place('addis ababa'),await place('adama')].map(placeRef=>({placeRef}))});
  checked(await db.rpc('refresh_provider_capacity_location',{actor_user_id:owned.driverId,
   command:{vehicle_id:owned.vehicleId,approximate_lat:9.03,approximate_lng:38.76,location_precision_km:10}}));
  owned.connectionId=checked(await db.rpc('request_account_connection',{actor_user_id:owned.ownerId,
   target_kind:'ORGANIZATION',target_id:owned.organizationId})).id;manifest();
  checked(await db.rpc('decide_account_connection',{actor_user_id:owned.providerId,target_connection_id:owned.connectionId,decision:'ACCEPT'}));
  owned.grantId=checked(await db.rpc('grant_account_capacity_access',{actor_user_id:owned.providerId,
   target_connection_id:owned.connectionId,target_vehicle_id:owned.vehicleId})).id;manifest();

  stage='BROKER_REQUEST';manifest();
  const brokerPage=await browserPage(1280);businessContexts.push(brokerPage.context());await localSupportLogin(brokerPage,owned.ownerId);
  const filtersPage=await brokerPage.context().newPage();
  await filtersPage.goto('/?view=private');
  const mapVehicle=filtersPage.locator('.capacity-truck-map-marker[aria-label*="65%"]');
  await expect(mapVehicle).toBeVisible({timeout:30000});
  const filters=await openCapacityFilterDialog(filtersPage,'more');
  await filters.getByLabel('Current trip photo',{exact:true}).selectOption('12');
  await filters.getByRole('button',{name:'Show vehicles',exact:true}).click();
  await expect(filtersPage).toHaveURL(url=>url.searchParams.get('photoMaxAgeHours')==='12',{timeout:30000});
  await expect(filtersPage.locator('.public-feed-overlay.empty')).toBeVisible();
  await expect(mapVehicle).toHaveCount(0);
  const filteredHref=filtersPage.url();
  await filtersPage.close();
  const currentRouteId=checked(await db.rpc('vehicle_trip_workspace',{actor_user_id:owned.driverId,vehicle:owned.vehicleId})).current_id;
  expect(currentRouteId).toMatch(uuid);
  const fallback=await brokerPage.request.get(`/api/business-workspaces/${owned.workspaceId}/capacity`);
  expect(fallback.ok()).toBe(true);
  const fallbackSignal=(await fallback.json()).items.find((item:{vehicle_id:string})=>item.vehicle_id===owned.vehicleId);
  expect(fallbackSignal).toMatchObject({assigned_driver_phone:null,contact_phone:providerCallback});
  expect(JSON.stringify(fallbackSignal)).not.toContain(privatePhone);
  await brokerPage.goto(`/?view=private&truck=${fallbackSignal.id}`);
  const identity=capacityIdentity(brokerPage);
  const fallbackCall=identity.getByRole('link',{name:'Call transporter',exact:true});
  await expect(fallbackCall).toHaveAttribute('href','tel:'+providerCallback);
  await expect(identity.locator('a[href^="tel:"]')).toHaveCount(1);
  checked(await db.from('profiles').update({public_callback_phone:driverCallback}).eq('id',owned.driverId));
  const brokerPanel=await openPrivatePanel(brokerPage,owned.workspaceId,owned.vehicleId);
  const currentTrip=capacityDetails(brokerPage,'Current route');
  await expect(identity.getByRole('link',{name:'Call driver',exact:true})).toHaveAttribute('href','tel:'+driverCallback);
  await expect(identity.locator('a[href^="tel:"]')).toHaveCount(1);
  await expect(currentTrip.locator('a[href^="tel:"]')).toHaveCount(0);
  await expect(currentTrip.getByText('Available space: 65%',{exact:true})).toBeVisible();
  await expect(currentTrip).toContainText('Estimate updated');
  await currentTrip.getByRole('button',{name:'Close map signal details'}).click();
  await expect(identity).not.toContainText('Available space: 65%');
  await expect(identity.getByRole('region',{name:'Current trip photo',exact:true})).toHaveCount(0);
  await (await openDispatchSignals(brokerPage)).getByRole('button',{name:'Current Location',exact:true}).click();
  const location=capacityDetails(brokerPage,'Current Location');
  await expect(location).toContainText('Approximate, not live');
  await expect(location.getByRole('region',{name:'Current trip photo',exact:true})).toHaveCount(0);
  await brokerPage.getByRole('button',{name:'Close map signal details'}).click();
  await (await openDispatchSignals(brokerPage)).getByRole('button',{name:'Current route',exact:true}).click();
  await expect(brokerPanel.getByText('No photo yet',{exact:true})).toBeVisible({timeout:35000});
  const requestResponse=brokerPage.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/capacity/photo-requests')&&response.request().method()==='POST');
  await brokerPanel.getByRole('button',{name:'Request photo',exact:true}).click();
  const requested=await requestResponse;expect(requested.status()).toBe(201);
  const {id:requestId}=await requested.json() as {id:string};expect(requestId).toMatch(uuid);
  await expect(brokerPanel.getByText('Photo requested',{exact:true})).toBeVisible();
  expect(checked(await db.from('cargo_space_photo_requests').select('status,requested_by')
   .eq('id',requestId).single())).toEqual({status:'PENDING',requested_by:owned.ownerId});
  await brokerPage.screenshot({path:info.outputPath('request-pending-desktop.png')});

  if(expo){
   stage='EXPO_DRIVER_PREVIEW';manifest();
   const driverExpo=await browserPage(390,expo);
   await nativeLogin(driverExpo,`photo-driver-${nonce}@loadgistic.local`);
   await expect(driverExpo.getByText('Available space: 65%',{exact:true})).toBeVisible({timeout:20000});
   await driverExpo.getByRole('button',{name:'Current capacity',exact:true}).click();
   await driverExpo.getByRole('button',{name:'Edit current capacity',exact:true}).click();
   const space=driverExpo.getByLabel('Available space',{exact:true});
   await expect(space).toHaveValue('65');
   await space.fill('');
   await driverExpo.getByRole('button',{name:'Save current capacity',exact:true}).click();
   await expect(driverExpo.getByText('Enter 1% to 99% of space still free.',{exact:true})).toBeVisible();
   await driverExpo.getByRole('button',{name:'Close',exact:true}).click();
   const photoTool=driverExpo.getByRole('button',{name:'Photo requested',exact:true});
   await expect(photoTool).toBeVisible({timeout:30000});
   await photoTool.click();
   const nativeDriverPanel=driverExpo.getByTestId('cargo-space-photo-section');
   await expect(nativeDriverPanel.getByText('New photo requested',{exact:true})).toBeVisible({timeout:20000});
   await expect(nativeDriverPanel.locator('input[type="file"]')).toHaveCount(0);
   await nativeDriverPanel.getByRole('button',{name:'Take photo',exact:true}).click();
   await driverExpo.getByRole('button',{name:'Capture photo',exact:true}).click();
   await expect(nativeDriverPanel.getByRole('img',{name:'Selected cargo space photo'})).toBeVisible({timeout:20000});
   await driverExpo.screenshot({path:info.outputPath('driver-preview-expo.png')});
   await nativeDriverPanel.getByRole('button',{name:'Cancel',exact:true}).click();
   await expect(nativeDriverPanel.getByRole('button',{name:'Save photo',exact:true})).toHaveCount(0);
   await driverExpo.context().close();
  }

  stage='DRIVER_UPLOAD';manifest();
  const driverPage=await browserPage();await localSupportLogin(driverPage,owned.driverId);
  // Keep the fixture's saved point while moving the camera device. Otherwise
  // the driver's normal foreground publisher reports the simulated move first.
  await driverPage.route('**/api/capacity/location',route=>route.request().method()==='POST'
   ?route.fulfill({status:503,json:{error:'Location publisher paused for this scenario'}}):route.continue());
  await driverPage.context().grantPermissions(['camera','geolocation']);
  await driverPage.context().setGeolocation({latitude:9.03,longitude:38.76,accuracy:15});
  const driverSummary=driverPage.waitForResponse(response=>{
   const url=new URL(response.url());
   return url.pathname==='/api/capacity/cargo-space-photos'&&url.searchParams.get('vehicleId')===owned.vehicleId;
  },{timeout:45000});
  await driverPage.goto('/app/home',{waitUntil:'domcontentloaded'});
  const plannedCapacity=driverPage.getByTestId('capacity-summary')
   .getByRole('button',{name:'Current capacity',exact:true});
  await plannedCapacity.click();
  const editor=driverPage.getByRole('dialog',{name:'Current capacity',exact:true});
  await expect(editor).toContainText('Available space: 65%');
  await editor.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(editor.getByRole('spinbutton',{name:'Available space',exact:true})).toHaveValue('65');
  await editor.getByRole('button',{name:'Cancel',exact:true}).click();
  await editor.getByRole('button',{name:'Close',exact:true}).click();
  const photoTool=driverPage.getByRole('button',{name:'Current trip photo',exact:true});
  const driverPanel=driverPage.locator('dialog.capacity-signal-dialog');
  const capacityPhoto=await driverSummary;
  expect(capacityPhoto.status()).toBe(200);
  expect((await capacityPhoto.json()).requests).toEqual([expect.objectContaining({id:requestId})]);
  await expect(photoTool).toHaveAccessibleDescription('New photo requested',{timeout:20000});
  await photoTool.click();
  await expect(driverPanel).toHaveAccessibleName('New photo requested');
  const preview=await takeDriverPhoto(driverPage,driverPanel);
  await expect(preview.getByRole('button',{name:'Save photo',exact:true})).toBeInViewport({ratio:1});
  await expect(preview.getByRole('button',{name:'Cancel',exact:true})).toBeInViewport({ratio:1});
  await driverPage.screenshot({path:info.outputPath('driver-preview-phone.png')});
  await preview.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(driverPanel.getByRole('button',{name:'Save photo',exact:true})).toHaveCount(0);
  expect(checked(await db.from('cargo_space_photos').select('id').eq('vehicle_id',owned.vehicleId))).toHaveLength(0);
  const outside=await takeDriverPhoto(driverPage,driverPanel,{latitude:9.4,longitude:38.76,accuracy:15});
  const rejectedUpload=driverPage.waitForResponse(response=>new URL(response.url()).pathname==='/api/capacity/cargo-space-photos'&&response.request().method()==='POST');
  await outside.getByRole('button',{name:'Save photo',exact:true}).click();
  const rejected=await rejectedUpload;
  const commandPart=Buffer.from(rejected.request().postDataBuffer()??[]).toString('latin1').match(/name="command"\r\n\r\n([^\r\n]+)/)?.[1];
  expect(JSON.parse(commandPart||'{}').location).toMatchObject({lat:9.4,lng:38.76,accuracyMeters:15});
  const submittedLocation=JSON.parse(commandPart||'{}').location;
  expect(Math.abs(Date.now()-Date.parse(submittedLocation.observedAt))).toBeLessThan(120000);
  const livePoint=checked(await db.from('capacities').select('location_lat,location_lng,location_precision_km,location_source,location_updated_at,demo_epoch,assignment_reset')
   .eq('vehicle_id',owned.vehicleId).order('updated_at',{ascending:false}).order('id',{ascending:false}).limit(1).single());
  expect(livePoint).toMatchObject({location_lat:9.03,location_lng:38.76,location_precision_km:10,location_source:'DEVICE_OBSCURED',demo_epoch:null,assignment_reset:false});
  expect(Math.abs(Date.now()-Date.parse(livePoint.location_updated_at))).toBeLessThan(1200000);
  expect(rejected.status()).toBe(422);
  expect((await rejected.json()).error.code).toBe('CARGO_PHOTO_OUTSIDE_LOCATION');
  await expect(driverPage.getByRole('alert').filter({hasText:/outside the reported area/i})).toBeVisible();
  expect(checked(await db.from('cargo_space_photo_requests').select('status').eq('id',requestId).single()).status).toBe('PENDING');
  const cancelOutside=outside.getByRole('button',{name:'Cancel',exact:true});
  if(await cancelOutside.isVisible())await cancelOutside.click();
  await driverPage.context().setGeolocation({latitude:9.03,longitude:38.76,accuracy:15});
  const inside=await takeDriverPhoto(driverPage,driverPanel,{latitude:9.03,longitude:38.76,accuracy:15});
  owned.photoId=await saveDriverPhoto(driverPage,inside);manifest();expect(owned.photoId).toMatch(uuid);
  const photo=checked(await db.from('cargo_space_photos').select('storage_path,uploaded_by,state,created_at,route_id,capture_verification')
   .eq('id',owned.photoId).single());
  expect(photo.route_id).toBe(currentRouteId);expect(photo.uploaded_by).toBe(owned.driverId);expect(photo.state).toBe('ACTIVE');
  expect(photo.capture_verification).toBe('NEAR_REPORTED_LOCATION');
  await expect(driverPanel.getByText('Photo saved.',{exact:true})).toBeVisible({timeout:20000});
  expect(checked(await db.from('cargo_space_photo_requests').select('status').eq('id',requestId).single()).status).toBe('FULFILLED');
  await expect(driverPanel.getByRole('button',{name:'Remove photo',exact:true})).toHaveCount(0);
  const deniedRemove=await driverPage.request.delete(`/api/capacity/cargo-space-photos/${owned.photoId}`);
  expect(deniedRemove.status()).toBe(403);
  expect(checked(await db.from('cargo_space_photos').select('state').eq('id',owned.photoId).single()).state).toBe('ACTIVE');
  expect(photoPath.test(photo.storage_path)).toBe(true);expect(new Date(photo.created_at).getTime()).toBeGreaterThanOrEqual(started-5000);
  const filePath=`/api/business-workspaces/${owned.workspaceId}/capacity/photos/${owned.photoId}`;
  const anonymous=await request.get(filePath);expect([401,403,404]).toContain(anonymous.status());
  expect(anonymous.headers()['cache-control']).toMatch(/no-store/i);
  await driverPage.context().close();

  const filteredMap=await brokerPage.context().newPage();
  await filteredMap.goto(filteredHref);
  await expect(filteredMap.locator('.capacity-truck-map-marker[aria-label*="65%"]')).toBeVisible({timeout:30000});
  const savedFilters=await openCapacityFilterDialog(filteredMap,'more');
  await expect(savedFilters.getByLabel('Current trip photo',{exact:true})).toHaveValue('12');
  await filteredMap.close();

  for(const [role,userId] of [['OWNER',owned.ownerId],['STAFF',owned.staffId]] as const){
   stage=`${role}_READ`;manifest();
   const page=role==='OWNER'?brokerPage:await browserPage();
   if(role==='STAFF'){businessContexts.push(page.context());await localSupportLogin(page,userId);}
   const received=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname===`/api/business-workspaces/${owned.workspaceId}/capacity/photos`&&url.searchParams.get('vehicleId')===owned.vehicleId&&url.searchParams.get('routeId')===currentRouteId;
   });
   const panel=await openPrivatePanel(page,owned.workspaceId,owned.vehicleId);
   const summary=await received;
   expect(summary.status()).toBe(200);
   const visiblePhoto=(await summary.json()).photo;
   expect(visiblePhoto).toMatchObject({id:owned.photoId,contentPath:filePath,captureVerification:'NEAR_REPORTED_LOCATION'});
   expect(Object.keys(visiblePhoto).sort()).toEqual(['cameraCapturedAt','captureVerification','contentPath','id','receivedAt','source','vehicleId'].sort());
   await expect(panel.getByText('Near reported location',{exact:true})).toBeVisible();
   await readPhoto(page,panel,filePath);
   await page.screenshot({path:info.outputPath(`photo-${role.toLowerCase()}.png`)});
  }

  if(expo){
   stage='EXPO_BROKER_READ';manifest();
   const brokerExpo=await browserPage(390,expo);
   await nativeLogin(brokerExpo,`photo-owner-${nonce}@loadgistic.local`);
   await brokerExpo.goto('/?view=private',{waitUntil:'domcontentloaded'});
   const truckMarker=brokerExpo.getByRole('button',{name:/^Isuzu Photo test.*Available space: 65%/});
   const retry=brokerExpo.getByRole('button',{name:'Try again',exact:true});
   await expect(truckMarker.or(retry).first()).toBeVisible({timeout:30000});
   if(await retry.isVisible())await retry.click();
   await expect(truckMarker.getByText('65%',{exact:true})).toBeVisible({timeout:30000});
   await brokerExpo.screenshot({path:info.outputPath('private-market-percent-expo.png')});
   await truckMarker.click({timeout:30000});
   await expect(brokerExpo.getByTestId('capacity-vehicle-header').getByRole('button',{name:'Call driver',exact:true})).toBeVisible();
   await brokerExpo.getByRole('button',{name:'Current route',exact:true}).click();
   const nativeBusinessPanel=brokerExpo.getByTestId('business-cargo-space-photo');
   const mobileBytes=brokerExpo.waitForResponse(response=>new URL(response.url()).pathname===filePath);
   await nativeBusinessPanel.getByRole('button',{name:'Open photo',exact:true}).click({timeout:20000});
   expect((await mobileBytes).status()).toBe(200);
   await expect(brokerExpo.getByRole('img',{name:'Cargo space photo'})).toBeVisible({timeout:20000});
   await brokerExpo.screenshot({path:info.outputPath('photo-broker-expo.png')});
   await brokerExpo.getByRole('button',{name:'Close photo',exact:true}).click();
   await brokerExpo.context().close();
  }

  stage='UPCOMING_ROUTE_PHOTO_DENIAL';manifest();
  const tripArgs={actor_user_id:owned.driverId,vehicle:owned.vehicleId};
  const existingPlan=checked(await db.rpc('vehicle_trip_workspace',tripArgs));
  const plan=checked(await db.rpc('vehicle_trip_workspace',{...tripArgs,command:{...existingPlan,legs:[{
   points:[{placeRef:await place('adama')},{placeRef:await place('addis ababa')}],reserved:40,inquiries:true
  }]}}));
  const routeId=plan.legs[0].route_id;
  const vehicleNumber=checked(await db.from('vehicles').select('platform_number').eq('id',owned.vehicleId).single()).platform_number;
  const handle=checked(await db.from('organizations').select('handle').eq('id',owned.organizationId).single()).handle;
  await brokerPage.goto('/@'+handle+'?'+new URLSearchParams({vehicle:vehicleNumber})+'#vehicle',{waitUntil:'domcontentloaded'});
  const profileVehicle=brokerPage.locator('#vehicle');
  const profileIdentity=capacityIdentity(profileVehicle);
  await expect(profileIdentity).toBeVisible();await expect(profileIdentity).toContainText('Isuzu');
  await expect(profileIdentity.getByRole('region',{name:'Current trip photo'})).toHaveCount(0);
  await (await openDispatchSignals(profileVehicle)).getByRole('button',{name:'Current route',exact:true}).click();
  const profileCurrent=capacityDetails(profileVehicle,'Current route');
  await expect(profileCurrent).toContainText('Available space: 65%');
  await readPhoto(brokerPage,profileCurrent.getByRole('region',{name:'Current trip photo',exact:true}),filePath);
  await brokerPage.screenshot({path:info.outputPath('profile-current-route-photo.png')});
  await profileCurrent.getByRole('button',{name:'Close map signal details'}).click();
  await (await openDispatchSignals(profileVehicle)).getByRole('button',{name:'Planned route',exact:true}).click();
  await expect(capacityDetails(profileVehicle).filter({has:brokerPage.getByRole('heading',{name:'Planned route',exact:true,level:3})})).toBeVisible();
  await expect(profileVehicle.getByRole('region',{name:'Current trip photo',exact:true})).toHaveCount(0);
  const plannedUrl=`/api/business-workspaces/${owned.workspaceId}/capacity/photos?vehicleId=${owned.vehicleId}&routeId=${routeId}`;
  const deniedPlan=await brokerPage.request.get(plannedUrl);
  expect(deniedPlan.status()).toBe(409);
  expect((await deniedPlan.json()).error.code).toBe('CARGO_PHOTO_ROUTE_CHANGED');
  const plannedRequest=await brokerPage.request.post(`/api/business-workspaces/${owned.workspaceId}/capacity/photo-requests`,{
   data:{vehicleId:owned.vehicleId,routeId,idempotencyKey:randomUUID()}
  });
  expect(plannedRequest.status()).toBe(409);
  expect((await plannedRequest.json()).error.code).toBe('CARGO_PHOTO_ROUTE_CHANGED');
  await brokerPage.screenshot({path:info.outputPath('profile-upcoming-route-without-photo.png')});

  stage='REVOKE_AND_DENY';manifest();
  checked(await db.rpc('revoke_account_capacity_access',{actor_user_id:owned.providerId,target_grant_id:owned.grantId,expected_revision:1}));
  for(const context of businessContexts){
   const response=await context.request.get(filePath);
   expect([403,404]).toContain(response.status());expect(response.headers()['cache-control']).toMatch(/no-store/i);
   const summary=await context.request.get(`/api/business-workspaces/${owned.workspaceId}/capacity/photos?vehicleId=${owned.vehicleId}`);
   expect([403,404]).toContain(summary.status());
  }
  await brokerPage.reload({waitUntil:'domcontentloaded'});
  const unavailable=brokerPage.getByRole('main');
  await expect(unavailable.getByText('This workspace cannot open this vehicle. Choose a workspace where the transporter has shared its capacity.',{exact:true})).toBeVisible();
  await expect(unavailable.getByRole('link',{name:'Switch workspace',exact:true})).toBeVisible();
  await expect(profileVehicle).toHaveCount(0);
  await expect(unavailable.getByRole('button',{name:'Current route',exact:true})).toHaveCount(0);
  await expect(unavailable.getByRole('button',{name:/^Planned routes?$/})).toHaveCount(0);
  await brokerPage.screenshot({path:info.outputPath('profile-vehicle-grant-removed.png')});
  stage='FLEET_OWNER_REMOVE';manifest();
  const fleetPage=await browserPage();
  await localSupportLogin(fleetPage,owned.providerId);
  await fleetPage.goto(`/app/fleet/${owned.vehicleId}`,{waitUntil:'domcontentloaded'});
  const ownerPanel=fleetPage.locator('details.cargo-photo-panel');
  await ownerPanel.locator('summary').click();
  await expect(ownerPanel.getByLabel('Photo for',{exact:true})).toHaveCount(0);
  await expect(ownerPanel.getByLabel('Choose photo',{exact:true})).toHaveCount(0);
  await ownerPanel.getByRole('button',{name:'Open photo',exact:true}).click({timeout:20000});
  await expect(ownerPanel.getByRole('img',{name:'Cargo space photo'})).toBeVisible({timeout:20000});
  await expect(ownerPanel.getByRole('button',{name:'Remove photo',exact:true})).toBeVisible();
  if(expo){
   const fleetExpo=await browserPage(390,expo);
   await nativeLogin(fleetExpo,provider.email);
   await fleetExpo.goto('/account?tab=vehicles',{waitUntil:'domcontentloaded'});
   await fleetExpo.getByRole('button',{name:/Isuzu Photo test/}).click({timeout:30000});
   await fleetExpo.getByRole('button',{name:'Current trip photo',exact:true}).click({timeout:20000});
   const nativeFleetPanel=fleetExpo.getByTestId('cargo-space-photo-section');
   await expect(nativeFleetPanel.getByRole('button',{name:'Choose photo',exact:true})).toHaveCount(0);
   const removal=fleetExpo.waitForResponse(response=>new URL(response.url()).pathname===`/api/capacity/cargo-space-photos/${owned.photoId}`&&response.request().method()==='DELETE');
   await nativeFleetPanel.getByRole('button',{name:'Remove photo',exact:true}).click({timeout:20000});
   const removed=await removal;
   expect(removed.status()).toBe(200);
   expect(await removed.headerValue('content-type')).toMatch(/application\/json/);
   expect(await removed.json()).toMatchObject({id:owned.photoId,removed:true});
   await expect(nativeFleetPanel.getByText('Photo removed.',{exact:true})).toBeVisible({timeout:20000});
   await expect(nativeFleetPanel.getByText('No photo yet',{exact:true})).toBeVisible({timeout:20000});
   await fleetExpo.screenshot({path:info.outputPath('photo-removed-expo.png')});
  }else{
   const removal=fleetPage.waitForResponse(response=>new URL(response.url()).pathname===`/api/capacity/cargo-space-photos/${owned.photoId}`&&response.request().method()==='DELETE');
   await ownerPanel.getByRole('button',{name:'Remove photo',exact:true}).click();
   expect((await removal).status()).toBe(200);
   await expect(ownerPanel.getByText('Photo removed.',{exact:true})).toBeVisible({timeout:20000});
  }
  expect(['DELETING','DELETED']).toContain(checked(await db.from('cargo_space_photos').select('state').eq('id',owned.photoId).single()).state);
 }catch(error){primary=error;}
 finally{
  await Promise.allSettled(contexts.map(context=>context.close()));
  test.setTimeout(info.timeout+60_000);
  stage='CLEANUP';manifest();
  try{
   await deleteExactPhotos(db,owned);
   await deleteExactBroker(db,owned,nonce);
   await publication?.cleanup();
   if(owned.vehicleId){
    const capacities=checked(await db.from('capacities').select('id').eq('vehicle_id',owned.vehicleId));
    for(const capacity of capacities)checked(await db.from('audit_logs').delete().eq('entity_id',capacity.id));
    checked(await db.from('audit_logs').delete().eq('entity_id',owned.vehicleId));
    checked(await db.from('capacities').delete().eq('vehicle_id',owned.vehicleId));
    checked(await db.from('telematics_location_sources').delete().eq('vehicle_id',owned.vehicleId));
    checked(await db.from('driver_vehicle_assignments').delete().eq('vehicle_id',owned.vehicleId));
    checked(await auditDeleteVehicles(db,'id',owned.vehicleId));
   }
   if(owned.driverId){
    checked(await db.from('drivers').delete().eq('user_id',owned.driverId));
    checked(await db.from('organization_members').delete().eq('user_id',owned.driverId).eq('organization_id',owned.organizationId));
   }
   if(owned.organizationId){
    checked(await db.from('company_pages').delete().eq('organization_id',owned.organizationId));
    if(owned.providerId)checked(await db.from('organization_members').delete().eq('user_id',owned.providerId).eq('organization_id',owned.organizationId));
    checked(await db.from('audit_logs').delete().eq('organization_id',owned.organizationId));
    checked(await db.from('organizations').delete().eq('id',owned.organizationId));
   }
   for(const id of [owned.ownerId,owned.staffId,owned.driverId,owned.providerId].filter(Boolean)){
    checked(await db.from('audit_logs').delete().eq('actor_user_id',id));checked(await db.auth.admin.deleteUser(id));
   }
   verifyExactCleanup(owned);
   stage='CLEAN';manifest();
  }catch(error){cleanup=error;stage='CLEANUP_FAILED';manifest();}
 }
 if(primary&&cleanup)throw new AggregateError([primary,cleanup],'CARGO_PHOTO_BUSINESS_READS_FAILED');
 if(primary||cleanup)throw primary||cleanup;
});
