import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {subscriptionAccess} from '../src/lib/subscription-access.js';

const now=new Date('2026-09-13T09:00:00Z');
const expired={status:'TRIAL',ends_at:'2026-08-10T09:00:00Z'};
const policy={mode:'TRIAL_PAYMENT',activated_at:now.toISOString()};
test('retained subscription helper hides expiry in FREE mode without inventing a workspace',()=>{
  assert.deepEqual(subscriptionAccess(expired,now,{mode:'FREE'}),{granted:true,status:'FREE_ACCESS',ends_at:null,days_remaining:null});
  assert.equal(subscriptionAccess(null,now,{mode:'FREE'}).granted,false);
  assert.equal(subscriptionAccess(expired,now).granted,false);
});
test('historical commercial helper grants its original seven-day activation without shortening periods',()=>{
  const fresh=subscriptionAccess(expired,now,policy);
  assert.equal(fresh.status,'TRIAL');assert.equal(fresh.days_remaining,7);
  assert.equal(subscriptionAccess(expired,new Date('2026-09-20T09:00:00Z'),policy).granted,false);
  assert.equal(subscriptionAccess({...expired,ends_at:'2026-09-14T09:00:00Z'},now,policy).ends_at,fresh.ends_at);
  assert.equal(subscriptionAccess({status:'ACTIVE',ends_at:'2026-10-01T09:00:00Z'},now,policy).status,'ACTIVE');
  assert.equal(subscriptionAccess({status:'TRIAL',ends_at:'2026-10-01T09:00:00Z'},now,policy).ends_at,'2026-10-01T09:00:00.000Z');
  assert.equal(subscriptionAccess({status:'SPONSORED'},now,policy).status,'SPONSORED');
  assert.equal(subscriptionAccess({status:'PAYMENT_UNDER_REVIEW'},new Date('2026-09-21T09:00:00Z'),policy).granted,false);
});
test('shared loading is accessible, reduced-motion-aware, and preserves native submit commands',()=>{
  const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
  const skeleton=read('src/components/loading-state.tsx');
  assert.match(skeleton,/aria-busy="true"/);assert.match(skeleton,/aria-hidden="true"/);assert.match(skeleton,/role="status"/);
  const native=read('src/components/native-form-feedback.tsx');
  assert.match(native,/if\(event\.defaultPrevented\)return/);
  assert.match(native,/form\.hasAttribute\('data-native-submitting'\)/);
  assert.doesNotMatch(native,/\.disabled\s*=|setAttribute\('disabled'/);
  assert.match(read('src/app/globals.css'),/@media\(prefers-reduced-motion:reduce\)\{\.surface-skeleton/);
});
