import {test,expect as baseExpect} from './browser-test';
import {auditAccountPath,auditIdentity,choosePersonalUsername,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {randomUUID} from 'node:crypto';
import {chmodSync,writeFileSync} from 'node:fs';
import {privateCapacityViewer} from './private-capacity-viewer-helper';

const expect=baseExpect.configure({timeout:20000});
test.use({trace:'off',video:'off',screenshot:'off'});
test('staff sees the business handle while its account administrator retains a private record ID',async({page},info)=>{
 test.setTimeout(120000);
 const db=localAuditService(),administrator=await auditIdentity(db,'admin@loadgistic.local');
 const response=await page.request.get('/api/public/capacity?view=private');expect(response.ok()).toBe(true);
 const vehicle=(await response.json()).items[0];expect(vehicle.vehicle_id).toBeTruthy();
 const viewer=await privateCapacityViewer(page,vehicle.vehicle_id);
 let logout:(()=>Promise<unknown>)=async()=>{};
 try{
  logout=await localSupportLogin(page,administrator.id);
  const path='/admin/operations/users/'+viewer.actorId;
  await page.goto('/admin/operations?view=USERS');
  await page.getByLabel('Search Accounts',{exact:true}).fill('@'+viewer.handle);
  await page.getByRole('button',{name:'Search',exact:true}).click();
  const match=page.locator('article').filter({hasText:`Workspace username · Synthetic profile viewer · @${viewer.handle}`});
  await expect(match).toHaveCount(1);
  await match.getByRole('link',{name:'Open',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname===path);
  const identity=page.getByRole('region',{name:'Account details',exact:true});
  await expect(identity).toBeVisible();await expect(identity.getByText('Username',{exact:true})).toHaveCount(0);
  await page.getByRole('navigation',{name:'Account sections',exact:true}).getByRole('link',{name:/^Business accounts/}).click();
  const businesses=page.locator('section').filter({has:page.getByRole('heading',{name:'Business accounts',exact:true})});
  await expect(businesses.getByText('Synthetic profile viewer',{exact:true})).toBeVisible();
  await expect(businesses.getByText(/^@profile-viewer-/)).toBeVisible();
  await expect(businesses.getByText('Account owner',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  for(const width of [1440,320]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath(`business-identity-private-administrator-${width}.png`),fullPage:true});}
 }finally{await logout();await viewer.cleanup();}
});
// afterEach has its own teardown budget even if the browser times out.
let removeReader:(()=>Promise<void>)|undefined;
test.afterEach(async()=>{
 const cleanup=removeReader;
 removeReader=undefined;
 await cleanup?.();
});

test('Accounts joins exact owner and employee work and retains context through read/edit/cancel',async({page},info)=>{
 test.skip(info.project.name!=='desktop-chromium','One browser verifies both widths.');test.setTimeout(240000);
 const db=localAuditService(),admin=await auditIdentity(db,'admin@loadgistic.local'),owner=await auditIdentity(db,'transporter@loadgistic.local'),employee=await auditIdentity(db,'company-driver@loadgistic.local');
 const membership=checked(await db.from('organization_members').select('organization_id').eq('user_id',owner.id).eq('membership_role','OWNER').single());
 const current=checked(await db.from('driver_vehicle_assignments').select('vehicle_id').eq('driver_user_id',employee.id).eq('active',true).single());
 const allTrucks=checked(await db.from('vehicles').select('id').eq('organization_id',membership.organization_id));
 const allDevices=checked(await db.from('telematics_devices').select('id').eq('organization_id',membership.organization_id));
 const ownerShipments=checked(await db.from('provider_shipments').select('id').eq('provider_organization_id',membership.organization_id));
 const employeeShipments=checked(await db.from('provider_shipments').select('id').eq('provider_organization_id',membership.organization_id).eq('assigned_driver_user_id',employee.id));
 const ownerPath=await auditAccountPath(db,admin.id,owner.id),employeePath=await auditAccountPath(db,admin.id,employee.id);
 let logout=await localSupportLogin(page,admin.id),readerId:string|null=null;
 const evidence={stage:'START',widths:[] as number[],ownerTruckTotal:allTrucks.length,ownerGpsDeviceTotal:allDevices.length,employeeTruckTotal:1,employeeTrackingTotal:employeeShipments.length,contextPreserved:false,devicesGroupedWithFleet:false,readOnlyCancelNoWrites:false,customersOnlySectionsDenied:false,supportOnlyAccountsDenied:false,syntheticReaderRemoved:false,errors:[] as string[]};
 page.on('pageerror',error=>evidence.errors.push(error.name));
 async function capture(name:string){const file=info.outputPath(name);await page.screenshot({path:file,fullPage:true,animations:'disabled'});chmodSync(file,0o600);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 try{
  for(const width of[1440,320]){
   evidence.stage=`INVENTORY_${width}`;
   await page.setViewportSize({width,height:900});
   await page.goto('/admin/operations');
   await expect(page.getByRole('heading',{name:'Accounts',exact:true})).toBeVisible();
   if(width===320)await page.getByRole('main').getByRole('button',{name:'More',exact:true}).click();
   const inventory=(width===320?page.getByRole('dialog'):page.getByRole('main')).getByRole('navigation',{name:'Platform record type',exact:true});
   await expect(inventory.getByRole('link',{name:'Workspaces',exact:true})).toHaveAttribute('href','/admin/operations?view=WORKSPACES');
   evidence.stage=`OWNER_${width}`;
   await page.goto(ownerPath);await expect(page.getByRole('heading',{name:'Transporter account',exact:true})).toBeVisible();await expect(page.getByText('Account owner',{exact:true})).toBeVisible();await expect(page.locator('input[name=name]')).toHaveCount(0);
   await expect(page.getByRole('link',{name:'Open vehicle',exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'Open Tracking',exact:true})).toHaveCount(0);await capture(`account-overview-${width}.png`);
   await page.getByRole('navigation',{name:'Account sections',exact:true}).getByRole('link',{name:/^Fleet/}).click();await expect(page).toHaveURL(url=>url.searchParams.get('task')==='fleet');
   await expect(page.getByRole('heading',{name:'Fleet',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Open vehicle',exact:true})).toHaveCount(Math.min(5,allTrucks.length));const deviceGroup=page.getByTestId('account-fleet-devices');await expect(deviceGroup.getByRole('heading',{name:'GPS devices',exact:true})).toBeVisible();await expect(deviceGroup.getByRole('listitem')).toHaveCount(Math.min(5,allDevices.length));if(!allDevices.length)await expect(deviceGroup.getByText('No connected GPS devices',{exact:true})).toBeVisible();evidence.devicesGroupedWithFleet=true;await capture(`account-owner-${width}.png`);
   evidence.stage=`TRUCK_CONTEXT_${width}`;const truckLink=page.getByRole('link',{name:'Open vehicle',exact:true}).first(),truckHref=await truckLink.getAttribute('href');expect(new URL(truckHref!,'http://127.0.0.1:3100').searchParams.get('returnTo')).toContain(ownerPath);await truckLink.click();
   await expect(page.locator('.page-header').getByRole('link',{name:'Account',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Vehicle documents',exact:true})).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);await page.locator('.page-header').getByRole('link',{name:'Account',exact:true}).click();await expect(page).toHaveURL(url=>url.pathname===ownerPath&&url.searchParams.get('task')==='fleet');
   if(ownerShipments.length){
    evidence.stage=`TRACKING_CONTEXT_${width}`;await page.getByRole('navigation',{name:'Account sections',exact:true}).getByRole('link',{name:'Overview',exact:true}).click();await page.getByRole('navigation',{name:'Account sections',exact:true}).getByRole('link',{name:/^Tracking/}).click();await page.getByRole('link',{name:'Open Tracking',exact:true}).first().click();await expect(page.locator('.page-header').getByRole('link',{name:'Account',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Record details',exact:true}).click();const details=page.getByRole('dialog',{name:'Record details',exact:true});const edit=details.getByRole('button',{name:'Edit details',exact:true});if(await edit.count()){
     let writes=0;const listener=(request:import('playwright-core').Request)=>{if(request.method()==='POST'&&new URL(request.url()).pathname.includes('/recovery'))writes++;};page.on('request',listener);
     await edit.click();const dialog=page.getByRole('dialog',{name:'Correct Tracking details',exact:true});const returnValue=await dialog.locator('input[name=returnTo]').inputValue();expect(new URL(returnValue,'http://127.0.0.1:3100').searchParams.get('returnTo')).toContain(ownerPath);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(dialog).not.toBeVisible();page.off('request',listener);expect(writes).toBe(0);evidence.readOnlyCancelNoWrites=true;
    }
    await details.getByRole('button',{name:'Close',exact:true}).click();await page.locator('.page-header').getByRole('link',{name:'Account',exact:true}).click();await expect(page).toHaveURL(url=>url.pathname===ownerPath&&url.searchParams.get('task')==='tracking');
   }
   evidence.stage=`EMPLOYEE_${width}`;await page.goto(employeePath);await expect(page.getByRole('heading',{name:'Works with',exact:true})).toBeVisible();await capture(`account-employee-overview-${width}.png`);await page.getByRole('navigation',{name:'Account sections',exact:true}).getByRole('link',{name:/^Assigned vehicle/}).click();await expect(page.getByRole('heading',{name:'Assigned vehicle',exact:true})).toBeVisible();const employeeTrucks=page.getByRole('link',{name:'Open vehicle',exact:true});await expect(employeeTrucks).toHaveCount(1);expect(await employeeTrucks.first().getAttribute('href')).toContain(current.vehicle_id);await capture(`account-employee-${width}.png`);await page.getByRole('navigation',{name:'Account sections',exact:true}).getByRole('link',{name:'Overview',exact:true}).click();await page.getByRole('navigation',{name:'Account sections',exact:true}).getByRole('link',{name:/^Tracking/}).click();await expect(page.getByRole('link',{name:'Open Tracking',exact:true})).toHaveCount(Math.min(5,employeeShipments.length));evidence.widths.push(width);
  }
  evidence.contextPreserved=true;
  evidence.stage='CUSTOMERS_ONLY_CREATE';
  const email=`account-reader-${randomUUID().slice(0,8)}@loadgistic.local`;
  expect(checked(await db.from('profiles').select('id').eq('email',email))).toEqual([]);
  const persist=()=>writeFileSync(info.outputPath('account-workflow-evidence.json'),JSON.stringify(evidence,null,2)+'\n',{mode:0o600});
  const journal=()=>writeFileSync(info.outputPath('account-reader.private.json'),JSON.stringify({email,readerId}),{mode:0o600});
  journal();
  removeReader=async()=>{
   const row=checked(await db.from('profiles').select('id,role,full_name').eq('email',email).maybeSingle());
   if(!row&&!readerId)return;
   if(!row||row.role!=='SUPPORT'||row.full_name!=='Synthetic account reader'||(readerId&&row.id!==readerId))throw Error('UNEXPECTED_ACCOUNT_READER');
   readerId=row.id;
   journal();
   checked(await db.from('audit_logs').delete().eq('actor_user_id',row.id));
   checked(await db.from('audit_logs').delete().eq('entity_id',row.id));
   checked(await db.auth.admin.deleteUser(row.id));
   expect((await db.auth.admin.getUserById(row.id)).error?.status).toBe(404);
   expect(checked(await db.from('profiles').select('id').eq('id',row.id))).toEqual([]);
   evidence.syntheticReaderRemoved=true;
   persist();
  };
  await page.goto('/admin/support?tab=team');
  await page.getByRole('button',{name:'Add member',exact:true}).click();
  const member=page.getByRole('dialog',{name:'Add member',exact:true});
  await member.getByLabel('Name',{exact:true}).fill('Synthetic account reader');
  await member.getByLabel('Sign-in email',{exact:true}).fill(email);
  await member.getByRole('checkbox',{name:'Support',exact:true}).uncheck();
  await member.getByRole('checkbox',{name:'Customers',exact:true}).check();
  await member.getByRole('button',{name:'Create member',exact:true}).click();
  await expect(page.getByText('Team member created. They can sign in with their email code.',{exact:true})).toBeVisible();
  readerId=checked(await db.from('profiles').select('id').eq('email',email).single()).id;
  journal();
  await logout();logout=await localSupportLogin(page,readerId!);evidence.stage='CUSTOMERS_ONLY_READ';await page.goto(ownerPath);await choosePersonalUsername(page,'account-reader-'+readerId!.slice(0,8),'/support');await page.goto(ownerPath);await expect(page.getByRole('heading',{name:'Transporter account',exact:true})).toBeVisible();const sections=page.getByRole('navigation',{name:'Account sections',exact:true});await expect(sections.getByRole('link',{name:/^(Fleet|Tracking|Submitted documents|Your assigned chats)/})).toHaveCount(0);await page.goto(ownerPath+'?task=documents');await expect(page.getByText('This selection is no longer available in this workspace.',{exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Open vehicle',exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'View document',exact:true})).toHaveCount(0);await capture('account-customers-only-phone.png');evidence.customersOnlySectionsDenied=true;
  await logout();const support=await auditIdentity(db,'support@loadgistic.local');logout=await localSupportLogin(page,support.id);evidence.stage='SUPPORT_ONLY_DENIAL';await page.goto(ownerPath);await expect(page).toHaveURL(/\/support(?:\?|$)/);evidence.supportOnlyAccountsDenied=true;expect(evidence.errors).toEqual([]);evidence.stage='COMPLETE';
 }catch{throw Error('Account overview workflow failed at '+evidence.stage+'.');}
 finally{
  await logout();
  writeFileSync(info.outputPath('account-workflow-evidence.json'),JSON.stringify(evidence,null,2)+'\n',{mode:0o600});
 }
});
