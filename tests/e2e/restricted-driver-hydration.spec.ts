import {test,expect} from './browser-test';
import type {Route} from 'playwright-core';
import {auditLogin,checked} from './audit-helpers';
import {createSmokeDrivingFixture} from './smoke-driving-fixture';
import {updateFleetDriverAccess} from '../../src/lib/fleet.js';

test('restricted Driver Home waits for hydration before its first Duty and Location actions',async({page},info)=>{
 test.setTimeout(60000);
 if(info.project.name.includes('mobile'))await page.setViewportSize({width:320,height:640});
 const fixture=await createSmokeDrivingFixture(info,'Restricted driver hydration fixture');
 let releaseScripts=()=>{},primary:unknown;
 const gate=new Promise<void>(resolve=>{releaseScripts=resolve;});
 let heldScripts=0;
 const scriptPattern='**/_next/static/**/*.js';
 const holdScript=async(route:Route)=>{heldScripts++;await gate;await route.fallback();};
 const commands:string[]=[];
 page.on('request',request=>{const path=new URL(request.url()).pathname;if(request.method()==='POST'&&(path.startsWith('/api/capacity')||path==='/api/fleet/devices'))commands.push(path);});
 try{
  await updateFleetDriverAccess(fixture.owner,fixture.actorId,{vehicleId:fixture.vehicleId,canManageCapacity:false,canManageTracking:true});
  await auditLogin(page,fixture.actor.email,'/app/home');
  const reportsBefore=checked(await fixture.service.from('capacities').select('*').eq('vehicle_id',fixture.vehicleId));
  await page.goto('about:blank');
  await page.route(scriptPattern,holdScript);
  try{
   await page.goto('/app/home',{waitUntil:'commit'});
   const home=page.getByTestId('restricted-driver-map');
   await expect(home).toBeVisible();
   await expect.poll(()=>heldScripts,{message:'Fresh document has external Next JavaScript held'}).toBeGreaterThan(0);
   await expect(home.getByRole('button',{name:'Duty status',exact:true})).toBeDisabled();
   await expect(home.getByRole('button',{name:'Location',exact:true})).toBeDisabled();
   await expect(page.getByRole('dialog')).toHaveCount(0);
   await page.screenshot({path:info.outputPath('restricted-driver-before-hydration.png')});
  }finally{releaseScripts();}
  const home=page.getByTestId('restricted-driver-map');
  const dutyAction=home.getByRole('button',{name:'Duty status',exact:true});
  const locationAction=home.getByRole('button',{name:'Location',exact:true});
  await expect(dutyAction).toBeEnabled();await expect(locationAction).toBeEnabled();
  await page.unroute(scriptPattern,holdScript);
  await dutyAction.click();
  const duty=page.getByRole('dialog',{name:'Duty status',exact:true});
  await expect(duty.getByText('Fleet-managed capacity',{exact:true})).toBeVisible();
  await expect(duty.getByRole('button',{name:'Go On Duty',exact:true})).toBeDisabled();
  await duty.getByRole('button',{name:'Close',exact:true}).click();await expect(duty).toHaveCount(0);
  await locationAction.click();
  const location=page.getByRole('dialog',{name:'Approximate location',exact:true});
  await expect(location.getByText('No driver location shared yet',{exact:true})).toBeVisible();
  const choice=page.waitForResponse(response=>response.request().method()==='GET'&&new URL(response.url()).pathname==='/api/capacity/manual-location'&&new URL(response.url()).searchParams.get('vehicleId')===fixture.vehicleId);
  await location.getByRole('button',{name:'Edit',exact:true}).click();
  const choiceResponse=await choice;expect(choiceResponse.status()).toBe(200);
  const selected=await choiceResponse.json();expect(selected).toMatchObject({vehicleId:fixture.vehicleId,canSetPhoneLocation:true,canChangeLocationSource:true});
  await expect(location.getByRole('button',{name:'Use my phone',exact:true})).toBeEnabled();
  await expect(location.getByRole('button',{name:'Use my phone',exact:true})).toHaveAttribute('aria-pressed',String(selected.source==='MOBILE'));
  if(selected.source==='MOBILE')await expect(location.getByRole('button',{name:'Save location',exact:true})).toBeEnabled();
  else await expect(location.getByRole('button',{name:'Save location',exact:true})).toBeDisabled();
  await page.screenshot({path:info.outputPath('restricted-driver-location-editor-after-hydration.png')});
  await location.getByRole('button',{name:'Cancel',exact:true}).click();
  await location.getByRole('button',{name:'Close',exact:true}).click();await expect(location).toHaveCount(0);
  expect(commands).toEqual([]);
  expect(checked(await fixture.service.from('capacities').select('*').eq('vehicle_id',fixture.vehicleId))).toEqual(reportsBefore);
 }catch(error){primary=error;await page.screenshot({path:info.outputPath('restricted-driver-hydration-failure.png')}).catch(()=>{});throw error;}
 finally{
  releaseScripts();await page.unroute(scriptPattern,holdScript);
  try{await fixture.cleanup(page);}catch(error){if(primary)throw new AggregateError([primary,error],'RESTRICTED_HYDRATION_AND_CLEANUP_FAILED');throw error;}
 }
});
