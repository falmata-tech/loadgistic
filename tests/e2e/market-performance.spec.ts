import {expect,test} from './browser-test';
import {closeCapacityFilters} from './capacity-drawer-helper';

type BrowserFixtures={page:any;context:any};
type CapacityRead={viewport:string;cursor:string|null};
type ObservedRead=CapacityRead&{refreshTick:number|null};
type ProbeWindow=Window&{capacityPerformanceReads?:ObservedRead[]};

test('low-end phone automatically loads viewport pages and settles after panning',async({page,context}:BrowserFixtures)=>{
  test.setTimeout(60000);
  const client=await context.newCDPSession(page);
  try{
  await client.send('Emulation.setCPUThrottlingRate',{rate:6});
  await page.addInitScript(()=>{
    const reads:ObservedRead[]=[];
    const browser:ProbeWindow=window;
    browser.capacityPerformanceReads=reads;
    const setInterval=browser.setInterval,fetch=browser.fetch;
    let tick=0,activeTick:number|null=null;
    browser.setInterval=function(this:Window,handler:TimerHandler,delay?:number,...args:unknown[]){
      if(delay!==15_000||typeof handler!=='function')return setInterval.call(this,handler,delay,...args);
      return setInterval.call(this,function(this:Window,...values:unknown[]){
        // The interval starts its first page synchronously. Cursor pages follow asynchronously.
        const previous=activeTick;
        activeTick=++tick;
        try{return Reflect.apply(handler,this,values);}finally{activeTick=previous;}
      },delay,...args);
    };
    browser.fetch=function(this:Window,...args:Parameters<typeof fetch>){
      const [input]=args;
      if(typeof input==='string'&&input.startsWith('/api/public/capacity?')){
        const params=new URLSearchParams(input.slice(input.indexOf('?')+1));
        reads.push({viewport:params.get('viewport')||'',cursor:params.get('cursor'),refreshTick:activeTick});
      }
      return Reflect.apply(fetch,this,args);
    };
  });
  const observe=():Promise<ObservedRead[]>=>page.evaluate(()=>{
    const browser:ProbeWindow=window;
    return browser.capacityPerformanceReads;
  });
  const completedViewports=new Map<string,{received:number;index:number}>();
  const requests:CapacityRead[]=[];
  const requestIndex=new WeakMap<object,number>();
  const latestViewport=()=>requests.at(-1)?.viewport;
  let overviewRequests=0;const startedAt=Date.now();const responses:{status:number;elapsedMs:number;viewport:string}[]=[];let failedRequests=0;
  page.on('response',async(response:any)=>{
    const url=new URL(response.url());if(url.pathname!=='/api/public/capacity')return;
    const viewport=url.searchParams.get('viewport')||'',received=Date.now();
    responses.push({status:response.status(),elapsedMs:received-startedAt,viewport});
    // Rendering the first page can dismiss the placeholder while more cursor pages still load.
    try{
      const pageData=await response.json();
      const index=requestIndex.get(response.request());
      if(response.ok()&&pageData.hasMore===false&&!pageData.filterError&&index!==undefined)completedViewports.set(viewport,{received,index});
    }catch{/* A newer pan can cancel an older request before its body arrives. */}
  });
  page.on('requestfailed',(request:any)=>{if(new URL(request.url()).pathname==='/api/public/capacity')failedRequests++;});
  page.on('request',(request:any)=>{
    const url=new URL(request.url());if(url.pathname!=='/api/public/capacity')return;
    if(url.searchParams.has('overview'))overviewRequests+=1;
    requestIndex.set(request,requests.length);
    requests.push({viewport:url.searchParams.get('viewport')||'',cursor:url.searchParams.get('cursor')});
  });
  await page.goto('/?view=private');
  try{await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker').first()).toBeVisible({timeout:20000});}
  catch{throw new Error('MAP_STARTUP_DIAGNOSTIC '+JSON.stringify({requests:requests.length,responses,failedRequests}));}
  // Initial server-rendered markers precede the debounced viewport fetch.
  await expect.poll(()=>requests.length,{timeout:15000}).toBeGreaterThan(0);expect(requests.every(({viewport})=>viewport.split(',').length===4)).toBe(true);
  expect(overviewRequests).toBe(0);
  await expect(page.getByTestId('capacity-feed-state')).toHaveCount(0,{timeout:30000});
  await closeCapacityFilters(page);
  const before=latestViewport(),panStartedAt=Date.now();const map=page.locator('.leaflet-container');const box=await map.boundingBox();expect(box).toBeTruthy();
  await page.mouse.move(box!.x+box!.width*.7,box!.y+box!.height*.55);await page.mouse.down();
  await page.mouse.move(box!.x+box!.width*.3,box!.y+box!.height*.55,{steps:5});await page.mouse.up();
  await expect.poll(latestViewport,{timeout:10000}).not.toBe(before);
  expect(overviewRequests).toBe(0);
  const destination=latestViewport()!;
  await expect.poll(()=>completedViewports.get(destination)?.received||0,{timeout:30000}).toBeGreaterThanOrEqual(panStartedAt);
  const panTerminal=completedViewports.get(destination)!.index;
  expect(responses.filter(response=>response.viewport===destination).at(-1)?.status).toBe(200);
  await expect(page.locator('.public-feed-overlay.loading,.public-feed-overlay.error')).toHaveCount(0,{timeout:30000});
  console.info(`MAP_VIEWPORT_SETTLE_MS=${Date.now()-panStartedAt}`);
  const settledState=page.getByTestId('capacity-feed-state');
  if(await settledState.count()){
    await expect(settledState).toHaveClass(/\bempty\b/);
    await expect(settledState).toContainText('No matching available vehicles.');
    await expect(page.locator('.capacity-map-cluster,.capacity-truck-map-marker')).toHaveCount(0);
  }
  const settled=requests.length;
  await page.waitForTimeout(1000);
  let observed=await observe();
  if(observed.length>settled){
    // A foreground refresh can start immediately before the quiet window.
    let refreshStart=settled;
    while(refreshStart>=0&&observed[refreshStart].cursor!==null)refreshStart--;
    expect(refreshStart).toBeGreaterThan(panTerminal);
    expect(observed[refreshStart]).toEqual({viewport:destination,cursor:null,refreshTick:expect.any(Number)});
    await expect.poll(()=>completedViewports.get(destination)?.index??-1,{timeout:30000}).toBeGreaterThanOrEqual(refreshStart);
    observed=await observe();
    const refresh=observed.slice(refreshStart);
    expect(refresh.slice(1).every(read=>read.viewport===destination&&read.cursor!==null&&read.refreshTick===null)).toBe(true);
    expect(completedViewports.get(destination)?.index).toBe(observed.length-1);
    await expect(page.locator('.public-feed-overlay.loading,.public-feed-overlay.error')).toHaveCount(0,{timeout:30000});
  }
  // Check that the in-page timer evidence covers the actual network reads.
  expect(observed.map(({viewport,cursor})=>({viewport,cursor}))).toEqual(requests);
  expect(observed.slice(panTerminal+1).every(read=>read.viewport===destination),'settled viewport changed').toBe(true);
  expect(overviewRequests).toBe(0);
  const initialized=new Set<string>();
  const cursors=new Set<string>();
  let activeViewport:string|undefined;
  for(const read of observed){
    if(read.cursor===null){
      if(read.refreshTick===null)expect(initialized.has(read.viewport),'duplicate initial viewport load').toBe(false);
      else expect(read.viewport,'scheduled refresh changed the viewport').toBe(activeViewport);
      initialized.add(read.viewport);activeViewport=read.viewport;cursors.clear();
    }else{
      expect(read.viewport,'cursor belongs to a different viewport').toBe(activeViewport);
      expect(read.refreshTick,'scheduled refresh must start without a cursor').toBeNull();
      expect(read.cursor,'continuation must supply a cursor').not.toBe('');
      expect(cursors.has(read.cursor),'duplicate cursor within a viewport load').toBe(false);
      cursors.add(read.cursor);
    }
  }
  const heap=await client.send('Runtime.getHeapUsage');expect(heap.usedSize).toBeLessThan(96*1024*1024);
  }finally{await client.send('Emulation.setCPUThrottlingRate',{rate:1}).catch(()=>undefined);await client.detach().catch(()=>undefined);}
});
