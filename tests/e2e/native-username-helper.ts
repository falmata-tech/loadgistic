import {expect} from './browser-test';
import type {Page} from 'playwright-core';

export async function chooseUsername(page:Page,username:string){
 const field=page.getByRole('textbox',{name:'Username',exact:true});
 await expect(field).toBeVisible();
 await field.fill('@'+username);
 const saved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/account/username'&&response.request().method()==='POST');
 await page.getByRole('button',{name:'Save username',exact:true}).click();
 expect((await saved).ok()).toBe(true);
 await expect(field).toHaveCount(0);
}
