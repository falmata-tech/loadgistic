import {capacityIdentity} from './capacity-drawer-helper';
import {readFileSync} from 'node:fs';
import {navigationMessages} from '../../apps/mobile/src/localization/navigation-messages';
import {test,expect} from './browser-test';

const preview=process.env.PLAYWRIGHT_EXPO_BASE_URL||'http://127.0.0.1:8084';
async function settledModal(page:import('playwright-core').Page,label:string){
 const heading=page.getByRole('heading',{name:label,exact:true});
 await expect(heading).toBeInViewport();
 let previousTop:number|undefined,stableSince=Date.now();
 await expect.poll(()=>heading.evaluate(element=>{
  const box=element.getBoundingClientRect();
  for(let node:Element|null=element;node;node=node.parentElement)if(Number(getComputedStyle(node).opacity)<1)return {top:box.top,ready:false};
  return {top:box.top,ready:box.top>=0&&box.bottom<=innerHeight};
 }).then(({top,ready})=>{
  if(!ready||previousTop===undefined||Math.abs(previousTop-top)>.5)stableSince=Date.now();
  previousTop=top;return ready&&Date.now()-stableSince>=250;
 })).toBe(true);
}
async function expectRouteLegend(legend:import('playwright-core').Locator){
 await expect(legend.locator('.preferred-area')).toHaveText('Preferred area');
 await expect(legend.locator('.capacity-route-key')).toHaveText(['Current route','Planned route 1','Preferred route']);
}
async function openPreferredRoute(page:import('playwright-core').Page,signal:PreferredSignal,messages:Record<string,string>={}){
 const label=(text:string)=>messages[text]||text;
 const combined=signal.recurring_corridors?.some(row=>row.geometry==='RADIUS');
 const group=page.getByRole('button',{name:label(combined?'Preferred coverage':'Preferred routes'),exact:true});
 await expect(group).toBeVisible({timeout:45000});await group.click();
 const title=label('Preferred route'),detail=page.getByRole('heading',{name:title,exact:true}),list=page.getByTestId('preferred-routes-list');
 await expect(list.or(detail)).toBeVisible();
 if(await list.isVisible())await list.getByRole('button',{name:new RegExp('^'+title+' · ')}).first().click();
 await expect(detail).toBeVisible();await settledModal(page,title);
 await expect(page.getByText(label('Both directions'),{exact:true})).toBeVisible();
}
type PreferredSignal={id:string;platform_number:string;recurring_corridors?:{geometry:string}[]};
async function preferredSignals(page:import('playwright-core').Page){
 let cursor='',route:PreferredSignal|undefined,area:PreferredSignal|undefined;
 const seen=new Set<string>();
 for(let pageNumber=0;pageNumber<24;pageNumber++){
  const params=new URLSearchParams({exampleLocations:'1',routeScope:'CURRENT'});if(cursor)params.set('cursor',cursor);
  const response=await page.request.get(`/api/public/capacity?${params}`);expect(response.ok()).toBe(true);
  const payload=await response.json();expect(payload.filterError||'').toBe('');
  const items=payload.items as PreferredSignal[];
  route??=items.find(item=>item.recurring_corridors?.some(row=>row.geometry==='ROUTE'));
  area??=items.find(item=>item.recurring_corridors?.some(row=>row.geometry==='RADIUS'));
  if(route&&area||!payload.hasMore)break;
  expect(payload.nextCursor).toBeTruthy();expect(seen.has(payload.nextCursor)).toBe(false);
  seen.add(payload.nextCursor);cursor=payload.nextCursor;
 }
 expect(route,'public capacity must include a saved preferred route').toBeTruthy();
 return {route:route!,area};
}

