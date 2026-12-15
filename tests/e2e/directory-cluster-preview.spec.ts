import {expect,test} from './browser-test';

test('a coincident Discovery group keeps the phone map visible until View list is selected',async({page},info)=>{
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
 const cluster=directory.locator('.leaflet-marker-icon[title*="Transporters (2) — "]');
 const fleets=directory.locator('.leaflet-marker-icon[title*="Fleets (2) — "]');
 const preview=directory.getByTestId('directory-cluster-preview');
 const list=directory.getByRole('region',{name:'Transporter details'});
 await expect(cluster).toBeVisible();
 if(phone){
  await cluster.tap();
  await expect(preview).toBeVisible();
  await expect(map).toBeVisible();
  await expect(list).toBeHidden();
  await fleets.tap();
  await expect(preview).toContainText('Multi Fleet Operators');
  await preview.getByRole('button',{name:'Close',exact:true}).tap();
  await expect(preview).toBeHidden();
  await cluster.tap();
  await preview.getByRole('button',{name:'View list'}).tap();
  await expect(map).toBeHidden();
 }else{
  await cluster.focus();
  await page.keyboard.press('Enter');
  await expect(preview).toBeHidden();
  await expect(map).toBeVisible();
 }
 await expect(list.getByRole('button',{name:/Aster Freight/})).toBeVisible();
 await expect(list.getByRole('button',{name:/Desta Transport/})).toBeVisible();
 if(phone){
  await page.goBack({waitUntil:'commit'});
  await expect(preview).toBeVisible();
  await expect(map).toBeVisible();
  await expect(list).toBeHidden();
  await preview.getByRole('button',{name:'Close',exact:true}).tap();
  await expect(preview).toBeHidden();
  await expect(cluster).toBeVisible();
 }
});
