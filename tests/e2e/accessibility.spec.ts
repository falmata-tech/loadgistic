import AxeBuilder from '@axe-core/playwright';
import type {Route} from 'playwright-core';
import { expect, test } from './browser-test';
import {auditLogin} from './audit-helpers';

type Page = any;

test.setTimeout(120_000);

async function login(page: Page, email: string, destination = '/app/home') {
  // This suite tests workspace accessibility, not the optional fixture widget.
  // Use an actual caller-bound managed session, as the workflow suites do.
  const currentRoute=destination==='/app/fleet'?'/app/home/vehicles':destination==='/app/menu'?'/app/more':destination;
  await auditLogin(page,email,currentRoute);
  // The fleet fixture manages vehicles without driving one. Home streams a
  // redirect after its first shell; a prefix match can pass before it finishes
  // and leave Axe running inside the document that is about to be replaced.
  const finalRoute=email==='transporter@loadgistic.local'&&currentRoute==='/app/home'
    ?'/app/home/vehicles':currentRoute;
  await expect(page).toHaveURL((url:URL)=>url.pathname===finalRoute,{timeout:20_000});
  await page.waitForLoadState('domcontentloaded');
  await expect(page.locator('.app-main')).toBeVisible();
}

async function waitForPage(page: Page) {
  await page.waitForLoadState('domcontentloaded');
  await expect(page.locator('main .surface-skeleton')).toHaveCount(0,{timeout:20_000});
  await expect(page.locator('.loading-map:visible')).toHaveCount(0,{timeout:20_000});
  await page.waitForTimeout(250);
}

async function visitPublicRoute(page:Page,route:string){
  await page.goto(route);
  // App Router can stream a shell before its server redirect completes. Assert
  // Login's redirect before inspecting the destination's DOM or accessibility.
  if(route==='/apply')await expect(page).toHaveURL(/\/login$/,{timeout:20_000});
  // next.config rewrites handles internally while retaining the public URL.
  if(route.startsWith('/@')){
    await expect(page).toHaveURL((url:URL)=>url.pathname===route);
    await expect(page.locator('.provider-site-identity h1')).toBeVisible({timeout:20_000});
  }
  await waitForPage(page);
}

async function expectNoHorizontalOverflow(page:Page,label:string){
  const metrics=await page.evaluate(()=>({
    client:document.documentElement.clientWidth,
    scroll:document.documentElement.scrollWidth
  }));
  expect(metrics.scroll,`${label} has horizontal document overflow`).toBeLessThanOrEqual(metrics.client+1);
}

async function expectMinimumTarget(locator:any,label:string){
  await expect(locator).toBeVisible();
  const box=await locator.boundingBox();
  expect(box,`${label} has no measurable target`).not.toBeNull();
  expect(box!.width,`${label} is narrower than 44 CSS pixels`).toBeGreaterThanOrEqual(44);
  expect(box!.height,`${label} is shorter than 44 CSS pixels`).toBeGreaterThanOrEqual(44);
}

async function expectAccessible(page: Page, label: string) {
  await waitForPage(page);
  const result = await test.step('accessibility: primary axe',()=>new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .disableRules(['target-size'])
    .analyze());
  const targetSizeResult = await test.step('accessibility: target size axe',()=>new AxeBuilder({ page })
    .withRules(['target-size'])
    // Leaflet markers are large spatial controls, but may straddle the current
    // viewport or overlap while a cluster separates during zoom. Their own
    // marker and cluster treatments retain large pointer targets.
    .exclude('.leaflet-marker-pane')
    .analyze());
  await test.step('accessibility: assert results',()=>{
    const blocking = [...result.violations, ...targetSizeResult.violations].filter(violation =>
      violation.impact === 'serious' || violation.impact === 'critical'
    );
    expect(blocking, `${label} serious/critical accessibility violations:\n${blocking.map(violation =>
      `${violation.id}: ${violation.help}\n${violation.nodes.map(node => `  ${node.target.join(' ')} — ${node.failureSummary}`).join('\n')}`
    ).join('\n')}`).toEqual([]);
  });
}

