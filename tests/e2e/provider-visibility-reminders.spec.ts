import {test,expect} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

test('a listed transporter can open a directory reminder and control absence emails in Updates',async({page})=>{
 test.setTimeout(180_000);
 const db=localAuditService();
 const actor=await auditProvider(db,'reminder-ui');
 try{
  checked(await db.from('provider_profiles').update({city:null,city_lat:null,city_lng:null,city_place_ref:null}).eq('id',actor.provider_profile_id));
  checked(await db.from('company_pages').update({published:true,directory_listed:true}).eq('provider_profile_id',actor.provider_profile_id));
  await localSupportLogin(page,actor.id);
  await page.goto('/app/company-page',{waitUntil:'domcontentloaded',timeout:90_000});
  await page.getByRole('button',{name:/^Updates/}).first().click({timeout:60_000});
  const inbox=page.getByRole('dialog'),email=inbox.getByRole('checkbox',{name:/Email me when shared capacity/});
  const action=inbox.getByRole('link',{name:/Add a base city to appear on the transporter map/});
  await expect(action).toHaveAttribute('href','/app/company-page');
  await expect(email).not.toBeChecked();
  await email.click();
  await expect(email).toBeChecked();
  const preference=async()=>checked(await db.rpc('provider_visibility_snapshot',{actor:actor.id,present:false})).reminderEmail;
  await expect.poll(preference).toBe(true);
  await email.click();
  await expect(email).not.toBeChecked();
  await expect.poll(preference).toBe(false);
  await action.click();
  await expect(page).toHaveURL(/\/app\/company-page/);
  await expect(page.getByRole('button',{name:'Edit profile',exact:true})).toBeVisible();
  checked(await db.from('provider_profiles').update({city:'Adama',city_lat:8.54,city_lng:39.27,city_place_ref:'builtin:adama'}).eq('id',actor.provider_profile_id));
  await page.getByRole('button',{name:/^Updates/}).first().click({timeout:60_000});
  await page.evaluate(()=>window.dispatchEvent(new Event('loadgistic-chat-refresh')));
  await expect(action).toHaveCount(0);
 }finally{
  await page.close();
  await expect(async()=>{
   checked(await db.from('audit_logs').delete().eq('actor_user_id',actor.id));
   checked(await db.auth.admin.deleteUser(actor.id));
  }).toPass({timeout:15_000});

 }
});
