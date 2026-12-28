import {openNativeManageVehicles} from './provider-home-tabs-helper';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {test,expect as baseExpect} from './browser-test';
import {createAuditUser,auditDeleteVehicles,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';

test.use({trace:'off',screenshot:'off',video:'off',actionTimeout:20_000,navigationTimeout:30_000});
const expect=baseExpect.configure({timeout:30_000}),preview='http://localhost:8084';
test('Expo owner changes the current truck A to B and keeps the persisted editor and map Home without signing in again',async({browser},info)=>{
 test.setTimeout(240_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),email=`native-assignment-${nonce}@loadgistic.local`,ownerName='Synthetic assignment owner';
 let ownerId='',providerId='',stage='SETUP',cleanupStage='NOT_STARTED',complete=false,cleaned=false,failed=false,refreshes=0,holdReload=false,reloadObserved=false;
 const fleetRequests:string[]=[];
 const truckIds:string[]=[],evidence=()=>{writeFileSync(info.outputPath('provider-native-assignment-checks.json'),JSON.stringify({stage,cleanupStage,complete,cleaned,failed,refreshes,reloadObserved,fleetRequests},null,2),{mode:0o600});writeFileSync(info.outputPath('provider-native-assignment-owned.json'),JSON.stringify({ownerId,providerId,truckIds},null,2),{mode:0o600});};
 const checkpoint=(next:string)=>{stage=next;evidence();};
 const context=await browser.newContext({baseURL:preview,viewport:{width:390,height:844},isMobile:true,hasTouch:true,extraHTTPHeaders:{'x-forwarded-for':`127.0.0.${Number.parseInt(nonce.slice(0,2),16)%250+2}`}});
 context.setDefaultTimeout(20_000);context.setDefaultNavigationTimeout(30_000);const page=await context.newPage();
 let releaseReload:()=>void=()=>{};const delayedReload=new Promise<void>(resolve=>{releaseReload=resolve;});
 let holdCapacity=false,releaseCapacity:()=>void=()=>{};
 const delayedCapacity=new Promise<void>(resolve=>{releaseCapacity=resolve;});
 page.on('request',request=>{if(new URL(request.url()).pathname==='/api/mobile/auth/refresh')refreshes++;});
 const recordFleetRequest=(address:string,result:string)=>{
  const url=new URL(address);
  if(url.pathname==='/api/mobile/fleet')fleetRequests.push([stage,url.searchParams.get('view'),url.searchParams.get('truckPage'),result].filter(Boolean).join(' · '));
 };
 page.on('request',request=>recordFleetRequest(request.url(),request.method()));
 page.on('requestfailed',request=>recordFleetRequest(request.url(),request.failure()?.errorText||'request failed'));
 page.on('response',response=>recordFleetRequest(response.url(),String(response.status())));
 await page.route('**/api/mobile/fleet*',async route=>{if(holdReload&&route.request().method()==='GET'&&new URL(route.request().url()).pathname==='/api/mobile/fleet'){reloadObserved=true;await delayedReload;}await route.continue();});
 await page.route('**/api/mobile/capacity',async route=>{if(holdCapacity)await delayedCapacity;await route.continue();});
 try{
  ownerId=checked(await createAuditUser(service,{email,email_confirm:true,app_metadata:{fixture_source:'loadgistic'}})).user.id;evidence();
  checked(await service.from('profiles').update({active:true,role:'DRIVER',drives_truck:true,full_name:ownerName,first_name:'Synthetic',last_name:'Private assignment family'}).eq('id',ownerId));
  providerId=checked(await service.from('provider_profiles').insert({user_id:ownerId,business_name:'Synthetic assignment provider',handle:`native-assignment-${nonce}`,transporter_account_type:'OWNER_OPERATOR'}).select('id').single()).id;evidence();
  checked(await service.from('company_pages').insert({provider_profile_id:providerId,published:false}));checked(await service.rpc('accept_content_policy',{actor_user_id:ownerId,policy_version:'2026-10-09'}));
  for(const model of ['Assignment A','Assignment B']){truckIds.push(checked(await service.rpc('create_provider_vehicle',{actor_user_id:ownerId,command:{make:'Isuzu',model,plate:`${nonce}-${model.at(-1)}`,cargo_configuration:'Mini Box Truck',use_basis:'OWNED'}})).id);evidence();}
  for(let index=1;index<=11;index++){
   const suffix=String(index).padStart(2,'0');
   truckIds.push(checked(await service.rpc('create_provider_vehicle',{actor_user_id:ownerId,command:{make:'Isuzu',model:`Pagination ${suffix}`,plate:`${nonce}-${suffix}`,cargo_configuration:'Mini Box Truck',use_basis:'OWNED'}})).id);evidence();
  }
  checked(await service.rpc('update_fleet_driver_access',{actor_user_id:ownerId,command:{driver_user_id:ownerId,vehicle_id:truckIds[0],can_manage_capacity:true,can_manage_tracking:true}}));
  checkpoint('NORMAL_OTP');await page.goto('/account');await page.getByLabel('Email',{exact:true}).fill(email);const since=Date.now();
  const codeRequested=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/request'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Send code',exact:true}).click();
  const codeResponse=await codeRequested;
  expect(codeResponse.status(),(await codeResponse.json().catch(()=>null))?.error?.code||codeResponse.headers()['content-type']).toBe(200);
  await expect(page.getByLabel('Sign-in code',{exact:true})).toBeVisible();await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic signup code','Your Loadgistic sign-in code']));
  const verified=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/verify'&&response.request().method()==='POST');await page.getByRole('button',{name:'Sign in',exact:true}).last().click();expect((await (await verified).json()).user.currentDrivenVehicleId).toBe(truckIds[0]);await expect(page).toHaveURL(preview+'/account?tab=capacity');await expect(page.getByTestId('provider-home-capacity').filter({visible:true})).toBeVisible();await expect(page.getByRole('button',{name:/^(Current capacity|Duty status)$/}).filter({visible:true})).toBeVisible();
  checkpoint('PAGED_ROSTER');
  const fleetRead=(view:string,params:Record<string,string>={})=>page.waitForResponse(response=>{
   const url=new URL(response.url());
   return url.pathname==='/api/mobile/fleet'&&response.request().method()==='GET'&&url.searchParams.get('view')===view&&Object.entries(params).every(([key,value])=>url.searchParams.get(key)===value);
  },{timeout:45000});
  const requireFleetOk=async(response:Awaited<ReturnType<typeof fleetRead>>)=>{
   const body=await response.json().catch(()=>null);
   expect(response.status(),`${new URL(response.url()).search} · ${body?.error?.code||response.headers()['content-type']||''}`).toBe(200);
   return body;
  };
  const fleetLoaded=fleetRead('vehicles',{truckPage:'1'});await openNativeManageVehicles(page);
  const firstPage=await requireFleetOk(await fleetLoaded);expect(firstPage).toMatchObject({activeTotal:13,vehiclePage:1,vehiclePageCount:2});
  await expect(page).toHaveURL(preview+'/account?tab=vehicles');
  await expect(page.getByRole('button',{name:/^Manage vehicle:/})).toHaveCount(12);
  checkpoint('PAGED_ROSTER_NEXT');
  const nextPage=fleetRead('vehicles',{truckPage:'2'});await page.getByRole('button',{name:'Next page',exact:true}).click();
  const secondPage=await requireFleetOk(await nextPage);expect(secondPage).toMatchObject({activeTotal:13,vehiclePage:2,vehiclePageCount:2,vehicles:[expect.any(Object)]});
  const lastVehicle=page.getByRole('button',{name:/^Manage vehicle:/});await expect(lastVehicle).toHaveCount(1);
  await page.screenshot({path:info.outputPath('native-fleet-vehicle-page-2.png')});
  const vehicleDetails=fleetRead('vehicle',{id:secondPage.vehicles[0].id});await lastVehicle.click();expect((await requireFleetOk(await vehicleDetails)).vehicles.map((vehicle:{id:string})=>vehicle.id)).toEqual([secondPage.vehicles[0].id]);
  await expect(page.getByRole('tab',{name:'Details',exact:true})).toBeVisible();
  const returnToPage=fleetRead('vehicles',{truckPage:'2'});await page.getByRole('button',{name:'Back to vehicles',exact:true}).click();await requireFleetOk(await returnToPage);
  const fleetMap=fleetRead('map');await page.getByRole('tab',{name:'Map',exact:true}).click();await requireFleetOk(await fleetMap);
  await expect(page.getByText('No reported vehicle locations.',{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('native-fleet-map.png')});
  const listAgain=fleetRead('vehicles',{truckPage:'2'});await page.getByRole('button',{name:'List',exact:true}).click();await requireFleetOk(await listAgain);
  checkpoint('ASSIGN_B');
  const rosterSearch=page.getByRole('textbox',{name:'Search vehicles',exact:true});
  await page.getByRole('button',{name:'Filters',exact:true}).click();
  await rosterSearch.fill('isuzu assignment b');await page.getByRole('radio',{name:'Draft',exact:true}).click();
  await expect(page.getByRole('button',{name:/^Manage vehicle: Isuzu Assignment B/})).toBeVisible();
  await expect(page.getByRole('button',{name:/^Manage vehicle: Isuzu Assignment A/})).toHaveCount(0);
  await page.getByRole('switch',{name:'Reported space only',exact:true}).click();
  await expect(page.getByText('No vehicles match your filters.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Clear filters',exact:true}).click();await expect(rosterSearch).toHaveValue('');
  await page.getByRole('tab',{name:'Drivers',exact:true}).click();const manageOwner=page.getByRole('button',{name:`Manage driver: ${ownerName}`,exact:true});await manageOwner.click();await expect(page.getByRole('button',{name:'Save assignment and access',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Edit assignment and access',exact:true}).click();
  const vehicleLabel=(id:string)=>{
   const vehicle=firstPage.vehicles.find((row:{id:string})=>row.id===id);
   return [`${vehicle.make} ${vehicle.model}`,vehicle.platformNumber,vehicle.plate].filter(Boolean).join(' · ');
  };
  const labelA=vehicleLabel(truckIds[0]),labelB=vehicleLabel(truckIds[1]);
  await page.getByRole('button',{name:labelA,exact:true}).click();
  const choiceSearch=page.getByRole('textbox',{name:'Search vehicles',exact:true});await choiceSearch.fill('Assignment B');
  const matchingChoices=fleetRead('choices',{vehicleQuery:'Assignment B',truckPage:'1'});await page.getByRole('button',{name:'Search',exact:true}).click();
  expect((await requireFleetOk(await matchingChoices)).choices).toEqual([{
   id:truckIds[1],make:'Isuzu',model:'Assignment B',platformNumber:firstPage.vehicles.find((row:{id:string})=>row.id===truckIds[1]).platformNumber,plate:`${nonce}-B`,
  }]);
  await page.getByRole('button',{name:labelB,exact:true}).click();
  const selectedBButton=page.getByRole('button',{name:labelB,exact:true});await expect(selectedBButton).toBeVisible();const selectedB=await selectedBButton.elementHandle();expect(selectedB).not.toBeNull();holdReload=true;
  const saved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/fleet'&&response.request().method()==='POST');await page.getByRole('button',{name:'Save assignment and access',exact:true}).click();const savedResponse=await saved;expect(savedResponse.status()).toBe(200);expect(savedResponse.request().postDataJSON()).toMatchObject({action:'ASSIGN_DRIVER',driverId:ownerId,vehicleId:truckIds[1]});await expect.poll(()=>reloadObserved).toBe(true);
  // The pending read still retains the prior response. It must not remount the
  // editor back to A while the successfully saved B read is on its way.
  // Busy buttons render a spinner instead of their text. The original B node
  // must remain mounted and disabled, rather than waiting for its name to return.
  expect(await selectedB!.evaluate(element=>element.isConnected)).toBe(true);expect(await selectedB!.isDisabled()).toBe(true);await expect(page.getByRole('button',{name:'Edit assignment and access',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:labelA,exact:true})).toHaveCount(0);
  expect(checked(await service.from('driver_vehicle_assignments').select('vehicle_id').eq('driver_user_id',ownerId).eq('active',true))).toEqual([{vehicle_id:truckIds[1]}]);
  const confirmedReload=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/fleet'&&response.request().method()==='GET');releaseReload();holdReload=false;expect((await confirmedReload).status()).toBe(200);await expect(page.getByRole('button',{name:'Edit assignment and access',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Save assignment and access',exact:true})).toHaveCount(0);await expect(page.getByText(labelB,{exact:true})).toBeVisible();await page.getByRole('button',{name:'Edit assignment and access',exact:true}).click();await expect(page.getByRole('button',{name:labelB,exact:true})).toBeVisible();await page.getByRole('button',{name:'Cancel',exact:true}).click();
  expect(checked(await service.from('driver_vehicle_assignments').select('vehicle_id').eq('driver_user_id',ownerId).eq('active',true))).toEqual([{vehicle_id:truckIds[1]}]);
  checkpoint('RETURN_HOME');await page.screenshot({path:info.outputPath('native-assignment-return-home.png')});holdCapacity=true;
  const capacityRead=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/capacity'&&response.request().method()==='GET');
  await page.getByRole('tab',{name:'Home',exact:true}).click();await expect(page).toHaveURL(preview+'/account?tab=capacity');await expect(page.getByTestId('driver-home-map').filter({visible:true})).toHaveCount(1);
  const capacityAction=page.getByRole('button',{name:/^(Current capacity|Duty status)$/}).filter({visible:true});await expect(capacityAction).toBeDisabled();await expect(page.getByRole('dialog')).toHaveCount(0);
  holdCapacity=false;releaseCapacity();const refreshed=await capacityRead;expect(refreshed.ok()).toBe(true);
  const current=(await refreshed.json()).vehicles.filter((vehicle:{driverId:string})=>vehicle.driverId===ownerId);
  expect(current.map((vehicle:{id:string})=>vehicle.id)).toEqual([truckIds[1]]);
  await expect(capacityAction).toBeEnabled();await capacityAction.click();
  const capacity=page.getByRole('dialog');await capacity.getByRole('button',{name:/^(Set capacity|Edit current capacity|Update duty status)$/}).click();
  await expect(capacity).toContainText('Isuzu Assignment B');await expect(capacity).not.toContainText('Isuzu Assignment A');expect(refreshes).toBe(0);
  await page.screenshot({path:info.outputPath('native-assignment-B-home.png')});complete=true;checkpoint('COMPLETE');
 }catch(error){failed=true;if(stage.startsWith('PAGED_ROSTER'))await page.screenshot({path:info.outputPath('native-fleet-failure.png'),timeout:4000}).catch(()=>undefined);throw error;}finally{
  releaseReload();holdReload=false;releaseCapacity();holdCapacity=false;
  try{
   cleanupStage='VERIFY_OWNED_SYNTHETIC_SCOPE';evidence();if(ownerId){const identity=checked(await service.auth.admin.getUserById(ownerId)).user;expect(identity.email).toBe(email);expect(identity.app_metadata.fixture_source).toBe('loadgistic');
    expect(checked(await service.from('provider_shipments').select('id').eq('assigned_driver_user_id',ownerId))).toHaveLength(0);expect(checked(await service.from('support_conversations').select('id').eq('customer_user_id',ownerId))).toHaveLength(0);
    if(providerId){expect(checked(await service.from('provider_profiles').select('user_id').eq('id',providerId).single()).user_id).toBe(ownerId);expect(checked(await service.from('drivers').select('id').eq('provider_profile_id',providerId))).toHaveLength(0);expect(checked(await service.from('provider_shipments').select('id').eq('provider_profile_id',providerId))).toHaveLength(0);
     const rows=checked(await service.from('vehicles').select('id').eq('provider_profile_id',providerId)) as Array<{id:string}>;expect(rows.every(row=>truckIds.includes(row.id))).toBe(true);expect(checked(await service.from('verification_requests').select('id').eq('submitted_by',ownerId))).toHaveLength(0);
     cleanupStage='DELETE_OWNED_FLEET';if(truckIds.length)checked(await service.from('driver_vehicle_assignments').delete().in('vehicle_id',truckIds).eq('driver_user_id',ownerId));checked(await service.from('capacities').delete().eq('provider_profile_id',providerId));checked(await auditDeleteVehicles(service,'provider_profile_id',providerId));}
    cleanupStage='DELETE_OWNED_IDENTITY';checked(await service.from('provider_signup_intents').delete().eq('auth_user_id',ownerId));checked(await service.from('audit_logs').delete().eq('actor_user_id',ownerId));checked(await service.auth.admin.deleteUser(ownerId));expect(checked(await service.from('profiles').select('id').eq('id',ownerId))).toHaveLength(0);
   }cleaned=true;cleanupStage='COMPLETE';
  }catch(error){cleanupStage='CLEANUP_NOT_CONFIRMED';if(!failed)throw error;}finally{evidence();await context.close();}
 }
});
