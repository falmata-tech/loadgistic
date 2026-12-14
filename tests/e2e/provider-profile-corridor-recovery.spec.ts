import {test,expect} from './browser-test';
import {auditFleetProvider,auditLogin,checked,localAuditService} from './audit-helpers';
import type {Locator,Page} from 'playwright-core';

test.use({trace:'off',screenshot:'off'});
const endpoint='/api/mobile/profile/corridors';

async function chooseCity(section:Locator,index:number,name:string){
 await section.getByRole('combobox',{name:`Route city ${index}`,exact:true}).fill(name);
 await section.getByRole('option',{name:new RegExp(`^${name},`)}).first().click();
}

async function screenshot(page:Page,area:Locator,path:string){
 await area.scrollIntoViewIfNeeded();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path,scale:'css'});
}

test('web transporter profile keeps canonical preferred route drafts through interrupted readback',async({page},info)=>{
 test.setTimeout(120_000);
 page.setDefaultTimeout(25_000);
 const db=localAuditService(),owner=await auditFleetProvider(db,'profile-corridor-recovery');
 let operation:'normal'|'unknown'|'acknowledged'='normal',failedRead=false,lostStatus=0;
 const actions:string[]=[];
 const routes=async()=>checked(await db.from('profile_routes').select('id,corridor_revision,route_points_json,corridor_vehicles').eq('organization_id',owner.organization_id).eq('provider_corridor',true));
 try{
  if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:720});
  await page.route(url=>url.pathname===endpoint,async route=>{
   const request=route.request();
   if(request.method()==='GET'&&failedRead){await route.fulfill({status:503,json:{error:{code:'UNAVAILABLE'}}});return;}
   if(request.method()==='POST'){
    actions.push(request.postDataJSON().action);
    if(operation==='unknown'){
     const response=await route.fetch();lostStatus=response.status();
     await route.abort();return;
    }
    if(operation==='acknowledged')failedRead=true;
   }
   await route.continue();
  });
  await auditLogin(page,owner.email,'/app/company-page#preferred-corridors');
  const section=page.locator('#preferred-corridors'),save=section.getByRole('button',{name:'Save preferred route',exact:true});
  const refresh=section.getByRole('button',{name:'Refresh',exact:true});
  const resume=section.getByRole('button',{name:'Resume draft',exact:true});
  const alert=section.getByRole('alert');
  const destination=section.getByRole('combobox',{name:'Route city 2',exact:true});
  await expect(section.getByRole('heading',{name:'Preferred routes',exact:true})).toBeVisible();
  await section.getByRole('button',{name:'Add preferred route',exact:true}).click();
  await chooseCity(section,1,'Addis Ababa');await chooseCity(section,2,'Adama');
  const allVehicles=section.getByRole('checkbox',{name:'All vehicles',exact:true});
  const allVehiclesLabel=section.locator('label.checkbox-control').getByText('All vehicles',{exact:true});
  await expect(allVehicles).toBeChecked();
  await allVehiclesLabel.click();
  await expect(allVehicles).not.toBeChecked();await expect(save).toBeDisabled();
  await allVehiclesLabel.click();await expect(allVehicles).toBeChecked();
  const checkbox=await allVehicles.boundingBox(),label=await allVehiclesLabel.boundingBox();
  expect(checkbox).not.toBeNull();expect(label).not.toBeNull();
  expect(Math.abs(checkbox!.y+checkbox!.height/2-(label!.y+label!.height/2))).toBeLessThan(3);
  await screenshot(page,allVehiclesLabel,info.outputPath('preferred-route-vehicle-scope.png'));
  await save.click();
  await expect(save).toHaveCount(0);
  await expect(section.getByText('Adama, Ethiopia',{exact:true})).toBeVisible();
  const initial=await routes();
  expect(initial).toHaveLength(1);
  expect(initial[0]).toMatchObject({corridor_revision:1,corridor_vehicles:null,route_points_json:[{label:'Addis Ababa, Ethiopia'},{label:'Adama, Ethiopia'}]});

  await section.getByRole('button',{name:'Edit',exact:true}).click();
  await chooseCity(section,2,'Dire Dawa');
  operation='unknown';failedRead=true;
  await save.click();
  await expect(alert).toContainText('Refresh to check your saved preferred route before trying again.');
  expect(lostStatus).toBe(200);
  await expect(save).toBeDisabled();await expect(destination).toHaveValue('Dire Dawa, Ethiopia');
  await refresh.click();
  await expect(alert).toContainText('Could not load workspace details. Please try again.');
  await expect(resume).toHaveCount(0);await expect(save).toBeDisabled();
  expect(await routes()).toMatchObject([{id:initial[0].id,corridor_revision:2,route_points_json:[{label:'Addis Ababa, Ethiopia'},{label:'Dire Dawa, Ethiopia'}]}]);
  await screenshot(page,alert,info.outputPath('preferred-route-unknown-read-failed.png'));

  failedRead=false;
  await refresh.click();
  await expect(resume).toBeVisible();await expect(save).toBeDisabled();
  const reviewStatus=section.getByRole('status').filter({hasText:'The latest preferred routes are loaded.'});
  const savedRoutes=section.getByRole('list',{name:'Preferred routes',exact:true});
  await expect(reviewStatus).toBeVisible();await expect(refresh).toHaveCount(0);
  await expect(savedRoutes.getByText('Addis Ababa, Ethiopia → Dire Dawa, Ethiopia',{exact:true})).toBeVisible();
  await expect(savedRoutes.getByText('All vehicles',{exact:true})).toBeVisible();
  await expect(savedRoutes.getByRole('button')).toHaveCount(0);
  await screenshot(page,savedRoutes,info.outputPath('preferred-route-review-before-resume.png'));
  await resume.click();
  await expect(save).toBeEnabled();await expect(destination).toHaveValue('Dire Dawa, Ethiopia');
  expect(actions).toEqual(['ADD','EDIT']);
  await section.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(section.getByText('Dire Dawa, Ethiopia',{exact:true})).toBeVisible();

  await section.getByRole('button',{name:'Edit',exact:true}).click();
  await chooseCity(section,2,'Adama');
  operation='acknowledged';
  await save.click();
  await expect(alert).toContainText('Your change is saved. Refresh to load the updated details.');
  await expect(resume).toHaveCount(0);await expect(save).toBeDisabled();
  expect(await routes()).toMatchObject([{id:initial[0].id,corridor_revision:3,route_points_json:[{label:'Addis Ababa, Ethiopia'},{label:'Adama, Ethiopia'}]}]);
  await screenshot(page,alert,info.outputPath('preferred-route-acknowledged-read-failed.png'));
  operation='normal';failedRead=false;
  await refresh.click();
  await expect(save).toHaveCount(0);
  await expect(section.getByText('Adama, Ethiopia',{exact:true})).toBeVisible();
  expect(actions).toEqual(['ADD','EDIT','EDIT']);

  await section.getByRole('button',{name:'Remove',exact:true}).click();
  const removal=page.waitForResponse(response=>new URL(response.url()).pathname===endpoint&&response.request().method()==='POST');
  const afterRemoval=page.waitForResponse(response=>new URL(response.url()).pathname===endpoint&&response.request().method()==='GET');
  const removalStarted=Date.now();
  await section.getByRole('button',{name:'Confirm removal',exact:true}).click();
  const [removed,removedRead]=await Promise.all([removal,afterRemoval]);
  expect(removed.status()).toBe(200);
  expect(await removed.json()).toEqual({id:initial[0].id});
  expect(removedRead.status()).toBe(200);
  expect(await removedRead.json()).toMatchObject({corridors:[]});
  await expect(section.getByText('Adama, Ethiopia',{exact:true})).toHaveCount(0);
  await expect(section.getByRole('button',{name:'Add preferred route',exact:true})).toBeVisible();
  expect(actions).toEqual(['ADD','EDIT','EDIT','REMOVE']);
  expect(await routes()).toHaveLength(0);
  await info.attach('preferred-corridor-removal-timing',{body:JSON.stringify({ms:Date.now()-removalStarted,writeStatus:removed.status(),readStatus:removedRead.status()}),contentType:'application/json'});

  await section.getByRole('button',{name:'Add preferred route',exact:true}).click();
  await chooseCity(section,1,'Addis Ababa');await chooseCity(section,2,'Dire Dawa');
  operation='unknown';lostStatus=0;
  await save.click();
  await expect(alert).toContainText('Refresh to check your saved preferred route before trying again.');
  expect(lostStatus).toBe(200);
  await refresh.click();
  await expect(savedRoutes.getByText('Addis Ababa, Ethiopia → Dire Dawa, Ethiopia',{exact:true})).toBeVisible();
  await expect(savedRoutes.getByText('All vehicles',{exact:true})).toBeVisible();
  await expect(resume).toBeVisible();await expect(save).toBeDisabled();
  await expect(destination).toHaveValue('Dire Dawa, Ethiopia');
  expect(actions).toEqual(['ADD','EDIT','EDIT','REMOVE','ADD']);
  expect(await routes()).toHaveLength(1);
 }finally{
  await page.goto('about:blank',{waitUntil:'commit'}).catch(()=>{});
  checked(await db.from('profile_routes').delete().eq('organization_id',owner.organization_id));
  checked(await db.from('audit_logs').delete().eq('actor_user_id',owner.id));
  checked(await db.auth.admin.deleteUser(owner.id));
  checked(await db.from('organizations').delete().eq('id',owner.organization_id));
 }
});
