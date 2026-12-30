import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import sharp from 'sharp';
import {publicWorkspaceIntro} from '../../src/lib/platform-copy.js';
import {expectWorkspaceIntro} from './workspace-intro-helper';

const preview='http://localhost:8084';
test.use({trace:'off',screenshot:'off'});

test('Expo guest audiences share a single introduction above their workspace tabs',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Expo browser workflow');
 test.setTimeout(90_000);
 const header=page.getByTestId('public-workspace-header').filter({visible:true});
 const tab=(name:string)=>page.getByRole('tab',{name,exact:true});
 for(const [width,height] of [[320,640],[820,980]]){
  await page.setViewportSize({width,height});
  await page.goto(preview);
  for(const [label,surface] of [
   ['Discover Transporters','directory-map-workspace'],
   ['Manage partners','dispatch-partners'],
   ['Dispatch Vehicles','capacity-map-workspace'],
   ['Manage Fleet','fleet-dispatch-map'],
   ['Manage partners','transporter-partners'],
   ['Discover logistics providers',''],
  ]){
   if(label==='Manage Fleet')await tab('Transporters').click();
   await tab(label).click();
   await expect(tab(label)).toHaveAttribute('aria-selected','true');
   await expectWorkspaceIntro(page,'expo');
   const content=surface?page.getByTestId(surface):page.getByRole('textbox',{name:'Name, username, city, route or service',exact:true});
   await expect(content).toBeVisible();
   const [titleBox,tabBox,bodyBox]=await Promise.all([header.boundingBox(),tab(label).boundingBox(),content.boundingBox()]);
   expect(titleBox!.y+titleBox!.height).toBeLessThanOrEqual(tabBox!.y+1);
   expect(tabBox!.y+tabBox!.height).toBeLessThanOrEqual(bodyBox!.y+1);
   if(width===820&&surface==='fleet-dispatch-map'){
    const roster=content.getByTestId('fleet-map-roster');
    const canvas=content.locator('.maplibregl-canvas');
    await expect(canvas).toBeVisible();
    await expect.poll(async()=>Math.abs((await canvas.boundingBox())!.height-(await roster.boundingBox())!.height)).toBeLessThan(4);
    await page.screenshot({path:info.outputPath('transporter-workspace-820.png'),scale:'css'});
    await roster.getByRole('button',{name:/Hino 500/}).click();
    const detail=content.getByTestId('fleet-map-inspector');
    await expect(detail.getByRole('button',{name:'Manage vehicle',exact:true})).toBeVisible();
    await expect(header).toHaveCount(1);
    await detail.getByRole('button',{name:'Close',exact:true}).click();
    await expect(roster).toBeVisible();
   }
  }
 }
 await tab('More').click();
 await expect(page.getByText('About',{exact:true})).toBeVisible();
 await expect(page.getByText('Featured',{exact:true})).toHaveCount(0);
});

async function paintedMap(page:Page){
 const map=page.locator('.maplibregl-map:visible');await expect(map).toBeVisible({timeout:30000});
 await expect.poll(async()=>{
  const box=await map.boundingBox();if(!box||box.width<100||box.height<100)return false;
  const image=await page.screenshot({clip:{x:box.x+box.width*.1,y:box.y+box.height*.65,width:box.width*.8,height:box.height*.2}});
  return (await sharp(image).stats()).channels.slice(0,3).some(channel=>channel.stdev>5&&channel.mean<248);
 },{timeout:30000}).toBe(true);
 return map;
}

