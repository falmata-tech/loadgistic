import {test,expect} from './browser-test';
import {auditIdentity,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

for(const [role,email] of [
  ['fleet owner','transporter@loadgistic.local'],
  ['company driver','company-driver@loadgistic.local']
] as const)test(role+' can discover logistics providers and return to the right partner tab',async({page},info)=>{
  test.setTimeout(120_000);
  if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:720});
  const actor=await auditIdentity(localAuditService(),email);
  const logout=await localSupportLogin(page,actor.id);
  try{
    const main=page.locator('main');
    await page.goto('/app/network');
    await expect(main.getByRole('tab',{name:'Find a known account'})).toHaveCount(0);
    await expect(main.getByRole('link',{name:'Discover logistics providers',exact:true})).toBeInViewport();
    await expect(main.locator('section[aria-label="Connections"][aria-busy=true]')).toHaveCount(0,{timeout:20_000});
    await page.screenshot({path:info.outputPath('partner-actions.png'),caret:'initial'});
    await main.getByRole('link',{name:'Discover logistics providers',exact:true}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/for-transporters/logistics-providers',{timeout:30_000});
    await expect(main.getByRole('link',{name:'Manage partners',exact:true})).toBeVisible();
    // A basic listing can sort before a verified team and cannot
    // necessarily receive a request. Use a known eligible example.
    const first=main.locator('li a[href*="/logistics-providers/abay-grain"]');
    await expect(first).toBeVisible();
    // Keep Playwright from mutating the search input while React hydrates it.
    await page.screenshot({path:info.outputPath('member-directory.png'),caret:'initial'});
    const name=await first.getByRole('heading').innerText();
    await first.click();
    await expect(main.getByRole('heading',{name,exact:true,level:1})).toBeVisible({timeout:30_000});
    const connection=main.getByText(/^(Add to Network|Connected|Connection pending)$/);
    if(role==='company driver')await expect(connection).toHaveCount(0);
    else await expect(connection).toBeVisible();
    await main.getByRole('link',{name:'Back to results',exact:true}).click();
    await main.getByRole('link',{name:'Find a known account',exact:true}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&url.searchParams.get('partners')==='find',{timeout:30_000});
    // The URL can change while the workspace is still streaming its loading state.
    await expect(main.getByRole('tab',{name:'Find a known account',selected:true})).toBeVisible({timeout:30_000});
    const lookup=main.getByRole('textbox',{name:'Find businesses'});
    await lookup.fill('@abay-grain');
    await expect(main.getByRole('article').filter({hasText:'@abay-grain'})).toBeVisible({timeout:20_000});
    await expect(lookup).toHaveValue('@abay-grain');
    const hit=main.getByRole('article').filter({hasText:'@abay-grain'});
    await hit.getByRole('link').click();
    await expect(page).toHaveURL(url=>url.pathname.endsWith('/logistics-providers/abay-grain'),{timeout:30_000});
    await expect(main.getByRole('heading',{name,exact:true,level:1})).toBeVisible({timeout:30_000});
    if(role==='company driver')await expect(connection).toHaveCount(0);
    else await expect(connection).toBeVisible();
    await main.getByRole('link',{name:'Back to results',exact:true}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&url.searchParams.get('partners')==='find',{timeout:30_000});
    await expect(lookup).toHaveValue('@abay-grain',{timeout:30_000});
    await expect(hit.getByRole('link')).toBeVisible({timeout:25_000});
    await page.screenshot({path:info.outputPath('known-team-return.png'),caret:'initial'});

    await main.getByRole('tab',{name:'Vehicle sharing'}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get('view')==='vehicles'&&!url.searchParams.has('partners'));
    await page.reload();
    await expect(main.getByRole('tab',{name:'Vehicle sharing',selected:true})).toBeVisible();
    await main.getByRole('tab',{name:'Connections'}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/app/network'&&!url.searchParams.has('view')&&!url.searchParams.has('partners'));
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{
    await page.goto('about:blank');
    await logout();
  }
});
