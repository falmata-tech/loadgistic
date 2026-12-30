import {test,expect} from './browser-test';
import {directoryResultsButton} from './directory-filter-helper';

test('Dispatch opens the mapped vehicles and returns to the chosen row without replacing the map',async({page})=>{
  await page.goto('/?view=private');
  const map=page.locator('#capacity-map-view .leaflet-container').first();
  await expect(map).toBeVisible();
  const original=await map.elementHandle();
  const open=page.getByRole('button',{name:'Search transporters',exact:true});
  await open.click();
  const drawer=page.locator('#capacity-filter-drawer');
  const row=drawer.locator('[data-dispatch-choice]').first();
  await expect(row).toBeVisible();
  const key=await row.getAttribute('data-dispatch-choice');
  const label=await row.locator('strong').innerText();
  await drawer.getByRole('searchbox').press('Enter');
  await expect(row).toHaveAttribute('data-dispatch-choice',key!);
  await row.click();
  await expect(page.getByTestId('capacity-vehicle-identity')).toContainText(label);
  await page.getByRole('button',{name:'Back to results',exact:true}).click();
  await expect(row).toBeFocused();
  await expect(row).toHaveAttribute('data-dispatch-choice',key!);
  await drawer.getByTestId('capacity-search-back').click();
  await expect(drawer).toBeHidden();
  await expect(open).toBeVisible();
  expect(await original?.evaluate(node=>node.isConnected)).toBe(true);
});

test('Discovery has one search entry and a collapsible list with a clear action',async({page,isMobile})=>{
  await page.goto('/?view=directory');
  const directory=page.getByTestId('transporter-directory');
  const list=directory.getByRole('region',{name:'Find transporters',exact:true});
  const open=directoryResultsButton(directory);
  if(!isMobile){
    await expect(list).toBeVisible();
    await expect(open).toHaveCount(0);
    await list.getByRole('button',{name:'Back to map'}).click();
  }
  await expect(list).toBeHidden();
  await open.click();
  const search=list.getByRole('textbox');
  await search.fill('blueline');
  await expect(list.getByRole('button',{name:'BlueLine Transport PLC',exact:true})).toBeVisible();
  await list.getByRole('button',{name:'Clear search',exact:true}).click();
  await expect(search).toHaveValue('');
  await list.getByRole('button',{name:'Back to map'}).click();
  await expect(open).toBeVisible();
});
