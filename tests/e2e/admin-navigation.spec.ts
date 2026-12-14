import {expect,test} from './browser-test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import type {Page,Request,Response} from 'playwright-core';

import {auditLogin,auditOpenShipmentTask} from './audit-helpers';
async function loginAsAdministrator(page:any){await auditLogin(page,'admin@loadgistic.local');}

const inventoryViews=['WORKSPACES','USERS','TRUCKS','DRIVERS','TRACKING','CAPACITY','ROUTES'] as const;
type NavigationView='OVERVIEW'|'MENU'|typeof inventoryViews[number];
type NavigationTask='LOGIN'|'OPEN_MORE'|'OPEN_LIST'|'OPEN_DETAIL';
type NavigationTiming={task:NavigationTask;view:NavigationView;startedAt:number};

function recordAdminNavigation(page:Page,baseURL:string|undefined){
  const origin=baseURL?new URL(baseURL).origin:null;
  const receipts:{task:NavigationTask;view:NavigationView;phase:'request'|'response'|'failed'|'requestfinished';elapsedMs:number;status:number|null}[]=[];
  const pending=new Map<Request,NavigationTiming>();
  let active:NavigationTiming={task:'LOGIN',view:'OVERVIEW',startedAt:Date.now()};
  const record=(timing:NavigationTiming,phase:'request'|'response'|'failed'|'requestfinished',status:number|null=null)=>{
    if(receipts.length<200)receipts.push({task:timing.task,view:timing.view,phase,elapsedMs:Math.max(0,Date.now()-timing.startedAt),status});
  };
  const request=(request:Request)=>{
    const url=new URL(request.url());
    if(url.origin!==origin||request.method()!=='GET'||(!request.isNavigationRequest()&&!url.searchParams.has('_rsc')))return;
    if(!/^\/(?:admin(?:\/operations(?:\/(?:workspaces|users|trucks|drivers|tracking|capacity|routes)\/[^/]+)?)?|app\/(?:home|menu))\/?$/.test(url.pathname)||receipts.length>=200)return;
    const timing={...active};pending.set(request,timing);record(timing,'request');
  };
  const response=(response:Response)=>{
    const timing=pending.get(response.request());
    if(timing){const status=response.status();record(timing,'response',Number.isInteger(status)&&status>=100&&status<=599?status:null);}
  };
  const failed=(request:Request)=>{const timing=pending.get(request);if(timing)record(timing,'failed');pending.delete(request);};
  const finished=(request:Request)=>{const timing=pending.get(request);if(timing)record(timing,'requestfinished');pending.delete(request);};
  page.on('request',request);page.on('response',response);page.on('requestfailed',failed);page.on('requestfinished',finished);
  return {
    task(task:NavigationTask,view:NavigationView){active={task,view,startedAt:Date.now()};},
    save(info:{outputPath:(name:string)=>string}){
      page.off('request',request);page.off('response',response);page.off('requestfailed',failed);page.off('requestfinished',finished);pending.clear();
      const output=info.outputPath('admin-navigation-timing.json');mkdirSync(dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(receipts,null,2)+'\n');
    }
  };
}

