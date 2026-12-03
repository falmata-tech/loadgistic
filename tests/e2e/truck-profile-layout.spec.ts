import {test,expect} from './browser-test';

async function currentProfileSignal(page:any,predicate:(item:any)=>boolean){
 let cursor='';
 for(let pageNumber=0;pageNumber<24;pageNumber++){
  const params=new URLSearchParams({status:'PARTIAL',routeScope:'CURRENT',exampleLocations:'1'});if(cursor)params.set('cursor',cursor);
  const response=await page.request.get(`/api/public/capacity?${params}`);expect(response.ok()).toBe(true);
  const result=await response.json();expect(result.filterError||'').toBe('');
  const match=result.items.find((item:any)=>item.current_signal_geometry_visible!==false&&item.location_lat!=null&&item.location_lng!=null&&predicate(item));if(match)return match;
  if(!result.hasMore)break;expect(result.nextCursor).toBeTruthy();expect(result.nextCursor).not.toBe(cursor);cursor=result.nextCursor;
 }
 throw Error('CURRENT_TRUCK_PROFILE_FIXTURE_REQUIRED');
}

test('compact vehicle overview fits the map and links to both review groups on its profile',async({page}:{page:any},info:any)=>{
 test.setTimeout(150000);
 const truck=await currentProfileSignal(page,item=>Boolean(item.assigned_driver_first_name)&&item.driver_verification_badges?.length>0);
 const href=`/?view=private&truck=${encodeURIComponent(truck.id)}`;
 await page.goto(href);
 await page.locator('.map-info-bubble.truck').click({timeout:30000});
 const modal=page.locator('dialog.capacity-info-card.truck'),sheet=modal.locator('.truck-inspection');
 await expect(sheet.locator('h3')).toHaveText(`${truck.vehicle_make} ${truck.vehicle_model}`);
 await expect(sheet).toContainText(truck.provider_name);
 await expect(sheet).toContainText(truck.assigned_driver_first_name);
 await expect.poll(()=>sheet.locator('img').first().evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0)).toBe(true);
 const profile=sheet.getByRole('link',{name:'View truck profile',exact:true});
 const reference=truck.platform_number?'vehicle='+truck.platform_number.replace(/^LG-TRK-/,'LG-VEH-'):'truck='+truck.id;
 await expect(profile).toHaveAttribute('href',`/@${truck.provider_handle}?${reference}&example=1#vehicle`);
 const box=await profile.boundingBox();
 expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
 await page.screenshot({path:info.outputPath('truck-profile.png')});
 await profile.click();
 const header=page.locator('#vehicle .vehicle-profile-inspection');
 await expect(header).toContainText(truck.platform_number);
 await expect.poll(()=>header.evaluate((el:HTMLElement)=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await expect(page.getByText('See how your private network can work. Explore sample vehicle updates, then create an account to connect with transporters and plan freight with your partners.',{exact:true})).toHaveCount(1);
 const profileMap=page.locator('#vehicle');
 await expect(profileMap.getByTestId('transporter-directory')).toHaveCount(0);
 await profileMap.getByRole('button',{name:'Vehicle and driver',exact:true}).click();
 const details=profileMap.getByRole('dialog',{name:'Vehicle and driver'});
 await expect(details.locator('.truck-document-summary')).toHaveCount(2);
 await expect(details.getByRole('link',{name:'View truck profile'})).toHaveCount(0);
 await expect(details.getByText(/^(Owner|Transport Provider) documents$/)).toHaveCount(0);
 const documents=details.locator('.truck-document-summary').first();
 await documents.locator(':scope>summary').click();
 const badge=documents.locator('.verification-badge').first();
 await badge.locator('summary').click();
 await expect(badge.locator('.verification-badge-details')).toBeVisible();
 await expect(details.locator('a[href*="/api/files"]')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('truck-documents-expanded.png')});
 await details.getByRole('button',{name:'Close map signal details'}).click();
 await profileMap.getByRole('button',{name:'Current route',exact:true}).click();
 await expect(profileMap.getByRole('button',{name:'View photo'})).toBeVisible();
 await expect(profileMap.getByRole('link',{name:'Request a new photo'})).toHaveAttribute('href','/signup?audience=BUSINESS');
 await page.goto(href);
 await page.locator('.language-picker select:visible').selectOption('am');
 await page.locator('.map-info-bubble.truck').click();
 if(info.project.name.includes('mobile'))await page.setViewportSize({width:320,height:640});
 await expect(sheet).toContainText(truck.provider_name);
 await expect.poll(()=>modal.locator('.capacity-info-content').evaluate((el:HTMLElement)=>el.scrollWidth-el.clientWidth)).toBe(0);
 await page.screenshot({path:info.outputPath('truck-profile-amharic.png')});
 await page.keyboard.press('Escape');
 await expect(page.locator('.capacity-truck-map-marker.selected')).toBeVisible();
});

