import {expect,test} from './browser-test';
import {closeCapacityFilters} from './capacity-drawer-helper';

type BrowserFixtures={page:any;context:any};

test('low-end phone automatically loads viewport pages and settles after panning',async({page,context}:BrowserFixtures)=>{
  test.setTimeout(60000);
  const client=await context.newCDPSession(page);
  try{
  await client.send('Emulation.setCPUThrottlingRate',{rate:6});
  const completedViewports=new Map<string,number>();
  const viewports:string[]=[];let overviewRequests=0;const startedAt=Date.now();const responses:{status:number;elapsedMs:number;viewport:string}[]=[];let failedRequests=0;
  page.on('response',async(response:any)=>{
    const url=new URL(response.url());if(url.pathname!=='/api/public/capacity')return;
    const viewport=url.searchParams.get('viewport')||'',received=Date.now();
    responses.push({status:response.status(),elapsedMs:received-startedAt,viewport});
    // Rendering the first page can dismiss the placeholder while more cursor pages still load.
    try{
      const pageData=await response.json();
      if(response.ok()&&pageData.hasMore===false&&!pageData.filterError)completedViewports.set(viewport,received);
    }catch{/* A newer pan can cancel an older request before its body arrives. */}
  });
  page.on('requestfailed',(request:any)=>{if(new URL(request.url()).pathname==='/api/public/capacity')failedRequests++;});
  page.on('request',(request:any)=>{
    const url=new URL(request.url());if(url.pathname!=='/api/public/capacity')return;
    if(url.searchParams.has('overview'))overviewRequests+=1;
    viewports.push(url.searchParams.get('viewport')||'');
  });
  await page.goto('/?view=private');
  try{await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker').first()).toBeVisible({timeout:20000});}
  catch{throw new Error('MAP_STARTUP_DIAGNOSTIC '+JSON.stringify({requests:viewports.length,responses,failedRequests}));}
  // Initial server-rendered markers precede the debounced viewport fetch.
  await expect.poll(()=>viewports.length,{timeout:15000}).toBeGreaterThan(0);expect(viewports.every(bounds=>bounds.split(',').length===4)).toBe(true);
  expect(overviewRequests).toBe(0);
  await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
  await closeCapacityFilters(page);
  const before=viewports.at(-1),panStartedAt=Date.now();const map=page.locator('.leaflet-container');const box=await map.boundingBox();expect(box).toBeTruthy();
  await page.mouse.move(box!.x+box!.width*.7,box!.y+box!.height*.55);await page.mouse.down();
  await page.mouse.move(box!.x+box!.width*.3,box!.y+box!.height*.55,{steps:5});await page.mouse.up();
  await expect.poll(()=>viewports.at(-1),{timeout:10000}).not.toBe(before);
  expect(overviewRequests).toBe(0);
  const destination=viewports.at(-1)!;
  await expect.poll(()=>completedViewports.get(destination)||0,{timeout:30000}).toBeGreaterThanOrEqual(panStartedAt);
  expect(responses.filter(response=>response.viewport===viewports.at(-1)).at(-1)?.status).toBe(200);
  await expect(page.locator('.public-feed-overlay.loading,.public-feed-overlay.error')).toHaveCount(0,{timeout:30000});
  console.info(`MAP_VIEWPORT_SETTLE_MS=${Date.now()-panStartedAt}`);
  const settledState=page.getByTestId('capacity-feed-state');
  if(await settledState.count()){
    await expect(settledState).toHaveClass(/\bempty\b/);
    await expect(settledState).toContainText('No matching available vehicles.');
    await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker')).toHaveCount(0);
  }
  const settled=viewports.length;await page.waitForTimeout(1000);expect(viewports.length).toBe(settled);
  const heap=await client.send('Runtime.getHeapUsage');expect(heap.usedSize).toBeLessThan(96*1024*1024);
  }finally{await client.send('Emulation.setCPUThrottlingRate',{rate:1}).catch(()=>undefined);await client.detach().catch(()=>undefined);}
});
