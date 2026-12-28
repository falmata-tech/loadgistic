import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {demoDispatchProviders} from '../src/lib/demo-dispatch-providers.js';
import {readDemoDispatchProviders} from '../src/lib/server/demo-dispatch-providers.ts';

const fleet = (index, extra = {}) => ({
  id: 'report-' + index, vehicle_id: 'vehicle-' + index, updated_at: '2026-12-01T12:00:00Z',
  organization: 'company', profile: null, handle: 'fleet-one', name: 'Fleet One', visible: true,
  ...extra
});
const owner = (key, type = 'ORGANIZATION', marker = true) => ({
  subject_id: key, subject_type: type, account_is_demo: marker, documents: ['never-return-this']
});

// Exercise the real Supabase client and verify its RPC scope, cursor, payload
// projection and server-controlled provenance independently of the UI.
async function withRpc(reply, run) {
  const vars = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
  const prior = vars.map(key => process.env[key]);
  const fetch = globalThis.fetch;
  const calls = [];
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://guest-dispatch.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'offline';
  globalThis.fetch = async (value, init) => {
    const url = new URL(String(value));
    assert.equal(url.hostname, 'guest-dispatch.invalid');
    const method = url.pathname.split('/').at(-1);
    assert.ok(['demo_dispatch_page', 'capacity_owner_documents'].includes(method));
    const call = {method, body: JSON.parse(init.body), select: url.searchParams.get('select')};
    calls.push(call);
    return Response.json(reply(call));
  };
  try {
    await run(calls);
  } finally {
    globalThis.fetch = fetch;
    vars.forEach((key, index) => {
      if (prior[index] === undefined) delete process.env[key];
      else process.env[key] = prior[index];
    });
  }
}

test('guest roster counts unique visible vehicles across pages, independently of reports and duplicate names', async () => {
  const eligible = Array.from({length: 16}, (_, i) => fleet(i));
  const extra = fleet(16, {organization: null, profile: 'solo', handle: 'solo-one'});
  const expected = [
    {handle: 'fleet-one', name: 'Fleet One', vehicleCount: 16},
    {handle: 'solo-one', name: 'Fleet One', vehicleCount: 1}
  ];
  await withRpc(({method, body}) => {
    if (method === 'capacity_owner_documents') return [owner('company'), owner('solo', 'PROVIDER_PROFILE')];
    return body.cursor_id ? [extra, fleet(17, {vehicle_id: 'vehicle-0'})] : [...eligible, extra];
  }, async calls => {
    const both = await Promise.all([readDemoDispatchProviders(), readDemoDispatchProviders()]);
    assert.deepEqual(both, [expected, expected]);
    assert.equal(calls.length, 3, 'parallel requests share the same pending read');
    assert.deepEqual(calls[0].body.query, {example_itineraries: true, provider: null});
    assert.doesNotMatch(calls[0].select, /phone|driver|contact|location|documents|tracking/i);
    assert.equal(calls[1].body.cursor_id, 'report-15');
    assert.deepEqual(calls[2].body, {organization_ids: ['company'], provider_ids: ['solo']});
  });
});

test('only a matching trusted owner can put a visible public vehicle in guest Dispatch', async () => {
  const untrusted = ['absent', 'customer', 'forged', 'wrong-kind'].map((organization, index) =>
    fleet(index, {organization, handle: organization, account_is_demo: true, location_is_demo: true}));
  let publish = true;
  await withRpc(({method}) => {
    if (method === 'capacity_owner_documents') return [
      owner('customer', 'ORGANIZATION', false), owner('forged', 'ORGANIZATION', 'true'),
      owner('wrong-kind', 'PROVIDER_PROFILE'), owner('company', 'ORGANIZATION', publish)
    ];
    return [...untrusted, fleet(4, {visible: false}), fleet(5, {visible: null}),
      fleet(6, {profile: 'also-personal'}), fleet(7, {organization: null}), fleet(8, {phone: 'private'})];
  }, async () => {
    assert.deepEqual(await readDemoDispatchProviders(), [{handle: 'fleet-one', name: 'Fleet One', vehicleCount: 1}]);
    publish = false;
    assert.deepEqual(await readDemoDispatchProviders(), [], 'a completed read cannot mask withdrawal');
  });
});

