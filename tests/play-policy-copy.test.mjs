import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {gpsMessages} from '../src/lib/i18n/gps-messages.ts';
import {privacyContact,privacySections} from '../src/lib/privacy-copy.js';
test('all shared privacy sections and critical conditional controls have Amharic and Afaan Oromo versions',()=>{
 const messages=[...privacySections.flat(),"Only an approximate location, within your chosen radius of up to 10 km, is sent to Loadgistic and shared with authorized shipment parties. Your exact coordinates stay on your phone.",'Open demo shipment tracking','Open demo private capacity','Verify another account','Deletion completed','Deletion in progress','Action needed before deletion','Deletion request received','The terms could not be loaded. Try again.','The terms could not be accepted. Try again.'];
 for(const locale of ['am','om']){const catalog={...JSON.parse(readFileSync(new URL(`../src/lib/i18n/messages/${locale}.json`,import.meta.url),'utf8')),...gpsMessages[locale]};for(const message of messages)assert.ok(typeof catalog[message]==='string'&&catalog[message].trim()&&catalog[message]!==message,`${locale}: ${message}`);}
 assert.equal(privacyContact,'marketvision.tech@gmail.com');
});

test('the shared privacy policy distinguishes current vehicle reports from dated manual history',()=>{
 const section=privacySections.find(([heading])=>heading==='Fleet GPS and location history');
 assert.ok(section);
 assert.match(section[1],/New vehicle location reports come only from a phone or GPS device/);
 assert.match(section[1],/The public dispatch preview shows example vehicles/);
 assert.match(section[1],/Dated reports that used manually entered locations may remain/);
 assert.doesNotMatch(section[1],/A manually chosen vehicle location is also sent/);
 for(const locale of ['am','om','so']){
  const catalog=JSON.parse(readFileSync(new URL(`../src/lib/i18n/messages/${locale}.json`,import.meta.url),'utf8'));
  for(const message of section)assert.ok(catalog[message]?.trim()&&catalog[message]!==message,`${locale}: ${message}`);
 }
});