test('preferred route keeps planned capacity distinct on phone web and Expo',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','The terminology review targets phone layouts.');
 test.setTimeout(150_000);await page.setViewportSize({width:390,height:844});
 const {route:signal,area}=await preferredSignals(page);

 await page.goto(`/?view=private&truck=${encodeURIComponent(signal.id)}`,{waitUntil:'domcontentloaded',timeout:60_000});
 await expect(capacityIdentity(page)).toBeVisible({timeout:45_000});
 await expect(page.getByRole('progressbar',{name:'Loading vehicle availability',exact:true})).toHaveCount(0,{timeout:45_000});
 const legend=page.locator('.public-map-legend');await expect(legend).toBeVisible();
 if(await legend.getAttribute('open')===null)await legend.locator('summary').click();
 await expectRouteLegend(legend);
 await expect.poll(()=>page.locator('.leaflet-container').evaluate(element=>{
  const map=element.getBoundingClientRect();
  const loaded=[...element.querySelectorAll<HTMLImageElement>('.leaflet-tile-loaded')].filter(tile=>tile.naturalWidth>0);
  const covered=loaded.reduce((area,tile)=>{
   const box=tile.getBoundingClientRect();
   const width=Math.max(0,Math.min(box.right,map.right)-Math.max(box.left,map.left));
   const height=Math.max(0,Math.min(box.bottom,map.bottom)-Math.max(box.top,map.top));
   return area+width*height;
  },0);
  return map.width&&map.height?covered/(map.width*map.height):0;
 }),{timeout:30_000}).toBeGreaterThan(.8);
 await page.screenshot({path:info.outputPath('web-preferred-corridor-phone.png'),scale:'css'});

 if(area){await page.goto(`/?view=private&truck=${encodeURIComponent(area.id)}`);
  await expect(capacityIdentity(page)).toBeVisible({timeout:45_000});
  const areaLegend=page.locator('.public-map-legend');if(await areaLegend.getAttribute('open')===null)await areaLegend.locator('summary').click();
  await expectRouteLegend(areaLegend);}

 const number=signal.platform_number.replace(/^LG-TRK-/,'LG-VEH-');
 expect(number).toMatch(/^LG-VEH-[A-Z0-9-]+$/);
 const scoped=page.waitForResponse(response=>{const url=new URL(response.url());return url.pathname==='/api/public/capacity'&&url.searchParams.get('vehicle')===number;});
 await page.goto(`${preview}/?view=private&vehicle=${encodeURIComponent(number)}`);
 const scopedResponse=await scoped;expect(scopedResponse.ok()).toBe(true);
 expect((await scopedResponse.json()).items.map((row:{id:string})=>row.id)).toEqual([signal.id]);
 await openPreferredRoute(page,signal);
 await page.screenshot({path:info.outputPath('expo-preferred-corridor-phone-en.png'),scale:'css'});
 await page.getByRole('button',{name:'Close map signal details',exact:true}).last().click();

 const locales=[['am','አማርኛ'],['om','Afaan Oromo']] as const;
 let priorLabel='Language';
 for(const [locale,name] of locales){
  const messages=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  await page.getByRole('button',{name:priorLabel,exact:true}).click();
  const selectedLanguage=page.getByRole('radio',{name,exact:true});
  await selectedLanguage.click();
  await expect(selectedLanguage).toBeChecked();
  await page.getByRole('button',{name:navigationMessages[locale]['Close menu'],exact:true}).click();
  await expect(selectedLanguage).toHaveCount(0);
  await openPreferredRoute(page,signal,messages);
  await page.screenshot({path:info.outputPath(`expo-preferred-corridor-phone-${locale}.png`),scale:'css'});
  await page.getByRole('button',{name:messages['Close map signal details'],exact:true}).last().click();
  priorLabel=messages.Language;
 }
});

test('the Expo private preview opens the planned reservation link and rejects an invalid scope',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','One phone-sized Expo link verifies the native filter reader.');
 const params=new URLSearchParams({view:'private',routeScope:'PLANNED',status:'FULL'});
 const pageRead=page.waitForResponse(result=>{
  const url=new URL(result.url());return url.pathname==='/api/public/capacity'&&url.searchParams.get('routeScope')==='PLANNED'&&url.searchParams.get('status')==='FULL';
 });
 await page.goto(preview+'/?'+params);
 const response=await pageRead;expect(response.ok()).toBe(true);
 const payload=await response.json();expect(payload.items.length).toBeGreaterThan(0);
 for(const row of payload.items){
  expect(row.matched_routes.length).toBeGreaterThan(0);
  for(const route of row.matched_routes)expect(row.planned_legs.find((leg:{route_id:string})=>leg.route_id===route)?.reserved).toBe(100);
 }
 const reads:string[]=[];
 page.on('request',request=>{if(new URL(request.url()).pathname==='/api/public/capacity')reads.push('capacity');});
 await page.goto(preview+'/?view=private&routeScope=INVALID');
 await expect(page.getByText('Check your search and vehicle filters.',{exact:true})).toBeVisible();
 expect(reads).toEqual([]);
 await page.getByRole('link',{name:'Clear filters',exact:true}).click();
 await expect(page.getByTestId('capacity-map-workspace')).toBeVisible();
});