test('direct profile checks scope the RPC, reject invalid targets and never fall back to the whole roster', async () => {
  await withRpc(({method}) => method === 'capacity_owner_documents' ? [owner('company')] : [fleet(1)], async calls => {
    for (const handle of [null, '', 'two,teams', '../private', ['array'], '@bad', 'x'.repeat(65)]) {
      await assert.rejects(readDemoDispatchProviders(handle));
    }
    assert.equal(calls.length, 0);
    assert.deepEqual(await readDemoDispatchProviders('unknown'), []);
    assert.equal(calls.length, 1);
    assert.deepEqual(await readDemoDispatchProviders('FLEET-ONE'), [{handle: 'fleet-one', name: 'Fleet One', vehicleCount: 1}]);
    assert.equal(calls[1].body.query.provider, 'fleet-one');
  });
});

test('a stuck page or failed owner check does not return a partial roster or poison subsequent requests', async () => {
  await withRpc(() => Array.from({length: 17}, (_, i) => fleet(i)), async calls => {
    await assert.rejects(readDemoDispatchProviders(), /INVALID_CURSOR/);
    assert.equal(calls.length, 2);
  });
  await withRpc(({method}) => method === 'capacity_owner_documents' ? null : [fleet(0)], async () => {
    await assert.rejects(readDemoDispatchProviders(), /PROVENANCE_FAILED/);
  });
  await withRpc(() => [], async () => assert.deepEqual(await readDemoDispatchProviders(), []));
});

test('web and app decoder strips extras and rejects ambiguous, malformed or excessive guest data', () => {
  const item = {handle: 'fleet-one', name: 'Fleet One', vehicleCount: 2};
  assert.deepEqual(demoDispatchProviders({items: [{...item, private_notes: 'private'}]}), [item]);
  const bad = [null, {}, {items: [item, {...item, handle: 'FLEET-ONE'}]}, {items: [{...item, handle: 'two,teams'}]},
    {items: [{...item, name: '\n'}]}, ...[0, 1.2, '1', Infinity, 1025].map(vehicleCount => ({items: [{...item, vehicleCount}]}))];
  for (const value of bad) assert.throws(() => demoDispatchProviders(value));
});

test('public roster endpoint refuses scope overrides and abusive requests, and keeps failures private', async () => {
  const source = readFileSync('src/app/api/public/capacity/providers/route.ts', 'utf8');
  const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  let calls = 0, allowed = false, failure = false;
  const deps = {
    'next/server.js': {NextResponse: Response},
    '@/lib/rate-limit.js': {requestKey: () => 'client', checkRateLimit: async () => ({allowed, retryAfterSeconds: 15})},
    '@/lib/server/demo-dispatch-providers': {readDemoDispatchProviders: async (...args) => {
      calls++;
      assert.equal(args.length, 0);
      if (failure) throw Error('PRIVATE_QUERY_SENTINEL');
      return [];
    }}
  };
  const exports = {};
  new Function('require', 'exports', compiled)(name => deps[name], exports);
  const get = (query = '') => exports.GET(new Request('https://guest-dispatch.invalid/api/public/capacity/providers' + query));
  for (const query of ['?viewer_id=private', '?provider=team', '?cursor=bad', '?workspace=other']) {
    assert.equal((await get(query)).status, 400);
  }
  const denied = await get();
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get('retry-after'), '15');
  assert.equal(calls, 0);
  allowed = true;
  assert.deepEqual(await (await get()).json(), {items: []});
  failure = true;
  const failed = await get();
  assert.equal(failed.status, 503);
  assert.match(failed.headers.get('cache-control'), /no-store/);
  assert.doesNotMatch(await failed.text(), /PRIVATE_QUERY_SENTINEL/);
});
