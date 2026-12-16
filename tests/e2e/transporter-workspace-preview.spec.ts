import {expect,test} from './browser-test';

test('a visitor can compare transporter workflows without writing fleet or sharing data', async ({page}, testInfo)=>{
  test.setTimeout(75_000);
  const phone = testInfo.project.name === 'mobile-chromium';
  if(phone)await page.setViewportSize({width:320,height:700});
  const mutations:string[]=[];
  page.on('request',request=>{
    if(request.method()!=='GET'&&/\/api\/(fleet|mobile\/capacity|account-vehicle-shares|account-network)/.test(request.url()))mutations.push(request.url());
  });
  await page.goto('/for-transporters');
  await expect(page.getByRole('heading',{name:'Explore the transporter workspace'})).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://loadgistic.com/for-transporters');
  const workspace=page.getByRole('region',{name:'Transporter workspace preview'});
  async function selectRole(value:string,label:string) {
    if(phone)await workspace.getByRole('combobox',{name:'Account type'}).selectOption(value);
    else await workspace.getByRole('button',{name:label,exact:true}).click();
  }
  await workspace.getByRole('button',{name:'Drivers',exact:true}).click();
  await workspace.getByRole('button',{name:/Abdi Yusuf/}).click();
  await expect(workspace.getByRole('heading',{name:'Abdi Yusuf'})).toBeVisible();
  await expect(workspace.getByRole('link',{name:'Edit assignment'})).toHaveAttribute('href','/login');
  await workspace.getByRole('button',{name:'GPS devices',exact:true}).click();
  if(phone)await workspace.getByRole('button',{name:/GPS device.*VEH-014/}).click();
  await expect(workspace.getByRole('heading',{name:'GPS device',exact:true})).toBeVisible();
  await expect(workspace.getByRole('link',{name:'Manage GPS device'})).toHaveAttribute('href','/login');
  await workspace.getByRole('button',{name:'Vehicles',exact:true}).click();
  await workspace.getByRole('button',{name:/Hino 500/}).click();
  await expect(workspace.getByRole('heading',{name:'Hino 500'})).toBeVisible();
  await expect(workspace.getByText('Abdi Yusuf')).toBeVisible();
  if(phone){
    await workspace.getByRole('button',{name:'Vehicles',exact:true}).last().click();
    await expect(workspace.getByRole('button',{name:/Hino 500/})).toBeVisible();
    await workspace.getByRole('button',{name:/Hino 500/}).click();
  }
  await workspace.getByRole('button',{name:'View capacity',exact:true}).click();
  await expect(workspace.getByText('25% space available')).toBeVisible();
  await expect(workspace.getByText('Assigned driver can report space')).toBeVisible();
  await workspace.getByRole('button',{name:'Planned route',exact:true}).click();
  await expect(workspace.getByText('Tomorrow at 8:30 AM')).toBeVisible();
  await workspace.getByRole('button',{name:'Current location',exact:true}).click();
  await expect(workspace.getByText('Within 15 km of Adama')).toBeVisible();
  await expect(workspace.getByText('Driver’s phone', {exact:true})).toBeVisible();

  await workspace.getByRole('combobox',{name:'Choose a vehicle'}).selectOption('2');
  await expect(workspace.getByText('Fleet manages capacity for this vehicle')).toBeVisible();
  await workspace.getByRole('combobox',{name:'Choose a vehicle'}).selectOption('1');
  await workspace.getByRole('button',{name:'Manage partners',exact:true}).click();
  await expect(workspace.getByText('Exclusive share')).toHaveCount(1);
  await expect(workspace.getByText('Not shared')).toHaveCount(2);
  await workspace.getByRole('combobox',{name:'Choose a vehicle'}).selectOption('0');
  await expect(workspace.getByText('Can see capacity')).toHaveCount(2);
  await workspace.getByRole('button',{name:'Connections',exact:true}).click();
  await expect(workspace.getByText('Connected',{exact:true})).toHaveCount(3);
  await expect(workspace.getByRole('link',{name:'Invite a logistics provider'})).toHaveAttribute('href','/login');

  await selectRole('driver','Self-Managed Driver');
  await expect(workspace.getByText('60% space available')).toBeVisible();
  await expect(workspace.getByRole('button',{name:'Manage vehicles',exact:true})).toHaveCount(0);
  await workspace.getByRole('button',{name:'Preferred coverage',exact:true}).click();
  await expect(workspace.getByText('Preferred area',{exact:true})).toBeVisible();
  await selectRole('owner','Single Owner Operator');
  await expect(workspace.getByRole('heading',{name:'Hino 500'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(mutations).toEqual([]);

  await workspace.getByRole('link',{name:'Publish capacity',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/,{timeout:20_000});
  await page.goto('/for-transporters');
  await page.getByRole('link',{name:'Create a transporter account'}).click();
  await expect(page).toHaveURL(/\/signup\?audience=PROVIDER$/,{timeout:20_000});
});

test('the localized preview is a public audience destination with its own canonical',async({request})=>{
  const response=await request.get('/browse/om/for-transporters');
  expect(response.ok()).toBe(true);
  const html=await response.text();
  expect(html).toContain('<html lang="om"');
  expect(html).toContain('Bakka hojii geejjibaa ilaali');
  expect(html).toContain('rel="canonical" href="https://loadgistic.com/browse/om/for-transporters"');
});
