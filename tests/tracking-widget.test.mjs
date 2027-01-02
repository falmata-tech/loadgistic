import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import * as embed from '../src/lib/tracking-sessions/embed.js';
import {contentSecurityPolicy} from '../src/lib/security-headers.js';

const origins='https://cargochatter.example, https://dispatch.example:8443';
const env={NODE_ENV:'production',LOADGISTIC_TRACKING_EMBED_ORIGINS:origins};
const nonce='a'.repeat(48);

test('the whole embed policy fails closed if any parent is unknown, ambiguous or insecure',()=>{
 for(const value of [undefined,'','*','*.example','https://*.example','https://a.example/',origins+',',
  'http://a.example','file://a.example','https://a.example?query','https://a.example/track','https://user@a.example',
  'https://a.example#host','https://a.example:443','https://a..example','https://a.example.','https://localhost',
  'http://127.0.0.1:3177','https://a.example; frame-ancestors *','https://a.example\nframe-src *',
  Array(33).fill('https://a.example').join(','),origins+',https://evil.example/path']){
  assert.equal(embed.trackingFramePolicy({...env,LOADGISTIC_TRACKING_EMBED_ORIGINS:value},nonce),null,value);
 }
 assert.equal(embed.trackingFramePolicy(env,"x'; img-src *"),null);
 assert.deepEqual(embed.trackingFrameOrigins({NODE_ENV:'test',LOADGISTIC_TRACKING_EMBED_ORIGINS:'http://localhost:3177'}),['http://localhost:3177']);
 const policy=embed.trackingFramePolicy(env,nonce);
 assert.match(policy,/frame-ancestors https:\/\/cargochatter\.example https:\/\/dispatch\.example:8443$/);
 assert.match(policy,/script-src 'self' 'nonce-[a-z]+';/);
 assert.doesNotMatch(policy,/unsafe-eval|script-src [^;]*unsafe-inline/);
 for(const directive of ["frame-src 'none'","worker-src 'none'","form-action 'none'","connect-src 'self'","base-uri 'none'","object-src 'none'"]){
  assert.ok(policy.split('; ').includes(directive));
 }
 assert.match(contentSecurityPolicy(env),/frame-ancestors 'none'/);
});

function middlewareFor(environment){
 class NextResponse extends Response{
  static next({request}){return Object.assign(new Response(),{request});}
 }
 const ports={
  'next/server.js':{NextResponse},
  '@/lib/origin.js':{mutationOriginAllowed:()=>true},
  '@/lib/retired-demand':{},
  '@/lib/i18n/core.js':{},
  '@/lib/i18n/marketing-routing.js':{MARKETING_LOCALE_HEADER:'x-locale',marketingLocalePage:()=>null},
  '@/lib/supabase/session-middleware':{refreshSupabaseSession:request=>NextResponse.next({request})},
  '@/lib/tracking-sessions/embed.js':embed
 };
 const source=ts.transpileModule(readFileSync('src/middleware.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exported={};
 new Function('require','exports','process',source)(name=>{assert.ok(Object.hasOwn(ports,name),name);return ports[name];},exported,{env:environment});
 return (path,method='GET')=>{
  const url='https://loadgistic.example'+path;
  return exported.middleware({method,url,nextUrl:new URL(url),headers:new Headers({'x-loadgistic-frame-layout':'tracking',referer:'https://unknown.example/'})});
 };
}

test('only the exact GET or HEAD route allows framing, with a fresh matching request nonce and no cache',async()=>{
 const path='/embed/tracking',run=middlewareFor(env);
 for(const response of [await middlewareFor({})(path),await run(path+'?id=anything'),await run(path,'POST')]){
  assert.equal(response.status,404);
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 }
 for(const other of ['/embed/tracking/other','/track/token','/embed','/app/home','/api/tracking/access']){
  const response=await run(other);
  assert.equal(response.request.headers.has('x-loadgistic-frame-layout'),false);
  assert.equal(response.headers.has('content-security-policy'),false);
 }
 const policies=new Set();
 for(const method of ['GET','GET','HEAD']){
  const response=await run(path,method);
  const policy=response.headers.get('content-security-policy');
  assert.equal(response.request.headers.get('x-loadgistic-frame-layout'),'tracking');
  assert.equal(response.request.headers.get('content-security-policy'),policy);
  assert.match(policy,/frame-ancestors https:\/\/cargochatter\.example https:\/\/dispatch\.example:8443$/);
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  assert.equal(response.headers.get('referrer-policy'),'no-referrer');
  policies.add(policy);
 }
 assert.equal(policies.size,3);
});
