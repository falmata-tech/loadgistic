import {expect,test} from './browser-test';
import {capacityClusterCellSize} from '../../src/lib/capacity-map-clustering.js';
import {DEFAULT_CAPACITY_CAMERA} from '../../src/lib/map-initial-camera.js';

test('an Empty vehicle cluster has one readable label and zooms when activated',async({page},info)=>{
  test.setTimeout(150_000);
  const response=await page.request.get('/api/public/capacity?status=EMPTY&routeScope=CURRENT&exampleLocations=1');
  expect(response.ok()).toBe(true);
  const data=await response.json();
  const [first,second]=data.items.filter((item:{
    account_is_demo?:boolean;current_signal_geometry_visible?:boolean;
    location_lat?:number|null;location_lng?:number|null;
  })=>item.account_is_demo&&item.current_signal_geometry_visible!==false&&item.location_lat!=null&&item.location_lng!=null);
  expect(first&&second).toBeTruthy();
  // Keep both records inside one starting map cell, with room to separate at
  // the next two zoom levels. Coincident records open the separate picker.
  const tileWorld=256*2**DEFAULT_CAPACITY_CAMERA.zoom;
  const cell=capacityClusterCellSize(DEFAULT_CAPACITY_CAMERA.zoom);
  let anchor:{lat:number;cellStart:number}|undefined;
  await page.route('**/api/public/capacity?**',route=>{
    const bounds=new URL(route.request().url()).searchParams.get('viewport')?.split(',').map(Number);
    if(!bounds||bounds.length!==4)return route.continue();
    const centerX=((bounds[0]+bounds[2])/2+180)*tileWorld/360;
    const fixed=anchor??={lat:(bounds[1]+bounds[3])/2,cellStart:Math.floor(centerX/cell)*cell};
    const items=[first,second].map((item,index)=>({
      ...item,location_lat:fixed.lat,location_lng:(fixed.cellStart+cell*(index===0?.25:.75))*360/tileWorld-180,
      planned_legs:[],matched_routes:[]
    }));
    return route.fulfill({json:{...data,items,hasMore:false,nextCursor:null}});
  });
  const loaded=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/public/capacity'&&response.ok());
  await page.goto('/?view=private&status=EMPTY',{waitUntil:'commit'});
  await loaded;
  const cluster=page.getByRole('button',{name:'2 empty vehicles',exact:true});
  await expect(cluster).toHaveCount(1);
  await expect(cluster).toBeVisible({timeout:30_000});
  await expect(cluster).toHaveAttribute('aria-label','2 empty vehicles');
  await expect(cluster).not.toHaveAttribute('title',/./);
  if(info.project.name==='desktop-chromium'){
    const tooltip=page.locator('.capacity-marker-tooltip');
    for(const [width,height] of [[1280,800],[360,740]]){
      await page.setViewportSize({width,height});
      await cluster.hover();
      // Leaflet keeps the previous, empty tooltip mounted while it fades out.
      await expect(tooltip).toHaveCount(1);
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toHaveText('2 empty vehicles');
      await expect.poll(()=>tooltip.evaluate(el=>{
        const text=document.createRange();
        text.selectNodeContents(el);
        return [...text.getClientRects()].filter(rect=>rect.width>0).length;
      })).toBe(1);
      await page.screenshot({path:info.outputPath(`cluster-hover-${width}.png`),scale:'css'});
    }
  }
  const camera=page.locator('.leaflet-proxy');
  const zoom=()=>camera.evaluate(element=>Math.log2(new DOMMatrix(element.style.transform).a)+1);
  const before=await zoom();
  expect(before).toBe(DEFAULT_CAPACITY_CAMERA.zoom);
  await cluster.click();
  await expect.poll(zoom).toBe(before+2);
  await expect(cluster).toHaveCount(0);
  await expect(page.locator('.capacity-truck-map-marker:visible')).toHaveCount(2);
  await expect(page.locator('.capacity-cluster-picker:visible')).toHaveCount(0);
  await expect(page.locator('.capacity-truck-map-marker.spread,.capacity-fan-connector')).toHaveCount(0);
});
