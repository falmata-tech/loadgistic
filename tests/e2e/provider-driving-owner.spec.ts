import {localSupportLogin} from './provider-support-helper';
import {expoFixtureLogin} from './expo-fixture-login';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {test,expect as baseExpect} from './browser-test';
import {auditFleetProvider,auditDeleteVehicles,checked,localAuditService} from './audit-helpers';
import {localFleetPublication} from './provider-publication-helper';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';

test.use({trace:'off',screenshot:'off',video:'off',actionTimeout:20_000,navigationTimeout:30_000});
const expect=baseExpect.configure({timeout:30_000}),preview='http://localhost:8084';

test('a driving owner keeps driver details private on the native transporter profile',async({browser},info)=>{
 test.setTimeout(120_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),name=`Synthetic driving fleet ${nonce}`,plate=`DRIVING-${nonce}`;
 let apiStatus:number|null=null,apiCode='',publicChecks:Record<string,boolean|number|null>={};
 let owner:Awaited<ReturnType<typeof auditFleetProvider>>|null=null,publication:ReturnType<typeof localFleetPublication>|undefined;
 let truckId='',stage='SETUP',cleanupStage='NOT_STARTED',completed=false,cleaned=false,workflowFailed=false,cleanupFailed=false;
 const evidence=()=>{writeFileSync(info.outputPath('provider-driving-owner-checks.json'),JSON.stringify({stage,completed,cleaned,workflowFailed,cleanupFailed,cleanupStage,baselineDemoModified:false,savedRosterModified:false,apiStatus,apiCode,publicChecks},null,2),{mode:0o600});writeFileSync(info.outputPath('provider-driving-owner-owned.json'),JSON.stringify({ownerId:owner?.id||'',organizationId:owner?.organization_id||'',truckId},null,2),{mode:0o600});};
 const checkpoint=(value:string)=>{stage=value;evidence();};
 const context=await browser.newContext({baseURL:preview,viewport:{width:390,height:844},isMobile:true,hasTouch:true,extraHTTPHeaders:{'x-forwarded-for':'127.0.0.251'}});context.setDefaultTimeout(20_000);context.setDefaultNavigationTimeout(30_000);const page=await context.newPage();
 try{
  owner=await auditFleetProvider(service,'driving-owner');publication=localFleetPublication(service,owner);evidence();const city=checked(await service.from('place_catalog').select('id,name').eq('normalized_name','addis ababa').order('population',{ascending:false}).limit(1).single());
  checked(await service.from('profiles').update({first_name:'Aster',last_name:'PrivateFatherTest',full_name:'Aster PrivateFatherTest',phone:'+251900000067',public_callback_phone:'+251900000066',public_callback_phone_configured:true}).eq('id',owner.id));checked(await service.rpc('set_provider_driving_mode',{actor_user_id:owner.id,requested_drives_truck:true}));
  checked(await service.from('organizations').update({name,city:city.name,city_place_ref:city.id,public_visibility:'PUBLIC'}).eq('id',owner.organization_id));checked(await service.from('company_pages').update({published:true,directory_listed:true,base_region_code:'ADDIS_ABABA',contact_phone:'+251900000066',show_contact_phone:true}).eq('organization_id',owner.organization_id));
  checkpoint('FIRST_UNREVIEWED_LIVE');truckId=checked(await service.rpc('create_provider_vehicle',{actor_user_id:owner.id,command:{use_basis:'OWNED',make:'Isuzu',model:'Driving owner',plate,cargo_configuration:'Mini Box Truck'}})).id;evidence();checked(await service.rpc('set_provider_vehicle_publication',{actor_user_id:owner.id,target_vehicle_id:truckId,requested_state:'LIVE'}));
  checkpoint('EXPLICIT_OWNER_ASSIGNMENT');checked(await service.rpc('update_fleet_driver_access',{actor_user_id:owner.id,command:{driver_user_id:owner.id,vehicle_id:truckId,can_manage_capacity:true,can_manage_tracking:true}}));expect(checked(await service.from('drivers').select('id').eq('user_id',owner.id))).toHaveLength(0);expect(checked(await service.from('verification_requests').select('id').eq('submitted_by',owner.id))).toHaveLength(0);
  checkpoint('UNREVIEWED_VEHICLE_PRIVATE');
  const handle=checked(await service.from('organizations').select('handle').eq('id',owner.organization_id).single()).handle;
  const profilePath=`${info.project.use.baseURL}/api/mobile/public/providers/${encodeURIComponent(handle)}`;
  expect((await context.request.get(profilePath)).status()).toBe(404);
  const signOut=await localSupportLogin(page,owner.id);
  const beforeReview=await context.request.get(profilePath);
  expect(beforeReview.status()).toBe(200);
  expect(await beforeReview.json()).toMatchObject({fleet:{total:0},trucks:[]});
  checkpoint('VERIFY_EXACT_VEHICLE');
  await publication.confirmOwnership(truckId);
  checkpoint('MEMBER_NATIVE_PROFILE');
  const response=await context.request.get(profilePath);
  apiStatus=response.status();evidence();expect(apiStatus).toBe(200);
  const profile=await response.json(),publicVehicle=profile.trucks?.[0];
  apiCode=typeof profile.code==='string'&&/^[A-Z_]{3,100}$/.test(profile.code)?profile.code:'';
  const serializedProfile=JSON.stringify(profile);
  publicChecks={
   truckCount:Array.isArray(profile.trucks)?profile.trucks.length:null,
   driverDetailsHidden:publicVehicle?.driver===''&&publicVehicle?.driverKind===''&&publicVehicle?.phone==='',
   ownershipReviewed:publicVehicle?.authority?.ownership?.verified===true,
   summaryValid:Boolean(profile.authoritySummary),
   privateNameAbsent:!serializedProfile.includes('PrivateFatherTest'),
   privatePhoneAbsent:!serializedProfile.includes('+251900000067')
  };
  evidence();
  expect(profile.trucks).toHaveLength(1);
  expect(publicVehicle).toMatchObject({name:'Isuzu Driving owner',driver:'',driverKind:'',phone:'',portrait:'',driverBadges:[],capacity:null,authority:{ownership:{verified:true}}});
  expect(profile.authoritySummary).toMatchObject({total:1,ownershipVerified:1,operatingLicenceVerified:0,permissionVerified:0,notYetVerified:0});
  expect(serializedProfile).not.toContain('PrivateFatherTest');
  expect(serializedProfile).not.toContain('+251900000067');
  const destination=checked(await service.from('place_catalog').select('id').eq('normalized_name','adama').order('population',{ascending:false}).limit(1).single());
  await publishProviderCapacity(owner,{vehicleId:truckId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'OPEN',
    locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:10,
    currentRoutePlaces:[{placeRef:city.id},{placeRef:destination.id}]});
  await signOut();await context.clearCookies();
  expect((await context.request.get(profilePath)).status()).toBe(404);
  await expoFixtureLogin(page,owner.email);
  await page.goto(`/transporter?handle=${encodeURIComponent(handle)}`,{waitUntil:'domcontentloaded'});
  await expect(page.getByTestId('public-summary-card').getByRole('heading',{name,exact:true})).toBeVisible();
  const fleetMap=page.getByTestId('profile-fleet-map');
  await expect(fleetMap).toBeVisible();
  await expect(page.getByText('Available space',{exact:true})).toHaveCount(0);
  expect(publicVehicle.capacity).toBeNull();
  await page.screenshot({path:info.outputPath('native-public-owner-driver.png')});completed=true;checkpoint('COMPLETE');
 }catch(error){workflowFailed=true;evidence();throw error;
 }finally{
  try{
   cleanupStage='VERIFY_SYNTHETIC_SCOPE';
   if(owner){expect(checked(await service.auth.admin.getUserById(owner.id)).user.email).toBe(owner.email);expect(owner.email).toMatch(/^driving-owner-[a-f0-9]{8}@loadgistic\.local$/);expect(checked(await service.from('organization_members').select('user_id').eq('organization_id',owner.organization_id))).toEqual([{user_id:owner.id}]);
    cleanupStage='DELETE_OWNED_AUTHORITY';await publication?.cleanup();
    expect(checked(await service.from('verification_requests').select('id').eq('submitted_by',owner.id))).toHaveLength(0);expect(checked(await service.from('drivers').select('id').eq('organization_id',owner.organization_id))).toHaveLength(0);expect(checked(await service.from('provider_shipments').select('id').eq('provider_organization_id',owner.organization_id).limit(1))).toHaveLength(0);expect(checked(await service.from('shipments').select('id').eq('provider_organization_id',owner.organization_id).limit(1))).toHaveLength(0);expect(checked(await service.from('support_conversations').select('id').eq('customer_user_id',owner.id).limit(1))).toHaveLength(0);
    const trucks=checked(await service.from('vehicles').select('id,plate').eq('organization_id',owner.organization_id)) as Array<{id:string;plate:string}>;expect(trucks.length).toBeLessThanOrEqual(1);for(const truck of trucks){expect(truck.plate).toBe(plate);if(truckId)expect(truck.id).toBe(truckId);truckId=truck.id;}evidence();
    cleanupStage='DELETE_OWNED_TRUCK';if(truckId)checked(await service.from('driver_vehicle_assignments').delete().eq('vehicle_id',truckId).eq('driver_user_id',owner.id));checked(await service.from('capacities').delete().eq('provider_organization_id',owner.organization_id));checked(await auditDeleteVehicles(service,'organization_id',owner.organization_id));
    cleanupStage='DELETE_OWNED_AUDIT';checked(await service.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await service.from('audit_logs').delete().eq('organization_id',owner.organization_id));checked(await service.from('audit_logs').delete().in('entity_id',[owner.id,owner.organization_id,truckId].filter(Boolean)));
    cleanupStage='DELETE_OWNED_ORGANIZATION';checked(await service.from('company_pages').delete().eq('organization_id',owner.organization_id));checked(await service.from('organization_members').delete().eq('organization_id',owner.organization_id).eq('user_id',owner.id));checked(await service.from('organizations').delete().eq('id',owner.organization_id));checked(await service.from('provider_signup_intents').delete().eq('auth_user_id',owner.id));
    cleanupStage='DELETE_OWNED_AUTH';checked(await service.auth.admin.deleteUser(owner.id));cleanupStage='CONFIRM_EMPTY';expect(checked(await service.from('profiles').select('id').eq('id',owner.id))).toHaveLength(0);expect(checked(await service.from('organizations').select('id').eq('id',owner.organization_id))).toHaveLength(0);if(truckId)expect(checked(await service.from('vehicles').select('id').eq('id',truckId))).toHaveLength(0);
   }
   cleaned=true;cleanupStage='COMPLETE';
  }catch(error){cleanupFailed=true;if(!workflowFailed)throw error;
  }finally{evidence();await context.close();}
 }
});
