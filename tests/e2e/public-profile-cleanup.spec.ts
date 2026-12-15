import {test,expect} from './browser-test';
import {auditOpenRecordTask} from './audit-helpers';
import {providerStory} from '../../src/lib/provider-story.js';

test('native transporter profile opens public vehicle details from its scoped directory',async({page},info)=>{
  test.setTimeout(120_000);
  const handle=process.env.PROVIDER_REVIEW_HANDLE||'blueline-transport';
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.name));
  await page.route('https://www.youtube-nocookie.com/embed/**',route=>route.fulfill({
    contentType:'text/html',
    body:'<p>Cover video player</p>'
  }));
  for(const width of [390,320]){
    await page.setViewportSize({width,height:width===320?640:844});
    const scoped=page.waitForResponse(r=>{const url=new URL(r.url());return url.pathname==='/api/public/transporter-directory'&&url.searchParams.get('handle')===handle;});
    const profile=page.waitForResponse(r=>new URL(r.url()).pathname===`/api/mobile/public/providers/${handle}`);
    await page.goto(`http://localhost:8084/transporter?handle=${encodeURIComponent(handle)}`,{waitUntil:'domcontentloaded'});
    const providerResponse=await profile;
    expect(providerResponse.ok()).toBe(true);
    const provider=await providerResponse.json();
    expect(provider.trucks).toEqual([]);
    await expect(page.getByRole('heading',{name:provider.name,exact:true}).first()).toBeVisible({timeout:45_000});
    const map=page.getByTestId('profile-fleet-map');await expect(map.locator('.maplibregl-canvas')).toBeVisible();await map.locator('.maplibregl-canvas').evaluate(node=>node.setAttribute('data-profile-task-retained','same-provider'));
    await scoped;await expect(map.getByRole('progressbar',{name:'Loading map',exact:true})).toHaveCount(0);await expect(map.locator('[data-marker-id^="directory-"]').first()).toBeVisible();
    await page.screenshot({path:info.outputPath(`native-profile-overview-${width}.png`),scale:'css'});
    for(const title of ['Transport services','Regular service','Confirm service details before booking']){
      await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(0);
    }
    await expect(page.getByRole('heading',{name:'Account documents',exact:true})).toHaveCount(0);
    const story=providerStory(provider.isCompany?provider.about:'');
    await expect(page.getByTestId('profile-story')).toHaveCount(story.preview?1:0);
    if(story.preview)await expect(page.getByTestId('profile-story')).toContainText(story.preview);
    await page.getByRole('button',{name:'Account documents',exact:true}).click();await expect(page.getByRole('heading',{name:'Account documents',exact:true})).toBeVisible();await page.getByRole('button',{name:'Transporter profile',exact:true}).click();
    await page.getByRole('button',{name:'Shipment ratings',exact:true}).click();await expect(page.getByRole('heading',{name:provider.exampleAccount?'Shipment ratings':'Verified shipment reviews'})).toBeVisible();await page.getByRole('button',{name:'Transporter profile',exact:true}).click();
    if(provider.youtubeId){const play=page.getByRole('button',{name:'Play cover video',exact:true});await expect(play).toBeVisible();await expect(page.locator('iframe[title="Cover video"]')).toHaveCount(0);await play.click();await expect(page.locator('iframe[title="Cover video"]')).toHaveCount(1);await page.getByRole('button',{name:'Close video',exact:true}).click();await expect(page.locator('iframe[title="Cover video"]')).toHaveCount(0);await expect(play).toBeVisible();}
    const response=await scoped;
    expect(response.ok()).toBe(true);
    const rows=await response.json();
    expect(rows.items.map((item:{handle:string})=>item.handle)).toEqual([handle]);
    const [truck]=rows.items[0].trucks;
    expect(truck.number).toBeTruthy();
    await expect(map.locator('.maplibregl-canvas')).toHaveAttribute('data-profile-task-retained','same-provider');
    await expect(map.locator('.maplibregl-canvas')).toBeVisible();
    const card=map.getByTestId('directory-provider-card');
    await card.getByRole('button',{name:'Expand details',exact:true}).click();
    const fleetList=page.getByTestId('directory-provider-card').getByTestId('directory-fleet-list');
    await fleetList.getByRole('button').filter({hasText:truck.number}).click();
    await expect(card).toContainText(truck.number);
    await expect(card.getByRole('button',{name:rows.items[0].name,exact:true})).toBeVisible();
    await expect(card.getByText('Vehicle and driver',{exact:true})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`native-profile-${width}.png`),fullPage:true,scale:'css'});
  }
  expect(errors).toEqual([]);
});

