import {test,expect} from './browser-test';
import {auditDeleteVehicles,auditFleetDriver,auditFleetProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';
import {mkdirSync} from 'node:fs';

test.use({trace:'off',video:'off',screenshot:'off',actionTimeout:20_000,navigationTimeout:30_000});

test('retired selection stays unselected with owner lock until the assigned driver chooses Phone',async({browser},info)=>{
 test.skip(info.project.name!=='desktop-chromium','One local browser checks the full save and read-back.');
 test.setTimeout(180_000);
 const screenshots='.local/driver-manual-capacity-20261018';mkdirSync(screenshots,{recursive:true});
 const db=localAuditService(),owner=await auditFleetProvider(db,'driver-manual-web');
 const vehicles:string[]=[];let driver:Awaited<ReturnType<typeof auditFleetDriver>>|null=null,logout:(()=>Promise<unknown>)|null=null,ownerContext:Awaited<ReturnType<typeof browser.newContext>>|null=null;
 const context=await browser.newContext({baseURL:'http://127.0.0.1:3100',viewport:{width:390,height:844},extraHTTPHeaders:{'x-forwarded-for':'127.0.0.248'}});
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:9.03,longitude:38.76});
 const page=await context.newPage(),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 try{
  for(const model of ['Current','Other'])vehicles.push(checked(await db.rpc('create_provider_vehicle',{actor_user_id:owner.id,command:{make:'Isuzu',model,plate:`MAN-${owner.suffix}-${model[0]}`,cargo_configuration:'Mini Box Truck',use_basis:'OWNED'}})).id);
  driver=await auditFleetDriver(db,owner,vehicles[0]);
  // Synthetic pre-migration history is inserted by the local fixture service,
  // never by a currently supported application source command.
  checked(await db.from('telematics_location_sources').insert({vehicle_id:vehicles[0],source:'MANUAL',manual_latitude:40.015,manual_longitude:-105.27,selected_by:driver.id,precision_km:5}));
  logout=await localSupportLogin(page,driver.id);await page.goto('/app/home',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Location',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Approximate location'});await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(dialog.getByText('Selected source:')).toContainText('Choose GPS or Phone');
  await expect(dialog.getByRole('button',{name:'Choose on map'})).toHaveCount(0);
  await expect(dialog.getByLabel('Latitude')).toHaveCount(0);await expect(dialog.getByLabel('Longitude')).toHaveCount(0);
  await expect(dialog.getByRole('button',{name:'Use my phone'})).toHaveAttribute('aria-pressed','false');
  await expect(dialog.getByRole('button',{name:'Save location'})).toBeDisabled();
  await expect(dialog.getByText('No driver location shared yet',{exact:true})).toBeVisible();
  await expect(dialog.getByText('Manually entered',{exact:true})).toHaveCount(0);
  const driverSelection=await page.request.get(`/api/capacity/manual-location?vehicleId=${vehicles[0]}`);expect(driverSelection.status()).toBe(200);
  const driverProjection=await driverSelection.json();expect(driverProjection).toMatchObject({source:null,precisionKm:5,canSetPhoneLocation:true,canChangeLocationSource:true});
  for(const key of ['manualPoint','canSetManualLocation'])expect(Object.hasOwn(driverProjection,key)).toBe(false);
  const legacyBefore=checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km,revision').eq('vehicle_id',vehicles[0]).single());
  const denied=await page.request.post('/api/fleet/devices',{data:{action:'SOURCE',input:{vehicleId:vehicles[0],source:'MANUAL',precisionKm:5,expectedRevision:legacyBefore.revision,manualLatitude:40.02,manualLongitude:-105.27}}});expect(denied.status()).toBe(400);
  expect(checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km,revision').eq('vehicle_id',vehicles[0]).single())).toEqual(legacyBefore);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  let selected=legacyBefore;
  // The retained choice has no published report. The map must not invent one.
  await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByRole('button',{name:'Location',exact:true})).toBeVisible();
  expect(checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km,revision').eq('vehicle_id',vehicles[0]).single())).toEqual(legacyBefore);
  await expect(page.getByRole('button',{name:'Current capacity',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Location',exact:true}).first()).toBeVisible();
  checked(await db.rpc('update_fleet_driver_access',{actor_user_id:owner.id,command:{driver_user_id:driver.id,vehicle_id:vehicles[0],can_manage_capacity:false,can_manage_tracking:true}}));
  await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByTestId('restricted-driver-map')).toContainText('Choose GPS or Phone');

  const unassigned=await page.request.get(`/api/capacity/manual-location?vehicleId=${vehicles[1]}`);expect(unassigned.status()).toBe(404);
  const forbidden=await page.request.post('/api/fleet/devices',{data:{action:'SOURCE',input:{vehicleId:vehicles[1],source:'MANUAL',precisionKm:5,expectedRevision:'1970-01-01T00:00:00Z',manualLatitude:40,manualLongitude:-105}}});expect(forbidden.status()).toBe(400);
  expect(checked(await db.from('telematics_location_sources').select('vehicle_id').eq('vehicle_id',vehicles[1]))).toHaveLength(0);

  ownerContext=await browser.newContext({baseURL:'http://127.0.0.1:3100',viewport:{width:390,height:844},extraHTTPHeaders:{'x-forwarded-for':'127.0.0.249'}});
  const ownerPage=await ownerContext.newPage();await localSupportLogin(ownerPage,owner.id);
  const ownerDevices=ownerPage.waitForResponse(response=>new URL(response.url()).pathname==='/api/fleet/devices'&&response.request().method()==='GET');
  await ownerPage.goto(`/app/fleet/${vehicles[0]}?view=location`,{waitUntil:'domcontentloaded'});
  expect((await ownerDevices).ok()).toBe(true);
  await expect(ownerPage.getByText('Assigned driver must choose a location source.',{exact:true})).toBeVisible();
  await expect(ownerPage.getByRole('button',{name:'Edit location source'})).toHaveCount(0);
  await ownerPage.screenshot({path:`${screenshots}/provider-location-read-only-phone.png`});
  const ownerSelection=await ownerPage.request.get(`/api/capacity/manual-location?vehicleId=${vehicles[0]}`);expect(ownerSelection.status()).toBe(200);
  const ownerProjection=await ownerSelection.json();expect(ownerProjection).toMatchObject({source:null,canChangeLocationSource:false});
  for(const key of ['manualPoint','canSetManualLocation'])expect(Object.hasOwn(ownerProjection,key)).toBe(false);
  const ownerRevision=ownerProjection.revision;
  const locked=await ownerPage.request.post('/api/fleet/devices',{data:{action:'SOURCE',input:{vehicleId:vehicles[0],source:'MOBILE',precisionKm:5,expectedRevision:ownerRevision}}});expect(locked.status()).toBe(409);
  expect((await locked.json()).error.code).toBe('DRIVER_LOCATION_CHOICE_LOCKED');

  const places=await Promise.all(['addis ababa','adama'].map(async name=>checked(await db.from('place_catalog').select('id,name').eq('normalized_name',name).order('population',{ascending:false}).limit(1).single())));
  await ownerPage.goto(`/app/fleet/${vehicles[0]}?view=details`,{waitUntil:'domcontentloaded'});
  const goLive=ownerPage.getByRole('button',{name:'Go live',exact:true});
  await expect(goLive).toBeEnabled();
  const [published]=await Promise.all([
   ownerPage.waitForResponse(response=>new URL(response.url()).pathname===`/api/fleet/vehicles/${vehicles[0]}/publication`&&response.request().method()==='POST',{timeout:30000}),
   goLive.click({noWaitAfter:true}),
  ]);
  expect(published.status()).toBe(303);
  await expect(ownerPage.getByRole('button',{name:'Move to draft',exact:true})).toBeVisible({timeout:30000});
  expect(checked(await db.from('vehicles').select('publication_status').eq('id',vehicles[0]).single()).publication_status).toBe('LIVE');
  checked(await db.from('company_pages').update({published:true}).eq('organization_id',owner.organization_id));
  await page.goto('/app/home',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Location',exact:true}).click();
  const readLocation=()=>page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/capacity/manual-location'&&url.searchParams.get('vehicleId')===vehicles[0]&&response.request().method()==='GET';});
  const restrictedDialog=page.getByRole('dialog',{name:'Approximate location'});
  const initialRead=readLocation();await restrictedDialog.getByRole('button',{name:'Edit',exact:true}).click();expect((await initialRead).status()).toBe(200);
  await expect(restrictedDialog.getByText('Selected source:')).toContainText('Choose GPS or Phone');
  await expect(restrictedDialog.getByRole('button',{name:'Choose on map'})).toHaveCount(0);
  await expect(restrictedDialog.getByRole('button',{name:'Save location'})).toBeDisabled();
  await restrictedDialog.getByRole('button',{name:'Use my phone'}).click();
  // A real browser permission refusal must not save consent or a location.
  await context.grantPermissions([],{origin:'http://127.0.0.1:3100'});
  expect(await page.evaluate(async()=>(await navigator.permissions.query({name:'geolocation'})).state)).toBe('denied');
  const locationsBefore=checked(await db.from('vehicle_driver_locations').select('*').eq('vehicle_id',vehicles[0]));
  const writes:string[]=[];
  const captureWrite=(request:import('playwright-core').Request)=>{const path=new URL(request.url()).pathname;if(request.method()==='POST'&&['/api/fleet/devices','/api/capacity/location'].includes(path))writes.push(path);};
  page.on('request',captureWrite);
  await restrictedDialog.getByRole('button',{name:'Save location'}).click();
  await expect(restrictedDialog.getByText('Allow location for Loadgistic in your browser, then try again.')).toBeVisible();
  expect(writes).toEqual([]);page.off('request',captureWrite);
  expect(checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km,revision').eq('vehicle_id',vehicles[0]).single())).toEqual(legacyBefore);
  expect(checked(await db.from('vehicle_driver_locations').select('*').eq('vehicle_id',vehicles[0]))).toEqual(locationsBefore);
  await page.screenshot({path:`${screenshots}/driver-location-permission-denied-phone.png`});
  await context.grantPermissions(['geolocation'],{origin:'http://127.0.0.1:3100'});
  const phoneSource=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/fleet/devices'&&response.request().method()==='POST');
  const phoneReport=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/capacity/location'&&response.request().method()==='POST');
  await restrictedDialog.getByRole('button',{name:'Save location'}).click();expect((await phoneSource).status()).toBe(200);expect((await phoneReport).status()).toBe(200);await expect(restrictedDialog).toHaveCount(0);
  selected=checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km').eq('vehicle_id',vehicles[0]).single());expect(selected.source).toBe('MOBILE');
  await publishProviderCapacity(owner,{vehicleId:vehicles[0],status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'OPEN',locationSource:'PRESERVE_DRIVER',currentRoutePlaces:places.map((place:{id:string;name:string})=>({placeRef:place.id,label:place.name}))});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Duty status',exact:true}).click();
  const offDuty=page.getByRole('dialog',{name:'Duty status',exact:true}).getByRole('button',{name:'Go Off Duty',exact:true});
  await expect(offDuty).toBeVisible();
  await Promise.all([page.waitForURL(url=>url.pathname==='/app/home'&&url.searchParams.has('success'),{waitUntil:'domcontentloaded'}),offDuty.click()]);
  await page.getByRole('button',{name:'Location',exact:true}).click();
  const refresh=page.getByRole('dialog',{name:'Approximate location'});
  const refreshedRead=readLocation();await refresh.getByRole('button',{name:'Edit',exact:true}).click();expect((await refreshedRead).status()).toBe(200);
  const refreshed=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/capacity/location'&&response.request().method()==='POST');
  await refresh.getByRole('button',{name:'Save location'}).click();
  expect((await refreshed).ok()).toBe(true);
  await expect(refresh).toHaveCount(0);
  await page.getByRole('button',{name:'Duty status',exact:true}).click();
  await expect(page.getByRole('button',{name:'Go On Duty',exact:true})).toBeEnabled();
  await Promise.all([page.waitForURL(url=>url.pathname==='/app/home'&&url.searchParams.get('success')==='Vehicle is On Duty.',{waitUntil:'domcontentloaded',timeout:30_000}),page.getByRole('button',{name:'Go On Duty',exact:true}).click()]);
  expect(new URL(page.url()).searchParams.get('success')).toBe('Vehicle is On Duty.');
  await expect(page.locator('.capacity-setting-truck-marker')).toHaveAccessibleName(/Available space: [0-9]+%/,{timeout:15_000});
  const capacity=checked(await db.from('capacities').select('location_source,location_updated_at,availability_geometry,current_route_points_json').eq('vehicle_id',vehicles[0]).order('updated_at',{ascending:false}).limit(1).single());expect(capacity.location_source).toBe('DEVICE_OBSCURED');expect(Number.isFinite(Date.parse(capacity.location_updated_at))).toBe(true);
  expect(capacity.availability_geometry).toBe('ROUTE');expect(capacity.current_route_points_json.map((point:{place_ref:string})=>point.place_ref)).toEqual(places.map(place=>place.id));
  const manualAfter=await page.request.get(`/api/public/capacity?locationSource=MANUAL&viewport=-106,39,-104,41`);expect(manualAfter.status()).toBe(400);
  expect(await manualAfter.json()).toEqual({error:'Check your search and vehicle filters.'});
  const phoneAfter=await page.request.get('/api/public/capacity?locationSource=MOBILE&viewport=38,8,40,10');expect(phoneAfter.status()).toBe(200);
  expect((await phoneAfter.json()).items.some((item:{vehicle_id:string})=>item.vehicle_id===vehicles[0])).toBe(false);
  await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByTestId('restricted-driver-map')).toContainText('Driver’s phone');expect(errors).toEqual([]);
 }finally{
  await logout?.();await context.close();await ownerContext?.close();
  if(vehicles.length){checked(await db.from('capacities').delete().in('vehicle_id',vehicles));checked(await db.from('telematics_location_sources').delete().in('vehicle_id',vehicles));checked(await db.from('driver_vehicle_assignments').delete().in('vehicle_id',vehicles));}
  if(driver){checked(await db.from('drivers').delete().eq('user_id',driver.id));checked(await db.from('organization_members').delete().eq('user_id',driver.id).eq('organization_id',owner.organization_id));checked(await db.from('audit_logs').delete().eq('actor_user_id',driver.id));checked(await db.auth.admin.deleteUser(driver.id));}
  checked(await auditDeleteVehicles(db,'organization_id',owner.organization_id));checked(await db.from('company_pages').delete().eq('organization_id',owner.organization_id));checked(await db.from('organization_members').delete().eq('user_id',owner.id).eq('organization_id',owner.organization_id));checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await db.from('audit_logs').delete().eq('organization_id',owner.organization_id));checked(await db.from('organizations').delete().eq('id',owner.organization_id));checked(await db.auth.admin.deleteUser(owner.id));
 }
});
