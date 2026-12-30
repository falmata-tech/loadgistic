import {capacityDetails,dispatchVehicleDetails} from './capacity-drawer-helper';
import {privateCapacityViewer} from './private-capacity-viewer-helper';
import {expect,test} from './browser-test';
import {auditDeleteVehicles,auditFleetDriver,auditFleetProvider,auditLogin,checked,localAuditService} from './audit-helpers';
import {createProviderVehicle} from '../../src/lib/fleet.js';

async function withFleetDriver(run:(owner:{email:string},vehicleId:string,driverId:string)=>Promise<void>){
  const db=localAuditService(),owner=await auditFleetProvider(db,'driver-document');
  let vehicleId='',driver:Awaited<ReturnType<typeof auditFleetDriver>>|null=null;
  try{
    vehicleId=(await createProviderVehicle(owner,{useBasis:'OWNED',make:'Isuzu',model:'Document review',plate:`DOC-${owner.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
    driver=await auditFleetDriver(db,owner,vehicleId);
    await run(owner,vehicleId,driver.id);
  }finally{
    if(vehicleId){checked(await db.from('capacities').delete().eq('vehicle_id',vehicleId));checked(await db.from('driver_vehicle_assignments').delete().eq('vehicle_id',vehicleId));}
    if(driver){checked(await db.from('drivers').delete().eq('user_id',driver.id));checked(await db.from('organization_members').delete().eq('user_id',driver.id).eq('organization_id',owner.organization_id));checked(await db.from('audit_logs').delete().eq('actor_user_id',driver.id));checked(await db.auth.admin.deleteUser(driver.id));}
    checked(await auditDeleteVehicles(db,'organization_id',owner.organization_id));checked(await db.from('company_pages').delete().eq('organization_id',owner.organization_id));checked(await db.from('organization_members').delete().eq('user_id',owner.id).eq('organization_id',owner.organization_id));checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));checked(await db.from('audit_logs').delete().eq('organization_id',owner.organization_id));checked(await db.from('organizations').delete().eq('id',owner.organization_id));checked(await db.auth.admin.deleteUser(owner.id));
  }
}

test('vehicle management names its Driver and keeps unreviewed fleet vehicles private',async({page}:{page:any},testInfo:any)=>{
  test.setTimeout(90_000);
  await withFleetDriver(async(owner,vehicleId,driverId)=>{
  await auditLogin(page,owner.email,'/app/home/vehicles?view=drivers');
  const row=page.locator('#driver-access article').filter({has:page.locator(`a[href*="driver=${driverId}"]`)});
  await expect(row.getByRole('link',{name:'Manage',exact:true})).toBeVisible();
  await row.getByRole('link',{name:'Manage',exact:true}).click();
  await expect(page).toHaveURL((url:URL)=>url.pathname==='/app/home/vehicles'
    &&url.searchParams.get('view')==='drivers'&&url.searchParams.get('driver')===driverId
    &&url.searchParams.get('layout')==='map',{timeout:20000});
  const expectedDriver=await page.locator('#driver-access h2').innerText();
  await page.locator('#driver-access').getByRole('link',{name:'View vehicle',exact:true}).click();
  await page.getByRole('navigation',{name:'Vehicle'}).getByRole('link',{name:'Vehicle details'}).click();
  await expect(page).toHaveURL((url:URL)=>url.pathname===`/app/fleet/${vehicleId}`&&url.searchParams.get('view')==='details',{timeout:20000});
  await expect(page.getByRole('region',{name:'Vehicle driver'})).toContainText(expectedDriver);
  const manage=new URL(await page.getByRole('link',{name:'Manage driver',exact:true}).getAttribute('href'),page.url());
  expect(manage.pathname).toBe('/app/home/vehicles');
  expect(manage.searchParams.get('layout')).toBe('map');
  expect(manage.searchParams.get('view')).toBe('drivers');
  expect(manage.searchParams.get('vehicle')).toBe(vehicleId);
  expect(manage.searchParams.get('driver')).toBe(driverId);
  const db=localAuditService(),publication=page.getByRole('region',{name:'Vehicle publication',exact:true});
  await expect(page.getByText('Vehicle authority not verified',{exact:true})).toBeVisible();
  await expect(publication.getByRole('button',{name:'Go live',exact:true})).toBeEnabled();
  const published=page.waitForResponse((response:import('playwright-core').Response)=>new URL(response.url()).pathname===`/api/fleet/vehicles/${vehicleId}/publication`&&response.request().method()==='POST');
  const readback=page.waitForResponse((response:import('playwright-core').Response)=>{
    const url=new URL(response.url());
    return response.request().isNavigationRequest()&&response.request().method()==='GET'
      &&url.pathname==='/app/fleet/'+vehicleId&&url.searchParams.get('view')==='details'&&url.searchParams.has('success');
  });
  await publication.getByRole('button',{name:'Go live',exact:true}).click({noWaitAfter:true});
  expect((await published).status()).toBe(303);
  const details=await readback;
  expect(details.status()).toBe(200);
  expect(await details.finished()).toBeNull();
  await expect(publication.getByRole('button',{name:'Move to draft',exact:true})).toBeVisible();
  const savedVehicle=checked(await db.from('vehicles').select('publication_status,organization_id').eq('id',vehicleId).single());
  expect(savedVehicle.publication_status).toBe('LIVE');
  expect(checked(await db.from('verification_requests').select('id').in('subject_id',[vehicleId,savedVehicle.organization_id]))).toHaveLength(0);
  const [vehicleAuthority]=checked(await db.rpc('provider_vehicle_authority_states',{requested_vehicle_ids:[vehicleId]}));
  expect(vehicleAuthority.authority.externallyShareable).toBe(false);
  await expect(page.locator('.fleet-truck-detail-page .status').filter({hasText:'Private vehicle'})).toBeInViewport();
  await expect(page.getByText('Vehicle is live.',{exact:true})).toHaveCount(0);
  await expect(publication.getByRole('heading',{name:'Private vehicle',exact:true})).toBeVisible();
  await expect(publication.getByText('Vehicle visibility follows its verification and sharing settings.',{exact:true})).toBeVisible();
  await expect(page.getByText('This vehicle stays private until ownership or permission to use it is verified.',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:testInfo.outputPath('truck-driver-link.png')});
  await page.goto('/app/verification',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Badge status',exact:true})).toBeVisible();
  await expect(page.locator('.verification-subject-list')).toBeVisible();
  await page.getByRole('navigation',{name:'Verification',exact:true}).getByRole('link',{name:'Submit document',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Submit document',exact:true})).toBeVisible();
  await page.getByLabel('Profile, driver, or vehicle',{exact:true}).selectOption(`ORGANIZATION:${savedVehicle.organization_id}`);
  const category=page.getByLabel('Document type',{exact:true});await expect(category).toBeEnabled();
  for(const type of ['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'])await expect(category.locator(`option[value="${type}"]`)).toHaveCount(1);
  await category.selectOption('BUSINESS_LICENSE');await expect(page.getByLabel('Document file',{exact:true})).toBeVisible();
  });
});

test('shared vehicle separates driver and vehicle review categories',async({page,request}:{page:any;request:any},testInfo:any)=>{
  const response=await request.get('/api/public/capacity');
  expect(response.ok()).toBe(true);
  const truck=(await response.json()).items[0];
  expect(truck.assigned_driver_first_name).toBeTruthy();
  const viewer=await privateCapacityViewer(page,truck.vehicle_id);
  try{
  await page.goto(`/?view=private&truck=${encodeURIComponent(truck.id)}`);
  await (await dispatchVehicleDetails(page)).getByRole('link',{name:'Vehicle capacity profile',exact:true}).click();
  const identity=await dispatchVehicleDetails(page.locator('#vehicle'));
  await expect(identity).toContainText(truck.assigned_driver_first_name);
  await identity.getByRole('button',{name:'Documents',exact:true}).click();
  const sheet=capacityDetails(page,'Documents');
  for(const [label,key] of [['Driver documents','driver_verification_badges'],['Vehicle documents','truck_verification_badges']]){
    const badges=truck[key]||[];
    const reviewed=badges.filter((badge:any)=>badge.verified&&!badge.expired).length;
    const details=sheet.locator('.truck-document-summary').filter({hasText:label});
    await expect(details.locator('summary').first()).toContainText(`${reviewed} of ${badges.length} reviewed`);
    await details.locator('summary').first().click();
    await expect(details.locator('.verification-badge')).toHaveCount(badges.length);
    await expect(details.locator('a[href*="/api/files"]')).toHaveCount(0);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:testInfo.outputPath('truck-review-categories.png')});
  }finally{await viewer.cleanup();}
});

test('Fleet keeps add, contact and remove actions distinct and responsive',async({page}:{page:any},info:any)=>{
  await withFleetDriver(async(owner,_vehicleId,driverId)=>{
  await auditLogin(page,owner.email,'/app/home/vehicles?view=drivers');
  await expect(page.getByRole('link',{name:'Add driver',exact:true}).first()).toBeVisible();
  await page.locator('#driver-access article').filter({has:page.locator(`a[href*="driver=${driverId}"]`)}).getByRole('link',{name:'Manage',exact:true}).click();const driver=page.locator('#driver-access');
  await driver.getByRole('button',{name:'Edit assignment',exact:true}).click();const assignment=page.getByRole('dialog',{name:'Assigned vehicle',exact:true});
  const checkbox=await assignment.getByLabel('Capacity updates',{exact:true}).boundingBox();
  expect(checkbox!.width).toBeLessThanOrEqual(24);
  await assignment.getByRole('button',{name:'Cancel',exact:true}).click();await driver.getByRole('link',{name:'Contact',exact:true}).click();await driver.getByRole('button',{name:'Edit contact',exact:true}).click();const contact=page.getByRole('dialog',{name:'Edit contact',exact:true});
  await expect(contact.getByLabel('Driver name',{exact:true})).toBeVisible();await expect(contact.getByLabel('Contact phone',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await contact.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('fleet-contact-tools.png'),fullPage:true});
  await contact.getByRole('button',{name:'Cancel',exact:true}).click();await expect(driver.getByRole('button',{name:'Remove from fleet',exact:true})).toBeVisible();
  });
});
