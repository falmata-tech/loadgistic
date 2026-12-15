import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {test,expect} from './browser-test';
import {auditDeleteVehicles,auditFleetProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {createProviderVehicle} from '../../src/lib/fleet.js';

test.use({trace:'off',screenshot:'off'});

test('verification history offers a bounded page and keeps the next page in the address',async({page},info)=>{
  test.setTimeout(90000);
  const db=localAuditService();
  const owner=await auditFleetProvider(db,'verification-history');
  const records=Array.from({length:12},(_,n)=>({id:randomUUID(),subject_type:'ORGANIZATION',subject_id:owner.organization_id,
    submitted_by:owner.id,submitted_at:new Date(Date.UTC(2026,11,1,10,n)).toISOString(),verification_type:'BUSINESS_LICENSE',
    document_name:`Synthetic history ${owner.suffix} ${n+1}`,original_name:'synthetic-history.pdf',mime_type:'application/pdf',
    storage_path:`supabase://verification/verification/synthetic-history-${owner.suffix}-${n+1}.pdf`,status:'REJECTED'}));
  let logout:(()=>Promise<unknown>)|undefined;
  try {
    checked(await db.from('verification_requests').insert(records));
    logout=await localSupportLogin(page,owner.id);
    await page.goto('/app/verification?view=history',{waitUntil:'domcontentloaded'});
    await expect(page.getByRole('heading',{name:'Request history'})).toBeVisible({timeout:30000});
    const list=page.locator('.verification-history');
    await expect(list.locator('.request-history-row')).toHaveCount(10);
    await expect(list.locator('.request-history-row').first()).toContainText(records.at(-1)!.document_name);
    const pages=page.getByRole('navigation',{name:'Results pages'});
    await pages.getByRole('link',{name:'Next page'}).click();
    await expect(page).toHaveURL(/requestPage=2/, {timeout:30000});
    await expect(list.locator('.request-history-row')).toHaveCount(2,{timeout:30000});
    await expect(list.getByText(records[0].document_name,{exact:true})).toBeVisible();
    await expect(list.getByText(records[2].document_name,{exact:true})).toHaveCount(0);
    await expect(list.getByRole('link',{name:'Open document'}).last()).toHaveAttribute('href',`/api/files/verification/${records[0].id}`);
    await page.screenshot({path:info.outputPath('verification-history-second-page.png')});
    await page.goBack({waitUntil:'domcontentloaded'});
    await expect(list.locator('.request-history-row')).toHaveCount(10,{timeout:30000});
  }finally{
    try{await logout?.();}finally{
      checked(await db.from('verification_requests').delete().eq('submitted_by',owner.id).in('id',records.map(record=>record.id)));
      checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));
      checked(await db.auth.admin.deleteUser(owner.id));
      checked(await db.from('organizations').delete().eq('id',owner.organization_id));
    }
  }
});

