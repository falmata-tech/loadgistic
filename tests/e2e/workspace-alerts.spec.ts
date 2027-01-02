import {test,expect} from './browser-test';
import {auditIdentity,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

const id='10000000-0000-4000-8000-000000000001';
for(const customer of [false,true]){
 test((customer?'logistics team':'transporter')+' sees only current-workspace tasks and opens its own inbox',async({page})=>{
  test.setTimeout(120000);
  const actor=await auditIdentity(localAuditService(),customer?'network-broker@loadgistic.local':'transporter@loadgistic.local');
  const logout=await localSupportLogin(page,actor.id);
  let workspaceId:string|null=null,stale=false;
  try{
   // First require a successful, correctly scoped local read. Then inject pending
   // rows for display without creating requests between the shared examples.
   await page.route(url=>url.pathname==='/api/notifications/tasks',async route=>{
    expect(new URL(route.request().url()).searchParams.get('agreements')).toBe('1');
    const response=await route.fetch();
    if(!response.ok()){await route.fulfill({response});return;}
    const body=await response.json();
    expect(body.actorId).toBe(actor.id);
    if(customer)expect(body.workspaceId).toMatch(/^[\da-f-]{36}$/i);
    else expect(body.workspaceId).toBeNull();
    workspaceId=body.workspaceId;
    const kinds=['PARTNER_REQUEST','VEHICLE_OFFER','SHIFT_REVIEW',...customer?[]:['PHOTO_REQUEST','SHIPMENT_REQUEST']];
    await route.fulfill({json:{actorId:stale?id:body.actorId,workspaceId,
     items:kinds.map((kind,index)=>({kind,workspaceId,id:id.slice(0,-1)+index,updatedAt:'2026-12-27T12:00:00Z'}))}});
   });
   const open=async()=>{
    await page.goto(customer?'/app/business/account':'/app/home/vehicles',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:/^Updates/}).first().click();
    return page.getByRole('dialog',{name:'Updates'});
   };
   const dialog=await open();
   const partners=dialog.getByRole('link',{name:/Incoming request.*Manage partners/});
   // Includes one bounded retry when the first 15s read times out on a cold server.
   await expect(partners).toBeVisible({timeout:40000});
   const target='/app/network'+(workspaceId?'?workspace='+workspaceId:'');
   await expect(partners).toHaveAttribute('href',target);
   for(const name of [/Vehicle agreement.*Manage partners/,/Tracking interruption.*Manage partners/]){
    await expect(dialog.getByRole('link',{name})).toHaveAttribute('href',target);
   }
   const photos=dialog.getByRole('link',{name:/New photo requested/});
   const shipments=dialog.getByRole('link',{name:/Tracking requests.*Open Tracking/});
   if(customer){
    await expect(photos).toHaveCount(0);await expect(shipments).toHaveCount(0);
   }else{
    await expect(photos).toHaveAttribute('href','/app/home');
    await expect(shipments).toHaveAttribute('href','/app/provider-shipments');
   }
   await partners.click();
   await expect(page).toHaveURL(url=>url.pathname+url.search===target);
   await expect(page.getByRole('heading',{name:'Manage partners',exact:true}).first()).toBeVisible();
   stale=true;
   const denied=await open();
   await expect(denied.getByRole('status').filter({hasText:'Updates paused'})).toBeVisible();
   await expect(denied.getByText('No updates yet.')).toHaveCount(0);
   await expect(denied.getByRole('link',{name:/Incoming request.*Manage partners/})).toHaveCount(0);
  }finally{
   await page.unrouteAll({behavior:'wait'});await logout();
  }
 });
}