for(const route of ['/', '/shared-capacity', '/featured', '/about', '/privacy', '/terms', '/track', '/login', '/apply', '/@blueline-transport']){
  test(`public route ${route} has no serious accessibility violations`, async ({ page }: { page: Page }) => {
    await visitPublicRoute(page,route);
    await expectAccessible(page, route);
  });
}

test('unified account access keeps one responsive and touch-sized task',async({page}:{page:Page})=>{
  for(const viewport of [
    {width:1440,height:900,label:'desktop'},
    {width:640,height:800,label:'reflow'},
    {width:320,height:720,label:'phone'}
  ]){
    await page.setViewportSize({width:viewport.width,height:viewport.height});
    await page.goto('/login');
    await waitForPage(page);

    await expect(page.locator('main h1')).toHaveCount(1);
    const emailForm=page.getByTestId('email-code-request-form');
    const email=emailForm.locator('input[type="email"]');
    const emailAction=emailForm.getByRole('button',{name:/email.*code|continue.*email/i});
    const google=page.getByRole('button',{name:'Continue with Google'});
    const back=page.locator('main').getByRole('link',{name:'Discover Transporters',exact:true});
    await expect(emailForm).toBeVisible();
    await expect(google).toHaveCount(0);
    await expect(page.locator('.auth-context-panel')).toHaveCount(0);

    const descriptionIds=(await email.getAttribute('aria-describedby'))?.trim().split(/\s+/).filter(Boolean)||[];
    expect(descriptionIds,`${viewport.label} email guidance is not associated with its field`).not.toHaveLength(0);
    for(const id of descriptionIds)await expect(page.locator(`[id=${JSON.stringify(id)}]`)).toBeVisible();

    await expectMinimumTarget(email,`${viewport.label} email field`);
    await expectMinimumTarget(emailAction,`${viewport.label} email action`);
    await expectMinimumTarget(back,`${viewport.label} Market return`);
    await emailAction.focus();
    await expect(emailAction).toBeFocused();

    const localInbox=page.getByRole('link',{name:/email inbox/i}).first();
    if(await localInbox.isVisible())await expectMinimumTarget(localInbox,`${viewport.label} local inbox link`);
    const fixtureDisclosure=page.locator('details.auth-fixture-login>summary');
    if(await fixtureDisclosure.isVisible())await expectMinimumTarget(fixtureDisclosure,`${viewport.label} fixture disclosure`);

    await expect(page.getByRole('link',{name:/Create a transporter account|Join/i})).toHaveCount(0);
    await expectNoHorizontalOverflow(page,`${viewport.label} account access`);

    if(viewport.width<=760){
      await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
      const mobileNavigation=page.getByRole('navigation',{name:'Mobile navigation'});
      await expect(mobileNavigation).toBeVisible();
      const [backBox,navigationBox]=await Promise.all([back.boundingBox(),mobileNavigation.boundingBox()]);
      expect(backBox).not.toBeNull();
      expect(navigationBox).not.toBeNull();
      expect(backBox!.y+backBox!.height,`${viewport.label} Market return is covered by fixed navigation`).toBeLessThanOrEqual(navigationBox!.y+1);
    }

    await page.goto('/apply');
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    await expectNoHorizontalOverflow(page,`${viewport.label} direct provider setup`);
  }
});

