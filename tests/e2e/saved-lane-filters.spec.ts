import {randomUUID} from 'node:crypto';
import {auditLogin} from './audit-helpers';
import {expect,test} from './browser-test';

test('broker saves the applied space filter, reopens it on Dispatch, and removes it',async({page},info)=>{
 test.setTimeout(120_000);
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:740});
 const name=`Space for this lane ${randomUUID().slice(0,8)}`;
 const lanePath=(url:URL)=>/^\/api\/business-workspaces\/[^/]+\/saved-lanes$/.test(url.pathname);
 const drawer=page.getByRole('dialog',{name:'Saved lanes'}),trigger=page.getByRole('button',{name:'Saved lanes',exact:true});
 const filters=page.getByRole('dialog',{name:'Vehicle filters',exact:true});
 const space=filters.locator('#capacity-min-available-percent');
 const openFilters=async()=>{
  await page.getByRole('button',{name:'Vehicle filters',exact:true}).click();
  await expect(filters).toBeVisible({timeout:20_000});
 };
 const applySpace=async(value:string)=>{
  await openFilters();
  await space.selectOption(value);
  await filters.getByRole('button',{name:'Show vehicles',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('minAvailablePercent')===value,{timeout:30_000});
 };
 let path='',savedId='';
 try{
  await auditLogin(page,'network-broker@loadgistic.local','/app/business/tracking');
  await page.goto('/?view=private');
  await applySpace('25');
  await page.route(lanePath,route=>route.fulfill({status:503,json:{error:{code:'BUSINESS_UNAVAILABLE'}}}),{times:1});
  await trigger.click();
  const field=drawer.getByRole('textbox',{name:'Lane name',exact:true});
  await field.fill(name);
  await expect(drawer.getByRole('alert')).toContainText('Could not load or update saved lanes.');
  const list=page.waitForResponse(response=>lanePath(new URL(response.url()))&&response.request().method()==='GET');
  await drawer.getByRole('button',{name:'Refresh',exact:true}).click();
  expect((await list).status()).toBe(200);
  await expect(field).toHaveValue(name);
  const saved=page.waitForResponse(response=>lanePath(new URL(response.url()))&&response.request().method()==='POST');
  await drawer.getByRole('button',{name:'Save this search',exact:true}).click();
  const response=await saved;
  path=new URL(response.url()).pathname;
  expect(response.status()).toBe(200);
  const item=(await response.json()).find((lane:{id:string;name:string})=>lane.name===name);
  expect(item?.filters).toEqual({minAvailablePercent:'25'});
  savedId=item.id;
  const lane=drawer.getByRole('link',{name,exact:true});
  await expect(lane).toBeVisible();
  await expect(drawer.getByRole('status')).toHaveText('Saved');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('saved-lanes.png')});

  const headers={origin:new URL(page.url()).origin};
  for(const invalid of [{minAvailablePercent:'25',nearLat:'9.03'},{minAvailablePercent:'25',status:{next:'EMPTY'}}]){
   const denied=await page.request.post(path,{headers,data:{action:'SAVE',name,filters:invalid,privateMarket:true}});
   expect(denied.status()).toBe(400);
  }
  const read=await page.request.get(path);
  expect(read.status()).toBe(200);
  expect((await read.json()).find((row:{id:string})=>row.id===savedId).filters).toEqual({minAvailablePercent:'25'});

  await drawer.getByRole('button',{name:'Close',exact:true}).click();
  await expect(trigger).toBeFocused();
  await applySpace('50');
  await trigger.click();
  await lane.click();
  const workspace=path.split('/')[3];
  await expect(page).toHaveURL(url=>url.searchParams.get('minAvailablePercent')==='25'&&url.searchParams.get('workspace')===workspace,{timeout:30_000});
  await openFilters();
  await expect(space).toHaveValue('25');
  await filters.getByRole('button',{name:'Close filters',exact:true}).click();
  await trigger.click();
  const removed=page.waitForResponse(reply=>lanePath(new URL(reply.url()))&&reply.request().method()==='POST');
  await drawer.locator('.broker-lane-row').filter({has:page.getByRole('link',{name,exact:true})}).getByRole('button',{name:'Remove',exact:true}).click();
  const deletion=await removed;
  expect(deletion.status()).toBe(200);
  expect((await deletion.json()).some((row:{id:string})=>row.id===savedId)).toBe(false);
  await expect(lane).toHaveCount(0);
  savedId='';
 }finally{
  if(path&&savedId)await page.request.post(path,{headers:{origin:new URL(page.url()).origin},data:{action:'REMOVE',id:savedId}});
 }
});