test('verification keeps a rejected document with its subject and clears it on target changes',async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:320,height:800});
  const db=localAuditService();
  const owner=await auditFleetProvider(db,'verified-submission');
  const vehicleIds:string[]=[];
  let logout:(()=>Promise<unknown>)|undefined;
  const name='Local verification draft '+owner.suffix;
  const valid={name:'synthetic-verification.png',mimeType:'image/png',buffer:readFileSync('public/icon-192.png')};
  const invalid={...valid,buffer:Buffer.from('An invalid image served as a PNG fixture')};
  try{
    for(const label of ['First','Second']){
      const vehicle=await createProviderVehicle(owner,{useBasis:'OWNED',make:'Synthetic',model:`${label} verification vehicle`,
        plate:`VER-${owner.suffix}-${label}`,cargoConfiguration:'Pickup truck',trailerInterchangeable:false});
      vehicleIds.push(vehicle.id);
    }
    const [vehicleId,retiredVehicleId]=vehicleIds;
    logout=await localSupportLogin(page,owner.id);
    await page.goto('/app/verification?view=submit');
    const form=page.locator('form[action="/api/verifications"]');
    const subject=form.getByLabel('Profile, driver, or vehicle');
    const type=form.getByLabel('Document type');
    const title=form.getByLabel('Document name');
    const upload=form.getByLabel('Document file');
    const submit=form.getByRole('button',{name:'Submit for review',exact:true});
    await expect(subject).toBeEnabled();
    await subject.selectOption(`ORGANIZATION:${owner.organization_id}`);
    await type.selectOption('BUSINESS_LICENSE');
    await title.fill(name);
    await upload.setInputFiles(valid);
    await type.selectOption('BUSINESS_ADDRESS');
    await expect(title).toHaveValue('');
    await expect(upload).toHaveValue('');
    await title.fill(name);
    await upload.setInputFiles(valid);
    await subject.selectOption(`VEHICLE:${vehicleId}`);
    await expect(title).toHaveValue('');
    await expect(upload).toHaveValue('');
    await type.selectOption('VEHICLE_OWNERSHIP');
    await title.fill(name);
    await upload.setInputFiles(invalid);
    const [rejected]=await Promise.all([
      page.waitForResponse(response=>new URL(response.url()).pathname==='/api/verifications'&&response.request().method()==='POST'),
      submit.click(),
    ]);
    expect(rejected.status()).toBe(400);
    await expect(form.getByRole('alert')).toHaveText('The file contents do not match the selected file type.');
    await expect(form.getByRole('alert')).toBeInViewport({ratio:1});
    await expect(title).toHaveValue(name);
    await expect(upload).toHaveValue(/synthetic-verification\.png$/);
    expect(checked(await db.from('verification_requests').select('id').eq('submitted_by',owner.id))).toEqual([]);
    await page.screenshot({path:info.outputPath('verification-rejected-draft-320.png')});

    await upload.setInputFiles(valid);
    await page.route('**/api/verifications',route=>route.abort(),{times:1});
    await submit.click();
    await expect(form.getByRole('status')).toContainText('Could not confirm submission.');
    await expect(submit).toBeDisabled();
    const history=page.waitForEvent('popup');
    await form.getByRole('link',{name:'Request history',exact:true}).click();
    const historyPage=await history;
    await expect(historyPage.getByRole('heading',{name:'Request history',exact:true})).toBeVisible();
    await expect(historyPage.getByText(name,{exact:true})).toHaveCount(0);
    await historyPage.close();
    await form.getByRole('button',{name:'Resume draft',exact:true}).click();
    await expect(title).toHaveValue(name);
    await expect(upload).toHaveValue(/synthetic-verification\.png$/);
    await submit.click();
    await expect(page.getByRole('status').filter({hasText:'Document submitted for review.'})).toBeVisible();
    const saved=checked(await db.from('verification_requests').select('subject_id,verification_type,document_name,status')
      .eq('submitted_by',owner.id).single());
    expect(saved).toEqual({subject_id:vehicleId,verification_type:'VEHICLE_OWNERSHIP',document_name:name,status:'PENDING'});
    await expect(upload).toHaveValue('');
    // Saved feedback precedes router.refresh. Wait for its authoritative subject
    // list before retiring a different target. A refresh that sees retirement
    // removes that target and correctly clears its staged file before POST.
    await expect(form.getByText('Documents already awaiting review are excluded from the choices below. Check Request history for updates.',{exact:true})).toBeVisible();

    await subject.selectOption(`VEHICLE:${retiredVehicleId}`);
    await type.selectOption('VEHICLE_OWNERSHIP');
    await title.fill(name);
    await upload.setInputFiles(valid);
    checked(await db.from('vehicles').update({active:false}).eq('id',retiredVehicleId));
    const [denied]=await Promise.all([
      page.waitForResponse(response=>new URL(response.url()).pathname==='/api/verifications'&&response.request().method()==='POST'),
      submit.click(),
    ]);
    expect(denied.status()).toBe(403);
    expect(await denied.json()).toMatchObject({error:'You do not have permission to perform that action.',staleSubject:true});
    await expect(form.getByRole('alert')).toHaveText('You do not have permission to perform that action.');
    await expect(form.getByRole('alert')).toBeInViewport({ratio:1});
    await expect(upload).toHaveValue('');
    await expect(submit).toBeDisabled();
    expect(checked(await db.from('verification_requests').select('id').eq('submitted_by',owner.id))).toHaveLength(1);
    await page.screenshot({path:info.outputPath('verification-retired-vehicle-320.png')});
  }finally{
    await logout?.();
    const requests=checked(await db.from('verification_requests').select('id,storage_path').eq('submitted_by',owner.id));
    for(const request of requests){
      const object=request.storage_path.match(/^supabase:\/\/verification\/(verification\/\d{4}-\d{2}-\d{2}\/[a-z0-9-]+\.[a-z]+)$/i);
      if(!object)throw Error('VERIFICATION_FIXTURE_STORAGE_PATH_UNEXPECTED');
      checked(await db.storage.from('verification').remove([object[1]]));
      checked(await db.from('audit_logs').delete().eq('entity_id',request.id));
      checked(await db.from('verification_requests').delete().eq('id',request.id));
    }
    checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));
    if(vehicleIds.length)checked(await auditDeleteVehicles(db,'id',vehicleIds));
    checked(await db.auth.admin.deleteUser(owner.id));
    checked(await db.from('organizations').delete().eq('id',owner.organization_id));
  }
});
