import {expect,test} from './browser-test';
import {workspaceIntroFor} from './workspace-intro-helper';

test('visitors can inspect a partner’s vehicle access without opening a live network',async({page},info)=>{
  if(info.project.name==='mobile-chromium')await page.setViewportSize({width:320,height:700});
  const requests:string[]=[];
  page.on('request',request=>{
    const path=new URL(request.url()).pathname;
    if(path.startsWith('/api/')&&(request.method()!=='GET'||/^\/api\/(fleet|capacity|mobile|account-vehicle-shares|account-network)/.test(path)))requests.push(path);
  });
  await page.goto('/for-transporters?view=partners&role=fleet');
  const tabs=page.locator('[data-public-workspace] nav');
  await expect(tabs.getByRole('link',{name:'Manage partners'})).toHaveAttribute('aria-current','page');
  const partners=page.getByRole('region',{name:'Manage partners'});
  const picker=partners.getByRole('combobox',{name:'Account type'});
  const first=partners.getByRole('button',{name:/Riftline Logistics/});
  await expect(first).toContainText('2 shared vehicles');
  await expect(partners.getByRole('button',{name:/Meridian Freight Partners/})).toContainText('1 shared vehicle');
  await expect(partners.getByRole('button',{name:/Waymark Logistics/})).toContainText('0 shared vehicles');
  await expect(page.locator('.leaflet-container')).toHaveCount(0);
  await page.screenshot({path:info.outputPath('transporter-partners.png')});
  await first.click();
  const dialog=page.getByRole('dialog',{name:'Vehicle sharing'});
  for(const [number,access] of [['VEH-014','Can see capacity'],['VEH-018','Exclusive share'],['VEH-021','Not shared']]){
    await expect(dialog.getByRole('listitem').filter({hasText:number})).toContainText(access);
  }
  await expect(dialog.getByRole('link',{name:'Manage vehicle sharing'})).toHaveAttribute('href','/login');
  await expect(dialog.getByRole('link')).toHaveCount(1);
  expect(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('transporter-partner-sharing.png')});
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  await picker.selectOption('owner');
  await expect(first).toContainText('1 shared vehicle');
  await first.click();
  await expect(dialog.getByRole('listitem')).toHaveCount(1);
  await expect(dialog).toContainText('VEH-031');
  await expect(dialog).toContainText('Exclusive share');
  await dialog.getByRole('button',{name:'Close'}).click();
  await picker.selectOption('driver');
  await expect(partners.getByRole('button',{name:/Meridian Freight Partners/})).toContainText('1 shared vehicle');
  await expect(tabs.getByRole('link',{name:'Discover logistics providers'})).toHaveAttribute('href','/for-transporters/logistics-providers?role=driver');
  await tabs.getByRole('link',{name:'Manage Fleet'}).click();
  await expect(page.getByRole('combobox',{name:'Account type'})).toHaveValue('driver');
  await expect(page.locator('.capacity-setting-truck-marker .vehicle-marker-space')).toHaveText('60%');
  await tabs.getByRole('link',{name:'Manage partners'}).click();
  await expect(picker).toHaveValue('driver');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(requests).toEqual([]);
});

