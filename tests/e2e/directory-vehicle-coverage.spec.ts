import {openDirectoryVehicle,closeDirectoryVehicleSheet} from './directory-filter-helper';
import {expect,test} from './browser-test';
import type {DirectoryPage,DirectoryProvider,DirectoryStop} from '../../src/lib/transporter-directory';

const path='/api/public/transporter-directory';
const handle='sheger-freight-network-01';
const missing='No preferred route or area published.';

function coverageFixture(example:DirectoryProvider){
 const reference=example.trucks.find(vehicle=>vehicle.routes.length>0)!;
 const [lng,lat]=example.base!;
 const polygon:DirectoryStop[]=[{label:'West service town',point:[lng-0.7,lat+0.3]},{label:'North service town',point:[lng-0.35,lat+0.8]},{label:'East service town',point:[lng-0.1,lat+0.3]}];
 const area={...reference,id:'test-public-area-coverage',name:'Area service vehicle',number:'LG-VEH-TESTAREA',routes:[],areas:[polygon]};
 const noCoverage={...reference,id:'test-public-no-coverage',name:'Listed vehicle',number:'LG-VEH-TESTLIST',routes:[],areas:[]};
 const fixture:DirectoryPage={items:[{...example,trucks:[reference,area,noCoverage],totalTrucks:3}],next:null};
 return {area,noCoverage,fixture};
}

test('Discover keeps an unpinned vehicle in the fleet and uses published routes or areas for vehicle pins',async({page},info)=>{
 test.setTimeout(90_000);
 const narrow=info.project.name==='mobile-chromium';
 if(narrow)await page.setViewportSize({width:320,height:740});
 const response=await page.request.get(`${path}?handle=${handle}`);
 expect(response.ok()).toBe(true);
 const {items:[example]}:DirectoryPage=await response.json();
 expect(example.example).toBe(true);
 const existing=example.trucks.find(vehicle=>vehicle.routes.length>0)!;
 expect(existing).toBeDefined();
 expect(Object.keys(existing).sort()).toEqual(['areas','configuration','id','licence','name','number','ownership','permission','routes']);
 const directory=page.getByTestId('transporter-directory');
 const card=directory.getByTestId('directory-provider-card');
 const fleet=card.getByTestId('directory-fleet-list');
 const expandDetails=async()=>{if(narrow)await card.getByRole('button',{name:'Expand details',exact:true}).click();};
 const marker=(name:string)=>directory.locator('.leaflet-marker-pane').getByRole('button',{name});
 const openFleet=async(query:string)=>{
  await page.goto(`/?view=directory&q=${encodeURIComponent(query)}`,{waitUntil:'domcontentloaded'});
  await directory.getByRole('button',{name:example.name,exact:true}).click({timeout:30000});
  await expandDetails();
  await expect(fleet).toBeVisible();
 };
 await openFleet(handle);
 await fleet.getByRole('button',{name:new RegExp(existing.number)}).click();
 await expect(card.getByText(existing.number,{exact:true})).toBeVisible();
 await expect(marker(existing.number)).toHaveCount(1);
 await openDirectoryVehicle(card);
 await expect(card.getByText(missing,{exact:true})).toHaveCount(0);
 await page.screenshot({path:info.outputPath('directory-real-example-route.png'),scale:'css'});

 const {area,noCoverage,fixture}=coverageFixture(example);
 await page.route(url=>url.pathname===path,route=>route.fulfill({json:fixture}));
 await openFleet(example.name);
 await expect(fleet.getByText(missing,{exact:true})).toHaveCount(1);
 await expect(marker(noCoverage.number)).toHaveCount(0);
 await expect(card.getByRole('link',{name:'Add to Network'})).toHaveAttribute('href',/^\/login/);
 await page.screenshot({path:info.outputPath('directory-coverage-fleet-list.png'),scale:'css'});
 await fleet.getByRole('button',{name:/Listed vehicle/}).click();
 await expect(card.getByText(noCoverage.number,{exact:true})).toBeVisible();
 await openDirectoryVehicle(card);
 await expect(card.getByText(missing,{exact:true})).toBeVisible();
 await expect(marker(noCoverage.number)).toHaveCount(0);
 await expect(marker('@'+handle)).toHaveCount(1);
 await closeDirectoryVehicleSheet(card);
 await expect(card.getByRole('link',{name:'Connect with Transporter',exact:true})).toHaveAttribute('href',/^\/login/);
 await page.screenshot({path:info.outputPath('directory-unpinned-vehicle.png'),scale:'css'});
 await expect(card.getByTestId('directory-provider-facts')).toHaveCount(0);
 await card.getByRole('button',{name:example.name,exact:true}).click();
 await expandDetails();
 await expect(card.getByTestId('directory-provider-facts')).toBeVisible();
 await fleet.getByRole('button',{name:/Area service vehicle/}).click();
 await openDirectoryVehicle(card);
 await expect(card.getByRole('heading',{name:'Preferred area',exact:true})).toBeVisible();
 await expect(marker(area.number)).toHaveCount(1);
 await expect(card.getByText(missing,{exact:true})).toHaveCount(0);
 await page.screenshot({path:info.outputPath('directory-area-vehicle.png'),scale:'css'});
});