for (const [role, email, routes] of [
  ['fleet transporter', 'transporter@loadgistic.local', ['/app/home', '/app/fleet', '/app/provider-shipments', '/app/company-page', '/app/verification', '/app/support', '/app/more', '/app/menu']],
  ['self-managed Driver', 'driver@loadgistic.local', ['/app/home', '/app/provider-shipments', '/app/verification', '/app/support', '/app/more', '/app/menu']]
] as const) {
  for (const route of routes) {
    test(`${role} ${route} has no serious accessibility violations`, async ({ page }: { page: Page }) => {
      await login(page, email, route);
      if(route==='/app/menu')await expect(page).toHaveURL(/\/app\/more$/,{timeout:20_000});
      if(role==='self-managed Driver'&&route==='/app/provider-shipments'){
        await test.step('accessibility: Tracking refresh text is fully visible when the action returns',async()=>{
          const refresh=page.getByRole('button',{name:'Refresh requests',exact:true});
          await expect(refresh).toBeEnabled({timeout:20_000});
          await page.route(/\/api\/tracking\/requests\?terms=1$/,async (request:Route)=>{
            // Keep the real request pending until its disabled presentation settles.
            await refresh.evaluate(async (button:HTMLButtonElement)=>{
              await Promise.all(button.getAnimations().map(animation=>animation.finished));
            });
            await request.continue();
          },{times:1});
          const opacity=await refresh.evaluate((button:HTMLButtonElement)=>new Promise<number>((resolve,reject)=>{
            const observer=new MutationObserver(()=>{
              if(button.disabled)return;
              observer.disconnect();
              clearTimeout(timeout);
              resolve(Number(getComputedStyle(button).opacity));
            });
            const timeout=setTimeout(()=>{
              observer.disconnect();
              reject(new Error('Tracking refresh did not re-enable the action within 20 seconds.'));
            },20_000);
            observer.observe(button,{attributeFilter:['disabled']});
            button.click();
          }));
          expect(opacity).toBe(1);
        });
      }
      await expectAccessible(page,`${role} ${route}`);
    });
  }
}

