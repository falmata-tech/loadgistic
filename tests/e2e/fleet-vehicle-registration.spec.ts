import {auditIdentity,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {expect as baseExpect,test} from './browser-test';
// Wait for the redirected, streamed detail view, not the initial loading shell.
const expect=baseExpect.configure({timeout:30000});

async function login(page:any,email='driver@loadgistic.local'){
  const identity=await auditIdentity(localAuditService(),email);
  await localSupportLogin(page,identity.id);
}

test('personal Transport Provider owner can add trucks and drivers while new registration stays separate from assignment',async({page}:{page:any})=>{
  test.setTimeout(60000);
  await login(page,'driver@loadgistic.local');
  await page.goto('/app/fleet');
  await expect(page).toHaveURL(/\/app\/home\/vehicles/);
  await expect(page.getByRole('navigation',{name:'Manage vehicles',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Add vehicle',exact:true}).first()).toHaveAttribute('href','/app/fleet/new');
  const fleetNavigation=page.getByRole('navigation',{name:'Manage vehicles',exact:true});
  await fleetNavigation.getByRole('button',{name:'Drivers & GPS'}).click();
  await page.getByRole('dialog',{name:'Drivers & GPS'}).getByRole('link',{name:'Drivers'}).click();
  await expect(page.getByRole('link',{name:'Add driver',exact:true})).toHaveAttribute('href',/^\/app\/fleet\/drivers\/new(?:\?|$)/);
  await fleetNavigation.getByRole('link',{name:/^Vehicles/}).click();
  await page.getByRole('link',{name:'Add vehicle',exact:true}).first().click();
  await expect(page).toHaveURL(/\/app\/fleet\/new$/);
  await expect(page.getByRole('heading',{name:'Add vehicle',exact:true})).toBeVisible();
  await expect(page.getByRole('radio',{name:'I own this vehicle',exact:true})).toBeVisible();
  await expect(page.getByRole('radio',{name:'I am buying this vehicle through financing',exact:true})).toBeVisible();
  await expect(page.getByRole('radio',{name:'I rent it or have permission to use it',exact:true})).toBeVisible();
  await expect(page.getByRole('checkbox',{name:'Keep my previous truck in history and use this truck instead.',exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Make')).toBeVisible();
  await expect(page.getByLabel('Model')).toBeVisible();
  await expect(page.getByLabel('Vehicle configuration')).toBeVisible();
  await expect(page.getByLabel('Plate number')).toBeVisible();
  await expect(page.getByRole('button',{name:'Add vehicle',exact:true})).toBeVisible();
});

test('fleet transporter reaches truck registration while company driver cannot create trucks',async({page}:{page:any})=>{
  test.setTimeout(60000);
  await login(page,'transporter@loadgistic.local');
  await page.goto('/app/fleet');
  await expect(page).toHaveURL(/\/app\/home\/vehicles/);
  await expect(page.getByRole('navigation',{name:'Manage vehicles',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Add vehicle'}).first()).toHaveAttribute('href','/app/fleet/new');

  await page.context().clearCookies();
  await login(page,'company-driver@loadgistic.local');
  await page.goto('/app/fleet/new',{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL(/\/app\/home$/);
  await page.goto('/app/menu');
  await expect(page.locator('a[href^="/app/fleet"]')).toHaveCount(0);
});

test('fleet vehicle pages preserve the roster and find a vehicle beyond the first page',async({page})=>{
  test.setTimeout(150000);
  await login(page,'owner-01@providers.loadgistic.test');
  await page.goto('/app/home/vehicles?layout=list',{waitUntil:'domcontentloaded'});
  const roster=page.getByRole('region',{name:'Vehicles',exact:true});
  const records=roster.getByRole('link',{name:'View vehicle',exact:true});
  await expect(records).toHaveCount(10);
  const first=await records.first().getAttribute('href');
  await roster.getByRole('link',{name:'Next page',exact:true}).click();
  await expect(page).toHaveURL(/truckPage=2/);
  await expect(records).toHaveCount(5);
  const later=await records.first().getAttribute('href');
  expect(later).not.toEqual(first);
  const number=await records.first().locator('..').locator('span').filter({hasText:/^LG-VEH-/}).first().innerText();
  await page.goBack();
  await expect(records).toHaveCount(10);
  await expect(records.first()).toHaveAttribute('href',first!);
  await roster.getByRole('button',{name:'Filter',exact:true}).click();
  const filters=page.getByRole('dialog',{name:'Filter fleet vehicles'});
  await filters.getByRole('searchbox',{name:'Search vehicles'}).fill(number.split(' · ')[0]);
  await filters.getByRole('button',{name:'Filter',exact:true}).click();
  await expect(filters).toHaveCount(0);
  await expect(records).toHaveCount(1);
  expect((await records.first().getAttribute('href'))?.split('?')[0]).toBe(later?.split('?')[0]);
});