test('a visitor can compare transporter workflows without writing fleet or sharing data', async ({page}, info)=>{
  test.setTimeout(90_000);
  const phone = info.project.name === 'mobile-chromium';
  if(phone)await page.setViewportSize({width:320,height:700});
  const requests:string[]=[];
  page.on('request',request=>{
    const path=new URL(request.url()).pathname;
    if(path.startsWith('/api/')&&(request.method()!=='GET'||/^\/api\/(fleet|capacity|mobile|account-vehicle-shares|account-network)/.test(path)))requests.push(path);
  });
  await page.goto('/for-transporters');
  await expect(page.getByRole('heading',{name:workspaceIntroFor(page).title,exact:true})).toBeVisible();
  await expect(page.getByText(workspaceIntroFor(page).description,{exact:true})).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://loadgistic.com/for-transporters');
  const workspace=page.getByRole('region',{name:'Transporter workspace preview'});
  const dialog=page.getByRole('dialog');
  const close=dialog.getByRole('button',{name:'Close',exact:true});
  const role=workspace.getByRole('combobox',{name:'Account type'});
  await expect(workspace.locator('.leaflet-container')).toBeInViewport();
  await expect(workspace.locator('.vehicle-image-marker').first()).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.screenshot({path:info.outputPath('demo-fleet.png')});

  const list=workspace.getByRole('button',{name:'Vehicle list',exact:true});
  if(phone)await list.click();
  const roster=phone?dialog:workspace.locator('aside');
  await expect(roster.getByRole('button',{name:/^(Vehicles|Drivers|GPS devices)$/})).toHaveCount(0);
  await expect(roster.getByRole('button',{name:/VEH-0/})).toHaveCount(3);
  const addVehicle=roster.getByRole('link',{name:'Add vehicle'});
  await expect(addVehicle).toHaveAttribute('href','/login');
  if(!phone){
    const desktop=page.viewportSize()!;
    await expect(addVehicle).toBeInViewport({ratio:1});
    await page.setViewportSize({width:1040,height:620});
    await expect(addVehicle).toBeInViewport({ratio:1});
    await page.setViewportSize(desktop);
  }
  await roster.getByRole('button',{name:/VEH-014.*Selam Bekele.*GPS device/}).click();
  await expect(workspace.getByText(/VEH-014 · Selam Bekele/)).toBeVisible();
  const exit=workspace.getByRole('button',{name:/^Back to (map|vehicles)$/});
  await expect(exit).toBeInViewport({ratio:1});
  if(!phone){
    const desktop=page.viewportSize()!;
    await page.setViewportSize({width:960,height:780});
    await expect(list).toBeVisible();
    await expect(exit).toBeInViewport({ratio:1});
    await page.setViewportSize(desktop);
  }
  const manage=workspace.getByRole('button',{name:'Manage vehicle',exact:true});
  await manage.click();
  await expect(dialog.getByRole('link',{name:'Manage GPS device'})).toHaveAttribute('href','/login');
  await expect(dialog.getByText('Fleet GPS 01')).toBeVisible();
  await expect(dialog.getByText('Driver’s phone')).toHaveCount(0);
  await dialog.getByRole('button',{name:/Selam Bekele/}).click();
  await expect(dialog.getByRole('heading',{name:/Selam Bekele/})).toBeVisible();
  await expect(dialog.getByText(/Isuzu FSR · VEH-014/)).toBeVisible();
  await expect(dialog.getByRole('link',{name:'Edit assignment and access'})).toHaveAttribute('href','/login');
  await expect(dialog.getByRole('link',{name:'Edit assignment and access'})).toBeInViewport({ratio:1});
  expect(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  await dialog.getByRole('button',{name:'Manage vehicle'}).click();
  await expect(dialog.getByText('Fleet GPS 01')).toBeVisible();
  await close.click();
  await expect(manage).toBeFocused();
  if(phone)await list.click();
  else{
    await expect(list).toBeHidden();
    await workspace.getByRole('button',{name:'Back to vehicles'}).click();
    await expect(dialog).toHaveCount(0);
  }
  await roster.getByRole('button',{name:/Hino 500.*Abdi Yusuf.*Driver’s phone/}).click();
  await expect(workspace.getByText(/VEH-018 · Abdi Yusuf/)).toBeVisible();
  await workspace.getByRole('button',{name:'Capacity signals',exact:true}).click();
  await dialog.getByRole('button',{name:'Manage vehicle capacity',exact:true}).click();
  await expect(dialog.getByRole('spinbutton')).toHaveValue('25');
  await dialog.getByRole('spinbutton').fill('35');
  await expect(dialog.getByText('Available space: 35%')).toBeVisible();
  await expect(dialog.getByRole('link',{name:'Sign in to publish'})).toHaveAttribute('href','/login');
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'Manage vehicle capacity',exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  const key=workspace.getByRole('button',{name:'Map key',exact:true});
  await key.click();
  await expect(dialog.getByText('Approximate location',{exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(key).toBeFocused();
  await expect(workspace.getByText(/VEH-018 · Abdi Yusuf/)).toBeVisible();
  if(phone){
    await expect(workspace.getByRole('button',{name:'Current route',exact:true})).toHaveCount(0);
    await workspace.getByRole('button',{name:'Capacity signals',exact:true}).click();
    await expect(dialog.getByRole('button',{name:'Planned route',exact:true})).toBeInViewport();
  }
  await workspace.getByRole('button',{name:'Current route',exact:true}).click();
  await expect(page.getByTestId('current-route-details')).toContainText('Available space: 25%');
  await expect(page.getByRole('link',{name:'Manage vehicle capacity'})).toHaveAttribute('href','/login');
  await page.screenshot({path:info.outputPath('demo-current.png')});
  await page.keyboard.press('Escape');
  await workspace.getByRole('button',{name:'Planned route',exact:true}).click();
  await expect(page.getByRole('link',{name:'Edit planned route'})).toHaveAttribute('href','/login');
  await page.keyboard.press('Escape');
  await workspace.getByRole('button',{name:'Current Location',exact:true}).click();
  await expect(page.getByText(/Within 20 km of the map pin/)).toBeVisible();
  await expect(page.locator('.capacity-info-content').getByText('Driver’s phone · Approximate, not live',{exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  if(phone){
    await expect(dialog).toHaveCount(1);
    await expect(dialog.getByRole('heading',{name:'Capacity signals'})).toBeVisible();
    await page.keyboard.press('Escape');
  }

  await workspace.getByRole('button',{name:/Manage vehicle/}).click();
  await expect(dialog.getByText('Manage partners')).toHaveCount(0);
  await expect(dialog.getByRole('link',{name:'Edit location source'})).toHaveAttribute('href','/login');
  await expect(dialog.getByText('Driver’s phone')).toBeVisible();
  await expect(dialog.getByText('Fleet GPS 01')).toHaveCount(0);
  await expect(dialog.getByRole('button',{name:/Abdi Yusuf/})).toBeVisible();
  await expect(dialog.getByRole('link',{name:'Edit vehicle'})).toHaveAttribute('href','/login');
  await expect(dialog.getByRole('link',{name:'Documents'})).toHaveAttribute('href','/login');
  await close.click();
  await workspace.getByRole('button',{name:'Capacity signals',exact:true}).click();
  await dialog.getByRole('button',{name:'Vehicle sharing'}).click();
  await expect(dialog.getByText('Exclusive share')).toHaveCount(1);
  await expect(dialog.getByText('Not shared')).toHaveCount(2);
  await expect(dialog.getByText('Connections',{exact:true})).toHaveCount(0);
  await expect(dialog.getByRole('link',{name:'Manage vehicle sharing'})).toHaveAttribute('href','/login');
  await dialog.getByRole('button',{name:'Capacity signals'}).click();
  await expect(dialog.getByRole('heading',{name:'Capacity signals'})).toBeVisible();
  await close.click();

  const toolbar=workspace.locator('[data-driver-tools]');
  const current=toolbar.getByRole('button',{name:'Current capacity',exact:true});
  await role.selectOption('driver');
  await expect(page.getByRole('heading',{name:workspaceIntroFor(page).title,exact:true})).toBeVisible();
  await expect(workspace.locator('.capacity-setting-truck-marker .vehicle-marker-space')).toHaveText('60%');
  await expect(workspace.getByRole('button',{name:/^(Vehicle list|Manage vehicle)$/})).toHaveCount(0);
  await expect(workspace.locator('.capacity-setting-corridor-area').first()).toBeVisible();
  const locationMarker=workspace.locator('.capacity-setting-truck-marker');
  await expect(locationMarker).toHaveAccessibleName(/Available space: 60%/);
  await expect(locationMarker.locator('[data-source="MOBILE"]')).toHaveCount(1);
  await locationMarker.focus();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('heading',{name:'Location',exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  // Six signals must stay usable while the map remains clear, even at phone width.
  const driverMap=await workspace.locator('.leaflet-container').first().boundingBox();
  expect(driverMap?.height).toBeGreaterThanOrEqual(200);
  const strip=await toolbar.boundingBox();
  expect(strip!.y).toBeGreaterThanOrEqual(driverMap!.y);
  expect(strip!.height).toBeLessThan(75);
  const zoom=await workspace.locator('.leaflet-control-zoom').first().boundingBox();
  expect(strip!.y+strip!.height).toBeLessThanOrEqual(zoom!.y);
  for(const name of ['Current capacity','Location','Preferred area','Planned route','Current trip photo','Who can see it?']){
    const control=toolbar.getByRole('button',{name,exact:true});
    await expect(control).toBeInViewport();
    const bounds=await control.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.width).toBeGreaterThanOrEqual(44);
    expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(strip!.y+strip!.height);
    expect(bounds!.x).toBeGreaterThanOrEqual(driverMap!.x);
    expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(driverMap!.x+driverMap!.width);
  }
  await page.screenshot({path:info.outputPath('demo-driver.png')});
  const portrait=page.viewportSize();
  if(portrait && portrait.width<600){
    await page.setViewportSize({width:740,height:360});
    await expect(workspace.locator('.leaflet-container').first()).toBeInViewport({ratio:.95});
    await expect(current).toBeInViewport();
    await expect(page.locator('[data-public-workspace] nav').getByRole('link',{name:'Discover logistics providers'})).toBeInViewport({ratio:.95});
    await page.setViewportSize(portrait);
    await expect(current).toBeInViewport();
  }
  // The geometry and its toolbar action are both keyboard-accessible.
  const area=workspace.locator('.leaflet-container').getByRole('button',{name:'Preferred area',exact:true});
  await area.press('Enter');
  await expect(dialog.getByText('Sululta',{exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  for(const [name,detail] of [
    ['Preferred area','Sululta'],['Location','Around Addis Ababa'],['Current trip photo','No photo yet'],
    ['Who can see it?','Not shared'],['Planned route','Estimated space available: 60%']
  ]){
    await toolbar.getByRole('button',{name,exact:true}).click();
    await expect(dialog.getByText(detail,{exact:true})).toBeVisible();
    await expect(dialog.getByRole('link')).toHaveAttribute('href','/login');
    await page.keyboard.press('Escape');
  }
  await current.click();
  await expect(dialog.getByText(/VEH-042 · Hana Tadesse/)).toBeVisible();
  await expect(dialog.getByText('Mojo')).toBeVisible();
  await dialog.getByRole('button',{name:'Edit current capacity'}).click();
  await dialog.getByRole('spinbutton').fill('28');
  await expect(dialog.getByText('Available space: 28%')).toBeVisible();
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await expect(dialog.getByText('Available space: 60%')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(current).toBeFocused();
  await role.selectOption('owner');
  await expect(workspace.locator('.capacity-setting-truck-marker .vehicle-marker-space')).toHaveText('65%');
  await expect(toolbar.getByRole('button',{name:'Preferred route',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('demo-owner.png')});
  await toolbar.getByRole('button',{name:'Current trip photo'}).click();
  await expect(dialog.getByText(/VEH-031 · Dawit Alemu/)).toBeVisible();
  await expect(dialog.getByRole('img',{name:'Cargo space'})).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await current.click();
  await dialog.getByRole('button',{name:'Edit current capacity'}).click();
  await expect(dialog.getByRole('spinbutton')).toHaveValue('65');
  for(const name of ['Full','Empty','Off Duty','Partial']){
    const choice=dialog.getByRole('button',{name,exact:true});
    await choice.click();
    await expect(choice).toHaveAttribute('aria-pressed','true');
  }
  await dialog.getByRole('spinbutton').fill('101');
  await expect(dialog.getByRole('button',{name:'Sign in to publish'})).toBeDisabled();
  await dialog.getByRole('spinbutton').fill('35');
  await page.screenshot({path:info.outputPath('demo-estimate.png')});
  await page.getByRole('link',{name:'Sign in to publish',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/,{timeout:20_000});
  expect(requests).toEqual([]);
});

test('the localized preview is a public audience destination with its own canonical',async({request})=>{
  const response=await request.get('/browse/om/for-transporters');
  expect(response.ok()).toBe(true);
  const html=await response.text();
  expect(html).toContain('<html lang="om"');
  expect(html).toContain('Konkolaattotaa fi konkolaachistoota kee kaartaa tokko irraa bulchi');
  expect(html).toContain('rel="canonical" href="https://loadgistic.com/browse/om/for-transporters"');
});
