import type {Page} from 'playwright-core';
import {expect} from './browser-test';

const publicFacets=['Transporter type','Base city or town','Reviewed provider documents','Listed fleet size','From','To','Connected brokers','Deliveries completed on Loadgistic','Vehicle types offered'];

export async function exercisePublicDirectoryFilters(page:Page,native=false){
 const directory=page.getByTestId('transporter-directory');
 await expect(directory).toBeVisible();
 await expect(page.getByRole('button',{name:'Vehicle filters',exact:true})).toHaveCount(0);
 await expect(page.getByText('Saved lanes',{exact:true})).toHaveCount(0);
 await directory.getByRole('button',{name:'Directory filters',exact:true}).click();
 const panel=directory.getByTestId('directory-filters');
 await expect(panel).toBeVisible();
 await expect(panel.getByText('Both places must share a preferred corridor or area.',{exact:true})).toBeVisible();
 await expect(panel.getByText(/^(Vehicle availability|Available space|Trip timing|Position source|Location source|Route photo|Vehicle documents|Verified ownership)$/i)).toHaveCount(0);
 if(native){
  for(const label of publicFacets)await expect(panel.getByRole('button',{name:label+' · Any',exact:true})).toBeVisible();
  await panel.getByRole('button',{name:'Transporter type · Any',exact:true}).click();
  await panel.getByRole('button',{name:'Fleet operator',exact:true}).click();
 }else{
  await panel.locator('summary').filter({hasText:'Vehicle types offered'}).click();
  const selects=panel.getByRole('combobox');
  await expect(selects).toHaveCount(publicFacets.length);
  for(const label of publicFacets)await expect(panel.getByRole('combobox',{name:label,exact:true})).toBeVisible();
  await panel.getByRole('combobox',{name:'Transporter type',exact:true}).selectOption('Fleet operator');
 }
 await panel.getByRole('button',{name:/^Show results \([1-9]\d*\)$/}).click();
 await expect(panel).toHaveCount(0);
 await expect(directory.getByRole('button',{name:'Directory filters (1)',exact:true})).toBeVisible();
}
