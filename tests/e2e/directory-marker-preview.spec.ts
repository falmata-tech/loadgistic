import {expect,test} from './browser-test';
import type {DirectoryProvider} from '../../src/lib/transporter-directory';

test('Discovery previews a group, a fleet and a public vehicle without changing selection',async({page},info)=>{
 const phone=info.project.name==='mobile-chromium';
 if(phone)await page.setViewportSize({width:320,height:740});
 const fleet:DirectoryProvider={
  name:'Adama Freight',handle:'adama-freight',company:true,example:true,city:'Adama, Ethiopia',base:[39.27,8.54],
  history:{brokers:0,deliveries:0},
  trucks:[{id:'adama-box',name:'Isuzu NQR',number:'LG-VEH-A101',configuration:'Mini Box Truck',
   ownership:true,licence:true,permission:false,
   routes:[[{label:'Adama, Ethiopia',point:[39.27,8.54]},{label:'Awash, Ethiopia',point:[40.17,8.98]}]]}]
 };
 const items=[fleet,{...fleet,name:'Rift Fleet',handle:'rift-fleet',trucks:[]}];
 await page.route('**/api/public/transporter-directory*',route=>route.fulfill({json:{items,next:null}}));
 await page.goto('/?view=directory',{waitUntil:'domcontentloaded'});
 const directory=page.getByTestId('transporter-directory');
 const pins=directory.locator('.leaflet-marker-pane');
 const cluster=pins.getByRole('button',{name:/^Fleets \(2\)/});
 // Leaflet keeps a fading empty shell briefly after React removes the preview.
 const tooltip=directory.locator('.capacity-marker-tooltip:not(:empty)');
 const card=directory.getByTestId('directory-provider-card');
 const capture=(name:string)=>page.screenshot({path:info.outputPath(name+'.png'),scale:'css',animations:'disabled'});
 await expect(cluster).toBeVisible({timeout:30000});
 await expect(cluster).not.toHaveAttribute('title',/./);
 if(phone)await cluster.tap();
 else{
  await cluster.hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveText('Fleets (2)');
  await cluster.click();
  await page.mouse.move(0,0);
 }

 const name='Adama Freight · @adama-freight';
 const profile=pins.getByRole('button',{name,exact:true});
 await expect(profile.locator('[data-directory-member]')).toBeVisible();
 await expect(profile).not.toHaveAttribute('title',/./);
 if(phone){
  await expect(tooltip).toBeHidden();
  await profile.tap();
 }else{
  await profile.focus();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText('Adama Freight');
  await expect(tooltip).toContainText('Example profile');
  await expect(tooltip).toContainText('Multi Fleet Operator');
  await expect(tooltip).toContainText('Based in Adama, Ethiopia');
  await expect(tooltip).not.toContainText(/Rift Fleet|Isuzu|Awash/);
  await capture('directory-profile-focus');
  await expect(card).toBeHidden();
  await profile.press('Escape');
  await expect(tooltip).toBeHidden();
  await expect(profile).toBeFocused();
  await profile.press('Enter');
 }

 await expect(card).toBeVisible();
 const selected=pins.getByRole('button',{name:'Close · '+name,exact:true});
 await expect(selected).toBeVisible();
 if(!phone)await selected.hover();
 await expect(tooltip).toBeHidden();
 const vehicle=pins.getByRole('button',{name:/Isuzu NQR · LG-VEH-A101$/});
 await vehicle.locator('img').evaluate((image:HTMLImageElement)=>image.decode());
 await expect(vehicle).not.toHaveAttribute('title',/./);
 if(phone){
  await capture('directory-phone-pins');
  await vehicle.tap();
 }else{
  await vehicle.hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText('Isuzu NQR');
  await expect(tooltip).toContainText('Example vehicle');
  await expect(tooltip).toContainText('LG-VEH-A101 · Mini Box Truck');
  await expect(tooltip).toContainText('Preferred route · Adama ↔ Awash');
  await expect(tooltip).not.toContainText(/capacity|available|current route|GPS|phone|manager/i);
  await capture('directory-vehicle-hover');
  await expect(selected).toBeVisible();
  await vehicle.click();
 }
 await expect(card.getByText('LG-VEH-A101',{exact:true})).toBeVisible();
 if(phone)await capture('directory-vehicle-tap');
 await expect(tooltip).toBeHidden();
});
