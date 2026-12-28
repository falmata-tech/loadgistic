// Read the local guest roster and the independently serialized map through HTTP.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {demoDispatchProviders, MAX_DEMO_DISPATCH_VEHICLES} from '../src/lib/demo-dispatch-providers.js';

const local = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
assert.ok(/^NEXT_PUBLIC_SUPABASE_URL=http:\/\/127\.0\.0\.1:55321\s*$/m.test(local), 'Local Supabase required');
async function get(suffix, status = 200) {
  const response = await fetch('http://127.0.0.1:3100/api/public/capacity' + suffix, {
    redirect: 'error', signal: AbortSignal.timeout(60000)
  });
  assert.equal(response.status, status);
  assert.match(response.headers.get('cache-control') || '', /no-store/);
  return response.json();
}

async function mapVehicles(provider) {
  const params = new URLSearchParams({exampleLocations: '1'});
  if (provider) params.set('provider', provider);
  const unique = new Map();
  for (let i = 0; i < Math.ceil(MAX_DEMO_DISPATCH_VEHICLES / 14); i++) {
    const page = await get('?' + params);
    assert.ok(!page.filterError);
    for (const row of page.items) {
      assert.equal(row.account_is_demo, true);
      assert.equal(row.current_signal_geometry_visible, true);
      assert.ok(row.vehicle_id && row.provider_handle);
      if (provider) assert.equal(row.provider_handle, provider.toLowerCase());
      unique.set(row.vehicle_id, {handle: row.provider_handle, number: row.platform_number});
    }
    if (!page.hasMore) return [...unique.values()];
    assert.ok(page.nextCursor && page.nextCursor !== params.get('cursor'));
    params.set('cursor', page.nextCursor);
  }
  assert.fail('Guest map exceeded the managed record limit');
}

const response = await get('/providers');
const roster = demoDispatchProviders(response);
assert.deepEqual(response, {items: roster}, 'Unexpected data in the public roster');
assert.ok(roster.length >= 5 && roster.length <= 8, 'A small, varied partner roster is required');
assert.ok(roster.some(p=>p.vehicleCount===1)&&roster.some(p=>p.vehicleCount>1), 'Include fleet and individual partners');
const vehicles = await mapVehicles();
assert.ok(vehicles.length>=12 && vehicles.length<=19,'Check the guest network size');
assert.ok(roster.every(p=>p.vehicleCount<=5));
assert.deepEqual(await mapVehicles('blue-river-logistics-06'), [], 'Discovery-only transporter must stay outside guest Dispatch');
const excluded=await get('?vehicle=LG-VEH-F0105&exampleLocations=1');
assert.deepEqual(excluded.items, [], 'A partner may have other vehicles in Discovery');
const actual = new Map();
for (const {handle} of vehicles) actual.set(handle, (actual.get(handle) ?? 0) + 1);
assert.deepEqual(new Map(roster.map(item => [item.handle, item.vehicleCount])), actual);
const [first, other] = roster.toSorted((a, b) => b.vehicleCount - a.vehicleCount);
const selected = await mapVehicles(first.handle.toUpperCase());
assert.equal(selected.length, first.vehicleCount);
assert.ok(selected[0].number);
const cross = await get('?' + new URLSearchParams({provider: other.handle, vehicle: selected[0].number}));
assert.deepEqual(cross.items, []);
await get('/providers?viewer_id=other', 400);
await get('?provider=one,two', 400);
console.log('PASS: %d guest transporters and %d vehicles match Dispatch. Exact scope and denial checks passed.', roster.length, vehicles.length);
