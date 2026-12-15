import {openNativeManageVehicles} from './provider-home-tabs-helper';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {test,expect as baseExpect} from './browser-test';
import {auditDeleteVehicles,checked,localAuditService} from './audit-helpers';
import {chooseUsername} from './native-username-helper';
import {localMailpitNumericCode} from './mailpit-helper';

test.use({trace:'off',screenshot:'off',video:'off',actionTimeout:20_000,navigationTimeout:30_000});
const expect=baseExpect.configure({timeout:30_000}),preview='http://localhost:8084',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('new Expo Transport Provider signs up by email, publishes one unreviewed truck and drives it from map Home',async({browser},info)=>{
 test.setTimeout(180_000);
 const service=localAuditService(),nonce=randomUUID().slice(0,8),email=`native-onboarding-${nonce}@loadgistic.local`,accountName=`Native transport ${nonce}`,handle=`native-onboarding-${nonce}`,plate=`NATIVE-${nonce}`,truckName='Isuzu Native first';
 let ownerId='',providerId='',truckId='',stage='LOGIN',cleanupStage='NOT_STARTED',completed=false,cleaned=false,workflowFailed=false,cleanupCode='';
 const evidence=()=>{writeFileSync(info.outputPath('provider-native-onboarding-checks.json'),JSON.stringify({stage,completed,cleaned,workflowFailed,cleanupStage,cleanupCode},null,2),{mode:0o600});writeFileSync(info.outputPath('provider-native-onboarding-owned.json'),JSON.stringify({ownerId,providerId,truckId},null,2),{mode:0o600});};
 const checkpoint=(next:string)=>{stage=next;evidence();};
 const context=await browser.newContext({baseURL:preview,viewport:{width:390,height:844},isMobile:true,hasTouch:true,extraHTTPHeaders:{'x-forwarded-for':'127.0.0.250'}});context.setDefaultTimeout(20_000);context.setDefaultNavigationTimeout(30_000);const page=await context.newPage();
 const responseFor=(path:string)=>page.waitForResponse(response=>new URL(response.url()).pathname===path&&response.request().method()==='POST');
 try{
  checkpoint('EMAIL_CODE');await page.goto('/signup',{waitUntil:'domcontentloaded'});await page.getByRole('radio',{name:'Manage vehicles and share capacity',exact:true}).click();await expect(page.getByRole('radio',{name:'Manage vehicles and share capacity',exact:true})).toBeChecked();await page.getByLabel('Email',{exact:true}).fill(email);const since=Date.now();await page.getByRole('button',{name:'Send code',exact:true}).click();await expect(page.getByLabel('Sign-in code',{exact:true})).toBeVisible();
  await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(email,since,['Your Loadgistic signup code','Your Loadgistic sign-in code']));const verified=responseFor('/api/mobile/auth/verify');await page.getByRole('button',{name:'Sign in',exact:true}).last().click();expect((await verified).status()).toBe(200);
  ownerId=checked(await service.from('profiles').select('id').eq('email',email).single()).id;expect(ownerId).toMatch(uuid);evidence();expect(checked(await service.auth.admin.getUserById(ownerId)).user.email_confirmed_at).toBeTruthy();expect(checked(await service.from('profiles').select('active').eq('id',ownerId).single()).active).toBe(false);
  // Onboarding is protected by the same visible consent required of all verified identities.
  checkpoint('TERMS');const consent=page.getByRole('checkbox',{name:/I agree to the Terms and content rules/});await consent.click();await expect(consent).toBeChecked();const accepted=responseFor('/api/mobile/account/policy');await page.getByRole('button',{name:'Accept and continue',exact:true}).click();expect((await accepted).status()).toBe(200);await expect(page.getByText('Before you share',{exact:true})).toHaveCount(0);
  checkpoint('PERSONAL_USERNAME');await chooseUsername(page,handle);
  checkpoint('WORKSPACE_CHOICE');await expect(page.getByLabel('Account name',{exact:true})).toBeVisible();
  checkpoint('PROVIDER_DETAILS');await expect(page.getByLabel('Account name',{exact:true})).toHaveValue('');await expect(page.getByText('Transporter profile username',{exact:true})).toBeVisible();await expect(page.getByText('@'+handle,{exact:true})).toBeVisible();await page.getByLabel('Account name',{exact:true}).fill(accountName);await page.getByLabel('First name',{exact:true}).fill('Native');await page.getByLabel('Last / father name',{exact:true}).fill('Private family');await page.getByLabel('Phone number',{exact:true}).fill('+251900000055');await page.getByRole('radio',{name:'Self-Managed Driver',exact:true}).click();
  await page.screenshot({path:info.outputPath('native-provider-signup.png')});
  const created=responseFor('/api/mobile/onboarding');await page.getByRole('button',{name:'Create account',exact:true}).click();expect((await created).status()).toBe(200);
  expect(checked(await service.from('profiles').select('active,role,first_name,last_name,drives_truck').eq('id',ownerId).single())).toMatchObject({active:true,role:'DRIVER',first_name:'Native',last_name:'Private family',drives_truck:true});const provider=checked(await service.from('provider_profiles').select('id,handle').eq('user_id',ownerId).single());providerId=provider.id;evidence();expect(provider.handle).toBe(handle);expect(checked(await service.from('company_pages').select('account_name').eq('provider_profile_id',providerId).single()).account_name).toBe(accountName);
  checkpoint('EMPTY_DRIVING_HOME');await expect(page).toHaveURL(preview+'/account');await expect(page.getByTestId('provider-home-capacity').filter({visible:true})).toBeVisible();await expect(page.getByTestId('driver-home-map').filter({visible:true})).toHaveCount(1);await expect(page.getByText('Choose the vehicle you drive under Manage vehicles.',{exact:true}).filter({visible:true})).toHaveCount(1);await page.screenshot({path:info.outputPath('native-provider-empty-home.png')});
  checkpoint('OWNED_DRAFT');await openNativeManageVehicles(page);await page.getByRole('button',{name:'Add vehicle',exact:true}).click();await page.getByRole('button',{name:'I own this vehicle',exact:true}).click();await page.getByLabel('Make',{exact:true}).fill('Isuzu');await page.getByLabel('Model',{exact:true}).fill('Native first');await page.getByLabel('Plate number',{exact:true}).fill(plate);await page.getByRole('button',{name:'Choose vehicle type',exact:true}).click();await page.getByRole('button',{name:'Mini Box Truck',exact:true}).last().click();
  const added=responseFor('/api/mobile/fleet');await page.getByRole('button',{name:'Add vehicle',exact:true}).click();const addedResponse=await added;expect(addedResponse.status()).toBe(200);truckId=(await addedResponse.json()).id;expect(truckId).toMatch(uuid);evidence();const draft=checked(await service.from('vehicles').select('provider_profile_id,use_basis,publication_status,platform_number').eq('id',truckId).single());expect(draft).toMatchObject({provider_profile_id:providerId,use_basis:'OWNED',publication_status:'DRAFT'});const vehicleNumber=draft.platform_number;expect(vehicleNumber).toMatch(/^LG-VEH-[A-Z0-9]+(?:-[A-Z0-9]+)*$/);expect(checked(await service.from('driver_vehicle_assignments').select('id').eq('vehicle_id',truckId).eq('active',true))).toHaveLength(0);
  checkpoint('FIRST_UNREVIEWED_LIVE');await page.getByRole('button',{name:`Manage vehicle: ${truckName} · ${vehicleNumber}`,exact:true}).click();await page.getByRole('tab',{name:'Details',exact:true}).click();await expect(page.getByRole('button',{name:'Go live',exact:true})).toBeEnabled();const live=responseFor('/api/mobile/fleet/publication');await page.getByRole('button',{name:'Go live',exact:true}).click();expect((await live).status()).toBe(200);expect(checked(await service.from('vehicles').select('publication_status').eq('id',truckId).single()).publication_status).toBe('LIVE');expect(checked(await service.from('verification_requests').select('id').eq('submitted_by',ownerId))).toHaveLength(0);
  checkpoint('SELF_ASSIGNMENT');
  await page.getByRole('button',{name:'Back to vehicles',exact:true}).click();
  await page.getByRole('tab',{name:'Drivers',exact:true}).click();
  await page.getByRole('button',{name:/^Manage driver: /}).first().click();
  await expect(page.getByRole('button',{name:'Save assignment and access',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Edit assignment and access',exact:true}).click();
  await page.getByRole('button',{name:'Assign a vehicle',exact:true}).click();
  await page.getByRole('button',{name:`${truckName} · ${vehicleNumber} · ${plate}`,exact:true}).click();
  const assigned=responseFor('/api/mobile/fleet');
  await page.getByRole('button',{name:'Save assignment and access',exact:true}).click();
  expect((await assigned).status()).toBe(200);
  expect(checked(await service.from('driver_vehicle_assignments').select('driver_user_id,vehicle_id').eq('vehicle_id',truckId).eq('active',true).single())).toEqual({driver_user_id:ownerId,vehicle_id:truckId});
  checkpoint('ASSIGNED_DRIVING_HOME');await expect(page.getByRole('button',{name:'Edit assignment and access',exact:true})).toBeVisible();await expect(page).toHaveURL(preview+'/account?tab=vehicles');await page.getByRole('tab',{name:'Home',exact:true}).click();await expect(page).toHaveURL(preview+'/account?tab=capacity');const map=page.getByTestId('driver-home-map').filter({visible:true});await expect(map).toHaveCount(1);
  const capacityAction=page.getByRole('button',{name:'Current capacity',exact:true}).filter({visible:true});await expect(capacityAction).toBeVisible();const bounds=await map.boundingBox();expect(bounds).not.toBeNull();expect(bounds!.width).toBeGreaterThan(300);expect(bounds!.height).toBeGreaterThan(400);await page.screenshot({path:info.outputPath('native-provider-assigned-home.png')});
  await capacityAction.click();const capacity=page.getByRole('dialog');await capacity.getByRole('button',{name:/^(Set capacity|Edit current capacity)$/}).click();await expect(capacity).toContainText(truckName);await expect(capacity).toContainText(vehicleNumber);completed=true;checkpoint('COMPLETE');
 }catch(error){workflowFailed=true;evidence();throw error;
 }finally{
  try{
   cleanupStage='VERIFY_EXACT_SYNTHETIC_SCOPE';if(!ownerId)ownerId=checked(await service.from('profiles').select('id').eq('email',email).maybeSingle())?.id||'';
   if(ownerId){expect(ownerId).toMatch(uuid);expect(checked(await service.auth.admin.getUserById(ownerId)).user.email).toBe(email);const provider=checked(await service.from('provider_profiles').select('id').eq('user_id',ownerId).maybeSingle());if(providerId)expect(provider?.id).toBe(providerId);providerId=provider?.id||'';evidence();
    expect(checked(await service.from('verification_requests').select('id').eq('submitted_by',ownerId))).toHaveLength(0);expect(checked(await service.from('support_conversations').select('id').eq('customer_user_id',ownerId).limit(1))).toHaveLength(0);expect(checked(await service.from('provider_shipments').select('id').eq('assigned_driver_user_id',ownerId).limit(1))).toHaveLength(0);
    if(providerId){expect(checked(await service.from('provider_shipments').select('id').eq('provider_profile_id',providerId).limit(1))).toHaveLength(0);expect(checked(await service.from('shipments').select('id').eq('provider_profile_id',providerId).limit(1))).toHaveLength(0);expect(checked(await service.from('drivers').select('id').eq('provider_profile_id',providerId))).toHaveLength(0);
     const trucks=checked(await service.from('vehicles').select('id,plate').eq('provider_profile_id',providerId)) as Array<{id:string;plate:string}>;expect(trucks.length).toBeLessThanOrEqual(1);for(const truck of trucks){expect(truck.plate).toBe(plate);if(truckId)expect(truck.id).toBe(truckId);truckId=truck.id;}evidence();
     cleanupStage='DELETE_OWNED_TRUCK';if(truckId)checked(await service.from('driver_vehicle_assignments').delete().eq('vehicle_id',truckId).eq('driver_user_id',ownerId));checked(await service.from('capacities').delete().eq('provider_profile_id',providerId));checked(await auditDeleteVehicles(service,'provider_profile_id',providerId));
    }
    cleanupStage='DELETE_OWNED_SIGNUP_AND_AUDIT';checked(await service.from('provider_signup_intents').delete().eq('auth_user_id',ownerId));checked(await service.from('audit_logs').delete().eq('actor_user_id',ownerId));const entities=[ownerId,providerId,truckId].filter(Boolean);checked(await service.from('audit_logs').delete().in('entity_id',entities));cleanupStage='DELETE_OWNED_AUTH';checked(await service.auth.admin.deleteUser(ownerId));
    cleanupStage='CONFIRM_EMPTY';expect(checked(await service.from('profiles').select('id').eq('id',ownerId))).toHaveLength(0);if(providerId)expect(checked(await service.from('provider_profiles').select('id').eq('id',providerId))).toHaveLength(0);if(truckId)expect(checked(await service.from('vehicles').select('id').eq('id',truckId))).toHaveLength(0);
   }
   cleaned=true;cleanupStage='COMPLETE';
  }catch(error){const code=error&&typeof error==='object'&&'code' in error?String(error.code):'';cleanupCode=/^[A-Za-z0-9_]{1,96}$/.test(code)?code:'CLEANUP_NOT_CONFIRMED';if(!workflowFailed)throw error;
  }finally{evidence();await context.close();}
 }
});
