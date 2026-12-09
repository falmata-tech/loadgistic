import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {test,expect} from './browser-test';
import {auditIdentity,checked,localAuditService,auditOpenShipmentTask} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {trackingFixtureLoopback} from './tracking-session-fixtures';

test('shipment owner focuses one record, opens bounded tasks and returns to the same row',async({page},info)=>{
 test.setTimeout(120000);const width=info.project.name.includes('mobile')?320:1440;
 await page.setViewportSize({width,height:width===320?800:960});
 await page.context().setExtraHTTPHeaders({'x-forwarded-for':trackingFixtureLoopback(randomUUID().slice(0,8))});
 const db=localAuditService(),actor=await auditIdentity(db,'network-broker@loadgistic.local');
 const workspace=checked(await db.rpc('business_workspace_context',{actor_user_id:actor.id})).selectedWorkspaceId;
 expect(workspace).toBeTruthy();const logout=await localSupportLogin(page,actor.id),outcomes:any[]=[];
 const reply=await page.request.get('/api/tracking/sessions?workspaceId='+workspace);expect(reply.status()).toBe(200);
 const payload=await reply.json(),rows=payload.data.sessions.filter((row:any)=>row.shipmentId);expect(rows.length).toBeGreaterThan(0);
 async function capture(name:string){await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});}
 try{
  await page.goto('/app/business/tracking');
  const row=page.locator(`[data-tracking-session="${rows[0].id}"]`);await expect(row).toBeVisible();await row.click();
  const record=page.getByTestId('tracking-session-record');await expect(record.getByRole('heading',{name:rows[0].reference,exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Create Tracking session',exact:true})).toHaveCount(0);
  await expect(page.getByTestId('tracking-map-workspace')).toBeVisible();await expect.poll(()=>page.locator('.leaflet-tile-loaded').count(),{timeout:20000}).toBeGreaterThan(0);
  // Agreement content belongs to its task, not a second form under the map.
  await expect(record.locator(':scope > section.card')).toHaveCount(0);
  const height=await record.evaluate(el=>Math.round(el.getBoundingClientRect().height));expect(height).toBeLessThan(width===320?1100:1200);outcomes.push({kind:'owner',height});await capture('owner-overview-'+width);
  const cargo=record.locator('header p[title]').first(),originalCargo=await cargo.innerText();
  const longCargo=('Palletized locally produced goods with handling instructions. '.repeat(10)).slice(0,500);
  // Layout stress only: the saved record and its full Details remain unchanged.
  await cargo.evaluate((element,value)=>{element.textContent=value;element.setAttribute('title',value);},longCargo);
  expect(await cargo.evaluate(el=>el.getBoundingClientRect().height)).toBeLessThan(50);
  await capture('owner-long-cargo-preview-'+width);
  await cargo.evaluate((element,value)=>{element.textContent=value;element.setAttribute('title',value);},originalCargo);
  await auditOpenShipmentTask(page,'Shipment details');let details=page.getByRole('dialog',{name:'Shipment details',exact:true});await expect(details).toBeVisible();await capture('owner-details-'+width);
  const agreement=details.getByRole('button',{name:'Tracking agreement',exact:true});
  if(await agreement.count()){
   await agreement.click();const task=page.getByRole('dialog',{name:'Tracking agreement',exact:true});await expect(task).toBeVisible();const propose=task.getByRole('button',{name:/Propose .*reporting window/});
   if(await propose.isVisible()){await propose.click();const note=task.getByLabel('Handling or handover instructions',{exact:true});if(await note.count()){await note.fill('Unsaved local review note');await task.getByRole('button',{name:'Shipment details',exact:true}).click();await agreement.click();await expect(note).toHaveValue('Unsaved local review note');await task.getByRole('button',{name:'Cancel',exact:true}).click();}}
   if(await task.isVisible())await task.getByRole('button',{name:'Shipment details',exact:true}).click();await expect(details).toBeVisible();await expect(agreement).toBeFocused();
  }
  await details.getByRole('button',{name:'Tracking activity',exact:true}).click();const activity=page.getByRole('dialog',{name:'Tracking activity',exact:true});await expect(activity).toBeVisible();await activity.getByRole('button',{name:'Close',exact:true}).click();await expect(details).toBeVisible();await expect(details.getByRole('button',{name:'Tracking activity',exact:true})).toBeFocused();await details.getByRole('button',{name:'Overview',exact:true}).click();
  for(const label of ['Shipment progress','Customer links']){const button=record.getByRole('button',{name:label,exact:true});if(await button.count()){await button.click();const task=page.getByRole('dialog',{name:label,exact:true});await expect(task).toBeVisible();await capture('owner-'+label.replaceAll(' ','-')+'-'+width);await task.getByRole('button',{name:'Close',exact:true}).click();await expect(button).toBeFocused();}}
  if(width===320){const catalog=JSON.parse(readFileSync('src/lib/i18n/messages/om.json','utf8'));await page.context().addCookies([{name:'loadgistic_language',value:'om',url:'http://127.0.0.1:3100'}]);await page.reload();await page.locator(`[data-tracking-session="${rows[0].id}"]`).click();await expect(record.getByRole('heading',{name:rows[0].reference,exact:true})).toBeVisible();await capture('owner-overview-om-'+width);await auditOpenShipmentTask(page,'Shipment details');details=page.getByRole('dialog',{name:catalog['Shipment details'],exact:true});await capture('owner-details-om-'+width);await details.getByRole('button',{name:catalog.Overview,exact:true}).click();await page.getByRole('button',{name:catalog.Back,exact:true}).click();await expect(page.locator(`[data-tracking-session="${rows[0].id}"]`)).toBeFocused();}
  else{await page.getByRole('button',{name:'Back',exact:true}).click();await expect(row).toBeFocused();}
  writeFileSync(info.outputPath('owner-layout-outcomes.json'),JSON.stringify({width,outcomes,shipmentMutations:false,ordinaryAccessActivityMayBeRecorded:true},null,2));
 }finally{await page.goto('about:blank');await logout();}
});
