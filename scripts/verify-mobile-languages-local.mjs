import assert from 'node:assert/strict';
import {mkdirSync, readFileSync} from 'node:fs';
import {chromium, devices} from 'playwright';
import {LANGUAGES} from '../src/lib/i18n/core.js';
import {nativeMessages} from '../apps/mobile/src/localization/messages.ts';
import {gpsMessages} from '../src/lib/i18n/gps-messages.ts';
import {trackingSharingMessages} from '../src/lib/i18n/tracking-sharing-messages.ts';
import {businessWorkspaceMessages} from '../src/lib/i18n/business-workspace-messages.ts';

const root = new URL('../', import.meta.url);
const base = new URL(process.env.EXPO_PREVIEW_URL || 'http://localhost:8084');
assert.ok(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname), 'Use a local Expo preview.');
const captures = new URL('.local/mobile-language-review/', root);
mkdirSync(captures, {recursive: true});

const catalogs = Object.fromEntries(LANGUAGES.map(({code}) => {
  if (code === 'en') return [code, {}];
  const shared = JSON.parse(readFileSync(new URL(`src/lib/i18n/messages/${code}.json`, root), 'utf8'));
  return [code, {...shared, ...nativeMessages[code], ...gpsMessages[code], ...trackingSharingMessages[code], ...businessWorkspaceMessages[code]}];
}));
const translated = (code, message) => catalogs[code][message] || message;

const browser = await chromium.launch({channel: 'chrome', headless: true});
try {
  const page = await browser.newPage({...devices['Pixel 7'], viewport: {width: 320, height: 844}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.name));
  await page.goto(new URL('/account', base).href, {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.getByRole('button', {name: 'Send code', exact: true}).waitFor({timeout: 60000});
  let current = 'en';
  for (const {code, name} of LANGUAGES) {
    await page.getByRole('button', {name: translated(current, 'Language'), exact: true}).click();
    const menu = page.getByRole('dialog');
    const choice = menu.getByRole('radio', {name, exact: true});
    await choice.waitFor();
    assert.equal(await menu.getByRole('radio').count(), LANGUAGES.length);
    if (code !== current) await choice.click();
    await page.waitForFunction(code => document.documentElement.lang === code, code);
    await page.screenshot({path: new URL(`menu-${code}.png`, captures).pathname});
    await menu.getByRole('button').first().click();
    const sendCode = page.getByRole('button', {name: translated(code, 'Send code'), exact: true});
    assert.ok(catalogs[code]['Send code'] || code === 'en', `Missing sign-in copy for ${code}`);
    await sendCode.waitFor();
    await page.reload({waitUntil: 'domcontentloaded'});
    await sendCode.waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), code);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.screenshot({path: new URL(`account-${code}.png`, captures).pathname});
    const tab = message => page.getByRole('tab', {name: translated(code, message), exact: true});
    const captureMap = async (workspace, testId) => {
      const map = page.getByTestId(testId).locator('.maplibregl-canvas').first();
      await map.waitFor({state:'visible'});
      await page.getByTestId(testId).locator('[data-marker-id]').first().waitFor({state:'visible'});
      // A visible WebGL canvas can still be empty or transitioning between zoom levels.
      let prior;
      for (let attempt = 0; attempt < 10; attempt++) {
        const frame = await map.screenshot({scale:'css'});
        if (prior?.equals(frame)) break;
        prior = frame;
      }
      const {width,height} = await map.boundingBox();
      if (workspace === 'dispatch') {
        const key = await page.getByRole('button', {name: translated(code, 'Map key'), exact:true}).boundingBox();
        const attribution = await page.getByTestId(testId).locator('.maplibregl-ctrl-attrib').boundingBox();
        assert.ok(key && attribution && key.y + key.height <= attribution.y, code+' map key overlaps attribution');
      }
      assert.ok(width >= 288 && height >= 450, code+' '+workspace+' leaves too little room for the map');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await tab('Track').count(), 0, 'Public tracking requires a link');
      await page.screenshot({scale:'css',path:new URL(workspace+'-'+code+'.png', captures).pathname});
    };
    await tab('Logistics Teams').click();
    await tab('Dispatch workflow').click();
    await captureMap('dispatch','capacity-map-workspace');
    await tab('Transporters').click();
    await captureMap('fleet','fleet-dispatch-map');
    if (code !== LANGUAGES.at(-1).code) {
      await page.goto(new URL('/account', base).href, {waitUntil: 'domcontentloaded'});
      await sendCode.waitFor();
    }
    current = code;
  }
  assert.deepEqual(errors, []);
  console.log(`Verified sign-in persistence, dispatch and fleet map layouts in ${LANGUAGES.length} languages in a 320px phone viewport.`);
} finally {
  await browser.close();
}