test('provider profile rails align and Discover Transporters clears the provider scope',async({page},info)=>{
  test.setTimeout(120_000);
  const phone=info.project.name==='mobile-chromium';
  await page.setViewportSize(phone?{width:320,height:640}:{width:1440,height:920});
  const handle='awash-fleet-services-04';
  const scoped=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return response.ok()&&url.pathname==='/api/public/transporter-directory'&&url.searchParams.get('handle')===handle;
  });
  await page.goto('/@'+handle,{waitUntil:'domcontentloaded'});
  const hero=page.locator('.provider-map-profile .provider-site-hero');
  const map=page.getByTestId('transporter-directory');
  const back=page.getByRole('link',{name:'Discover Transporters',exact:true});
  await expect(hero.getByRole('heading',{level:1})).toBeVisible();
  await expect(hero.getByRole('button',{name:'Account documents',exact:true})).toBeVisible();
  await expect(hero.locator('.profile-cover iframe')).toHaveCount(0);
  await auditOpenRecordTask(page,'Account documents');const documents=page.getByRole('dialog',{name:'Account documents',exact:true});await expect(documents.getByRole('heading',{name:'Account documents',exact:true})).toBeVisible();await documents.getByRole('button',{name:'Transporter profile',exact:true}).click();
  await expect(hero.getByRole('heading',{name:'About this transporter'})).toBeVisible();
  await auditOpenRecordTask(page,'Shipment ratings');const ratings=page.getByRole('dialog',{name:'Shipment ratings',exact:true});await expect(ratings.getByRole('heading',{name:'Shipment ratings'})).toBeVisible();await ratings.getByRole('button',{name:'Transporter profile',exact:true}).click();
  await expect(map.locator('.leaflet-container')).toBeVisible({timeout:30_000});
  const rows=(await (await scoped).json()).items;
  expect(rows.map((row:{handle:string})=>row.handle)).toEqual([handle]);
  expect(rows[0].trucks.length).toBeGreaterThan(0);
  const heroBox=(await hero.boundingBox())!,mapBox=(await map.boundingBox())!;
  for(const box of [mapBox]){
    expect(Math.abs(box.x-heroBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(box.x+box.width-heroBox.x-heroBox.width)).toBeLessThanOrEqual(2);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(mapBox.y).toBeLessThanOrEqual(heroBox.y+heroBox.height+40);
  await page.screenshot({path:info.outputPath('profile-rails.png'),fullPage:true,scale:'css'});
  await expect(back).toHaveAttribute('href','/');
  const market=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return response.ok()&&url.pathname==='/api/public/transporter-directory'&&!url.searchParams.has('handle');
  });
  await back.click();
  await expect(page).toHaveURL(url=>url.pathname==='/'&&!url.search);
  await expect(page.locator('.provider-map-profile')).toHaveCount(0);
  const marketRows=(await (await market).json()).items;
  expect(marketRows.some((row:{handle:string})=>row.handle!==handle)).toBe(true);
});