test('Expo Capacity keeps full map and search controls without retired transport chat',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');test.setTimeout(120000);
 for(const width of [390,320]){
  await page.setViewportSize({width,height:width===320?640:844});await page.goto(preview+'/?view=private');
  await expect(page.getByRole('button',{name:'Search transporters',exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByRole('progressbar',{name:'Loading vehicle availability',exact:true})).toHaveCount(0,{timeout:30000});
  const map=await paintedMap(page),chat=page.getByRole('link',{name:'Need help with transport?',exact:true});
  const intro=page.getByText(publicWorkspaceIntro.description,{exact:true});
  await expectWorkspaceIntro(page,'expo');
  await expect(page.getByLabel(publicWorkspaceIntro.description,{exact:true})).toHaveCount(0);
  const bottomTabs=page.getByRole('tablist').filter({has:page.getByRole('tab',{name:'Logistics Teams',exact:true})});
  await expect(intro).toHaveCount(0);
  const [frame,tabs,attribution]=await Promise.all([map.boundingBox(),bottomTabs.boundingBox(),map.locator('.maplibregl-ctrl-attrib').boundingBox()]);
  expect(frame&&tabs&&attribution).toBeTruthy();
  // The narrowest screen wraps the guidance. The map should still fill
  // the space between the task tabs and the bottom navigation.
  const dispatch=await page.getByRole('tab',{name:'Dispatch Vehicles',exact:true}).boundingBox();
  expect(Math.abs(frame!.y-dispatch!.y-dispatch!.height)).toBeLessThan(8);
  expect(frame!.height).toBeGreaterThanOrEqual(page.viewportSize()!.height*(width===320 ? .58 : .68));
  expect(Math.abs(frame!.y+frame!.height-tabs!.y)).toBeLessThan(8);
  expect(attribution!.y+attribution!.height).toBeLessThanOrEqual(tabs!.y);
  await expect(page.getByRole('link',{name:'Build your own network',exact:true})).toHaveCount(0);
  const search=page.getByRole('button',{name:'Search transporters',exact:true});
  const filters=page.getByRole('button',{name:'Vehicle filters',exact:true});
  const [searchBox,filterBox]=await Promise.all([search.boundingBox(),filters.boundingBox()]);
  expect(searchBox&&filterBox).toBeTruthy();
  expect(searchBox!.height).toBeGreaterThanOrEqual(44);
  expect(filterBox!.height).toBeGreaterThanOrEqual(44);
  expect(searchBox!.x+searchBox!.width).toBeLessThan(filterBox!.x);
  expect(filterBox!.x+filterBox!.width).toBeLessThan(frame!.x+frame!.width);
  await expect(chat).toHaveCount(0);
  await search.click();
  await expect(search).toHaveCount(0);await expect(filters).toHaveCount(0);
  await expect(page.getByTestId('dispatch-map-surface')).toHaveAttribute('aria-hidden','true');
  const input=page.getByRole('textbox',{name:'Search transporters',exact:true});
  const clear=page.getByRole('button',{name:'Clear search',exact:true});
  const result=page.getByRole('button',{name:'Show vehicles on map',exact:true});
  const vehicles=page.getByTestId('dispatch-vehicle-list');
  await expect(input).toHaveValue('');
  await expect(vehicles).toBeVisible();
  await expect(clear).toHaveCount(0);
  await input.fill('Sheger');
  await expect(result.first()).toBeVisible({timeout:30_000});
  await expect(clear).toBeInViewport({ratio:.99});
  const clearBox=await clear.boundingBox();
  expect(clearBox!.width).toBeGreaterThanOrEqual(44);
  expect(clearBox!.height).toBeGreaterThanOrEqual(44);
  await clear.click();
  await expect(input).toHaveValue('');
  await expect(clear).toHaveCount(0);
  await expect(result).toHaveCount(0);
  await expect(vehicles).toBeVisible();
  await page.getByRole('button',{name:'Back to map',exact:true}).click();
  await expect(input).toHaveCount(0);
  await expect(search).toHaveAttribute('aria-expanded','false');
  await expect(filters).toBeInViewport();
  await expect(page.getByTestId('dispatch-map-surface')).not.toHaveAttribute('aria-hidden','true');
  await expectWorkspaceIntro(page,'expo');
  await expect(chat).toHaveCount(0);await paintedMap(page);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath(`expo-capacity-retired-chat-${width}.png`),scale:'css'});
 }
});

test('Expo Tracking entry has an empty map behind verification without private shipment reads',async({page,context},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');test.setTimeout(120000);
 await context.setExtraHTTPHeaders({'x-forwarded-for':'127.0.0.243'});
 const privateRequests:string[]=[];
 page.on('request',request=>{if(/\/api\/(?:mobile\/visitor\/tracking\/shipments|tracking\/sessions)(?:\/|$)/.test(new URL(request.url()).pathname))privateRequests.push(request.url());});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:width===320?640:844});await page.goto(preview+'/about');
  const more=page.getByRole('tab',{name:'More',exact:true});
  await more.click();
  await expect(page.getByRole('button',{name:'Close menu',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Track a shipment',exact:true})).toHaveCount(0);
  await page.goto(preview+'/visitor-tracking');
  await expect(page.getByText('This tracking link is incomplete',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Tracking code',{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Tracking ID',{exact:true})).toHaveCount(0);
  await page.goto(preview+'/visitor-tracking?linkToken='+'a'.repeat(43));
  await expect(page.getByText('Follow your shipment',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/^Sign (in|up)$/})).toHaveCount(0);
  await expect(page.getByLabel('Tracking link',{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Tracking ID',{exact:true})).toHaveCount(0);
  const map=await paintedMap(page);
  await expect(map.locator('[data-marker-id]')).toHaveCount(0);
  await expect(more).toHaveAttribute('aria-selected','false');
  const [frame,input,tabs]=await Promise.all([map.boundingBox(),page.getByLabel('Tracking code',{exact:true}).boundingBox(),more.boundingBox()]);
  expect(frame&&input&&tabs).toBeTruthy();expect(Math.abs(frame!.y+frame!.height-tabs!.y)).toBeLessThan(12);
  expect(input!.y).toBeGreaterThan(frame!.y);expect(input!.y+input!.height).toBeLessThan(frame!.y+frame!.height);
  await page.getByLabel('Tracking code',{exact:true}).fill('0000-0000');
  await page.getByRole('button',{name:'Open tracking',exact:true}).click({trial:true});
  await page.screenshot({path:info.outputPath(`expo-tracking-entry-map-${width}.png`),scale:'css'});
 }
 const denied=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/tracking/access'&&response.request().method()==='POST');
 await page.getByRole('button',{name:'Open tracking',exact:true}).click();expect((await denied).status()).toBe(401);
 await expect(page.getByRole('alert')).toBeVisible();await paintedMap(page);expect(privateRequests).toEqual([]);
 await page.setViewportSize({width:390,height:480});await page.getByLabel('Tracking code',{exact:true}).focus();
 await page.getByRole('button',{name:'Open tracking',exact:true}).scrollIntoViewIfNeeded();await page.getByRole('button',{name:'Open tracking',exact:true}).click({trial:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('expo-tracking-entry-short-viewport.png'),scale:'css'});
});
