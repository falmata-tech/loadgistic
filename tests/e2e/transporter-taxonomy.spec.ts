import {expect,test} from './browser-test';
import {auditIdentity,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {readDirectory} from '../../src/lib/transporter-directory';
import {transporterKindLabel} from '../../src/lib/transporter-kind';
import {randomUUID} from 'node:crypto';

test('public profiles and Discovery use the same saved types',async({page},info)=>{
 test.setTimeout(120000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:760});
 const providers=await readDirectory('',async path=>{
  const response=await page.request.get(path);
  expect(response.ok()).toBe(true);
  return response.json();
 });
 for(const kind of ['FLEET_TRANSPORTER','OWNER_OPERATOR','SELF_MANAGED_DRIVER']){
  const provider=providers.find(item=>item.operatingModel===kind&&item.hasPublicProfile&&item.trucks.length);
  expect(provider).toBeDefined();
  const expected=transporterKindLabel(kind);
  await page.goto('/@'+provider!.handle,{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{level:1,name:provider!.name})).toBeVisible();
  await expect(page.locator('.provider-profile-heading').getByText(expected,{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath(`${kind}.png`)});
 }
});

test('admin lists the transporter type and keeps a fleet employee in Driver access',async({page},info)=>{
 test.setTimeout(120000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:760});
 const service=localAuditService();
 const admin=await auditIdentity(service,'admin@loadgistic.local');
 const driver=await auditIdentity(service,'company-driver@loadgistic.local');
 const logout=await localSupportLogin(page,admin.id);
 try{
  const profile=await page.request.get('/api/public/transporter-directory?handle=abebe-owner-operator');
  const [{name}]=(await profile.json()).items;
  await page.goto('/admin/operations?view=WORKSPACES&q='+encodeURIComponent(name),{waitUntil:'domcontentloaded'});
  const row=page.locator('article').filter({hasText:'Single Owner Operator'}).filter({hasText:name});
  await expect(row.first()).toBeVisible();
  const record=await row.first().getByRole('link',{name:'Open',exact:true}).getAttribute('href');
  expect(record).toMatch(/^\/admin\/operations\/workspaces\//);
  await page.goto(record!,{waitUntil:'domcontentloaded'});
  await expect(page.getByText('Single Owner Operator',{exact:true})).toBeVisible({timeout:30000});
  await page.goto('/admin/operations/users/'+driver.id,{waitUntil:'domcontentloaded'});
  await expect(page.getByText('Fleet driver',{exact:true}).first()).toBeVisible({timeout:30000});
  await expect(page.getByRole('heading',{name:'Works with',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('fleet-employee.png')});
 }finally{await logout();}
});

test('a Self-Managed Driver with one active vehicle cannot add another',async({page},info)=>{
 test.setTimeout(120000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:760});
 const service=localAuditService();
 const driver=await auditIdentity(service,'owner-operator-02@providers.loadgistic.test');
 const provider=checked(await service.from('provider_profiles').select('id,transporter_account_type').eq('user_id',driver.id).single());
 expect(provider.transporter_account_type).toBe('SELF_MANAGED_DRIVER');
 const activeVehicles=async()=>checked(await service.from('vehicles')
  .select('id,platform_number').eq('provider_profile_id',provider.id).eq('active',true));
 const original=await activeVehicles();
 expect(original).toHaveLength(1);
 const logout=await localSupportLogin(page,driver.id);
 const plate='LIMIT-'+randomUUID().slice(0,8);
 const limit='Retire your active vehicle before adding or restoring another one.';
 try{
  await page.goto('/app/home/vehicles',{waitUntil:'domcontentloaded'});
  await expect(page.getByText(original[0].platform_number,{exact:false}).first()).toBeVisible({timeout:30000});
  await expect(page.getByRole('link',{name:'Add vehicle',exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('self-managed-occupied.png')});
  await page.goto('/app/fleet/new',{waitUntil:'domcontentloaded'});
  await expect(page.getByText(limit,{exact:true}).first()).toBeVisible({timeout:30000});
  await expect(page.getByRole('button',{name:'Add vehicle',exact:true})).toHaveCount(0);
  const response=await page.request.post('/api/fleet/vehicles',{
   headers:{accept:'application/json'},form:{make:'Isuzu',model:'Vehicle limit fixture',plate,cargoConfiguration:'Mini Box Truck',useBasis:'PERMISSION'}
  });
  expect(response.status()).toBe(409);
  expect(await response.json()).toEqual({error:limit});
  expect(await activeVehicles()).toEqual(original);
 }finally{
  try{
   const leaked=checked(await service.from('vehicles').select('id').eq('provider_profile_id',provider.id).eq('plate',plate.toUpperCase()));
   for(const {id} of leaked){
    checked(await service.from('audit_logs').delete().eq('entity_id',id).eq('actor_user_id',driver.id));
    checked(await service.from('vehicles').delete().eq('id',id).eq('provider_profile_id',provider.id));
   }
  }finally{await logout();}
 }
});

test('an unreviewed fleet vehicle can go live privately without appearing in Discovery',async({page},info)=>{
 test.setTimeout(120000);
 if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:760});
 const service=localAuditService();
 const owner=await auditIdentity(service,'transporter@loadgistic.local');
 const membership=checked(await service.from('organization_members').select('organization_id')
  .eq('user_id',owner.id).eq('membership_role','OWNER').single());
 const {handle}=checked(await service.from('organizations').select('handle').eq('id',membership.organization_id).single());
 const suffix=randomUUID().slice(0,8);
 const logout=await localSupportLogin(page,owner.id);
 let vehicleId:string|null=null;
 try{
  const created=checked(await service.rpc('create_provider_vehicle',{actor_user_id:owner.id,command:{
   make:'Isuzu',model:'Private fixture '+suffix,plate:'TAX-'+suffix,cargo_configuration:'Mini Box Truck',use_basis:'PERMISSION'
  }}));
  expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
  vehicleId=created.id;
  await page.goto(`/app/fleet/${vehicleId}?view=details`,{waitUntil:'domcontentloaded'});
  const publication=page.getByRole('region',{name:'Vehicle publication'});
  await publication.getByRole('button',{name:'Go live',exact:true}).click({timeout:30000});
  await expect(publication.getByRole('button',{name:'Move to draft',exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByText('This vehicle stays private until ownership or permission to use it is verified.',{exact:true})).toBeVisible();
  const saved=checked(await service.from('vehicles').select('publication_status,organization_id').eq('id',vehicleId).single());
  expect(saved).toEqual({publication_status:'LIVE',organization_id:membership.organization_id});
  const response=await page.request.get('/api/public/transporter-directory?handle='+handle);
  expect(response.ok()).toBe(true);
  const [provider]=(await response.json()).items;
  expect(provider?.operatingModel).toBe('FLEET_TRANSPORTER');
  expect(provider.trucks.map((vehicle:{id:string})=>vehicle.id)).not.toContain(vehicleId);
  await page.screenshot({path:info.outputPath('private-live-vehicle.png')});
 }finally{
  await logout();
  if(vehicleId){
   checked(await service.from('audit_logs').delete().eq('entity_id',vehicleId).eq('actor_user_id',owner.id));
   checked(await service.from('vehicles').delete().eq('id',vehicleId).eq('organization_id',membership.organization_id));
  }
 }
});