test('cover video preview releases its player and fullscreen returns to the same profile',async({page},info)=>{
  test.setTimeout(120_000);
  const phone=info.project.name==='mobile-chromium';
  await page.setViewportSize(phone?{width:320,height:640}:{width:1440,height:920});
  let playerRequests=0;
  await page.route('https://www.youtube-nocookie.com/embed/**',route=>{
    playerRequests++;
    const url=new URL(route.request().url());
    expect(url.pathname).toMatch(/^\/embed\/[A-Za-z0-9_-]{11}$/);
    expect(url.searchParams.get('autoplay')).toBe('1');
    expect(url.searchParams.get('playsinline')).toBe('1');
    expect(url.searchParams.get('origin')).toBe(new URL(page.url()).origin);
    return route.fulfill({
      contentType:'text/html',
      body:`<button onclick="document.documentElement.requestFullscreen()">Fullscreen</button>
        <button onclick="document.exitFullscreen()">Exit fullscreen</button>`
    });
  });
  await page.goto('/@abyssinia-road-cargo-03',{waitUntil:'domcontentloaded'});
  const cover=page.locator('.profile-cover');
  const play=cover.getByRole('button',{name:'Play cover video',exact:true});
  const player=cover.locator('iframe');
  await expect(play).toBeVisible();
  await expect(cover).not.toContainText(/Cover video|Example video|African Development Bank/);
  await expect(player).toHaveCount(0);
  expect(playerRequests).toBe(0);
  const poster=(await play.boundingBox())!;
  const hero=(await page.locator('.provider-site-hero').boundingBox())!;
  expect(poster.x).toBeGreaterThanOrEqual(hero.x);
  expect(poster.x+poster.width).toBeLessThanOrEqual(hero.x+hero.width);
  await play.click();
  await expect(player).toBeVisible();
  const loading=cover.getByRole('status',{name:''});
  await expect(loading).toHaveText('Loading video…');
  await expect(cover.locator('img')).toBeVisible();
  await expect(play).toHaveCount(0);
  await expect(cover.getByRole('button',{name:'Close video',exact:true})).toBeVisible();
  expect((await player.boundingBox())?.height).toBeCloseTo(poster.height);
  expect((await player.boundingBox())?.width).toBeCloseTo(poster.width);
  await expect(page.locator('.provider-site-identity h1')).toBeVisible();
  await expect(page.getByTestId('transporter-directory').locator('.leaflet-container')).toBeVisible();
  const content=player.contentFrame();
  const signal=(event:string,info?:number)=>content.locator('body').evaluate((_,message)=>{
    parent.postMessage(JSON.stringify(message),new URL(document.referrer).origin);
  },{event,info});
  await signal('onReady');
  await signal('onStateChange',3);
  await expect(loading).toHaveText('Loading video…');
  await signal('onError',153);
  await expect(cover.getByText('Video couldn’t load.')).toBeVisible();
  await expect(cover.getByRole('link',{name:'Watch on YouTube'})).toHaveAttribute('href',/^https:\/\/www\.youtube\.com\/watch\?v=/);
  await expect(player).toHaveCount(0);
  await cover.getByRole('button',{name:'Try again'}).click();
  await expect(loading).toHaveText('Loading video…');
  await signal('onStateChange',1);
  await expect(loading).toHaveCount(0);
  expect(playerRequests).toBe(2);
  await content.getByRole('button',{name:'Fullscreen',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>document.fullscreenElement?.tagName)).toBe('IFRAME');
  await content.getByRole('button',{name:'Exit fullscreen',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>document.fullscreenElement===null)).toBe(true);
  await expect(page).toHaveURL(/\/@abyssinia-road-cargo-03$/);
  await expect(player).toBeVisible();
  await cover.getByRole('button',{name:'Close video',exact:true}).click();await expect(player).toHaveCount(0);await expect(play).toBeFocused();
});

test('opening a vehicle profile and returning install the right document policies',async({page},info)=>{
  test.setTimeout(120_000);
  const phone=info.project.name==='mobile-chromium';
  await page.setViewportSize(phone?{width:390,height:844}:{width:1280,height:840});
  const handle='fikru-desta-transport';
  const playerOrigin='https://www.youtube-nocookie.com';
  const thumbnailOrigin='https://i.ytimg.com';
  await page.route(`${playerOrigin}/embed/**`,route=>route.fulfill({
    contentType:'text/html',
    body:`<p id="player">Embedded video</p><script>
      window.addEventListener('message',message=>{
        if(message.source===parent&&message.origin===new URL(document.referrer).origin)
          parent.postMessage('{"event":"onStateChange","info":1}',message.origin);
      });
    </script>`
  }));
  const initial=await page.goto('/?view=directory&q='+handle,{waitUntil:'domcontentloaded'});
  expect(initial?.headers()['content-security-policy']).not.toContain(playerOrigin);
  const directory=page.getByTestId('transporter-directory');
  const search=directory.getByRole('textbox',{name:'Search transporters'});
  await expect(search).toHaveValue(handle);
  await directory.locator('section').getByRole('button').filter({hasText:/Fikru/}).click();
  const profileLink=directory.getByRole('link',{name:'View transporter profile'});
  await expect(profileLink).toHaveAttribute('href','/@'+handle);
  const profileDocument=page.waitForResponse(response=>response.request().isNavigationRequest()
    &&new URL(response.url()).pathname==='/@'+handle);
  await profileLink.click();
  const profilePolicy=(await profileDocument).headers()['content-security-policy'];
  expect(profilePolicy).toContain(playerOrigin);
  expect(profilePolicy).toContain(thumbnailOrigin);
  await page.getByRole('button',{name:'Play cover video',exact:true}).click();
  await expect(page.frameLocator('.profile-cover iframe').locator('#player')).toBeVisible();
  await expect(page.getByText('Loading video…',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Close video',exact:true}).click();
  const marketDocument=page.waitForResponse(response=>response.request().isNavigationRequest()
    &&new URL(response.url()).pathname==='/');
  await page.getByRole('link',{name:'Discover Transporters',exact:true}).click();
  const marketPolicy=(await marketDocument).headers()['content-security-policy'];
  expect(marketPolicy).not.toContain(playerOrigin);
  expect(marketPolicy).not.toContain(thumbnailOrigin);
  await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='directory'&&url.searchParams.get('q')===handle);
  await expect(page.getByTestId('directory-provider-card')).toContainText('@'+handle,{timeout:30_000});
});
