import {test,expect} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {writeFileSync} from 'node:fs';

test('one shell gains account navigation after sign-in and returns to Capacity after sign-out',async({page},info)=>{
 test.setTimeout(120_000);
 await page.goto('/');
 const header=page.locator('header.unified-site-header'),footer=page.locator('body>.site-copyright');
 const compact=info.project.name==='mobile-chromium';
 if(compact)await expect(footer).toBeHidden();
 else await expect(footer).toBeVisible();
 await expect(header.getByRole('link',{name:'Sign in'})).toBeVisible();
 const visitorNavigation=page.getByRole('navigation',{name:info.project.name==='mobile-chromium'?'Mobile navigation':'Site navigation'});
 for(const name of ['For Logistics Providers','For Transporters'])await expect(visitorNavigation.getByRole('link',{name,exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Network',exact:true})).toHaveCount(0);
 await expect(page.getByRole('navigation',{name:'Switch view'})).toHaveCount(0);
 await page.goto('/login');
 await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Sign up'})).toBeVisible();
 await expect(page.getByRole('radio',{name:/Shipper/})).toHaveCount(0);
 await page.goto('/signup');
 await expect(page.getByRole('heading',{name:'Create an account'})).toBeVisible();
 await expect(page.getByRole('radio',{name:'Plan freight with your transporters'})).toBeVisible();
 await expect(page.getByRole('radio',{name:'Manage vehicles and share capacity'})).toBeVisible();
 const service=localAuditService(),actor=await auditProvider(service,'shell-nav');
 let workflowError:unknown;
 try{
 writeFileSync(info.outputPath('owned-shell-fixture.private.json'),JSON.stringify({actorId:actor.id,providerId:actor.provider_profile_id}),{mode:0o600});
 await localSupportLogin(page,actor.id);
 await page.goto('/');
 await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
 await expect(page.getByTestId('provider-home')).toHaveAttribute('data-view','vehicles');
 await expect(page.getByRole('navigation',{name:'Home views'})).toHaveCount(0);
 await expect(header.locator('summary[aria-label="Account"]')).toBeVisible();
 const accountNavigation=page.getByRole('navigation',{name:info.project.name==='mobile-chromium'?'Mobile navigation':'Site navigation'});
 await expect(accountNavigation.getByRole('link',{name:'Home'})).toHaveCount(1);
 await expect(accountNavigation.getByRole('link',{name:'Transport Network'})).toHaveCount(0);
 await expect(accountNavigation.getByRole('link',{name:'Manage partners',exact:true})).toHaveCount(1);
 await expect(accountNavigation.getByRole('link',{name:'Manage partners',exact:true})).toHaveAttribute('href','/app/network');
 for(const name of ['Shared with you','Dispatch Vehicles'])await expect(accountNavigation.getByRole('link',{name,exact:true})).toHaveCount(0);
 await page.screenshot({path:info.outputPath('unified-shell-signed-in.png')});
 await expect(page.getByRole('navigation',{name:'Switch view'})).toHaveCount(0);
 await expect(page.getByRole('navigation',{name:'Capacity views'})).toHaveCount(0);
 await page.goto('/?view=private');
 await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
 await page.goto('/app/home');
 await expect(page).toHaveURL(/\/app\/home\/vehicles$/,{timeout:30_000});
 await expect(page.locator('.unified-app-main [data-view="vehicles"]')).toBeVisible();
 await accountNavigation.getByRole('link',{name:'Home',exact:true}).click();
 await expect(page).toHaveURL(/\/app\/home\/vehicles$/,{timeout:30_000});
 if(compact){
  await expect(footer).toBeHidden();
  await expect(accountNavigation).toBeVisible();
 }else await expect(footer).toBeVisible();
 const bottomEdge=compact?accountNavigation:footer;
 expect(await bottomEdge.evaluate(element=>{
  const bounds=element.getBoundingClientRect();
  return bounds.bottom<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+2&&document.documentElement.scrollHeight<=innerHeight+2;
 })).toBe(true);
 await page.goto('/app/network');
 await expect(page.locator('header.unified-site-header')).toBeVisible();
 await expect(page.locator('.app-topbar')).toHaveCount(0);
 await expect(footer).toHaveCount(1);
 if(compact)await expect(footer).toBeHidden();
 else{
  await expect(footer).toBeVisible();
  await expect(footer.getByRole('link',{name:'MarketVision Technology',exact:true})).toHaveAttribute('href','https://marketvisiontech.com/');
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2)).toBe(true);
 await header.locator('summary[aria-label="Account"]').click();
 await header.getByRole('button',{name:'Sign out'}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/',{timeout:30_000});
 await expect(header.getByRole('link',{name:'Sign in'})).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Site navigation'}).getByRole('link',{name:'Network',exact:true})).toHaveCount(0);
 await expect(page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch Vehicles',exact:true})).toBeVisible();
 if(compact){
  await visitorNavigation.getByRole('button',{name:'More',exact:true}).click();
  const menu=page.getByRole('dialog',{name:'More navigation',exact:true});
  await expect(menu.getByRole('link',{name:'Track a shipment',exact:true})).toBeVisible();
  await menu.getByRole('button',{name:'Close menu',exact:true}).click();
 }else await expect(visitorNavigation.getByRole('link',{name:'Track a shipment',exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('unified-shell-signed-out.png')});
 }catch(error){
  workflowError=error;
  throw error;
 }finally{
  await page.close().catch(()=>{info.annotations.push({type:'browser-cleanup',description:'Page was unavailable during fixture cleanup.'});});
  try{
   checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
   checked(await service.auth.admin.deleteUser(actor.id));
   expect(checked(await service.from('profiles').select('id').eq('id',actor.id))).toHaveLength(0);
  }catch(cleanupError){
   if(workflowError)throw new AggregateError([workflowError,cleanupError],'Shell workflow and fixture cleanup failed');
   throw cleanupError;
  }
 }
});
