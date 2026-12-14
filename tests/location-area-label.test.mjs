import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {locationAreaLabel} from '../src/lib/i18n/location-area-label.js';
import {loadEffectiveWebCatalogs} from '../scripts/lib/effective-i18n-catalogs.mjs';
import {translateMessage} from '../src/lib/i18n/core.js';

test('generated approximate-area wording is localized without changing place names or stored custom labels',async()=>{
 const catalogs=await loadEffectiveWebCatalogs();
 for(const locale of ['am','om','so']){
  const t=(message,values)=>translateMessage(catalogs[locale],message,values);
  for(const place of ['Shiromeda, Addis Ababa, Ethiopia','ጅግጅጋ, Ethiopia','São Paulo, Brazil']){
   const result=locationAreaLabel(`Around ${place}`,t);
   assert.equal(result,t('Around {place}',{place}));
   assert.ok(result.includes(place));
   assert.notEqual(result,`Around ${place}`);
  }
  assert.equal(locationAreaLabel('Around current device area',t),t('Approximate area'));
  for(const custom of ['Warehouse gate 4','ከመጋዘኑ አጠገብ','AroundTown depot','', '  Saved label  '])
   assert.equal(locationAreaLabel(custom,t),custom);
 }
});

test('native retains its compatible helper entry while both clients use the same formatter',async()=>{
 const native=await import('../apps/mobile/src/localization/location-copy.ts');
 assert.equal(native.locationAreaLabel,locationAreaLabel);
 for(const name of ['capacity-form','driver-capacity-home']){
  const source=readFileSync(new URL(`../src/components/${name}.tsx`,import.meta.url),'utf8');
  assert.match(source,/import \{locationAreaLabel\} from '@\/lib\/i18n\/location-area-label\.js'/);
  assert.doesNotMatch(source,/\{location\.area(?:\}|\|\|)/);
 }
});

test('capacity map loading placeholders use an existing translated accessible label in every locale',async()=>{
 const catalogs=await loadEffectiveWebCatalogs();
 for(const locale of ['am','om','so']){
  assert.ok(catalogs[locale]['Loading map']?.trim());
  assert.notEqual(catalogs[locale]['Loading map'],'Loading map');
 }
 for(const name of ['capacity-location-map','public-capacity-map']){
  const source=readFileSync(new URL(`../src/components/${name}.tsx`,import.meta.url),'utf8');
  assert.match(source,/label="Loading map"/);
  assert.doesNotMatch(source,/Loading capacity map/);
 }
});
