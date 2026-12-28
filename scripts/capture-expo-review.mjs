import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';

const baseUrl=process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:3100';
const output=path.resolve(process.cwd(),'artifacts/driver-home-v1');
fs.mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true});

for(const [name,viewport] of [['desktop',{width:1440,height:1000}],['mobile',{width:412,height:915}]]){
  const driver=await browser.newPage({viewport});
  await driver.goto(`${baseUrl}/login`,{waitUntil:'networkidle'});
  await driver.locator('details.auth-fixture-login>summary').click();
  await driver.getByLabel('Email').fill('driver@loadgistic.local');
  await driver.getByLabel('Password').fill('Loadgistic123!');
  await driver.getByRole('button',{name:'Log in'}).click();
  await driver.goto(`${baseUrl}/app/home`,{waitUntil:'networkidle'});
  await driver.screenshot({path:path.join(output,`${name}-driver-home.png`),fullPage:false});
  await driver.close();
}
await browser.close();
