import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import nextConfig from '../next.config.mjs';
import {LANGUAGES} from '../src/lib/i18n/core.js';

test('PWA launches into public discovery and keeps private pages network-first', async () => {
  const manifest = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  const worker = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');

  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.deepEqual(
    manifest.shortcuts.map(shortcut => shortcut.url),
    ['/?view=directory', '/?view=private', '/track', '/featured', '/app/network']
  );
  assert.deepEqual(manifest.shortcuts.map(shortcut=>shortcut.name),[
    'Find New Transporters','Your Dispatch Network','Track a shipment','Featured Transport Providers','Network'
  ]);
  assert.deepEqual(manifest.screenshots.map(screenshot=>screenshot.src),[
    '/landing/capacity-map-wide.png','/landing/capacity-map-phone.png'
  ]);
  for(const screenshot of manifest.screenshots){
    const image=await readFile(new URL(`../public${screenshot.src}`,import.meta.url));
    assert.equal(image.subarray(1,4).toString(),'PNG');
  }
  assert.match(worker, /event\.request\.mode === 'navigate'/);
  assert.match(worker, /fetch\(event\.request\)\.catch/);
  assert.match(worker, /cache\.match\(OFFLINE\)/);
  assert.doesNotMatch(worker, /skipWaiting/);
  assert.match(worker, /key\.startsWith\('loadgistic-static-'\)/);
  const registration=await readFile(new URL('../public/register-sw.js', import.meta.url),'utf8');
  assert.match(registration,/beforeinstallprompt/);
  assert.doesNotMatch(registration,/location\.reload|controllerchange/);
  assert.doesNotMatch(worker, /pathname\.startsWith\('\/_next\/'\)/);
  assert.doesNotMatch(worker, /pathname\.startsWith\('\/app\/'\)/);
  const headers=await nextConfig.headers();
  const workerHeaders=headers.find(entry=>entry.source==='/sw.js')?.headers||[];
  assert.equal(workerHeaders.find(header=>header.key==='Cache-Control')?.value,'no-cache, no-store, must-revalidate');
  assert.equal(workerHeaders.find(header=>header.key==='Content-Security-Policy')?.value,"default-src 'self'; script-src 'self'");
  const manifestHeaders=headers.find(entry=>entry.source==='/manifest.webmanifest')?.headers||[];
  assert.equal(manifestHeaders.find(header=>header.key==='Content-Type')?.value,'application/manifest+json; charset=utf-8');
});

test('the offline screen honors each supported language and can retry navigation', async () => {
  const script=await readFile(new URL('../public/pwa-offline.js', import.meta.url),'utf8');
  const html=await readFile(new URL('../public/pwa-offline.html', import.meta.url),'utf8');
  for(const {code} of [...LANGUAGES,{code:'invalid'}]){
    const original=Object.fromEntries(['h1','p','button'].map(tag=>[tag,html.match(new RegExp(`<${tag}[^>]*>([^<]+)</${tag}>`))[1]]));
    const elements=Object.fromEntries(Object.entries(original).map(([tag,textContent])=>[tag,{textContent}]));
    let retry,reloads=0;
    elements.button.addEventListener=(event,handler)=>{assert.equal(event,'click');retry=handler;};
    const document={cookie:`other=value; loadgistic_language=${code}; trailing=value`,
      documentElement:{lang:'en'},querySelector:tag=>elements[tag]};
    runInNewContext(script,{document,location:{reload:()=>reloads++}});
    const language=code==='invalid'?'en':code;
    assert.equal(document.documentElement.lang,language);
    for(const [tag,text] of Object.entries(original)){
      assert.ok(elements[tag].textContent);
      assert.equal(elements[tag].textContent===text,language==='en');
    }
    retry();
    assert.equal(reloads,1);
  }
});