test('current route connects consecutive stops and gives both travel times a clear AM or PM',async({page},info)=>{
 test.setTimeout(90000);
 const truck=await currentProfileSignal(page,item=>item.current_route_points?.length>=3&&item.journey_start_at&&item.journey_end_at);
 await page.goto('/?view=private&truck='+encodeURIComponent(truck.id));
 await page.getByRole('button',{name:'Current route',exact:true}).click();
 const route=page.getByRole('dialog',{name:'Current route',exact:true});
 await expect(route.getByText(/^Departs .* [AP]M EAT$/)).toBeVisible();
 await expect(route.getByText(/^Arrives .* [AP]M EAT$/)).toBeVisible();
 const list=route.locator('.signal-route-stops');
 await expect(list.locator('.route-stop-label')).toHaveText(truck.current_route_points.map((point:{label:string})=>point.label));
 const geometry=await list.evaluate(element=>{
  const stops=Array.from(element.querySelectorAll('.signal-stop-number'),node=>node.getBoundingClientRect().left);
  const lines=Array.from(element.querySelectorAll('line'),line=>({
    pointsRight:Number.parseFloat(line.getAttribute('x2')!)>Number.parseFloat(line.getAttribute('x1')!),
    arrow:getComputedStyle(line).markerEnd!=='none'
  }));
  return {stops,lines,fits:element.scrollWidth<=element.clientWidth+1};
 });
 expect(geometry.fits).toBe(true);
 expect(geometry.lines).toHaveLength(geometry.stops.length-1);
 for(const [index,line] of geometry.lines.entries()){
  expect(line.arrow).toBe(true);
  expect(line.pointsRight).toBe(index%2===0);
  const shift=geometry.stops[index+1]-geometry.stops[index];
  expect(line.pointsRight?shift:-shift).toBeGreaterThan(24);
 }
 await page.screenshot({path:info.outputPath('current-route-stops-and-clock.png'),scale:'css'});
});

