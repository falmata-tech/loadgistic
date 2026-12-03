import {expect,test} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

test('signed-out visitors can open the Private invitation without accessing Network or shared vehicles',async({page,request})=>{
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Private Capacity Network',exact:true}).click();
  await expect(page).toHaveURL(/\/\?view=private$/,{timeout:30_000});
  const entry=page.getByTestId('private-capacity-entry');
  await expect(entry.getByText('See how your private network can work. Explore sample vehicle updates, then create an account to connect with transporters and plan freight with your partners.')).toBeVisible({timeout:30_000});
  await entry.getByRole('link',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/login\?from=shared-capacity/);
  await page.goto('/app/network');
  await expect(page).toHaveURL(/\/login/,{timeout:30_000});
  for(const url of ['/api/account-directory','/api/account-connections','/api/account-capacity']){
    const response=await request.get(url);
    expect([401,403]).toContain(response.status());
    expect(response.headers()['cache-control']).toMatch(/no-store/i);
  }
  expect((await request.get('/api/shared-capacity')).status()).toBe(410);
  expect((await request.post('/api/shared-capacity/otp',{data:{email:'visitor@example.test'}})).status()).toBe(410);
});

test('provider manages private connections and vehicle sharing, then browses the public directory',async({page,request})=>{
  test.setTimeout(120_000);
  const service=localAuditService(),actor=await auditProvider(service,'network-nav');
  try{
  await localSupportLogin(page,actor.id);
  await page.goto('/app/network');
  await expect(page.getByRole('heading',{name:'Network',level:1})).toBeVisible();
  const views=page.getByRole('tablist',{name:'Network views'});
  await expect(views.getByRole('tab',{name:'Find transporters'})).toHaveCount(0);
  await expect(views.getByRole('tab',{name:'Vehicle sharing'})).toBeVisible();
  expect((await page.request.get('/api/account-directory')).status()).toBe(403);
  await expect(views.getByRole('tab',{name:'Connections'})).toHaveAttribute('aria-selected','true');
  await views.getByRole('tab',{name:'Vehicle sharing'}).click();
  await expect(views.getByRole('tab',{name:'Vehicle sharing'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('link',{name:'Shared with you'})).toHaveCount(0);
  await page.goto('/?view=private');
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
  const home=page.getByRole('navigation',{name:'Home views'});
  await expect(home.getByRole('link',{name:'Manage vehicles',exact:true})).toHaveAttribute('aria-current','page');
  await home.getByRole('link',{name:'Find Transporters',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/market'&&!url.search,{timeout:30_000});
  await expect(home.getByRole('link',{name:'Find Transporters',exact:true})).toHaveAttribute('aria-current','page');
  await expect(page.getByTestId('transporter-directory').getByRole('button',{name:'Find transporters',exact:true})).toBeVisible();
  const response=await page.request.get('/api/account-capacity');
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toMatch(/no-store/i);
  expect(Array.isArray((await response.json()).items)).toBe(true);
  expect((await request.get('/api/account-capacity')).status()).toBe(401);
  }finally{
    await page.goto('about:blank');
    checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
    checked(await service.auth.admin.deleteUser(actor.id));
  }
});

test('public Capacity never returns privately shared vehicles',async({request})=>{
  test.setTimeout(180_000);
  let cursor='';
  for(let pageNumber=0;pageNumber<20;pageNumber+=1){
    const response=await request.get(`/api/public/capacity${cursor?`?cursor=${encodeURIComponent(cursor)}`:''}`);
    expect(response.status()).toBe(200);
    const result=await response.json();
    expect(result.items.every((item:any)=>item.current_signal_geometry_visible!==false&&item.current_signal_visibility==='PUBLIC_MARKET')).toBe(true);
    if(!result.nextCursor)return;
    cursor=result.nextCursor;
  }
  throw Error('Public Capacity cursor did not terminate within 20 pages.');
});
