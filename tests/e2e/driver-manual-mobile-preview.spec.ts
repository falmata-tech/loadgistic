import {mkdirSync,writeFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {auditDeleteVehicles,auditFleetDriver,auditFleetProvider,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {localSupportLogin} from './provider-support-helper';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';

test.use({channel:'chrome',trace:'off',screenshot:'off',video:'off',actionTimeout:20_000,navigationTimeout:30_000});

test('Expo hides a retired selection and saves Phone only after explicit driver permission',async({browser},info)=>{
 test.skip(info.project.name!=='desktop-chromium','One phone-size Chromium context exercises the Expo preview.');
 test.setTimeout(240_000);
 const db=localAuditService(),owner=await auditFleetProvider(db,'driver-manual-expo');
 const vehicles:string[]=[];
 let driver:Awaited<ReturnType<typeof auditFleetDriver>>|null=null;
 let ownerContext:Awaited<ReturnType<typeof browser.newContext>>|null=null;
 const evidence=info.outputPath('driver-location-evidence');mkdirSync(evidence,{recursive:true});
 const context=await browser.newContext({baseURL:'http://localhost:8084',viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['geolocation'],geolocation:{latitude:9.03,longitude:38.76},extraHTTPHeaders:{'x-forwarded-for':'127.0.0.246'}});
 const page=await context.newPage(),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 const traffic:{method:string;path:string;status?:number;elapsedMs?:number}[]=[],started=new WeakMap<object,number>();
 page.on('request',request=>{const path=new URL(request.url()).pathname;if(path.startsWith('/api/mobile/')){started.set(request,Date.now());traffic.push({method:request.method(),path});}});
 page.on('response',response=>{const request=response.request(),path=new URL(response.url()).pathname;if(path.startsWith('/api/mobile/'))traffic.push({method:request.method(),path,status:response.status(),elapsedMs:Date.now()-(started.get(request)||Date.now())});});
 try{
  const vehicle=checked(await db.rpc('create_provider_vehicle',{actor_user_id:owner.id,command:{make:'Isuzu',model:'Expo preview',plate:`EXP-${owner.suffix}`,cargo_configuration:'Mini Box Truck',use_basis:'OWNED'}}));
  vehicles.push(vehicle.id);
  driver=await auditFleetDriver(db,owner,vehicle.id);
  checked(await db.from('telematics_location_sources').insert({vehicle_id:vehicle.id,source:'MANUAL',manual_latitude:40.015,manual_longitude:-105.27,selected_by:driver.id,precision_km:5}));
  const identity=checked(await db.auth.admin.getUserById(driver.id)).user;
  await page.goto('/account');await page.getByLabel('Email',{exact:true}).fill(identity.email);
  const since=Date.now();await page.getByRole('button',{name:'Send code',exact:true}).click();
  await expect(page.getByLabel('Sign-in code',{exact:true})).toBeVisible({timeout:30_000});
  await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(identity.email,since,'Your Loadgistic sign-in code'));
  const verified=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/verify'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Sign in',exact:true}).last().click();expect((await verified).status()).toBe(200);
  await expect(page).toHaveURL('http://localhost:8084/account?tab=capacity');
  await expect(page.getByRole('tab',{name:'Home',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByTestId('provider-home-capacity').filter({visible:true})).toBeVisible();
  await expect(page.getByTestId('driver-home-map')).toBeVisible({timeout:30_000});
  const vehicleNumber=checked(await db.from('vehicles').select('platform_number').eq('id',vehicle.id).single()).platform_number;
  expect(vehicleNumber).toMatch(/^LG-VEH-[A-Z0-9]+(?:-[A-Z0-9]+)*$/);
  await expect(page.getByText(vehicleNumber,{exact:true}).filter({visible:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Location',exact:true}).click();
  await expect(page.getByText('Choose GPS or Phone',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Use phone location',exact:true})).toHaveCount(0);

  const selectionRead=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/mobile/capacity/manual-location'&&url.searchParams.get('vehicleId')===vehicle.id&&response.request().method()==='GET';});
  await page.getByRole('button',{name:'Edit location source',exact:true}).click();
  const selectionResponse=await selectionRead;expect(selectionResponse.status()).toBe(200);const selectionProjection=await selectionResponse.json();
  expect(selectionProjection).toMatchObject({source:null,precisionKm:5,canSetPhoneLocation:true,canChangeLocationSource:true});
  for(const key of ['manualPoint','canSetManualLocation'])expect(Object.hasOwn(selectionProjection,key)).toBe(false);
  await expect(page.getByText('Capacity map location')).toBeVisible();
  await expect(page.getByText(vehicleNumber,{exact:true}).filter({visible:true})).toHaveCount(1);
  await expect(page.getByRole('radio',{name:'Manual capacity location'})).toHaveCount(0);
  await expect(page.getByRole('radio',{name:'Driver’s phone'})).toHaveAttribute('aria-checked','false');
  await expect(page.getByRole('button',{name:'Use phone location'})).toBeDisabled();
  const sourceSummary=page.getByText('Capacity map location',{exact:true}).locator('..');
  await expect(sourceSummary.getByText('Choose GPS or Phone',{exact:true})).toBeVisible();
  await expect(page.getByText('Manually entered',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('radio',{name:'5 km',exact:true})).toHaveAttribute('aria-checked','true');
  await page.getByRole('radio',{name:'10 km',exact:true}).click();
  await expect(page.getByRole('radio',{name:'10 km',exact:true})).toHaveAttribute('aria-checked','true');
  await expect(page.getByRole('radio',{name:'5 km',exact:true})).toHaveAttribute('aria-checked','false');
  await expect(page.getByRole('button',{name:'Use phone location'})).toBeDisabled();
  await page.screenshot({path:`${evidence}/expo-driver-legacy-read-only-phone.png`});
  const selected=checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km,revision').eq('vehicle_id',vehicle.id).single());
  expect(selected).toMatchObject({source:'MANUAL',manual_latitude:40.015,manual_longitude:-105.27,selected_by:driver.id,precision_km:5});
  // Closing the saved legacy record must not grant phone consent or write a fix.
  await page.getByRole('button',{name:'Close',exact:true}).click();
  expect(checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km,revision').eq('vehicle_id',vehicle.id).single())).toEqual(selected);
  expect(checked(await db.from('vehicle_driver_locations').select('vehicle_id').eq('vehicle_id',vehicle.id))).toEqual([]);
  const places=await Promise.all(['addis ababa','adama'].map(async name=>checked(await db.from('place_catalog').select('id,name').eq('normalized_name',name).order('population',{ascending:false}).limit(1).single())));
  ownerContext=await browser.newContext({baseURL:'http://127.0.0.1:3100',viewport:{width:1280,height:900},extraHTTPHeaders:{'x-forwarded-for':'127.0.0.247'}});
  const ownerPage=await ownerContext.newPage();await localSupportLogin(ownerPage,owner.id);
  await ownerPage.goto(`/app/fleet/${vehicle.id}?view=details`,{waitUntil:'commit'});
  await ownerPage.setViewportSize({width:390,height:844});
  const publishButton=ownerPage.getByRole('button',{name:'Go live',exact:true});
  // Check the reachable end of the page, below the fixed phone navigation.
  await expect(publishButton).toBeVisible({timeout:30_000});
  await ownerPage.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await expect.poll(async()=>{
   const action=await publishButton.boundingBox(),nav=await ownerPage.locator('.public-mobile-nav').boundingBox();
   return action&&nav?action.y+action.height-nav.y:Number.POSITIVE_INFINITY;
  },{message:'Go live stays above the phone navigation after scrolling'}).toBeLessThanOrEqual(0);
  await ownerPage.screenshot({path:`${evidence}/owner-go-live-visible-phone.png`});
  const publicationSaved=ownerPage.waitForResponse(response=>new URL(response.url()).pathname===`/api/fleet/vehicles/${vehicle.id}/publication`&&response.request().method()==='POST');
  const publishedPage=ownerPage.waitForResponse(response=>new URL(response.url()).pathname===`/app/fleet/${vehicle.id}`&&response.request().isNavigationRequest()&&response.request().method()==='GET');
  await publishButton.click();expect((await publicationSaved).status()).toBe(303);
  const destination=await publishedPage;expect(destination.status()).toBe(200);await destination.finished();
  await expect(ownerPage.getByRole('button',{name:'Move to draft',exact:true})).toBeVisible();
  expect(checked(await db.from('vehicles').select('publication_status').eq('id',vehicle.id).single()).publication_status).toBe('LIVE');
  checked(await db.from('company_pages').update({published:true}).eq('organization_id',owner.organization_id));
  await page.getByRole('button',{name:'Location',exact:true}).click();
  await page.getByRole('button',{name:'Edit location source',exact:true}).click();
  await page.getByRole('radio',{name:'Driver’s phone'}).click();
  await expect(page.getByRole('radio',{name:'Driver’s phone'})).toHaveAttribute('aria-checked','true');
  await expect(page.getByRole('radio',{name:'5 km',exact:true})).toHaveAttribute('aria-checked','true');
  await context.grantPermissions([],{origin:'http://localhost:8084'});
  expect(await page.evaluate(async()=>(await navigator.permissions.query({name:'geolocation'})).state)).toBe('denied');
  const writes:string[]=[];
  const captureWrite=(request:import('playwright-core').Request)=>{const path=new URL(request.url()).pathname;if(request.method()==='POST'&&['/api/mobile/fleet/devices','/api/mobile/capacity'].includes(path))writes.push(path);};
  page.on('request',captureWrite);
  await page.getByRole('button',{name:'Use phone location'}).click();
  await expect(page.getByText('Allow location for Loadgistic in your phone settings, then try again.')).toBeVisible();
  expect(writes).toEqual([]);page.off('request',captureWrite);
  expect(checked(await db.from('telematics_location_sources').select('source,manual_latitude,manual_longitude,selected_by,precision_km,revision').eq('vehicle_id',vehicle.id).single())).toEqual(selected);
  expect(checked(await db.from('vehicle_driver_locations').select('vehicle_id').eq('vehicle_id',vehicle.id))).toEqual([]);
  await page.screenshot({path:`${evidence}/expo-driver-permission-denied-phone.png`});
  await context.grantPermissions(['geolocation'],{origin:'http://localhost:8084'});
  const phoneSource=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/fleet/devices'&&response.request().method()==='POST',{timeout:45_000});
  const phoneReport=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/capacity'&&response.request().method()==='POST',{timeout:45_000});
  await page.getByRole('button',{name:'Use phone location'}).click();
  expect((await phoneSource).status()).toBe(200);expect((await phoneReport).status()).toBe(200);
  await expect(page.getByText('Capacity map location')).toHaveCount(0);
  const after=checked(await db.from('telematics_location_sources').select('source,selected_by').eq('vehicle_id',vehicle.id).single());
  expect(after).toMatchObject({source:'MOBILE',selected_by:driver.id});
  await publishProviderCapacity(owner,{vehicleId:vehicle.id,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'OPEN',locationSource:'PRESERVE_DRIVER',currentRoutePlaces:places.map((place:{id:string;name:string})=>({placeRef:place.id,label:place.name}))});
  const capacity=checked(await db.from('capacities').select('location_source,location_updated_at,availability_geometry,current_route_points_json').eq('vehicle_id',vehicle.id).order('updated_at',{ascending:false}).limit(1).single());
  expect(capacity.location_source).toBe('DEVICE_OBSCURED');expect(Number.isFinite(Date.parse(capacity.location_updated_at))).toBe(true);
  expect(capacity.availability_geometry).toBe('ROUTE');expect(capacity.current_route_points_json.map((point:{place_ref:string})=>point.place_ref)).toEqual(places.map(place=>place.id));
  const restoredPhone=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/capacity'&&response.request().method()==='GET'&&response.status()===200,{timeout:60_000});
  await page.reload({waitUntil:'domcontentloaded'});
  await restoredPhone;
  await expect(page.getByTestId('driver-home-map')).toBeVisible({timeout:30_000});
  await page.getByRole('button',{name:'Location',exact:true}).click();
  await expect(page.getByText(/Driver’s phone/)).toBeVisible({timeout:30_000});
  await page.screenshot({path:`${evidence}/expo-driver-phone-restored-phone.png`});
  await page.getByRole('button',{name:'Close',exact:true}).click();
  const change=page.getByRole('button',{name:/^(Current capacity|Duty status)$/}).first();
  // The compact toolbar shows a short caption. Its accessible name identifies the action.
  const canPublish=await change.getAttribute('aria-label')==='Current capacity';
  await change.click();
  await expect(page.getByRole('button',{name:'Save current capacity',exact:true})).toHaveCount(0);
  const edit=page.getByRole('button',{name:/^(Edit current capacity|Update duty status)$/,exact:true});
  await edit.click();
  const dutyAction=page.getByRole('button',{name:'Go Off Duty',exact:true});
  if(!canPublish){
   const dutySaved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/capacity'&&response.request().method()==='POST',{timeout:45_000});
   await dutyAction.click();expect((await dutySaved).status()).toBe(200);
  }else{
   await page.getByRole('radio',{name:'Off Duty',exact:true}).click();
   const dutySaved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/capacity'&&response.request().method()==='POST',{timeout:45_000});
   await page.getByRole('button',{name:'Save current capacity',exact:true}).click();expect((await dutySaved).status()).toBe(200);
  }
  await expect(page.getByText('Off Duty',{exact:true})).toBeVisible();
  expect(checked(await db.from('capacities').select('market_status').eq('vehicle_id',vehicle.id).order('updated_at',{ascending:false}).limit(1).single()).market_status).toBe('OFF_DUTY');
  const reread=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/capacity'&&response.request().method()==='GET'&&response.status()===200,{timeout:60_000});
  await page.reload({waitUntil:'domcontentloaded'});
  await reread;
  await expect(page.getByText('Off Duty',{exact:true})).toBeVisible({timeout:30_000});
  expect(errors).toEqual([]);
 }finally{
  writeFileSync(`${evidence}/expo-driver-api-timing.json`,JSON.stringify(traffic,null,2),{mode:0o600});
  await context.close();await ownerContext?.close();
  if(vehicles.length){checked(await db.from('capacities').delete().in('vehicle_id',vehicles));checked(await db.from('telematics_location_sources').delete().in('vehicle_id',vehicles));checked(await db.from('driver_vehicle_assignments').delete().in('vehicle_id',vehicles));}
  if(driver){checked(await db.from('drivers').delete().eq('user_id',driver.id));checked(await db.from('organization_members').delete().eq('user_id',driver.id).eq('organization_id',owner.organization_id));checked(await db.from('audit_logs').delete().eq('actor_user_id',driver.id));checked(await db.auth.admin.deleteUser(driver.id));}
  checked(await auditDeleteVehicles(db,'organization_id',owner.organization_id));checked(await db.from('company_pages').delete().eq('organization_id',owner.organization_id));checked(await db.from('organization_members').delete().eq('user_id',owner.id).eq('organization_id',owner.organization_id));checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await db.from('audit_logs').delete().eq('organization_id',owner.organization_id));checked(await db.from('organizations').delete().eq('id',owner.organization_id));checked(await db.auth.admin.deleteUser(owner.id));
 }
});
