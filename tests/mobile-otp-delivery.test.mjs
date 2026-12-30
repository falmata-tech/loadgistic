import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';
import * as authFlow from '../src/lib/auth-flow.js';
import * as networkIntent from '../src/lib/network-return-intent.js';
import * as signup from '../src/lib/signup-audience.js';
import { requestEmailOtp } from '../src/lib/otp-delivery.ts';

test('a browser or native code handoff requires an explicit Auth acceptance', async () => {
  assert.equal(await requestEmailOtp(async () => ({ data: { user: null }, error: null })), 'SENT');
  assert.equal(await requestEmailOtp(async () => ({ error: undefined })), 'UNAVAILABLE');
  assert.equal(await requestEmailOtp(async () => null), 'UNAVAILABLE');
});

test('Auth rate limits and outages remain bounded without disclosing provider errors', async () => {
  const secret = new Error('internal provider details and recipient');
  assert.equal(await requestEmailOtp(async () => ({ error: Object.assign(secret, { status: 429 }) })), 'WAIT');
  assert.equal(await requestEmailOtp(async () => ({ error: secret })), 'WAIT');
  assert.equal(await requestEmailOtp(async () => { throw Object.assign(new Error('provider unavailable'), { status: 503 }); }), 'UNAVAILABLE');
  assert.equal(await requestEmailOtp(async () => { throw new Error('network failed'); }), 'UNAVAILABLE');
});

async function browserRequest(send, audience) {
  const ports = {
    'next/server.js': { NextResponse },
    '@/lib/auth-flow.js': { ...authFlow, managedAuthCallbackUrl: () => 'http://127.0.0.1:3100/api/auth/callback' },
    '@/lib/otp-delivery': { requestEmailOtp },
    '@/lib/signup-audience.js': signup,
    '@/lib/network-return-intent.js': networkIntent,
    '@/lib/provider-signup.js': {
      createProviderSignupHandoff: () => 'handoff', MANAGED_SIGNUP_COOKIE: 'signup', MANAGED_SIGNUP_MAX_AGE_SECONDS: 900,
    },
    '@/lib/managed-oauth-flow.js': { MANAGED_OAUTH_COOKIE: 'oauth' },
    '@/lib/rate-limit': { checkRateLimit: async () => ({ allowed: true }), requestKey: () => 'test' },
    '@/lib/redirects': { redirectUrl: (request, path) => new URL(path, request.url), text: (form, name) => form.get(name) },
    '@/lib/supabase/route': { createSupabaseRouteClient: (_, response) => ({ auth: {
      signInWithOtp: () => {
        response.cookies.set('pending-auth', 'temporary');
        return send();
      },
    } }) },
  };
  const path = new URL('../src/app/api/applications/email-otp/request/route.ts', import.meta.url);
  const code = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  const route = {};
  new Function('require', 'exports', code)(name => { assert.ok(name in ports); return ports[name]; }, route);
  const body = new URLSearchParams({ email: 'synthetic@example.test', audience, from: 'tracking' });
  return route.POST(new NextRequest('http://127.0.0.1:3100/api/auth/email-otp/request', { method: 'POST', body }));
}

test('browser sign-in and sign-up only advance when Auth accepts delivery', async () => {
  for (const [audience, path] of [['EXISTING', '/login'], ['PROVIDER', '/signup'], ['BUSINESS', '/signup']]) {
    for (const [send, message] of [
      [() => ({ error: null }), null],
      [() => ({ error: { status: 429, message: 'private detail' } }), 'Please wait before requesting another code.'],
      [() => ({ error: { status: 403, message: 'private detail' } }), 'Could not send a code. Please try again later.'],
      [() => { throw Error('private detail'); }, 'Could not send a code. Please try again later.'],
    ]) {
      const response = await browserRequest(send, audience);
      const target = new URL(response.headers.get('Location'));
      assert.equal(response.status, 303);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assert.equal(target.pathname, path);
      assert.equal(target.searchParams.get('from'), 'tracking');
      assert.equal(target.searchParams.get('audience'), audience === 'EXISTING' ? null : audience);
      assert.equal(target.searchParams.get('step'), message ? null : 'code');
      assert.equal(target.searchParams.get('error'), message);
      assert.equal(target.searchParams.get('success'), message ? null : authFlow.MANAGED_AUTH_CODE_SENT);
      assert.doesNotMatch(target.href, /private|synthetic/);
      if (message) assert.equal(response.cookies.getAll().length, 0);
      else assert.equal(response.cookies.get('signup').httpOnly, true);
    }
  }
});
