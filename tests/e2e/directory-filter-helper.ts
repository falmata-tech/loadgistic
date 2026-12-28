import type {Locator,Page} from 'playwright-core';
import {expect} from './browser-test';

const publicFacets=['Transporter type','Base city or town','Reviewed transporter documents','Listed fleet size','From','To','Connected logistics teams','Deliveries completed on Loadgistic','Vehicle types offered'];

export function directoryResultsButton(directory:Locator){
 return directory.locator('[data-directory-tools],[data-testid="directory-map-toolbar"]').getByRole('button',{name:/^(Results|Find transporters)$/});
}

// A wide directory already exposes search in its roster. A phone or a
// collapsed roster offers one button for opening it.
export function directorySearchEntry(directory:Locator){
 return directoryResultsButton(directory).or(directory.getByRole('textbox',{name:'Search transporters',exact:true}));
}

export async function expandPhoneDirectoryDetails(card:Locator,translate=(message:string)=>message){
 await expect(card).toBeVisible();
 const expand=card.getByRole('button',{name:translate('Expand details'),exact:true});
 if(await expand.isVisible())await expand.click();
}

// A selected vehicle keeps the same compact summary and detail sheet in the
// public directory and the map embedded in a transporter profile.
export async function openDirectoryVehicle(card:Locator){
 const trigger=card.getByRole('button',{name:'Vehicle details',exact:true});
 const vehicle=card.locator('header');
 await expect(vehicle).toBeVisible();
 if(!await trigger.isVisible())return card;
 await trigger.click();
 const sheet=card.getByRole('dialog',{name:'Vehicle details',exact:true});
 await expect(sheet).toBeVisible();
 return sheet;
}

export async function closeDirectoryVehicleSheet(card:Locator){
 const sheet=card.getByRole('dialog',{name:'Vehicle details',exact:true});
 if(!await sheet.isVisible())return;
 await sheet.getByRole('button',{name:'Close',exact:true}).click();
 await expect(sheet).toHaveCount(0);
 await expect(card.getByRole('button',{name:'Vehicle details',exact:true})).toBeFocused();
}

export async function exercisePublicDirectoryFilters(page:Page,native=false){
 const directory=page.getByTestId('transporter-directory');
 await expect(directory).toBeVisible();
 await expect(page.getByRole('button',{name:'Vehicle filters',exact:true})).toHaveCount(0);
 await expect(page.getByText('Saved lanes',{exact:true})).toHaveCount(0);
 await directory.getByRole('button',{name:'Filters',exact:true}).click();
 const panel=(native?page:directory).getByTestId('directory-filters');
 await expect(panel).toBeVisible();
 await expect(panel.getByText('Both places must be on the same preferred route or in the same preferred area.',{exact:true})).toBeVisible();
 await expect(panel.getByText(/^(Vehicle availability|Available space|Trip timing|Position source|Location source|Route photo|Vehicle documents|Verified ownership)$/i)).toHaveCount(0);
 if(native){
  const zoom=directory.getByTestId('directory-map-zoom');
  if(await zoom.isVisible()){
   const [zoomBounds,toolbarBounds]=await Promise.all([zoom.boundingBox(),directory.getByTestId('directory-map-toolbar').boundingBox()]);
   if(zoomBounds&&toolbarBounds)expect(zoomBounds.y>=toolbarBounds.y+toolbarBounds.height||zoomBounds.x>=toolbarBounds.x+toolbarBounds.width).toBe(true);
  }
  for(const label of publicFacets)await expect(panel.getByRole('button',{name:label+' · Any',exact:true})).toBeVisible();
  await panel.getByRole('button',{name:'Vehicle types offered · Any',exact:true}).click();
  const vehicleOptions=panel.getByRole('checkbox');
  await vehicleOptions.first().click();
  await vehicleOptions.nth(1).click();
  await expect(panel.getByRole('checkbox',{checked:true})).toHaveCount(2);
  await panel.getByRole('button',{name:'Any',exact:true}).click();
  await expect(panel.getByRole('checkbox',{checked:true})).toHaveCount(0);
  await expect(panel.getByRole('button',{name:'Vehicle types offered · Any',exact:true})).toBeVisible();

  await panel.getByRole('button',{name:'Reviewed transporter documents · Any',exact:true}).click();
  await expect(panel.getByText('Only current, approved documents. Every selected document must match.',{exact:true})).toBeVisible();
  await panel.getByRole('checkbox',{name:'National ID',exact:true}).click();
  await panel.getByRole('checkbox',{name:'Driving licence',exact:true}).click();
  await expect(panel.getByRole('checkbox',{checked:true})).toHaveCount(2);
  await expect(panel.getByRole('button',{name:'Reviewed transporter documents · National ID · Driving licence',exact:true})).toBeVisible();
  await panel.getByRole('button',{name:'Clear filters',exact:true}).click();
  await expect(panel.getByRole('button',{name:'Reviewed transporter documents · Any',exact:true})).toBeVisible();

  await panel.getByRole('button',{name:'Transporter type · Any',exact:true}).click();
  await panel.getByRole('button',{name:'Multi Fleet Operator',exact:true}).click();
 }else{
  for(const facet of ['Reviewed transporter documents','Vehicle types offered']){
   await panel.locator('summary').filter({hasText:facet}).click();
   await expect(panel.getByRole('group',{name:facet,exact:true}).getByRole('checkbox').first()).toBeVisible({timeout:30000});
  }
  const selects=panel.getByRole('combobox');
  const singleFacets=publicFacets.filter(label=>label!=='Reviewed transporter documents'&&label!=='Vehicle types offered');
  await expect(selects).toHaveCount(singleFacets.length);
  for(const label of singleFacets)await expect(panel.getByRole('combobox',{name:label,exact:true})).toBeVisible();
  await panel.getByRole('combobox',{name:'Transporter type',exact:true}).selectOption('Multi Fleet Operator');
 }
 await panel.getByRole('button',{name:/^Show results \([1-9]\d*\)$/}).click();
 await expect(panel).toHaveCount(0);
 await expect(directory.getByRole('button',{name:'Filters (1)',exact:true})).toBeVisible();
}
