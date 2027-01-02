import {auditOpenRecordTask} from './audit-helpers';
import {capacityDetails,dispatchVehicleDetails} from './capacity-drawer-helper';
import {privateCapacityViewer} from './private-capacity-viewer-helper';
import {chooseDate} from './date-picker-helper';
import {auditDeleteVehicles} from './audit-helpers';
import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {localAuditService,checked,auditProvider} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';

test('truck document alternatives submit private evidence and show only its reviewed category',async({page}:{page:Page},info:{outputPath:(name:string)=>string;project:{name:string}})=>{
 test.setTimeout(150000);const service=localAuditService(),actor=await auditProvider(service,'truck-doc');
 let truckId='';const paths:string[]=[];const ids:string[]=[];
 try{
  checked(await service.from('profiles').update({first_name:'Audit',last_name:`Driver ${actor.suffix}`}).eq('id',actor.id));
  // This workflow owns its local client bucket; unrelated OTP tests must not
  // consume its allowance. The application's actual request limits stay intact.
  await page.context().setExtraHTTPHeaders({'x-forwarded-for':info.project.name.startsWith('mobile')?'127.0.0.247':'127.0.0.246'});
  checked(await service.from('company_pages').update({published:false}).eq('provider_profile_id',actor.provider_profile_id).select('id').single());
  truckId=checked(await service.rpc('create_provider_vehicle',{actor_user_id:actor.id,command:{use_basis:'OWNED',make:'Home',model:'Account',plate:`DOC-${actor.suffix}`,cargo_configuration:'Mini Box Truck'}})).id;
  await page.goto('/login');const form=page.getByTestId('email-code-request-form');
  await form.getByLabel('Email',{exact:true}).fill(actor.email);const since=Date.now();
  const requested=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/applications/email-otp/request'&&response.request().method()==='POST');
  await form.getByRole('button',{name:'Email me a code'}).click();
  const response=await requested;expect(response.status()).toBe(303);
  expect(new URL(response.headers().location,page.url()).searchParams.get('step')).toBe('code');
  await expect(page.getByTestId('email-code-form')).toBeVisible({timeout:15000});await page.getByLabel('Six-digit code',{exact:true}).fill(await localMailpitNumericCode(actor.email,since,'Your Loadgistic sign-in code'));
  await page.getByRole('button',{name:'Continue',exact:true}).click();await page.waitForURL(/\/app\/home/);
  await page.goto(`/app/fleet/${truckId}?view=documents`);await page.getByRole('button',{name:'Submit document',exact:true}).click();
  const formFields=page.locator('form[action="/api/verifications"]');
  const subject=formFields.getByRole('group',{name:'Profile, driver, or vehicle',exact:true});
  const permission=formFields.locator('input[name=verificationType][value=VEHICLE_AUTHORIZATION]');
  const type=page.locator('select[name=verificationType]');
  await expect(subject).toBeVisible();await expect(subject).toContainText('Home Account');
  await expect(formFields.locator('input[name=subjectType]')).toHaveValue('VEHICLE');
  await expect(formFields.locator('input[name=subjectId]')).toHaveValue(truckId);
  await expect(formFields.getByRole('radio')).toHaveCount(3);
  await expect(formFields.getByRole('radio',{name:'Vehicle operating licence',exact:true})).toBeEnabled();
  await permission.check();
  await expect(page.locator('input[name=relatedVehicleId]')).toHaveValue(truckId);await chooseDate(page,'Permission expires',new Date(Date.now()+60*86400000).toISOString().slice(0,10));
  await page.getByLabel('Document name',{exact:true}).fill('Home');
  // A user's truck make/model and document title match English UI words deliberately.
  // They must remain unchanged when the interface language switches.
  await page.locator('.language-picker select').selectOption('am');await expect(subject).toContainText('Home Account');
  await expect(page.locator('input[name=documentName]')).toHaveValue('Home');await expect(permission).toBeChecked();
  await page.locator('.language-picker select').selectOption('en');
  await page.locator('input[name=file]').setInputFiles({name:'permission.png',mimeType:'image/png',buffer:readFileSync('public/icon-192.png')});
  await page.screenshot({path:info.outputPath('truck-permission-form.png'),fullPage:true});
  const submitted=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/verifications');
  await page.getByRole('button',{name:'Submit for review',exact:true}).click();
  expect((await submitted).status()).toBe(200);
  const stored=checked(await service.from('verification_requests').select('id,status,storage_path,subject_type,subject_id').eq('submitted_by',actor.id).single());ids.push(stored.id);paths.push(stored.storage_path.replace('supabase://verification/',''));
  expect(stored).toMatchObject({status:'PENDING',subject_type:'VEHICLE',subject_id:truckId});
  await expect(page.locator('.alert.success')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(`/app/fleet/${truckId}`);
  await page.goto(`/app/verification?truck=${truckId}`);await expect(type).toBeEnabled();await expect(type.locator('option[value=VEHICLE_AUTHORIZATION]')).toHaveCount(0);await expect(type.locator('option[value=VEHICLE_OWNERSHIP]')).toHaveCount(1);
  const admin=checked(await service.from('profiles').select('id').eq('role','ADMIN').eq('active',true).limit(1).single());
  checked(await service.rpc('review_managed_verification',{actor_user_id:admin.id,request_id:stored.id,review_status:'APPROVED',review_note:'Synthetic local document review'}));
  await page.goto(`/app/fleet/${truckId}?view=documents`);
  const badge=page.locator('#truck-documents [data-subject-kind="VEHICLE"] .verification-badge');
  await expect(badge).toHaveCount(1);
  await expect(badge).toHaveClass(/\bverified\b/);
  await expect(badge.locator('summary')).toContainText('Permission to use vehicle');
  await expect(badge.getByText('Verified',{exact:true})).toBeVisible();
  await badge.locator('summary').click();await expect(badge).toContainText('Review applies to this document category only.');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('truck-permission-reviewed.png'),fullPage:true});
  await page.goto('/app/more?tab=documents#documents');const owner=page.locator('#documents [data-subject-kind="PROVIDER_PROFILE"]');
  await expect(owner).toBeVisible();
  const badges=owner.locator('.verification-badge');
  await expect(badges).toHaveCount(4);
  for(const name of ['National ID','Driving licence','Business licence','Business address']){
   const category=badges.filter({hasText:name});
   await expect(category.locator('summary')).toBeVisible();
   await expect(category.getByText('Not verified',{exact:true})).toBeVisible();
  }
  await expect(owner).not.toContainText('Permission to use vehicle');
  await owner.screenshot({path:info.outputPath('owner-document-scope.png')});
 }finally{
  if(paths.length)checked(await service.storage.from('verification').remove(paths));
  checked(await service.from('verification_requests').delete().eq('submitted_by',actor.id));
  if(ids.length)checked(await service.from('audit_logs').delete().in('entity_id',ids));
  if(truckId){checked(await service.from('audit_logs').delete().eq('entity_id',truckId));checked(await auditDeleteVehicles(service,'id',truckId));}
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));checked(await service.auth.admin.deleteUser(actor.id));
 }
});

