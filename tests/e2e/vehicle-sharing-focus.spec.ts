import {test,expect} from './browser-test';
import {auditLogin} from './audit-helpers';

test('fleet vehicle sharing opens one vehicle and restores the filtered picker',async({page},info)=>{
 test.setTimeout(90_000);
 await page.setViewportSize({width:320,height:740});
 await auditLogin(page,'owner-01@providers.loadgistic.test','/app/network?view=vehicles');
 const input=page.getByRole('textbox',{name:'Find a vehicle',exact:true});
 await input.fill('LG-VEH-F0102');
 const result=page.getByRole('button',{name:/LG-VEH-F0102/});
 await expect(result).toBeVisible();
 await expect(page.getByRole('heading',{name:'Who can see this vehicle'})).toBeHidden();
 await result.click();
 await expect(input).toBeHidden();
 await expect(page.getByRole('heading',{name:'Who can see this vehicle'})).toBeVisible();
 await expect(page.getByText('Corridor Freight Brokerage',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('sharing-record-320.png')});
 await page.getByRole('button',{name:'Back to vehicles'}).click();
 await expect(input).toHaveValue('LG-VEH-F0102');
 await expect(result).toBeFocused();
 await expect(page.getByRole('heading',{name:'Who can see this vehicle'})).toBeHidden();
});
