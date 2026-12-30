import {expect,test} from './browser-test';

test('a coincident Discovery group shows only separate pins until View list is selected',async({page},info)=>{
 const phone=info.project.name==='mobile-chromium';
 if(phone)await page.setViewportSize({width:320,height:720});
 const items=['Aster Freight','Desta Transport','Bilen Fleet','Dima Fleet'].map((name,index)=>({
  name,handle:`directory-cluster-${index+1}`,company:index>=2,city:'Addis Ababa',base:[38.76,9.03],
  history:{brokers:0,deliveries:0},trucks:[],
 }));
 await page.route('**/api/public/transporter-directory?**',route=>route.fulfill({json:{items,next:null}}));
 await page.goto('/?view=directory',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 const map=directory.locator('.leaflet-container');
 const inactiveMap=directory.locator('[inert][aria-hidden="true"] > .leaflet-container');
 const cluster=map.getByRole('button',{name:'Transporters (2) — '});
 const fleets=map.getByRole('button',{name:'Fleets (2) — '});
 const preview=directory.getByTestId('directory-cluster-preview');
 const list=directory.getByRole('region',{name:'Transporter details'});
 await expect(cluster).toBeVisible();
 if(phone)await cluster.tap();
 else{await cluster.focus();await page.keyboard.press('Enter');}
 const split=map.locator('[data-directory-member]');
 const viewList=map.getByRole('button',{name:'View list',exact:true});
 await expect(split).toHaveCount(2);
 await expect(cluster).toHaveCount(0);
 await expect(preview).toHaveCount(0);
 await expect(list).toHaveCount(0);
 await expect(fleets).toBeVisible();
 await expect(viewList).toBeVisible();
 await page.screenshot({path:info.outputPath('discovery-separated.png'),scale:'css'});
 await fleets.click();
 await expect(fleets).toHaveCount(0);
 await expect(cluster).toBeVisible();
 await expect(split).toHaveCount(2);
 await expect(preview).toHaveCount(0);
 await page.keyboard.press('Escape');
 await expect(fleets).toBeVisible();
 await expect(split).toHaveCount(0);
 await cluster.click();
 await viewList.click();
 if(phone){
  await expect(inactiveMap).toHaveCount(1);
  await expect(map.getByRole('button')).toHaveCount(0);
 }
 await expect(list.getByRole('button',{name:/Aster Freight/})).toBeVisible();
 await expect(list.getByRole('button',{name:/Desta Transport/})).toBeVisible();
 await page.goBack({waitUntil:'commit'});
 await expect(preview).toHaveCount(0);
 await expect(inactiveMap).toHaveCount(0);
 await expect(split).toHaveCount(2);
 await expect(list).toHaveCount(0);
 await map.getByRole('button',{name:/Aster Freight/}).click();
 await expect(directory.getByTestId('directory-provider-card')).toBeVisible();
 await expect(split).toHaveCount(0);
});

test('Discovery retains its chooser if the whole group cannot fit on the map',async({page},info)=>{
 const phone=info.project.name==='mobile-chromium';
 const items=Array.from({length:12},(_,index)=>({
  name:'Exporter '+index,handle:'directory-overflow-'+index,company:true,city:'Addis Ababa',base:[38.76,9.03],
  history:{brokers:0,deliveries:0},trucks:[],
 }));
 await page.route('**/api/public/transporter-directory*',route=>route.fulfill({json:{items,next:null}}));
 await page.goto('/?view=directory',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 await directory.getByRole('button',{name:/^Fleets \(12\)/}).click();
 await expect(directory.locator('[data-directory-member]')).toHaveCount(0);
 if(phone)await directory.getByTestId('directory-cluster-preview').getByRole('button',{name:'View list'}).tap();
 const rows=directory.getByRole('region',{name:'Transporter details'}).getByRole('button',{name:/Exporter/});
 await expect(rows).toHaveCount(items.length);
 await rows.last().click();
 await expect(directory.getByTestId('directory-provider-card')).toBeVisible();
});