test('administrator reaches management from the shared site navigation',async({page}:{page:any})=>{
  await loginAsAdministrator(page);
  const mobile=(page.viewportSize()?.width||0)<=760;
  const primary=page.getByRole('navigation',{name:mobile?'Mobile navigation':'Site navigation'});
  await expect(primary.getByRole('link',{name:'Admin',exact:true})).toHaveAttribute('href','/admin');
  if(mobile){
    for(const [name,href] of [['Admin','/admin'],['Accounts','/admin/operations'],['Reviews','/admin/reviews']]){
      await expect(primary.getByRole('link',{name,exact:true})).toHaveAttribute('href',href);
      await expect(primary.locator(`a[href="${href}"]`)).toHaveCount(1);
    }
    for(const href of ['/admin/featured','/admin/support'])await expect(primary.locator(`a[href="${href}"]`)).toHaveCount(0);
    await primary.getByRole('button',{name:'More',exact:true}).click();
    const more=page.getByRole('dialog',{name:'More navigation'});
    for(const [name,href] of [['Featured settings','/admin/featured'],['Support','/admin/support']]){
      await expect(more.getByRole('link',{name,exact:true})).toHaveAttribute('href',href);
      await expect(more.locator(`a[href="${href}"]`)).toHaveCount(1);
    }
    for(const href of ['/admin','/admin/operations','/admin/reviews'])await expect(more.locator(`a[href="${href}"]`)).toHaveCount(0);
    await more.getByRole('button',{name:'Close menu',exact:true}).click();
  }else for(const [name,href] of [['Accounts','/admin/operations'],['Featured settings','/admin/featured'],['Reviews','/admin/reviews'],['Support','/admin/support']])
    await expect(primary.getByRole('link',{name,exact:true})).toHaveAttribute('href',href);
  await primary.getByRole('link',{name:'Accounts',exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/operations(?:\?.*)?$/,{timeout:30000});
  await expect(page.locator('.app-main')).toBeVisible({timeout:30000});
});

test('featured management previews its canonical public programme',async({page}:{page:any})=>{
  await loginAsAdministrator(page);
  await page.goto('/admin/featured');
  await page.getByRole('link',{name:'Edit programme',exact:true}).click();
  const preview=page.getByRole('link',{name:'View public programme'});
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute('href','/featured');
  await expect(page.getByRole('link',{name:'View homepage'})).toHaveCount(0);
});

test('administrator primary destinations resolve to working pages',async({page}:{page:any})=>{
  test.setTimeout(90_000); // Seven separately compiled dev-server destinations.
  await loginAsAdministrator(page);
  for(const path of ['/admin','/admin/operations','/admin/featured','/admin/devices','/admin/reviews','/admin/support','/app/menu']){
    const response=await page.goto(path);
    expect(response?.status(),`${path} returned an error status`).toBeLessThan(400);
    await expect(page.locator('.app-main')).toBeVisible();
    await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toHaveCount(0);
  }
  await page.goto('/admin/capacity-network');
  // Next can stream a 200 shell before rendering notFound; assert the final page.
  await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
  await expect(page.locator('.app-main')).toHaveCount(0);
});

test('administrator Overview exposes every core record and management area',async({page}:{page:any})=>{
  await loginAsAdministrator(page);
  const overview=page.locator('.admin-overview-page');
  await expect(overview.getByRole('heading',{name:'Platform overview'})).toBeVisible();
  await expect(overview.getByRole('link',{name:/^People and provider accounts/})).toHaveAttribute('href','/admin/operations');
  for(const [label,view] of [['Vehicles','TRUCKS'],['Drivers','DRIVERS'],['Tracking','TRACKING'],['Capacity','CAPACITY'],['Preferred route','ROUTES']])
    await expect(overview.getByRole('link',{name:new RegExp(`^${label}`)})).toHaveAttribute('href',`/admin/operations?view=${view}`);
  for(const [label,path] of [['Review Center','/admin/reviews'],['Featured & sponsors','/admin/featured'],['Team','/admin/support?tab=team'],['GPS devices','/admin/devices']])
    await expect(overview.getByRole('link',{name:new RegExp(`^${label}`)})).toHaveAttribute('href',path);
  await expect(overview.getByRole('link',{name:/^Open inbox/})).toHaveAttribute('href','/admin/support');
  await expect(overview.getByRole('link',{name:/^Private capacity/})).toHaveCount(0);
  const mobile=(page.viewportSize()?.width||0)<=760;
  const navigation=page.getByRole('navigation',{name:mobile?'Mobile navigation':'Site navigation'});
  await expect(navigation.getByRole('link',{name:'Admin',exact:true})).toHaveClass(/active/);
  await expect(navigation.getByRole('link',{name:'Accounts',exact:true})).toHaveAttribute('href','/admin/operations');
});

test('every current Operations inventory opens a real bounded record detail',async({page,baseURL}:{page:any;baseURL?:string},info:any)=>{
  test.setTimeout(120_000); // Seven inventories and their streamed record pages.
  const timing=recordAdminNavigation(page,baseURL);
  try{
  await loginAsAdministrator(page);
  const listLabels:Record<string,string>={WORKSPACES:'Workspaces',TRUCKS:'Vehicles',DRIVERS:'Driver Access',TRACKING:'Tracking list',CAPACITY:'Capacity',ROUTES:'Preferred routes'};
  for(const view of inventoryViews){
    timing.task('OPEN_LIST',view);
    // Use an explicit first page, matching the canonical inventory return URL.
    await page.goto(`/admin/operations?view=${view}&page=1`);
    const inventoryUrl=new URL(page.url());
    const detailLink=page.locator(`.admin-record-list a[href^="/admin/operations/${view.toLowerCase()}/"]`).first();
    await expect(detailLink,`${view} did not expose a detail destination`).toBeVisible();
    timing.task('OPEN_DETAIL',view);
    const destination=new URL((await detailLink.getAttribute('href'))!,page.url());
    const recordPath=(url:URL)=>url.pathname.replace(/(\/users\/)%40/i,'$1@');
    const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
    const identifier=view==='USERS'? `(?:${uuid}|@[a-z0-9][a-z0-9_-]+)` : uuid;
    expect(recordPath(destination)).toMatch(new RegExp(`^/admin/operations/${view.toLowerCase()}/${identifier}$`));
    const matchesDestination=(url:URL)=>url.origin===destination.origin&&recordPath(url)===recordPath(destination)&&url.search===destination.search;
    await Promise.all([
      page.waitForURL(matchesDestination,{waitUntil:'domcontentloaded',timeout:20000}),
      detailLink.click()
    ]);
    await expect(page).toHaveURL(matchesDestination,{timeout:20000});
    const detail=page.locator('.admin-operation-record-page');
    if(view==='USERS'){
      await expect(detail.getByRole('region',{name:'Account details',exact:true})).toBeVisible();
      await expect(detail.locator('.page-header').getByRole('link',{name:'Accounts',exact:true})).toHaveAttribute('href',inventoryUrl.pathname+inventoryUrl.search);
    }else{
      if(view==='TRACKING')await auditOpenShipmentTask(page,'Record details');
      await expect(detail.locator('.admin-operation-record-card')).toBeVisible({timeout:20000});
      if(view!=='TRACKING')await expect(detail.locator('.admin-operation-record-card').getByRole('heading',{name:'Record details'})).toBeVisible();
      if(view==='CAPACITY'){
        const card=detail.locator('.admin-operation-record-card');
        const coverage=card.locator('dl > div').filter({has:page.getByText('Coverage',{exact:true})});
        await expect(coverage.locator('dd')).toHaveText(/^(Current route|Area|Not recorded)$/);
        await expect(card.getByText('Planned coverage',{exact:true})).toHaveCount(0);
        const vehicleLink=card.getByRole('link',{name:'Open vehicle',exact:true});
        const vehicleUrl=new URL((await vehicleLink.getAttribute('href'))!,page.url());
        expect(vehicleUrl.searchParams.get('returnTo')).toBe(destination.pathname+destination.search);
        await vehicleLink.click();
        await expect(page).toHaveURL(vehicleUrl.href);
        const backToReport=detail.getByRole('link',{name:'Back',exact:true});
        await expect(backToReport).toHaveAttribute('href',destination.pathname+destination.search);
        await backToReport.click();
        await expect(page).toHaveURL(matchesDestination);
      }
    }
    if(view==='TRACKING'){
      await page.getByRole('dialog',{name:'Record details',exact:true}).getByRole('button',{name:'Overview',exact:true}).click();
      await auditOpenShipmentTask(page,'Status timeline');
      const timeline=page.getByRole('dialog',{name:'Status timeline',exact:true});await expect(timeline).toBeVisible();
      await timeline.getByRole('button',{name:'Overview',exact:true}).click();
    }
    const back=(view==='USERS'?detail.locator('.page-header'):detail).getByRole('link',{name:view==='USERS'?'Accounts':listLabels[view],exact:true});
    await expect(back).toBeVisible();
    await expect(back).toHaveAttribute('href',inventoryUrl.pathname+inventoryUrl.search);
    await Promise.all([page.waitForURL(inventoryUrl.href,{waitUntil:'domcontentloaded',timeout:20000}),back.click()]);
    await expect(page.locator('.admin-record-list')).toBeVisible();
  }
  }finally{timing.save(info);}
});