test.describe('server-rendered Capacity actions before hydration',()=>{
  test('disabled action rail stays keyboard reachable and visibly focused',async({page},testInfo)=>{
    // Keep the real server-rendered disabled state while Axe runs in the page.
    // Blocking only app bundles leaves Axe's own injected script available.
    await page.route('**/_next/static/**',route=>
      new URL(route.request().url()).pathname.endsWith('.js')?route.abort():route.continue());
    const viewports=testInfo.project.name==='mobile-chromium'
      ?[{width:390,height:720},{width:320,height:720}]
      :[{width:1280,height:800}];
    await page.setViewportSize(viewports[0]);
    await login(page,'driver@loadgistic.local','/app/home');
    for(const [index,viewport] of viewports.entries()){
      await test.step(`disabled rail ${viewport.width}px`,async()=>{
        if(index){
          await page.setViewportSize(viewport);
          await page.reload({waitUntil:'domcontentloaded'});
        }
        const rail=page.getByRole('navigation',{name:'Edit capacity signals'});
        await expect(rail).toBeVisible();
        const actions=rail.getByRole('button');
        await expect(actions).toHaveCount(4);
        for(const action of await actions.all())await expect(action).toBeDisabled();

        let reachedByTab=false;
        for(let tab=0;tab<60;tab++){
          await page.keyboard.press('Tab');
          if(await rail.evaluate(element=>element===document.activeElement)){
            reachedByTab=true;
            break;
          }
        }
        expect(reachedByTab,'Tab never reached the scrollable Capacity action rail').toBe(true);
        await expect(rail).toBeFocused();
        const focus=await rail.evaluate(element=>{
          const style=getComputedStyle(element);
          return {visible:element.matches(':focus-visible'),style:style.outlineStyle,width:parseFloat(style.outlineWidth)};
        });
        expect(focus.visible,'keyboard focus has no focus-visible state').toBe(true);
        expect(focus.style,'keyboard focus has no visible outline').not.toBe('none');
        expect(focus.width,'keyboard focus outline is too thin').toBeGreaterThanOrEqual(2);

        const scan=await new AxeBuilder({page}).withRules(['scrollable-region-focusable']).analyze();
        expect(scan.violations.map(violation=>({id:violation.id,targets:violation.nodes.map(node=>node.target)})))
          .toEqual([]);

        const dimensions=await rail.evaluate(element=>({client:element.clientHeight,scroll:element.scrollHeight}));
        if(dimensions.scroll>dimensions.client+1){
          await page.keyboard.press('Home');
          await expect.poll(()=>rail.evaluate(element=>element.scrollTop)).toBe(0);
          await page.keyboard.press('End');
          await expect.poll(()=>rail.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
        }
      });
    }
  });
});

test('administration and support workspaces have no serious accessibility violations', async ({ page }: { page: Page }) => {
  await login(page, 'admin@loadgistic.local', '/admin');
  for (const route of ['/admin/operations', '/admin/featured', '/admin/reviews?tab=documents', '/admin/reviews?tab=ratings', '/admin/support']) {
    await page.goto(route);
    await expectAccessible(page, `administrator ${route}`);
  }

  await page.context().clearCookies();
  await login(page, 'support@loadgistic.local', '/support');
  for (const route of ['/support', '/support?view=WAITING', '/support?view=CLOSED']) {
    await page.goto(route);
    await expectAccessible(page, `support agent ${route}`);
  }
});

test('public preview filters support keyboard entry, Escape, and trigger focus restoration', async ({ page }: { page: Page }) => {
  await page.goto('/?view=private');
  const trigger = page.getByRole('button', { name: /^Vehicle filters/ });
  await expect(trigger).toBeEnabled({timeout:30_000});
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Vehicle filters' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close filters' })).toBeFocused();
  await expectAccessible(page,'capacity filters');
  await expectMinimumTarget(dialog.getByRole('button',{name:'Show vehicles'}),'filter submit');
  const dialogBox=await dialog.boundingBox();
  const viewport=page.viewportSize();
  expect(dialogBox).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(dialogBox!.x,'filter dialog starts outside the viewport').toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x+dialogBox!.width,'filter dialog ends outside the viewport').toBeLessThanOrEqual(viewport!.width+1);
  expect(dialogBox!.y,'filter dialog starts outside the viewport').toBeGreaterThanOrEqual(0);
  expect(dialogBox!.y+dialogBox!.height,'filter dialog ends outside the viewport').toBeLessThanOrEqual(viewport!.height+1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('featured truck details support keyboard entry, Escape, and focus restoration', async ({ page }: { page: Page }) => {
  await page.goto('/featured');
  await waitForPage(page);
  const featured = page.locator('.featured-truck-tile').first();
  await featured.focus();
  await expect(featured).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close featured account details' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(featured).toBeFocused();
});

test('public and Driver mobile shells reflow without page-level horizontal scrolling', async ({ page }: { page: Page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await waitForPage(page);
  await expect(page.locator('.public-session-compact').getByRole('link', { name: 'Sign in', exact:true })).toBeVisible();
  const publicMetrics = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(publicMetrics.scroll).toBeLessThanOrEqual(publicMetrics.client + 1);
  const marketGutters=await page.locator('.home-market-shell').evaluate((section:any)=>{const box=section.getBoundingClientRect();return {left:box.left,right:document.documentElement.clientWidth-box.right};});
  expect(Math.abs(marketGutters.left-marketGutters.right)).toBeLessThanOrEqual(1);
  await page.goto('/featured');
  await waitForPage(page);
  const featuredGutters=await page.locator('.regional-expo-shell').evaluate((section:any)=>{const box=section.getBoundingClientRect();return {left:box.left,right:document.documentElement.clientWidth-box.right};});
  expect(Math.abs(featuredGutters.left-featuredGutters.right)).toBeLessThanOrEqual(1);

  await login(page, 'driver@loadgistic.local');
  await waitForPage(page);
  const driverMetrics = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(driverMetrics.scroll).toBeLessThanOrEqual(driverMetrics.client + 1);
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
});

test('supporting public pages and provider essentials reflow without clipping',async({page}:{page:Page})=>{
  await page.setViewportSize({width:320,height:720});
  for(const route of ['/about','/privacy','/terms','/track','/login','/apply','/@blueline-transport']){
    await visitPublicRoute(page,route);
    const metrics=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    expect(metrics.scroll,`${route} has horizontal document overflow`).toBeLessThanOrEqual(metrics.client+1);
  }
  const providerText=await page.locator('.provider-handle,.provider-site-hero h1,.provider-public-contacts strong').evaluateAll((elements:any[])=>elements.map(element=>{const box=element.getBoundingClientRect();return {text:element.textContent,right:box.right,left:box.left,whiteSpace:getComputedStyle(element).whiteSpace};}));
  expect(providerText.length).toBeGreaterThan(1);
  for(const item of providerText){
    expect(item.left,`${item.text} starts outside the viewport`).toBeGreaterThanOrEqual(0);
    expect(item.right,`${item.text} ends outside the viewport`).toBeLessThanOrEqual(321);
    expect(item.whiteSpace,`${item.text} must be allowed to wrap`).not.toBe('nowrap');
  }
});
