import {test,expect} from './browser-test';
import {readFileSync} from 'node:fs';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {openCapacityFilterDialog} from './capacity-drawer-helper';
import {directorySearchEntry} from './directory-filter-helper';

test('Capacity choices lead to the public map and account sign-in',async({page},info)=>{
  test.setTimeout(90_000);
  await page.goto('/');
  const choice=page.getByRole('navigation',{name:'Capacity views'});
  await expect(choice.getByRole('link',{name:'Discover Transporters'})).toHaveAttribute('aria-current','page');
  await expect(page.getByRole('region',{name:'Discover Transporters'})).toBeVisible();
  await page.screenshot({path:info.outputPath('public-capacity.png')});
  await choice.getByRole('link',{name:'Dispatch workflow'}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('view')==='private',{timeout:30_000});
  await expect(page.getByTestId('private-capacity-entry')).toBeVisible({timeout:30_000});
  await page.getByTestId('public-session-action').locator('a[href="/login?from=shared-capacity"]').click();
  await expect(page).toHaveURL(/\/login\?from=shared-capacity/);
  await expect(page.getByText('Sign in to see vehicles your transport partners share with you.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Email me a code'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Sign up'})).toBeVisible();
  await expect(page.getByRole('radio',{name:/Shipper|Transport Provider/})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('shared-capacity-sign-in.png')});
  await page.goto('/?view=private&vehicleCategory=Cargo+van');
  await expect(page.getByTestId('private-capacity-entry')).toBeVisible({timeout:30_000});
  await expect(page).toHaveURL(url=>url.searchParams.get('view')==='private');
});

test('providers browse the directory and receive connections in a separate Network task',async({page})=>{
  test.setTimeout(90_000);
  const service=localAuditService(),actor=await auditProvider(service,'capacity-nav');
  try{
  await localSupportLogin(page,actor.id);
  await page.goto('/app/network');
  await expect(page.getByRole('tablist',{name:'Network views'})).toBeVisible();
  await expect(page.getByRole('tab',{name:'Connections',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('tab',{name:'Find transporters',exact:true})).toHaveCount(0);
  await page.goto('/');
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
  await expect(page.getByRole('navigation',{name:'Capacity views'})).toHaveCount(0);
  await page.goto('/?view=private',{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
  await expect(page.getByTestId('provider-home')).toHaveAttribute('data-view','vehicles');
  await expect(page.getByRole('navigation',{name:'Home views'})).toHaveCount(0);
  await page.goto('/?view=directory');
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/market'&&!url.search,{timeout:30_000});
  await expect(page.getByTestId('provider-home')).toHaveAttribute('data-view','market');
  await expect(directorySearchEntry(page.getByTestId('transporter-directory'))).toBeVisible();
  await expect(page.getByRole('tablist',{name:'Network views'})).toHaveCount(0);
  const navigation=page.getByRole('navigation',{name:(page.viewportSize()?.width||0)<980?'Mobile navigation':'Site navigation'});
  await navigation.getByRole('link',{name:'Manage partners',exact:true}).click();
  await expect(page).toHaveURL(/\/app\/network/,{timeout:30_000});
  }finally{
    if(!page.isClosed())await page.goto('about:blank',{waitUntil:'commit',timeout:5000}).catch(()=>undefined);
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
    checked(await service.auth.admin.deleteUser(actor.id));
  }
});

test('signed-out Private Network entry is readable at narrow phone width in Amharic and Oromo',async({page},info)=>{
  test.setTimeout(90_000);
  const hydrationErrors:string[]=[];
  page.on('pageerror',error=>{if(/hydrat/i.test(error.message))hydrationErrors.push(error.message);});
  await page.setViewportSize({width:320,height:720});
  for(const locale of ['am','om']){
    const messages=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
    await page.goto('/');
    await page.locator('.language-picker select:visible').selectOption(locale);
    const views=page.getByRole('navigation',{name:messages['Capacity views'],exact:true});
    const entry=views.getByRole('link',{name:messages['Dispatch workflow'],exact:true});
    await expect(entry).toHaveAttribute('href','/?view=private');
    const compactLabel=entry.getByText(messages.Dispatch,{exact:true});
    await expect(compactLabel).toBeInViewport({ratio:1});
    await Promise.all([
      page.waitForURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='private',{waitUntil:'domcontentloaded',timeout:30_000}),
      entry.click(),
    ]);
    await expect(page.getByTestId('private-capacity-entry')).toBeVisible({timeout:30_000});
    const signIn=page.getByTestId('public-session-action').getByRole('link',{name:messages['Sign in'],exact:true});
    await expect(signIn).toHaveAttribute('href','/login?from=shared-capacity');
    await Promise.all([
      page.waitForURL(url=>url.pathname==='/login'&&url.searchParams.get('from')==='shared-capacity',{waitUntil:'domcontentloaded',timeout:30_000}),
      signIn.click(),
    ]);
    await expect(page.getByText(messages['Sign in to see vehicles your transport partners share with you.'])).toBeVisible();
    expect(hydrationErrors).toEqual([]);
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`shared-sign-in-${locale}.png`)});
  }
  // Lightweight Chromium omits Oromo ICU; the saved filter must still hydrate
  // with the same weekday as SSR, and reopen the calendar on the same civil day.
  await page.goto('/?view=private&queryShape=ROUTE&departAfter=2026-12-05T08%3A30');
  const filters=await openCapacityFilterDialog(page,'availability');
  const depart=filters.locator('.weekday-date-time').first();
  await expect(depart.locator('input[name=departAfter]')).toHaveValue('2026-12-05T08:30');
  const trigger=depart.locator('.date-picker-trigger');
  await expect(trigger).toContainText('Sanbata, Mudde 5');await trigger.click();
  const picker=depart.locator('dialog');
  await expect(picker.locator('.date-picker-grid button[aria-pressed=true] strong')).toHaveText('5');
  await picker.locator('.date-picker-header button').click();await expect(picker).toBeHidden();
  expect(hydrationErrors).toEqual([]);
});
