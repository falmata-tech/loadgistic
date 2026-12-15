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
