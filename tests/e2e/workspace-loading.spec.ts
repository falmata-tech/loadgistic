import {test,expect} from './browser-test';
import {auditIdentity,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import type {Page} from 'playwright-core';

// Read the whole transition. A final screenshot alone cannot detect a document
// reload or a brief replacement of the top bar with a route skeleton.
async function watchShell(page:Page){
  await expect(page.locator('.language-picker select:visible')).toBeEnabled();
  await page.evaluate(()=>{
    const root=document.documentElement;
    root.dataset.shellWatch='stable';
    new MutationObserver(()=>{
      if(!document.querySelector('.unified-site-header')||document.querySelector('.app-route-loading')){
        root.dataset.shellWatch='lost';
      }
    }).observe(document.body,{childList:true,subtree:true});
  });
}

async function expectShell(page:Page){
  await expect(page.locator('html')).toHaveAttribute('data-shell-watch','stable');
  await expect(page.locator('.unified-site-header')).toBeVisible();
  await expect(page.locator('[data-navigation-pending]')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}

for(const member of [false,true]){
  test((member?'signed-in':'visitor')+' Discovery and Dispatch keep the shell during slow tab changes',async({page},info)=>{
    test.setTimeout(90_000);
    if(member){
      const account=await auditIdentity(localAuditService(),'network-broker@loadgistic.local');
      await localSupportLogin(page,account.id);
    }
    await page.goto(member?'/?view=directory':'/');
    await expect(page.getByTestId('transporter-directory').locator('.leaflet-container')).toBeVisible();
    await watchShell(page);
    const tabs=page.getByRole('navigation',{name:'Capacity views'});
    const dispatch=tabs.locator('a[href="/?view=private"]');
    let resume!:()=>void;
    const blocked=new Promise<void>(resolve=>{resume=resolve;});
    await page.route(url=>url.pathname==='/'&&url.searchParams.get('view')==='private',async route=>{
      if(route.request().headers().rsc)await blocked;
      await route.fallback();
    });
    try{
      await dispatch.click({noWaitAfter:true});
      const pending=page.locator('main [data-navigation-pending="map"]');
      await expect(pending.locator('.skeleton-map-canvas')).toBeVisible({timeout:6000});
      await expect(pending.locator('[role=status]')).toHaveCount(1);
      await expect(page.locator('a [data-navigation-pending]')).toHaveCount(0);
      await expect(tabs).toBeVisible();
      await expect(page.getByTestId('transporter-directory')).toBeHidden();
      await expect(page.locator('.unified-site-header')).toBeVisible();
      await page.screenshot({path:info.outputPath('switching-tab.png')});
    }finally{resume();}
    await expect(dispatch).toHaveAttribute('aria-current','page');
    await expect(page.locator('.public-map-shell')).toBeVisible({timeout:30000});
    await expectShell(page);
    await tabs.getByRole('link',{name:'Discover Transporters'}).click();
    await expect(page.getByTestId('transporter-directory')).toBeVisible();
    await expectShell(page);
    await page.goBack();
    await expect(dispatch).toHaveAttribute('aria-current','page');
    await expectShell(page);
  });
}

test('logistics directory searches, clear and Back keep the surrounding page',async({page},info)=>{
  await page.goto('/for-transporters');
  await watchShell(page);
  const directory=page.getByRole('link',{name:'Discover logistics providers',exact:true});
  let resume!:()=>void;
  const blocked=new Promise<void>(resolve=>{resume=resolve;});
  await page.route(url=>url.pathname==='/for-transporters/logistics-providers',async route=>{
    if(route.request().headers().rsc)await blocked;
    await route.fallback();
  });
  try{
    await directory.click({noWaitAfter:true});
    await expect(page.locator('main [data-navigation-pending="records"] .skeleton-items')).toBeVisible();
    await expect(page.locator('[data-public-workspace] nav')).toBeVisible();
    await expect(page.locator('[data-preview-map]')).toBeHidden();
    await page.screenshot({path:info.outputPath('loading-directory.png')});
  }finally{resume();}
  const search=page.getByRole('searchbox',{name:'Name, username, city, route or service'});
  await expect(search).toBeVisible();
  await expect(page.locator('main ul h2').first()).toBeVisible();
  await expectShell(page);
  const missing='no-such-logistics-team-755ad';
  await search.fill(missing);
  await page.route(url=>url.searchParams.get('q')===missing,async route=>{
    await new Promise(resolve=>setTimeout(resolve,800));
    await route.fallback();
  });
  await page.getByRole('button',{name:'Search',exact:true}).click({noWaitAfter:true});
  await expect(page.locator('form[aria-busy=true]')).toBeVisible();
  await expect(page.locator('main [inert] ul')).toBeVisible();
  await expect(page.locator('[data-public-workspace] nav')).toBeVisible();
  await page.screenshot({path:info.outputPath('search-in-progress.png')});
  await expect(page.getByRole('heading',{name:'No logistics providers found'})).toBeVisible();
  await expectShell(page);
  await page.getByRole('link',{name:'Clear search'}).click();
  await expect(search).toHaveValue('');
  await expect(page.locator('main ul h2').first()).toBeVisible();
  await expectShell(page);
  await page.goBack();
  await expect(search).toHaveValue(missing);
  await expectShell(page);
});

test('switching destinations supersedes an unresolved map and survives closing More',async({page},info)=>{
  await page.goto('/');
  await watchShell(page);
  let resume!:()=>void;
  const blocked=new Promise<void>(resolve=>{resume=resolve;});
  await page.route(url=>url.searchParams.get('view')==='private'||url.pathname==='/about',async route=>{
    if(route.request().headers().rsc)await blocked;
    await route.fallback();
  });
  try{
    await page.getByRole('navigation',{name:'Capacity views'}).locator('a[href="/?view=private"]').click({noWaitAfter:true});
    await expect(page.locator('main [data-navigation-pending="map"]')).toBeVisible();
    const mobile=page.getByRole('navigation',{name:'Mobile navigation'});
    if(await mobile.isVisible()){
      await mobile.getByRole('button',{name:'More'}).click();
      await page.getByRole('dialog').getByRole('link',{name:'About',exact:true}).click({noWaitAfter:true});
      await expect(page.getByRole('dialog',{name:'More navigation'})).toBeHidden();
    }else{
      await page.getByRole('navigation',{name:'Site navigation'}).getByRole('link',{name:'About',exact:true}).click({noWaitAfter:true});
    }
    await expect(page.locator('main [data-navigation-pending="article"]')).toBeVisible();
    await expect(page.locator('[data-navigation-pending]')).toHaveCount(1);
    await expect(page.locator('.unified-site-header')).toBeVisible();
    await page.screenshot({path:info.outputPath('superseding-destination.png')});
  }finally{resume();}
  await expect(page.locator('main.about-page h1')).toBeVisible();
  await expectShell(page);
});
