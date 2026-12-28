import {expect} from '@playwright/test';
import {translateMessage} from '../../src/lib/i18n/core.js';
import type {Locator,Page} from './browser-test';

export function capacityDetails(scope:Page|Locator,name?:string){
  const panel=scope.locator('.public-capacity-map .capacity-info-card');
  const page='page' in scope?scope.page():scope;
  return name?panel.filter({has:page.getByRole('heading',{name,level:3,exact:true})}):panel;
}

export function capacityIdentity(page:Page|Locator){
  return page.getByTestId('capacity-vehicle-identity');
}

// The compact Dispatch card exposes one task at a time. Follow the rendered
// layout instead of assuming that the device name determines the split view.
export async function openDispatchSignals(scope:Page|Locator){
  const opener=scope.getByTestId('dispatch-signal-chooser');
  const group=scope.locator('[role="group"]:has(> button[data-signal])');
  await expect(capacityIdentity(scope)).toBeVisible({timeout:45_000});
  if(await opener.isVisible()&&!await group.isVisible())await opener.click();
  await expect(group).toBeVisible();
  return group;
}

export async function dispatchVehicleDetails(scope:Page|Locator){
  const identity=capacityIdentity(scope);
  await expect(identity).toBeVisible({timeout:45_000});
  const opener=scope.getByTestId('dispatch-vehicle-details');
  if(!await opener.isVisible())return identity;
  const details=scope.getByRole('dialog',{name:'Vehicle details',exact:true});
  if(!await details.isVisible())await opener.click();
  await expect(details).toBeVisible();
  return details;
}

export async function closeCompactDispatchSheet(page:Page){
  const sheet=page.getByRole('dialog',{name:/^(Vehicle details|Capacity signals|Map key)$/});
  if(await sheet.isVisible()){
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  }
}

export async function expectCapacityDetailLayout(panel:Locator){
  await expect.poll(()=>panel.evaluate(element=>{
    const box=element.getBoundingClientRect();
    const shell=element.closest('.public-capacity-map')!.getBoundingClientRect();
    const map=element.closest('.public-capacity-map')!.querySelector('.leaflet-container')!.getBoundingClientRect();
    const visible=box.top>=0&&box.bottom<=innerHeight+1&&box.left>=0&&box.right<=innerWidth+1;
    return visible&&(element.matches(':modal')
      ?Math.abs(box.bottom-innerHeight)<=1
      :box.left>=map.right-1&&box.right<=shell.right+1&&box.top>=shell.top&&box.bottom<=shell.bottom+1);
  })).toBe(true);
}

// Historical helper name: this opens provider Search. Vehicle filters use
// openCapacityFilterDialog, which follows the phone task return path first.
export async function openCapacityFilters(page:any){
  const trigger=page.locator('.capacity-drawer-handle button[aria-controls="capacity-filter-drawer"]');
  await expect(trigger).toBeEnabled({timeout:30_000});
  const drawer=page.locator('#capacity-filter-drawer');
  // CSS visibility changes during the opening transition. Read the committed
  // disclosure state, not a transient frame that can hide both role locators.
  if(await drawer.getAttribute('aria-hidden')==='true')await trigger.click();
  await expect(drawer).toBeVisible();return drawer;
}

export async function closeCapacityFilters(page:any){
  const drawer=page.locator('#capacity-filter-drawer');
  await expect(page.locator('.capacity-drawer-handle button[aria-controls="capacity-filter-drawer"]')).toBeEnabled({timeout:30_000});
  if(await drawer.getAttribute('aria-hidden')==='false'){
    if(await drawer.getByRole('button',{name:'Close truck summary'}).count()){
      // Swiping hides the drawer while preserving the selected truck.
      await expect.poll(()=>drawer.evaluate((el:HTMLElement)=>getComputedStyle(el).transform)).toBe('matrix(1, 0, 0, 1, 0, 0)');
      const box=await drawer.locator('h2').boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
      await page.mouse.move(box.x+box.width/2-90,box.y+box.height/2,{steps:6});await page.mouse.up();
    }else await drawer.getByTestId('capacity-search-back').click();
  }
  await expect(drawer).toBeHidden();
}


export async function openCapacityFilterDialog(page:any,group?:'vehicle'|'availability'|'location'|'more'){
 const dialog=page.locator('.capacity-filter-dialog');
 if(!await dialog.isVisible()){
  const search=page.locator('#capacity-filter-drawer');
  // On phones Search is its own focused task; use its visible return action
  // before opening map filters, rather than trying an inert background control.
  if((page.viewportSize()?.width??1280)<=760&&await search.count()&&await search.getAttribute('aria-hidden')==='false')await closeCapacityFilters(page);
  await page.locator('.capacity-map-controls .capacity-filter-trigger').click();
 }
 await expect(dialog).toBeVisible();
 if(group){
  const section=dialog.locator(`details[data-filter-section="${group}"]`);
  if(!await section.evaluate((element:HTMLDetailsElement)=>element.open))await section.locator(':scope > summary').click();
 }
 return dialog;
}

export async function chooseTruckConfiguration(dialog:any,name:string|string[]){
 const picker=dialog.locator('.capacity-configuration-picker');
 if(!await picker.locator('details').evaluate((el:HTMLDetailsElement)=>el.open))await picker.locator('summary').click();
 await picker.getByRole('button',{name:'All vehicle types',exact:true}).click();
 for(const option of Array.isArray(name)?name:name==='All vehicle types'?[]:[name])await picker.getByRole('checkbox',{name:translateMessage({},option),exact:true}).check();
}

export async function chooseCapacityOptions(dialog:any,key:string,values:string[]){
 const group=dialog.locator(`[data-filter-group="${key}"]`);
 const section=group.locator('xpath=ancestor::details[1]');
 if(await section.count()&&!await section.evaluate((element:HTMLDetailsElement)=>element.open))await section.locator(':scope > summary').click();
 await group.locator('[data-clear-options]').click();
 for(const value of values)await group.locator(`input[type="checkbox"][value="${value}"]`).check();
}

// Animated sheets can be in view while still transparent or moving.
export async function expectSettledSheet(target:Locator){
 await expect(target).toBeInViewport();
 let previousTop:number|undefined,stableSince=Date.now();
 await expect.poll(()=>target.evaluate(element=>{
  const box=element.getBoundingClientRect();
  for(let node:Element|null=element;node;node=node.parentElement)if(Number(getComputedStyle(node).opacity)<1)return {top:box.top,ready:false};
  return {top:box.top,ready:box.top>=0&&box.bottom<=innerHeight};
 }).then(({top,ready})=>{
  if(!ready||previousTop===undefined||Math.abs(previousTop-top)>.5)stableSince=Date.now();
  previousTop=top;return ready&&Date.now()-stableSince>=250;
 })).toBe(true);
}
