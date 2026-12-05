import {expect,test} from './browser-test';
import {auditIdentity,auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

test('signed-out visitors can open the Private invitation without accessing Network or shared vehicles',async({page,request})=>{
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch Vehicles',exact:true}).click();
  await expect(page).toHaveURL(/\/\?view=private$/,{timeout:30_000});
  await expect(page.getByRole('heading',{level:1,name:'See vehicle capacity as it updates. Coordinate dispatch with drivers.',exact:true})).toHaveCount(1);
  const entry=page.getByTestId('private-capacity-entry');
  await expect(entry.getByRole('link',{name:'Build your own network',exact:true})).toBeVisible({timeout:30_000});
  await expect(entry.getByRole('link',{name:'Sign in',exact:true})).toHaveCount(0);
  await page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true}).click();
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
  const exampleRequests:string[]=[];
  page.on('request',request=>{const path=new URL(request.url()).pathname;if(path.startsWith('/api/')&&path.includes('capacity'))exampleRequests.push(path);});
  await page.getByRole('link',{name:'Explore example vehicles',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Example dispatch network',exact:true})).toBeVisible();
  const preview=page.getByTestId('private-capacity-entry');
  await expect(preview).toBeVisible();
  expect(exampleRequests.every(path=>path==='/api/public/capacity')).toBe(true);
  await preview.getByRole('link',{name:'Back to your workspace'}).click();
  await expect(page).toHaveURL(/\/app\/network$/);
  await expect(views.getByRole('tab',{name:'Connections'})).toHaveAttribute('aria-selected','true');
  await views.getByRole('tab',{name:'Vehicle sharing'}).click();
  await expect(views.getByRole('tab',{name:'Vehicle sharing'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('link',{name:'Shared with you'})).toHaveCount(0);
  await page.goto('/?view=private');
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/vehicles'&&!url.search,{timeout:30_000});
  const home=page.getByRole('navigation',{name:'Home views'});
  await expect(home.getByRole('link',{name:'Manage vehicles',exact:true})).toHaveAttribute('aria-current','page');
  await home.getByRole('link',{name:'Discover Transporters',exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/app/home/market'&&!url.search,{timeout:30_000});
  await expect(home.getByRole('link',{name:'Discover Transporters',exact:true})).toHaveAttribute('aria-current','page');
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

test('Discover Transporters hides partners only for the selected business network',async({page,request})=>{
  test.setTimeout(120_000);
  const handle='fikru-desta-transport';
  const listing=await request.get(`/api/public/transporter-directory?handle=${handle}`);
  expect(listing.ok()).toBe(true);
  const {items:[provider]}=await listing.json();
  expect(provider?.handle).toBe(handle);
  const discoveryPath=`/?view=directory&q=${handle}`;
  const directory=page.getByTestId('transporter-directory');
  const result=directory.getByRole('button',{name:provider.name,exact:true});

  await page.goto(discoveryPath);
  await expect(result).toBeVisible({timeout:30000});

  const service=localAuditService();
  const broker=await auditIdentity(service,'network-broker@loadgistic.local');
  const enterprise=await auditIdentity(service,'network-enterprise@loadgistic.local');
  const discoveryResponse=()=>page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==='/api/account-connections'&&url.searchParams.get('view')==='discovery';
  });
  const signOutBroker=await localSupportLogin(page,broker.id);
  try{
    const connected=discoveryResponse();
    await page.goto(discoveryPath);
    const scopeResponse=await connected;
    expect(scopeResponse.status()).toBe(200);
    expect((await scopeResponse.json()).handles).toContain(handle);
    await expect(directory.getByText('No accounts match this search.')).toBeVisible();
    await expect(result).toHaveCount(0);

    const wrongScope=new URL(scopeResponse.url());
    const context=checked(await service.rpc('business_workspace_context',{actor_user_id:enterprise.id}));
    const membership=context.workspaces.find((item:{id:string})=>item.id===context.selectedWorkspaceId);
    wrongScope.searchParams.set('workspaceId',membership.id);
    wrongScope.searchParams.set('membershipRevision',String(membership.membershipRevision));
    expect((await page.request.get(wrongScope.href)).status()).toBe(403);
    const staleScope=new URL(scopeResponse.url());
    staleScope.searchParams.set('membershipRevision',String(Number(staleScope.searchParams.get('membershipRevision'))+1));
    expect((await page.request.get(staleScope.href)).status()).toBe(409);

    await page.getByRole('navigation',{name:'Capacity views'}).getByRole('link',{name:'Dispatch Vehicles',exact:true}).click();
    await expect(page.getByRole('heading',{level:1,name:'Dispatch Vehicles',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Manage partners',exact:true}).click();
    const partner=page.getByRole('dialog',{name:'Manage partners'}).locator('article').filter({hasText:`@${handle}`});
    const shared=partner.getByRole('link',{name:'Shared vehicles'});
    await expect(shared).toBeVisible();
    await shared.click();
    await expect(page).toHaveURL(url=>url.searchParams.get('provider')===handle);
    const returnPath=page.getByRole('navigation',{name:'Back',exact:true});
    await expect(returnPath.getByText('Shared vehicles',{exact:true})).toBeVisible();
    await returnPath.getByRole('link',{name:'Manage partners',exact:true}).click();
    await expect(partner.getByRole('link',{name:'Shared vehicles'})).toBeVisible();
  }finally{
    // Stop in-flight requests from the broker page before replacing browser cookies.
    await page.goto('about:blank',{waitUntil:'commit'});
    await signOutBroker();
  }

  const signOutEnterprise=await localSupportLogin(page,enterprise.id);
  try{
    const connected=discoveryResponse();
    await page.goto(discoveryPath);
    const scopeResponse=await connected;
    expect(scopeResponse.status()).toBe(200);
    expect((await scopeResponse.json()).handles).not.toContain(handle);
    await expect(result).toBeVisible({timeout:30000});
  }finally{await signOutEnterprise();}
});

test('public Capacity never returns privately shared vehicles',async({request})=>{
  test.setTimeout(180_000);
  let cursor='';
  for(let pageNumber=0;pageNumber<20;pageNumber+=1){
    const response=await request.get(`/api/public/capacity${cursor?`?cursor=${encodeURIComponent(cursor)}`:''}`,{
      maxRetries:1,
      timeout:45_000,
    });
    expect(response.status()).toBe(200);
    const result=await response.json();
    expect(result.items.every((item:any)=>item.current_signal_geometry_visible!==false&&item.current_signal_visibility==='PUBLIC_MARKET')).toBe(true);
    if(!result.nextCursor)return;
    cursor=result.nextCursor;
  }
  throw Error('Public Capacity cursor did not terminate within 20 pages.');
});
