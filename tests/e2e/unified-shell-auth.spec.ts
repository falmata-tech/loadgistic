import {test,expect} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {expectBalancedProviderHomeTabs} from './provider-home-tabs-helper';

test('one shell gains account navigation after sign-in and returns to Capacity after sign-out',async({page},info)=>{
 test.setTimeout(120_000);
 await page.goto('/');
 const header=page.locator('header.unified-site-header'),footer=page.locator('body>.site-copyright');
 const compact=info.project.name==='mobile-chromium';
 if(compact)await expect(footer).toBeHidden();
 else await expect(footer).toBeVisible();
 await expect(header.getByRole('link',{name:'Sign in'})).toBeVisible();
 const visitorNavigation=page.getByRole('navigation',{name:info.project.name==='mobile-chromium'?'Mobile navigation':'Site navigation'});
 await expect(visitorNavigation.getByRole('link',{name:'Track',exact:true})).toBeVisible();
 if(info.project.name==='desktop-chromium')await expect(visitorNavigation.getByRole('link',{name:'Transport Network'})).toBeVisible();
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
 try{
 await localSupportLogin(page,actor.id);
 await page.goto('/');
 await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
 const homeTabs=page.getByRole('navigation',{name:'Home views'});
 await expect(homeTabs.getByRole('link',{name:'Manage vehicles',exact:true})).toHaveAttribute('aria-current','page');
 await expectBalancedProviderHomeTabs(page,homeTabs,'link',['Manage vehicles','Find New Transporters']);
 await expect(header.locator('summary[aria-label="Account"]')).toBeVisible();
 const accountNavigation=page.getByRole('navigation',{name:info.project.name==='mobile-chromium'?'Mobile navigation':'Site navigation'});
 await expect(accountNavigation.getByRole('link',{name:'Home'})).toHaveCount(1);
 await expect(accountNavigation.getByRole('link',{name:'Transport Network'})).toHaveCount(0);
 await expect(accountNavigation.getByRole('link',{name:'Network'})).toHaveCount(1);
 for(const name of ['Shared with you','Your Dispatch Network'])await expect(accountNavigation.getByRole('link',{name,exact:true})).toHaveCount(0);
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
 await header.getByRole('button',{name:'Log out'}).click();
 await expect(page).toHaveURL(url=>url.pathname==='/',{timeout:30_000});
 await expect(header.getByRole('link',{name:'Sign in'})).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Site navigation'}).getByRole('link',{name:'Network',exact:true})).toHaveCount(0);
 await expect(page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Your Dispatch Network',exact:true})).toBeVisible();
 await expect(visitorNavigation.getByRole('link',{name:'Track',exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('unified-shell-signed-out.png')});
 }finally{
  await page.goto('about:blank');
  checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
  checked(await service.auth.admin.deleteUser(actor.id));
 }
});
