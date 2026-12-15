import {randomUUID} from 'node:crypto';
import type {Page} from 'playwright-core';
import {test,expect as baseExpect} from './browser-test';
import {checked,createAuditUser,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {directoryResultsButton} from './directory-filter-helper';

const expect=baseExpect.configure({timeout:20000});
const accountLabel='Show example profiles across Loadgistic';
const guestLabel='Show example profiles';
const openDirectory=(page:Page)=>page.goto('/?view=directory',{waitUntil:'domcontentloaded'});
const visibility=(page:Page,label:string)=>page.getByTestId('transporter-directory').getByRole('switch',{name:label,exact:true});

async function searchExample(page:Page){
 const directory=page.getByTestId('transporter-directory');
 const search=directory.getByRole('textbox',{name:'Search transporters',exact:true});
 if(!await search.isVisible())await directoryResultsButton(directory).click();
 await search.fill('abebe-owner-operator');
 return directory.getByRole('button',{name:'Abebe',exact:true});
}

test('Discover example visibility keeps guest and each signed-in account separate',async({page,browser,baseURL})=>{
 test.setTimeout(120000);
 const service=localAuditService(),ids:string[]=[];
 const otherGuest=await browser.newContext({baseURL,viewport:page.viewportSize()??undefined});
 const requests:string[]=[];
 page.on('request',request=>{if(new URL(request.url()).pathname==='/api/account/example-visibility')requests.push(request.method());});
 try{
  await openDirectory(page);
  const guestToggle=visibility(page,guestLabel);
  await expect(guestToggle).toBeChecked();
  const example=await searchExample(page);
  await expect(example).toBeVisible();
  await guestToggle.click();
  await expect(example).toHaveCount(0);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(guestToggle).not.toBeChecked();
  await expect(await searchExample(page)).toHaveCount(0);
  expect(requests).toEqual([]);
  const separate=await otherGuest.newPage();
  await openDirectory(separate);
  await expect(visibility(separate,guestLabel)).toBeChecked();

  for(const name of ['Owner One','Owner Two']){
   const {user}=checked(await createAuditUser(service,{email:`discover-preference-${randomUUID()}@example.test`,email_confirm:true}));
   ids.push(user.id);
   checked(await service.from('profiles').update({role:'SHIPPER',active:true,full_name:name}).eq('id',user.id));
   checked(await service.rpc('accept_content_policy',{actor_user_id:user.id,policy_version:'2026-10-09'}));
  }
  await localSupportLogin(page,ids[0]);
  await openDirectory(page);
  const accountToggle=visibility(page,accountLabel);
  await expect(accountToggle).toBeChecked();
  const saved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/account/example-visibility'&&response.request().method()==='POST');
  await accountToggle.click();
  const response=await saved;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({hideExamples:true});
  await expect(accountToggle).not.toBeChecked();
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(accountToggle).not.toBeChecked();
  await localSupportLogin(page,ids[1]);
  await openDirectory(page);
  await expect(accountToggle).toBeChecked();
  await page.context().clearCookies();
  await openDirectory(page);
  await expect(guestToggle).not.toBeChecked();
  expect(requests).toEqual(['POST']);
 }finally{
  try{
   for(const id of ids){
    checked(await service.from('audit_logs').delete().eq('actor_user_id',id));
    checked(await service.auth.admin.deleteUser(id));
   }
  }finally{await otherGuest.close();}
 }
});
