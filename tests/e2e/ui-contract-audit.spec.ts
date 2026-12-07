import {auditAccountPath,auditDeleteVehicles,auditIdentity,auditLogin,auditProvider,auditFleetDriver,auditFleetProvider,checked,localAuditService} from './audit-helpers';
import {expect,test} from './browser-test';
import {randomUUID} from 'node:crypto';
import {localSupportLogin} from './provider-support-helper';
import {createProviderVehicle} from '../../src/lib/fleet.js';

async function login(page:any,role='admin'){
  await auditLogin(page,`${role}@loadgistic.local`);
}

test('admin capacity wording and platform access match their actual state',async({page}:{page:any},info:any)=>{
  await login(page);
  await page.goto('/admin/operations?view=CAPACITY');
  const rows=page.locator('.admin-record-list article');
  await expect(rows.first()).toBeVisible();
  for(const row of await rows.all()){
    const status=(await row.locator('.status').innerText()).trim().toLowerCase();
    const copy=await row.locator('small').innerText();
    if(status.includes('off duty')){expect(copy).toContain('Off Duty');expect(copy).not.toContain('Empty vehicle');}
    if(status==='empty')expect(copy).toContain('Empty vehicle');
    if(status==='partial')expect(copy).toContain('Partial space');
  }
  await page.goto('/app/more');
  await expect(page.getByRole('heading',{name:'Account',exact:true})).toBeVisible();await expect(page.getByText('Platform access',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Contact support for a plan.',{exact:true})).toHaveCount(0);
  await expect(page.locator('form[action="/api/billing/payment-proof"]')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('admin-account.png'),fullPage:true});
});

test('admin vehicle save and denied account action return to their searched inventories',async({page}:{page:any},info:any)=>{
  test.setTimeout(120_000);
  const client=localAuditService();const actor=await auditProvider(client,'admin-context');const suffix=randomUUID().slice(0,8);let id='';
  try{
    const created=await client.rpc('create_provider_vehicle',{actor_user_id:actor.id,command:{use_basis:'OWNED',make:'Audit',model:suffix,plate:`TEST-${suffix}`,cargo_configuration:'Mini Box Truck'}});expect(created.error).toBeNull();id=created.data.id;
    await login(page);
    const vehicleList=`/admin/operations?view=TRUCKS&q=${suffix}&page=1`;
    await page.goto(vehicleList);
    const row=page.locator('.admin-record-list article').filter({hasText:suffix});
    await expect(row).toHaveCount(1);
    await row.getByRole('link',{name:'Open',exact:true}).click();
    await expect(page.locator('.admin-operation-record-page .page-header').getByRole('link',{name:'Vehicles',exact:true})).toHaveAttribute('href',vehicleList,{timeout:20000});
    await page.screenshot({path:info.outputPath('admin-vehicle-detail-return.png'),fullPage:true});
    await page.getByRole('button',{name:'Deactivate vehicle',exact:true}).click();
    await page.getByRole('dialog',{name:'Deactivate vehicle',exact:true}).getByRole('button',{name:'Deactivate vehicle',exact:true}).click();
    await expect(page).toHaveURL((url:URL)=>url.pathname===`/admin/operations/trucks/${id}`&&url.searchParams.get('returnTo')===vehicleList&&url.searchParams.has('success'));
    await expect(page.locator('.alert.success')).toBeVisible();
    const persisted=await client.from('vehicles').select('active').eq('id',id).single();expect(persisted.error).toBeNull();expect(persisted.data?.active).toBe(false);
    const vehiclesBack=page.locator('.admin-operation-record-page .page-header').getByRole('link',{name:'Vehicles',exact:true});
    await expect(vehiclesBack).toHaveAttribute('href',vehicleList);
    await vehiclesBack.click();await expect(page).toHaveURL((url:URL)=>url.pathname+url.search===vehicleList);
    await row.getByRole('link',{name:'Open',exact:true}).click();
    await expect(page).toHaveURL(/\/admin\/operations\/trucks\/[a-f0-9-]+/,{timeout:20000});
    await expect(page.getByRole('button',{name:'Reactivate vehicle',exact:true})).toBeVisible({timeout:20000});
    await page.locator('.admin-operation-record-page .page-header').getByRole('link',{name:'Vehicles',exact:true}).click();
    await expect(page).toHaveURL(new RegExp(`view=TRUCKS&q=${suffix}&page=1`));
    await page.screenshot({path:info.outputPath('admin-truck-save-context.png'),fullPage:true});
    // A denied record action retains the list search even though editing lives on the detail page.
    const accountList=`/admin/operations?${new URLSearchParams({view:'USERS',q:actor.email,page:'1'})}`;
    await page.goto(accountList);
    const accountRow=page.locator('.admin-record-list article').filter({hasText:actor.email});
    await accountRow.getByRole('link',{name:'Open',exact:true}).click();
    const administrator=await auditIdentity(client,'admin@loadgistic.local');
    const accountPath=await auditAccountPath(client,administrator.id,actor.id);
    await expect(page).toHaveURL((url:URL)=>decodeURIComponent(url.pathname)===accountPath);
    await expect(page.locator('.admin-operation-record-page .page-header').getByRole('link',{name:'Accounts',exact:true})).toHaveAttribute('href',accountList);
    await page.screenshot({path:info.outputPath('admin-account-detail-return.png'),fullPage:true});
    await page.getByRole('button',{name:'Suspend account',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:'Suspend account',exact:true});
    const form=dialog.locator('form');
    await expect(form.locator('input[name="returnTo"]')).toHaveValue(accountList);
    await form.evaluate((element:HTMLFormElement,missing:string)=>{element.setAttribute('action',`/api/admin/records/user/${missing}`);},randomUUID());
    await dialog.getByRole('button',{name:'Suspend account',exact:true}).click();
    await expect(page).toHaveURL((url:URL)=>url.pathname==='/admin/operations'&&url.searchParams.get('view')==='USERS'&&url.searchParams.get('q')===actor.email&&url.searchParams.get('page')==='1'&&url.searchParams.has('error'));
    await expect(page.locator('.alert.error')).toBeVisible();
  }finally{
    if(id){
      for(const [table,key] of [['audit_logs','entity_id'],['capacities','vehicle_id'],['vehicles','id']]){
        const removed=table==='vehicles'?await auditDeleteVehicles(client,'id',id):await client.from(table).delete().eq(key,id);expect(removed.error).toBeNull();
      }
    }
    checked(await client.from('audit_logs').delete().eq('actor_user_id',actor.id));
    checked(await client.auth.admin.deleteUser(actor.id));
  }
});

test('provider home displays authoritative counts and latest activity',async({page}:{page:any},info:any)=>{
  const client=localAuditService();
  const owner=await auditFleetProvider(client,'home-count');let vehicleId='';let driverId='';
  try{
   vehicleId=(await createProviderVehicle(owner,{useBasis:'OWNED',make:'Audit',model:'Fleet count',plate:`HOME-${owner.suffix}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false})).id;
   driverId=(await auditFleetDriver(client,owner,vehicleId)).id;
   const projection=await client.rpc('workspace_dashboard',{actor_user_id:owner.id});expect(projection.error).toBeNull();
   const capacity=checked(await client.rpc('provider_capacity_workspace',{actor_user_id:owner.id}));
   const driverPage=checked(await client.rpc('fleet_driver_page',{actor_user_id:owner.id,requested_offset:0,requested_limit:1}));
   const driverTotal=Number(driverPage[0]?.total_count||0);
   expect(capacity.vehicles.length).toBe(1);expect(driverTotal).toBe(1);
   await localSupportLogin(page,owner.id);await page.goto('/app/home/vehicles',{waitUntil:'domcontentloaded'});
   await expect(page.getByTestId('provider-home')).toBeVisible();
   const fleet=page.getByRole('navigation',{name:'Manage vehicles',exact:true});
    await expect(fleet.getByRole('link',{name:/^Vehicles/})).toHaveText(new RegExp(`^Vehicles\\s*${capacity.vehicles.length}$`));
    await expect(fleet.getByRole('link',{name:/^Drivers/})).toHaveText(new RegExp(`^Drivers\\s*${driverTotal}$`));
   await page.getByRole('link',{name:'Tracking',exact:true}).filter({visible:true}).first().click();
   if(projection.data.recent.length){const recent=page.locator('a.tracking-row').filter({hasText:projection.data.recent[0].code});await expect(recent).toBeVisible();await expect(recent).toHaveAttribute('href',`/app/provider-shipments/${projection.data.recent[0].id}`);}
   else await expect(page.getByText('No Tracking sessions yet.',{exact:true})).toBeVisible();
   await page.screenshot({path:info.outputPath('provider-home.png'),fullPage:true});
  }finally{
   if(vehicleId){
    checked(await client.from('capacities').delete().eq('vehicle_id',vehicleId));
    checked(await client.from('telematics_location_sources').delete().eq('vehicle_id',vehicleId));
    checked(await client.from('driver_vehicle_assignments').delete().eq('vehicle_id',vehicleId));
   }
   if(driverId){
    checked(await client.from('drivers').delete().eq('user_id',driverId));
    checked(await client.from('organization_members').delete().eq('user_id',driverId).eq('organization_id',owner.organization_id));
    checked(await client.from('audit_logs').delete().eq('actor_user_id',driverId));
    checked(await client.auth.admin.deleteUser(driverId));
   }
   if(vehicleId)checked(await auditDeleteVehicles(client,'id',vehicleId));
   checked(await client.from('company_pages').delete().eq('organization_id',owner.organization_id));
   checked(await client.from('organization_members').delete().eq('organization_id',owner.organization_id));
   checked(await client.from('audit_logs').delete().eq('organization_id',owner.organization_id));
   checked(await client.from('audit_logs').delete().eq('actor_user_id',owner.id));
   checked(await client.from('organizations').delete().eq('id',owner.organization_id));
   checked(await client.auth.admin.deleteUser(owner.id));
  }
});

test('admin stale pagination recovers and regular service areas remain areas',async({page}:{page:any},info:any)=>{
  test.setTimeout(60_000);
  const client=localAuditService();
  const owner=await auditProvider(client,'admin-preferred-area');
  let areaId='';
  try{
    const sample=checked(await client.from('profile_routes').select('origin,destination,origin_place_ref,origin_lat,origin_lng,destination_place_ref,destination_lat,destination_lng,area_center_place_ref,area_center_label,area_center_lat,area_center_lng,area_boundary_json').eq('geometry','RADIUS').order('id').limit(1).single());
    const area=checked(await client.from('profile_routes').insert({...sample,geometry:'RADIUS',provider_profile_id:owner.provider_profile_id,created_by:owner.id}).select('id,origin').single());
    areaId=area.id;
    await login(page);
    await page.goto('/admin/operations?view=USERS&q=a&page=999999');
    await expect(page.locator('.admin-record-list article').first()).toBeVisible();
    await expect(page.getByRole('textbox',{name:'Search Accounts'})).toHaveValue('a');
    await expect(page.getByRole('navigation',{name:'Results pages'})).toContainText('Page 1 of');
    const invalid=await page.goto('/admin/operations?view=USERS&page=1.5');expect(invalid?.status()).toBe(200);
    await expect(page.locator('.admin-record-list article').first()).toBeVisible();
    const routeList=`/admin/operations?${new URLSearchParams({view:'ROUTES',q:`Audit Provider ${owner.suffix}`,page:'1'})}`;
    await page.goto(routeList);
    const recordPath=`/admin/operations/routes/${areaId}?${new URLSearchParams({returnTo:routeList,kind:'PROFILE_ROUTE'})}`;
    const link=page.locator(`a[href="${recordPath}"]`);
    const row=page.locator('.admin-record-list article').filter({has:link});
    await expect(row.locator('small')).toContainText('Preferred area');
    await expect(row.locator('.status')).toHaveText(/service area/i);
    await expect(row).toContainText(`Area around ${area.origin}`);
    await expect(row).not.toContainText('→');
    await link.click();
    await expect(page.locator('dl div').filter({has:page.locator('dt').getByText('Type',{exact:true})}).locator('dd')).toHaveText('Preferred area');
    await expect(page.locator('dl')).toContainText(`Area around ${area.origin}`);
    await expect(page.locator('.admin-operation-record-card .status')).toHaveText(/service area/i);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('admin-service-area.png'),fullPage:true});
  }finally{
    if(areaId)checked(await client.from('profile_routes').delete().eq('id',areaId).eq('provider_profile_id',owner.provider_profile_id));
    checked(await client.from('audit_logs').delete().eq('actor_user_id',owner.id));
    checked(await client.auth.admin.deleteUser(owner.id));
  }
});