test('vehicle details show driver and vehicle evidence and link to account documents',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(150000);
 const response=await page.request.get('/api/public/capacity?provider=abyssinia-road-cargo-03');expect(response.ok()).toBe(true);
 const result=await response.json();const truck=result.items.find((item:{provider_organization_id?:string})=>item.provider_organization_id);
 expect(truck).toBeTruthy();expect(truck.owner_verification_badges.length).toBe(3);
 expect(truck.owner_verification_badges.map((badge:{type:string})=>badge.type)).toEqual(['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']);
 expect(JSON.stringify(result)).not.toMatch(/storage_path|original_name|supabase:\/\/verification/);
 const viewer=await privateCapacityViewer(page,truck.vehicle_id);
 try{
 await page.goto(`/?view=private&truck=${truck.id}`,{waitUntil:'commit'});
 await (await dispatchVehicleDetails(page)).getByRole('link',{name:'Vehicle capacity profile',exact:true}).click({timeout:45000});
 const profile=page.locator('#vehicle');
 await expect(profile.getByRole('link',{name:'Dispatch workflow',exact:true})).toBeInViewport({timeout:30_000});
 const backUrl=new URL((await profile.getByRole('link',{name:'Dispatch workflow',exact:true}).getAttribute('href'))!,page.url());
 expect(backUrl.searchParams.get('view')).toBe('private');
 expect(backUrl.searchParams.get('workspace')).toBeTruthy();
 expect(backUrl.searchParams.get('vehicle')).toBe(new URL(page.url()).searchParams.get('vehicle'));

 await expect(profile.getByRole('link',{name:'Transporter profile',exact:true})).toBeInViewport();
 await expect(profile.getByRole('button',{name:'Back to map',exact:true})).toHaveCount(0);
 await (await dispatchVehicleDetails(page.locator('#vehicle'))).getByRole('button',{name:'Documents',exact:true}).click();
 const sheet=capacityDetails(page,'Documents');await expect(sheet).toBeVisible();
 await expect(sheet.getByText(/^(Owner|Transport Provider) documents$/)).toHaveCount(0);await expect(sheet.getByText('Driver documents',{exact:true})).toBeVisible();await expect(sheet.getByText('Vehicle documents',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('public-entity-documents.png'),fullPage:true});
 await sheet.getByRole('button',{name:'Close map signal details'}).click();
 await expect(page.getByRole('heading',{name:'Vehicle capacity profile',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Account documents',exact:true})).toHaveCount(0);
 await page.getByRole('link',{name:'Transporter profile',exact:true}).click();
 await expect(page).toHaveURL(/\/@abyssinia-road-cargo-03\?from=dispatch$/,{timeout:20000});
 await expect(page.locator('.provider-profile-identity-meta [data-relationship="ACCEPTED"]')).toHaveText('Connected');
 await expect(page.getByRole('link',{name:'Dispatch workflow',exact:true})).toBeVisible();
 await auditOpenRecordTask(page,'Account documents');
 const documents=page.getByRole('dialog',{name:'Account documents',exact:true});
 await expect(documents.getByRole('heading',{name:'Account documents',exact:true})).toBeVisible({timeout:50000});
 await expect(documents.getByText('Business licence',{exact:true})).toBeVisible();
 await documents.getByRole('button',{name:'Close',exact:true}).click();
 }finally{await viewer.cleanup();}
});
