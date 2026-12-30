import type {Locator,Page} from 'playwright-core';
import {expect} from './browser-test';

/** The location fact and translated vehicle action need separate phone rows. */
export async function expectFleetPhoneRows(page:Page,rows:Locator){
 const original=page.viewportSize();
 try{
  for(const width of [320,375,390]){
   await page.setViewportSize({width,height:844});
   await expect(rows.first()).toBeVisible();
   const account=page.getByTestId('public-session-action').locator('summary');
   await expect(account).toBeVisible();
   const bounds=await account.evaluate(element=>{
    const rect=element.getBoundingClientRect();
    return {clipped:rect.right>innerWidth,width:rect.width,height:rect.height};
   });
   expect(bounds.clipped,`${width}px Account is fully on-screen`).toBe(false);
   expect(Math.min(bounds.width,bounds.height)).toBeGreaterThanOrEqual(44);
   const layout=await rows.evaluateAll(elements=>elements.map(element=>{
    const location=element.querySelector(':scope > div:nth-of-type(2)')!,action=element.querySelector('a[href^="/app/fleet/"]')!;
    const fact=location.getBoundingClientRect(),button=action.getBoundingClientRect(),card=element.getBoundingClientRect(),style=getComputedStyle(element);
    return {locationBottom:fact.bottom,actionTop:button.top,height:button.height,left:button.left,right:button.right,contentLeft:card.left+parseFloat(style.borderLeftWidth)+parseFloat(style.paddingLeft),contentRight:card.right-parseFloat(style.borderRightWidth)-parseFloat(style.paddingRight),gap:parseFloat(style.rowGap),overflow:document.documentElement.scrollWidth>innerWidth};
   }));
   expect(layout.length).toBeGreaterThan(0);
   for(const row of layout){
    expect(row.actionTop,`${width}px action below location fact`).toBeGreaterThanOrEqual(row.locationBottom+Math.max(1,row.gap)-1);
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(row.left-row.contentLeft)).toBeLessThanOrEqual(1);
    expect(Math.abs(row.right-row.contentRight)).toBeLessThanOrEqual(1);
    expect(row.overflow).toBe(false);
   }
  }
 }finally{if(original)await page.setViewportSize(original);}
}

export async function openNativeManageVehicles(page:Page){
 const current=new URL(page.url());
 if(current.pathname==='/account'&&current.searchParams.get('tab')==='vehicles')return;
 await page.getByRole('tab',{name:'More',exact:true}).click();
 await page.getByRole('button',{name:'Manage vehicles',exact:true}).click();
}