test('Expo Discover keeps the listed vehicle available without a marker and shows the preferred area',async({page},info)=>{
 test.skip(process.env.LOADGISTIC_E2E_DIRECTORY_EXPO!=='1'||info.project.name!=='mobile-chromium','Expo requires a local phone-sized preview.');
 test.setTimeout(90_000);
 await page.setViewportSize({width:320,height:740});
 const response=await page.request.get(`${path}?handle=${handle}`);
 expect(response.ok()).toBe(true);
 const {items:[example]}:DirectoryPage=await response.json();
 const {area,noCoverage,fixture}=coverageFixture(example);
 await page.route(url=>url.pathname===path,route=>route.fulfill({json:fixture}));
 await page.goto('http://localhost:8084/',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 const card=page.getByTestId('directory-provider-card');
 const fleet=card.getByTestId('directory-fleet-list');
 const expandDetails=async()=>{
  await card.getByRole('button',{name:'Expand details',exact:true}).click();
  // Wait for the slide-up sheet to settle before comparing vertical positions.
  await card.getByRole('button',{name:'Collapse details',exact:true}).click({trial:true});
 };
 const marker=(text:string)=>directory.locator(`[aria-label*=${JSON.stringify(text)}]`);
 const canvas=directory.locator('.maplibregl-canvas').first();await expect(canvas).toBeVisible({timeout:30000});const canvasNode=await canvas.elementHandle();
 await directory.getByRole('button',{name:'Results',exact:true}).click({timeout:30000});
 await expect(directory.getByTestId('directory-map-surface')).toHaveAttribute('aria-hidden','true');
 await expect(directory.getByRole('button',{name:'Filters',exact:true})).toHaveCount(0);
 await expect(directory.getByRole('button',{name:'Zoom in',exact:true})).toHaveCount(0);
 await directory.getByRole('button',{name:'Back to map',exact:true}).click();
 await expect(directory.getByRole('button',{name:'Results',exact:true})).toBeFocused();
 await expect(directory.getByRole('button',{name:'Filters',exact:true})).toBeVisible();
 expect(await canvas.evaluate((node,previous)=>node===previous,canvasNode)).toBe(true);
 await directory.getByRole('button',{name:'Results',exact:true}).click();
 await directory.getByRole('button',{name:example.name,exact:true}).click();
 await expandDetails();
 const providerFacts=card.getByTestId('directory-provider-facts');
 await expect(providerFacts.getByText(`Based in ${example.city}`,{exact:true})).toBeVisible();
 await expect(providerFacts.getByRole('heading',{name:'Reviewed transporter documents',exact:true})).toBeVisible();
 await expect(providerFacts.getByText('Connected logistics teams',{exact:true})).toBeVisible();
 await expect(providerFacts.getByText('Deliveries completed on Loadgistic',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('expo-directory-provider-overview.png'),scale:'css'});
 await expect(fleet.getByText(missing,{exact:true})).toBeVisible();
 await fleet.getByRole('button',{name:/Listed vehicle/}).click();
 await expect(card.getByRole('heading',{name:noCoverage.name,exact:true})).toBeVisible();
 await expandDetails();
 await expect(card.getByText(missing,{exact:true})).toBeVisible();
 await expect(marker(noCoverage.number)).toHaveCount(0);
 await expect(marker('@'+handle)).toHaveCount(1);
 await expect(card.getByRole('link',{name:'Connect with Transporter',exact:true})).toBeInViewport({ratio:1});
 await expect(card.getByRole('link',{name:'View transporter profile',exact:true})).toBeInViewport({ratio:1});
 await expect(providerFacts).toHaveCount(0);
 await page.screenshot({path:info.outputPath('expo-directory-unpinned.png'),scale:'css'});
 await card.getByRole('button',{name:example.name,exact:true}).click();
 await expect(card.getByRole('heading',{name:example.name,exact:true})).toBeVisible();
 expect(await canvas.evaluate((node,previous)=>node===previous,canvasNode)).toBe(true);
 await expandDetails();
 await expect(providerFacts).toBeVisible();
 await fleet.getByRole('button',{name:/Area service vehicle/}).click();
 await expandDetails();
 const areaHeading=card.getByRole('heading',{name:'Preferred area',exact:true});
 await expect(areaHeading).toBeVisible();
 if(area.ownership){
  const proof=card.getByText('Verified ownership',{exact:true});
  await expect(proof).toBeInViewport({ratio:1});
  expect((await proof.boundingBox())!.y).toBeLessThan((await areaHeading.boundingBox())!.y);
 }
 await expect(marker(area.number)).toHaveCount(1);
 await expect(card.getByText(missing,{exact:true})).toHaveCount(0);
 await page.screenshot({path:info.outputPath('expo-directory-area.png'),scale:'css'});
});
