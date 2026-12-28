import {expect,test} from './browser-test';

type PublicFleet={handle:string;trucks:{number:string;capacity:unknown|null}[]};
test('existing local numbered and legacy null-number trucks keep a usable profile map',async({page})=>{
 test.skip(process.env.CHECK_EXISTING_NULL_FLEET!=='1','Read-only check of existing local legacy records');
 test.setTimeout(90000);
 const directoryResponse=await page.request.get('/api/public/transporter-directory');expect(directoryResponse.ok()).toBe(true);
 const directory=await directoryResponse.json() as {items:{handle:string}[]};
 const fleets:PublicFleet[]=[];
 for(const handle of [...new Set(directory.items.map(provider=>provider.handle))].slice(0,8)){
  const response=await page.request.get(`/api/mobile/public/providers/${encodeURIComponent(handle)}`);expect(response.ok()).toBe(true);fleets.push(await response.json() as PublicFleet);
 }
 const capacityResponse=await page.request.get('/api/public/capacity');expect(capacityResponse.ok()).toBe(true);
 const capacity=await capacityResponse.json() as {items:{provider_handle:string}[]};
 const capacityHandle=capacity.items[0]?.provider_handle;
 if(capacityHandle&&!fleets.some(fleet=>fleet.handle===capacityHandle)){
  const response=await page.request.get(`/api/mobile/public/providers/${encodeURIComponent(capacityHandle)}`);expect(response.ok()).toBe(true);fleets.push(await response.json() as PublicFleet);
 }
 const legacy=fleets.find(fleet=>fleet.trucks.some(truck=>!truck.number));
 const numbered=fleets.find(fleet=>fleet.trucks.some(truck=>truck.number));
 expect(Boolean(legacy),'Existing local null-number fleet fixture is required').toBe(true);
 expect(Boolean(numbered),'Existing local numbered fleet fixture is required').toBe(true);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.name));
 for(const fleet of [legacy!,numbered!]){
  for(const width of [1280,390]){
   await page.setViewportSize({width,height:900});
   const response=await page.goto(`/@${encodeURIComponent(fleet.handle)}`);
   expect(response?.status()).toBe(200);
   await expect(page.getByTestId('transporter-directory').locator('.leaflet-container')).toBeVisible();
   await expect(page.locator('.provider-fleet-disclosure,.provider-truck-map-panel')).toHaveCount(0);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
 }
 expect(errors).toEqual([]);
});