test('vehicle confirmation notice fits the screen around the map centre',async({page}:{page:any},info:any)=>{
 test.setTimeout(60000);
 const original=await currentProfileSignal(page,item=>Boolean(item.assigned_driver_first_name)&&item.owner_verification_badges?.length>0);
 const truck={...original,capacity_confirmation_needed:true};
 // This is a layout variant of the real public projection, not a saved-state test.
 await page.route('**/api/public/capacity?**',(route:any)=>route.fulfill({json:{items:[truck],hasMore:false,nextCursor:null}}));
 await page.goto(`/?status=PARTIAL&truck=${encodeURIComponent(truck.id)}`,{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Current route',exact:true}).click({timeout:30000});
 const modal=page.getByRole('dialog',{name:'Current route'}),content=modal.locator('.capacity-info-content');
 const notice=content.getByText('Confirm availability directly.',{exact:true});
 await expect(notice).toBeVisible();
 await expect.poll(()=>content.evaluate((el:HTMLElement)=>el.scrollWidth-el.clientWidth)).toBe(0);
 await notice.scrollIntoViewIfNeeded();await expect(notice).toBeInViewport();
 await page.screenshot({path:info.outputPath('vehicle-confirmation-fits.png')});
 const viewports=info.project.name.includes('mobile')?[{width:320,height:640},{width:390,height:844},{width:412,height:839}]:[{width:1280,height:720},{width:1280,height:560}];
 for(const viewport of viewports){
  await page.setViewportSize(viewport);
  await expect.poll(()=>modal.evaluate((el:HTMLElement)=>{
   const box=el.getBoundingClientRect();return box.top>=15&&box.bottom<=innerHeight-15&&box.left>=15&&box.right<=innerWidth-15;
  })).toBe(true);
  expect(await content.evaluate((el:HTMLElement)=>el.scrollWidth-el.clientWidth)).toBe(0);
 }
 await modal.getByRole('button',{name:'Close map signal details'}).click();
 await expect(page.locator('.capacity-truck-map-marker.selected')).toBeVisible();
});

test('long names stay bounded and the example preview keeps phone details off the map',async({page}:{page:any})=>{
 test.setTimeout(60000);
 const original=await currentProfileSignal(page,item=>item.account_is_demo===true);
 const companyPhone='+12025550194';
 const truck={...original,provider_name:'Long transporter name '.repeat(7),assigned_driver_first_name:'Long driver name '.repeat(6),vehicle_model:'Long vehicle model '.repeat(5),assigned_driver_phone:null,contact_phone:companyPhone};
 await page.route('**/api/public/capacity?**',(route:any)=>route.fulfill({json:{items:[truck],hasMore:false,nextCursor:null}}));
 const loaded=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/public/capacity'&&response.request().method()==='GET');
 await page.goto(`/?status=PARTIAL&truck=${encodeURIComponent(original.id)}`,{waitUntil:'domcontentloaded'});
 const response=await loaded;expect(response.ok()).toBe(true);expect((await response.json()).items).toEqual([truck]);
 // The selected ID is unchanged; Leaflet titles do not update with its data.
 await expect(page.locator('.capacity-truck-map-marker.selected')).toBeVisible({timeout:30000});
 await page.locator('.map-info-bubble.truck').click();
 const sheet=page.locator('.truck-inspection'),content=page.locator('.capacity-info-content');
 await expect(sheet).toContainText(truck.provider_name);
 await expect(sheet).toContainText(truck.assigned_driver_first_name);
 await expect(sheet.locator('h3')).toHaveText(`${truck.vehicle_make} ${truck.vehicle_model}`);
 await expect(sheet.locator('a[href^="tel:"]')).toHaveCount(0);
 expect(await content.evaluate((el:HTMLElement)=>el.scrollWidth-el.clientWidth)).toBe(0);
 const profile=sheet.getByRole('link',{name:'View truck profile',exact:true});
 await profile.scrollIntoViewIfNeeded();await expect(profile).toBeInViewport();
 await page.getByRole('button',{name:'Close map signal details'}).click();await expect(page.locator('.capacity-truck-map-marker.selected')).toBeVisible();
});

test('signed-out trip photos belong to the current example route and never send a real photo request',async({page},info)=>{
 test.setTimeout(100_000);
 const response=await page.request.get('/api/public/capacity?routeScope=PLANNED&exampleLocations=1');
 expect(response.ok()).toBe(true);
 const {items}=await response.json();
 const sample=items.find((row:{account_is_demo?:boolean;planned_legs?:unknown[];current_route_points?:unknown[]})=>
   row.account_is_demo===true&&row.planned_legs?.length&&row.current_route_points&&row.current_route_points.length>=2);
 expect(sample,'A signed-out itinerary must have a usable current trip and a separately identified planned trip').toBeTruthy();
 const sends:string[]=[];
 page.on('request',req=>{if(req.method()!=='GET'&&req.url().includes('photo-requests'))sends.push(req.url());});
 await page.setViewportSize(info.project.name==='mobile-chromium'?{width:320,height:700}:{width:1280,height:820});
 await page.goto('/?view=private&truck='+encodeURIComponent(sample.id),{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Vehicle and driver',exact:true}).click();
 const vehicle=page.getByRole('dialog',{name:'Vehicle and driver',exact:true});
 await expect(vehicle).toContainText(sample.provider_name);
 await expect(vehicle.getByRole('button',{name:'View photo'})).toHaveCount(0);
 await expect(vehicle.getByText('Current trip photo')).toHaveCount(0);
 await vehicle.getByRole('button',{name:'Close map signal details'}).click();
 await page.getByRole('button',{name:'Current route',exact:true}).click();
 const current=page.getByRole('dialog',{name:'Current route',exact:true});
 await current.getByRole('button',{name:'View photo',exact:true}).click();
 const photo=current.getByRole('img',{name:'Cargo space',exact:true});
 await expect(photo).toHaveAttribute('src','/marketing/example-cargo-space.jpg');
 await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 await expect(current.getByRole('link',{name:'Request a new photo',exact:true})).toHaveAttribute('href','/signup?audience=BUSINESS');
 await current.getByRole('button',{name:'Close map signal details'}).click();
 await page.getByRole('button',{name:'Planned routes',exact:true}).click();
 if(sample.planned_legs.length>1)await page.getByRole('navigation',{name:'Planned routes'}).getByRole('button',{name:/Scheduled trip 1/}).click();
 const future=page.getByRole('dialog',{name:'Scheduled trip 1',exact:true});
 await expect(future.getByRole('button',{name:'View photo'})).toHaveCount(0);
 await expect(future.getByRole('link',{name:'Request a new photo'})).toHaveCount(0);
 await expect(future.locator('.signal-route-stops li')).toHaveCount(sample.planned_legs[0].route_points.length);
 expect(sends).toEqual([]);
});
