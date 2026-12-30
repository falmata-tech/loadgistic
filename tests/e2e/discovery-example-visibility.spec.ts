import {randomUUID} from 'node:crypto';
import type {Page} from 'playwright-core';
import {test,expect as baseExpect} from './browser-test';
import {checked,createAuditUser,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {directoryResultsButton} from './directory-filter-helper';

const expect=baseExpect.configure({timeout:20000});
const accountLabel='Show example listings';
const guestLabel='Show example profiles';
const openDirectory=(page:Page)=>page.goto('/?view=directory',{waitUntil:'domcontentloaded'});
const visibility=(page:Page,label:string)=>page.getByTestId('transporter-directory').getByRole('switch',{name:label,exact:true});

async function searchExample(page:Page){
 const directory=page.getByTestId('transporter-directory');
 const search=directory.getByRole('textbox',{name:'Search transporters',exact:true});
 const results=directoryResultsButton(directory);
 await expect(search.or(results).first()).toBeVisible();
 if(!await search.isVisible())await results.click();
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
  await expect(guestToggle).toHaveCount(0);
  const example=await searchExample(page);
  await expect(example).toBeVisible();
  await page.evaluate(()=>localStorage.setItem('loadgistic.discover.hide-examples.v1','1'));
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(guestToggle).toHaveCount(0);
  await expect(await searchExample(page)).toBeVisible();
  expect(requests).toEqual([]);
  const separate=await otherGuest.newPage();
  await openDirectory(separate);
  await expect(visibility(separate,guestLabel)).toHaveCount(0);

  for(const name of ['Owner One','Owner Two']){
   const {user}=checked(await createAuditUser(service,{email:`discover-preference-${randomUUID()}@example.test`,email_confirm:true}));
   ids.push(user.id);
   checked(await service.from('profiles').update({role:'TRANSPORTER',active:true,full_name:name}).eq('id',user.id));
   checked(await service.rpc('accept_content_policy',{actor_user_id:user.id,policy_version:'2026-10-09'}));
  }
  const lookup=async(query:string)=>{
   const response=await page.request.get('/api/public/logistics-directory?'+query+'&hideExamples=0');
   expect(response.ok()).toBe(true);
   return (await response.json()).items;
  };
  await localSupportLogin(page,ids[0]);
  const visible=await lookup('handle=tana-3pl');
  expect(visible).toEqual([expect.objectContaining({handle:'tana-3pl',example:true,phone:null})]);
  await openDirectory(page);
  await expect(page.getByTestId('transporter-directory').getByRole('switch',{name:/example/i})).toHaveCount(0);
  const accountToggle=page.getByRole('switch',{name:accountLabel,exact:true});
  await page.goto('/app/more');
  await expect(accountToggle).toBeChecked();
  const saved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/account/example-visibility'&&response.request().method()==='POST');
  await accountToggle.click();
  const response=await saved;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({hideExamples:true});
  await expect(accountToggle).not.toBeChecked();
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(accountToggle).not.toBeChecked();
  await openDirectory(page);
  await expect(page.getByTestId('transporter-directory').getByRole('switch',{name:/example/i})).toHaveCount(0);
  const hidden=await searchExample(page);
  await expect(page.getByText(/No accounts match this search|No transporters are listed here yet/).filter({visible:true}).first()).toBeVisible();
  await expect(hidden).toHaveCount(0);
  expect(await lookup('handle=tana-3pl')).toEqual([]);
  expect(await lookup('q=%40tana-3pl')).toEqual([]);
  const hiddenNextPage=await lookup('after=lakeside-loads');
  expect(hiddenNextPage.some((item:{example:boolean})=>item.example)).toBe(false);
  await localSupportLogin(page,ids[1]);
  expect(await lookup('handle=tana-3pl')).toEqual(visible);
  await page.goto('/app/more');
  await expect(accountToggle).toBeChecked();
  await page.context().clearCookies();
  await openDirectory(page);
  await expect(guestToggle).toHaveCount(0);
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
