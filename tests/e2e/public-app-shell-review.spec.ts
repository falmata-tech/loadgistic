import {capacityIntroduction} from '../../src/lib/platform-copy.js';
import {test,expect} from './browser-test';
import fs from 'node:fs';
import path from 'node:path';

test('desktop maps reserve company footer space and compact pages show company information in About',async({page}:{page:any})=>{
  // This layout case visits several map routes and viewports; latency has a
  // separate gate, so allow tile loading without masking geometry failures.
  test.setTimeout(90_000);
  await page.goto('/',{waitUntil:'domcontentloaded'});
  const footer=page.locator('body>.site-copyright');
  const compact=page.viewportSize().width<=760;
  if(compact)await expect(footer).toBeHidden();else await expect(footer).toBeVisible();
  await page.locator('.leaflet-control-attribution').waitFor();
  const fits=await page.evaluate(()=>{
    const box=(selector:string)=>document.querySelector(selector)?.getBoundingClientRect();
    const footer=box('.site-copyright'),map=box('[data-testid="transporter-directory"] .leaflet-container'),attribution=box('.leaflet-control-attribution'),navigation=box('.public-mobile-nav');
    const contentEnd=innerWidth<=760?navigation?.top:footer?.top;
    return Boolean(contentEnd&&map&&attribution&&map.bottom<=contentEnd+1&&attribution.bottom<=map.bottom+1&&document.documentElement.scrollWidth<=innerWidth+2&&document.documentElement.scrollHeight<=innerHeight+2);
  });
  expect(fits).toBe(true);
  await page.goto('/about',{waitUntil:'domcontentloaded'});
  await expect(footer).toBeVisible();
  await expect(footer).toContainText(`© ${new Date().getFullYear()} MarketVision Technology`);
  await expect(footer).toContainText('Jigjiga, Somali Region, Ethiopia');
  const company=footer.getByRole('link',{name:'MarketVision Technology',exact:true});
  await expect(company).toHaveAttribute('href','https://marketvisiontech.com/');
  await company.scrollIntoViewIfNeeded();
  await expect(company).toBeInViewport();
  await company.click({trial:true});
  await page.goto('/track',{waitUntil:'domcontentloaded'});
  if(compact)await expect(footer).toBeHidden();else await expect(footer).toBeVisible();
  const action=page.getByRole('link',{name:'Sign in to view your shipments'});
  await expect(action).toBeVisible();
  expect(await page.evaluate(()=>{
    const button=document.querySelector('.tracking-unlock-panel .tracking-account-link')?.getBoundingClientRect();
    const panel=document.querySelector('.tracking-unlock-panel')?.getBoundingClientRect();
    const contentEnd=document.querySelector(innerWidth<=760?'.public-mobile-nav':'.site-copyright')?.getBoundingClientRect().top;
    const stage=document.querySelector('.tracking-entry-stage')?.getBoundingClientRect();
    return Boolean(button&&panel&&contentEnd&&stage&&button.bottom<=panel.bottom+1&&stage.bottom<=contentEnd+1);
  })).toBe(true);
  for(const [width,height] of [[320,568],[844,390]]){
    await page.setViewportSize({width,height});
    await page.goto('/',{waitUntil:'domcontentloaded'});
    const directory=page.getByTestId('transporter-directory');
    await expect(directory.locator('.leaflet-control-attribution')).toBeVisible();
    await directory.locator('.leaflet-control-attribution').scrollIntoViewIfNeeded();
    await expect(directory.locator('.leaflet-control-attribution')).toBeInViewport();
    if(width===320){
      const filter=directory.getByRole('button',{name:'Directory filters',exact:true});
      await expect(filter).toBeInViewport();
      expect((await filter.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
    if(width<=760)await expect(footer).toBeHidden();else await expect(footer).toBeVisible();
    await page.locator('.leaflet-control-attribution').waitFor();
    await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
    await page.locator('main').evaluate((element:HTMLElement)=>{element.scrollTop=element.scrollHeight;});
    const signup=page.getByTestId('private-capacity-entry').getByRole('link',{name:'Build your own network',exact:true});
    await expect(signup).toHaveAttribute('href','/signup?audience=BUSINESS');
    await expect.poll(()=>page.evaluate(()=>{
      const box=(selector:string)=>document.querySelector(selector)?.getBoundingClientRect();
      const map=box('.public-map-canvas'),contentEnd=box(innerWidth<=760?'.public-mobile-nav':'.site-copyright')?.top,attribution=box('.leaflet-control-attribution'),controls=box('.capacity-map-controls');
      const action=document.querySelector('[data-testid="private-capacity-entry"] > div > a[href="/signup?audience=BUSINESS"]');
      const actionBox=action?.getBoundingClientRect(),signupBox=action?.parentElement?.getBoundingClientRect();
      const main=document.querySelector('main');
      const canReachSignup=Boolean(main&&(main.scrollHeight<=main.clientHeight+2||['auto','scroll'].includes(getComputedStyle(main).overflowY)));
      return {
        mapAboveSignup:Boolean(map&&signupBox&&map.bottom<=signupBox.top+1),
        signupClear:Boolean(signupBox&&contentEnd&&signupBox.bottom<=contentEnd+1),
        attributionContained:Boolean(attribution&&map&&attribution.bottom<=map.bottom+1),
        controlsReachable:Boolean(controls&&controls.height>=44),
        usableMap:Boolean(map&&controls&&attribution&&map.height>=controls.height+attribution.height+50),
        noDocumentOverflow:document.documentElement.scrollHeight<=innerHeight+2&&document.documentElement.scrollWidth<=innerWidth+2,
        canReachSignup,
        signupActionFits:Boolean(actionBox&&signupBox&&actionBox.height>=44&&actionBox.left>=signupBox.left-1&&actionBox.right<=signupBox.right+1)
      };
    })).toEqual({mapAboveSignup:true,signupClear:true,attributionContained:true,controlsReachable:true,usableMap:true,noDocumentOverflow:true,canReachSignup:true,signupActionFits:true});
    await expect(signup).toBeInViewport();
    await expect(page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true})).toBeInViewport();
    await page.goto('/track',{waitUntil:'domcontentloaded'});
    await page.locator('.leaflet-control-attribution').waitFor();
    await expect.poll(()=>page.evaluate(()=>{
      const box=(selector:string)=>document.querySelector(selector)?.getBoundingClientRect();
      const action=box('.tracking-unlock-panel .auth-primary-action'),panel=box('.tracking-unlock-panel'),stage=box('.tracking-entry-stage'),contentEnd=box(innerWidth<=760?'.public-mobile-nav':'.site-copyright')?.top,attribution=box('.leaflet-control-attribution');
      return {present:Boolean(action&&panel&&stage&&contentEnd&&attribution),touchTarget:Boolean(action&&action.height>=44),actionFitsPanel:Boolean(action&&panel&&action.bottom<=panel.bottom+1),stageClear:Boolean(stage&&contentEnd&&stage.bottom<=contentEnd+1),attributionFitsStage:Boolean(attribution&&stage&&attribution.bottom<=stage.bottom+1),verticalFit:document.documentElement.scrollHeight<=innerHeight+2,horizontalFit:document.documentElement.scrollWidth<=innerWidth+2};
    }),{timeout:15_000}).toMatchObject({present:true,touchTarget:true,actionFitsPanel:true,stageClear:true,attributionFitsStage:true,verticalFit:true,horizontalFit:true});
  }
});

test('capture focused public application shell review',async({page}:{page:any})=>{
  test.skip(process.env.CAPTURE_VISUAL_REVIEW!=='1','Focused visual capture only');
  const output=path.resolve(process.cwd(),'artifacts/public-app-shell-v3');
  fs.mkdirSync(output,{recursive:true});
  const project=test.info().project.name;

  await page.goto('/?view=private');
  await expect(page.getByRole('heading',{name:capacityIntroduction.privatePreviewTitle,level:1,exact:true})).toHaveCount(1);
  await expect(page.getByRole('heading',{name:capacityIntroduction.privatePreviewTitle,level:1,exact:true})).toBeVisible();
  await expect(page.locator('.map-workspace-heading')).toHaveCount(0);
  await expect(page.locator('.public-capacity-map')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollHeight<=window.innerHeight+2)).toBe(true);
  const introduction=await page.locator('.market-introduction').boundingBox();
  const map=await page.locator('.public-map-canvas').boundingBox();
  const controls=await page.locator('.capacity-map-controls').boundingBox();
  expect(introduction&&map&&controls).toBeTruthy();
  expect(map!.y).toBeGreaterThanOrEqual(introduction!.y+introduction!.height-1);
  expect(controls!.x).toBeGreaterThanOrEqual(map!.x);
  expect(controls!.x+controls!.width).toBeLessThanOrEqual(map!.x+map!.width);
  expect(controls!.y).toBeGreaterThanOrEqual(map!.y);
  expect(controls!.y+controls!.height).toBeLessThanOrEqual(map!.y+map!.height);
  await page.getByRole('button',{name:'Vehicle filters',exact:true}).click({trial:true});
  await page.screenshot({path:path.join(output,`${project}-market.png`),fullPage:false});

  const navigation=(page.viewportSize()?.width||0)>760?page.getByRole('navigation',{name:'Site navigation'}):page.getByRole('navigation',{name:'Mobile navigation'});
  await navigation.getByRole('link',{name:'Featured',exact:true}).click();
  await expect(page).toHaveURL(/\/featured$/);
  await expect(page.locator('.featured-board-surface')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollHeight<=window.innerHeight+2)).toBe(true);
  if((page.viewportSize()?.width||0)<=520){
    const sponsor=page.locator('.expo-sponsored-rail');
    if(await sponsor.count()){
      const sponsorBox=await sponsor.boundingBox();
      for(const card of await sponsor.locator('.expo-sponsored-card').all())expect((await card.boundingBox())?.width||0).toBeLessThanOrEqual((sponsorBox?.width||0)-12);
    }
  }
  await page.screenshot({path:path.join(output,`${project}-featured.png`),fullPage:false});
});
