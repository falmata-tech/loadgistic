import {featuredTruckMapHref} from '../src/lib/featured-truck-candidates.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root=process.cwd();
const source=relative=>fs.readFileSync(path.join(root,relative),'utf8');

test('public Featured cards lead with account identity and link to that provider',()=>{
  const venue=source('src/components/transport-expo-venue.tsx');
  assert.match(venue,/PublicIdentityImage/);
  assert.match(venue,/provider\.profile_image_url/);
  assert.match(venue,/provider\.name/);
  assert.match(venue,/provider\.handle/);
  assert.match(venue,/provider\.fleet_size/);
  assert.match(venue,/provider\.public_capacity_available&&provider\.map_href/);
  assert.match(venue,/Transporter profile/);
  assert.match(venue,/Explore example vehicles/);
  assert.doesNotMatch(venue,/truck\.driver_portrait_url/);
  assert.doesNotMatch(venue,/Disc3/);
  assert.match(venue,/entry\.type==='PROGRAMME_BREAK'/);
  assert.doesNotMatch(venue,/SPONSOR_BREAK|INTERMISSION/);
});
test('featured route loading preserves the final page geometry without editorial copy',()=>{
  const loading=source('src/app/featured/loading.tsx');
  for(const className of ['regional-expo-shell','featured-skeleton-intro','featured-skeleton-command','featured-skeleton-board']){
    assert.match(loading,new RegExp(className));
  }
  assert.match(loading,/aria-busy="true"/);
  assert.doesNotMatch(loading,/Preparing|Loading the regional|portraits/);
});
test('empty and unavailable Featured views lead to transporter discovery',()=>{
  const section=source('src/components/featured-provider-section.tsx');
  const page=source('src/app/featured/page.tsx');
  const styles=source('src/app/globals.css');
  assert.match(section,/regional-expo-empty/);
  assert.match(section,/No Transport Providers are scheduled today\./);
  for(const view of [section,page])assert.match(view,/href="\/\?view=directory"><Text message="Discover Transporters"\s*\/>/);
  assert.doesNotMatch(section,/published capacity/);
  assert.match(styles,/\.regional-expo-empty\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/);
  assert.match(styles,/@media\(max-width:760px\)\{\.regional-expo-empty\{grid-template-columns:minmax\(0,1fr\)/);
});

test('Featured map handoff exposes only a complete available public signal link',()=>{
  const candidate={handle:'fleet-handle',public_capacity_id:'public-signal',public_capacity_available:true};
  assert.equal(featuredTruckMapHref(candidate),'/?q=fleet-handle&truck=public-signal');
  assert.equal(featuredTruckMapHref({...candidate,public_capacity_available:false}),null);
  assert.equal(featuredTruckMapHref({...candidate,public_capacity_id:null}),null);
  assert.equal(featuredTruckMapHref({...candidate,handle:''}),null);
  assert.equal(featuredTruckMapHref({...candidate,handle:'fleet & other'}),'/?q=fleet%20%26%20other&truck=public-signal');
});
