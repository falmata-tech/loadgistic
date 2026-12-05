import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFeaturedDaySchedule} from '../src/lib/expo-broadcast.js';
import {visibleFeaturedProgramme} from '../src/lib/featured-visible-programme.js';
import {nativeFeatured} from '../src/lib/mobile/public-contract.js';

test('hide examples omits their programme and sponsor details without moving visible appointments',()=>{
  const date='2026-12-04';
  const schedule=buildFeaturedDaySchedule(date,['profile:hidden','profile:visible']);
  const appointments=schedule.walkthroughs;
  schedule.entries=schedule.entries.map((entry,index)=>entry.type!=='PROGRAMME_BREAK'?entry:{...entry,
    sponsor_name:index===1?'Synthetic sponsor':'Active advertiser',
    label:index===1?'Sponsor · Synthetic sponsor':'Sponsor · Active advertiser'});
  const now=Date.parse(appointments[0].starts_at);
  const sponsors=[{name:'Active advertiser'}];
  const visible=visibleFeaturedProgramme(schedule,['profile:visible'],sponsors,date,now);
  assert.equal(visible.active_entry,null);
  assert.equal(visible.phase,'break');
  assert.equal(visible.sessions[0].provider_count,1);
  assert.equal(visible.walkthroughs[0].starts_at,appointments[1].starts_at);
  assert.equal(visible.walkthroughs[0].ends_at,appointments[1].ends_at);
  assert.equal(visible.entries[0].label,'Programme pause');
  assert.equal(visible.entries.at(-1).sponsor_name,'Active advertiser');
  assert.doesNotMatch(JSON.stringify(visible),/profile:hidden|Synthetic sponsor/);
  assert.match(JSON.stringify(schedule),/profile:hidden|Synthetic sponsor/);

  const android=nativeFeatured({feature_date:date,schedule:visible,providers:[{truck_key:'profile:visible',name:'Visible provider'}],sponsored_providers:sponsors});
  assert.equal(android.programme.find(entry=>entry.kind==='TRUCK').slot,android.trucks[0].slot);
  assert.equal(android.programme.find(entry=>entry.kind==='TRUCK').startsAt,appointments[1].starts_at);
  assert.equal(android.sponsors[0].name,'Active advertiser');
  assert.doesNotMatch(JSON.stringify(android),/profile:hidden|Synthetic sponsor/);
});
