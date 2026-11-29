import {test,expect} from './browser-test';

test('native transporter profile keeps useful detail and scopes its map action above the fleet',async({page},info)=>{
  test.setTimeout(120_000);
  const response=await page.request.get('/api/public/capacity');
  expect(response.ok()).toBe(true);
  const capacity=await response.json();
  const handle=capacity.items[0]?.provider_handle;
  expect(typeof handle).toBe('string');
  const profileResponse=await page.request.get(`/api/mobile/public/providers/${encodeURIComponent(handle)}`);
  expect(profileResponse.ok()).toBe(true);
  const provider=await profileResponse.json();
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.name));
  for(const width of [390,320]){
    await page.setViewportSize({width,height:width===320?640:844});
    await page.goto(`http://localhost:8084/transporter?handle=${encodeURIComponent(handle)}`);
    await expect(page.getByRole('heading',{name:provider.name,exact:true})).toBeVisible({timeout:45_000});
    for(const title of ['Transport services','Regular service','Confirm service details before booking']){
      await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(0);
    }
    await expect(page.getByRole('heading',{name:'Account documents',exact:true})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Verified shipment reviews',exact:true})).toBeVisible();
    const map=page.getByRole('link',{name:'See vehicles on the map',exact:true});
    await expect(map).toHaveAttribute('href',`/?provider=${encodeURIComponent(handle)}`);
    await page.screenshot({path:info.outputPath(`native-profile-overview-${width}.png`),scale:'css'});
    await map.scrollIntoViewIfNeeded();
    const bounds=await map.boundingBox();
    expect(bounds).not.toBeNull();expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+.5);
    const next=provider.fleet.total>1?page.getByRole('button',{name:`Vehicles and drivers (${provider.fleet.total})`,exact:true}):page.getByRole('heading',{name:'Vehicles and drivers',exact:true});
    await expect(next).toBeVisible();
    expect(bounds!.y+bounds!.height).toBeLessThanOrEqual((await next.boundingBox())!.y+.5);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`native-profile-${width}.png`),fullPage:true,scale:'css'});
  }
  const filtered=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&url.searchParams.get('provider')===handle;});
  await page.getByRole('link',{name:'See vehicles on the map',exact:true}).click();
  const result=await filtered;expect(result.ok()).toBe(true);
  const rows=await result.json();expect(rows.items.length).toBeGreaterThan(0);
  expect(rows.items.every((row:{provider_handle:string})=>row.provider_handle===handle)).toBe(true);
  await expect(page.locator('.maplibregl-canvas:visible')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the provider profile back link opens the market without a provider filter',async({page})=>{
  test.setTimeout(90_000);
  const response=await page.request.get('/api/public/capacity');
  expect(response.ok()).toBe(true);
  const {items}=await response.json();
  const handle=items.find((row:{provider_handle?:string})=>row.provider_handle)?.provider_handle;
  expect(handle).toBeTruthy();
  expect(new Set(items.map((row:{provider_handle:string})=>row.provider_handle)).size).toBeGreaterThan(1);
  const profile='/@'+encodeURIComponent(handle);
  await page.goto(profile);
  const back=page.getByRole('link',{name:'Back to Open capacity',exact:true});
  const scopedMap=page.getByRole('link',{name:'See vehicles on the map',exact:true});
  await expect(scopedMap).toHaveAttribute('href','/?provider='+encodeURIComponent(handle));
  await scopedMap.click();
  await expect(page).toHaveURL(url=>url.searchParams.get('provider')===handle);
  await expect(page.locator('input[name=provider]')).toHaveValue(handle);
  await page.goBack();
  await expect(back).toHaveAttribute('href','/');
  await back.click();
  await expect(page).toHaveURL(url=>url.pathname==='/'&&!url.search);
  await expect(page.locator('input[name=provider]')).toHaveCount(0);
  await expect(page.locator('.capacity-map-cluster:visible,.capacity-truck-map-marker:visible').first()).toBeVisible();
});
