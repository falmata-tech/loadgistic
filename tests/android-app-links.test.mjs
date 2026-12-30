import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import nextConfig from '../next.config.mjs';
import {publicSitemap,seoResponseHeaders} from '../src/lib/seo.js';
import {normalizeNativeLink} from '../apps/mobile/src/navigation/native-link.ts';
import {LOCALE_COOKIE} from '../src/lib/i18n/core.js';
import {MARKETING_LOCALE_HEADER,marketingLocalePage} from '../src/lib/i18n/marketing-routing.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const config=JSON.parse(read('apps/mobile/app.json')).expo;
test('Android claims only HTTPS paths with a supported Loadgistic destination',()=>{
 assert.equal(config.android.package,'com.loadgistic.app');
 assert.equal(config.scheme,'loadgistic');
 const filters=config.android.intentFilters;
 assert.ok(filters.length);
 for(const filter of filters){
  assert.equal(filter.autoVerify,true);assert.equal(filter.action,'VIEW');
  assert.deepEqual([...filter.category].sort(),['BROWSABLE','DEFAULT']);
  for(const entry of filter.data){
   assert.equal(entry.scheme,'https');assert.equal(entry.host,'loadgistic.com');
   assert.equal([entry.path,entry.pathPrefix,entry.pathPattern].filter(Boolean).length,1);
   assert.notEqual(entry.pathPrefix,'/');assert.notEqual(entry.pathPrefix,'/app/');
   assert.ok(!/^\/(?:admin|api|staff|support)(?:\/|$)/.test(entry.path||entry.pathPrefix||entry.pathPattern));
   const suffix=entry.pathPrefix==='/track/'?'x'.repeat(43):'public-provider';
   const url='https://loadgistic.com'+(entry.path||entry.pathPattern?.replaceAll('.','a')||entry.pathPrefix+suffix);
   assert.notEqual(normalizeNativeLink(url),'/link-unavailable',url);
  }
 }
});
test('modal policy links stay in the browser without redirecting to a claimed App Link',async()=>{
 const production={NODE_ENV:'production',APP_URL:'https://loadgistic.com'};
 const entries=config.android.intentFilters.flatMap(filter=>filter.data);
 const rewrites=await nextConfig.rewrites(),redirects=await nextConfig.redirects();
 const claimed=path=>entries.some(entry=>entry.path===path||entry.pathPrefix&&path.startsWith(entry.pathPrefix)||
  entry.pathPattern&&new RegExp('^'+entry.pathPattern+'$').test(path));
 assert.equal(claimed('/terms'),false);
 for(const page of ['/privacy','/delete-account']){
  const alias='/legal'+page;
  assert.equal(claimed(page),true);
  assert.equal(claimed(alias),false);
  assert.equal(redirects.some(item=>item.source===alias),false);
  const rewrite=rewrites.find(item=>item.source===alias);
  assert.equal(rewrite.destination,page+(page==='/privacy'?'?via=mobile-policy':''));
  assert.equal(publicSitemap(production).some(row=>row.url.endsWith(alias)),false);
 }
 assert.ok(seoResponseHeaders(production).some(item=>item.source==='/legal/:path*'&&item.headers[0].value.includes('noindex')));
});

test('every translated workspace and About link reaches its equivalent native screen',()=>{
 const entries=config.android.intentFilters.flatMap(filter=>filter.data);
 for(const language of ['am','om','so']){
  for(const suffix of ['','/about','/for-transporters','/for-transporters/logistics-providers']){
   const path='/browse/'+language+suffix;
   assert.ok(entries.some(entry=>entry.path===path&&entry.host==='loadgistic.com'),path);
   assert.equal(normalizeNativeLink('https://loadgistic.com'+path),normalizeNativeLink(suffix||'/'));
  }
  assert.ok(!entries.some(entry=>entry.path==='/browse/'+language+'/install'));
 }
});
test('customer record patterns open fixed-length IDs and leave other workspace paths to the browser',()=>{
 const data=config.android.intentFilters.flatMap(filter=>filter.data);
 const listRoutes=['/app/business/tracking','/app/provider-shipments','/app/fleet'];
 const records=[...listRoutes,'/app/tracking'];
 const uuid='/........-....-....-....-............';
 assert.deepEqual(data.filter(entry=>entry.pathPattern).map(entry=>entry.pathPattern).sort(),records.map(route=>route+uuid).sort());
 for(const route of [...listRoutes,'/app/home','/app/home/vehicles','/app/business/account','/app/practice','/app/support','/app/verification']){
  assert.ok(data.some(entry=>entry.path===route),route);
  assert.ok(!data.some(entry=>entry.pathPrefix&&route.startsWith(entry.pathPrefix)),route);
 }
 assert.ok(!data.some(entry=>entry.pathPrefix==='/app/tracking/'));
 assert.ok(!data.some(entry=>entry.path==='/app/tracking'));
});
test('partner invite App Links accept one exact fragment and resume without a URL token',()=>{
 const token='a'.repeat(43),path='/partner-invite',url='https://loadgistic.com'+path;
 assert.ok(config.android.intentFilters.flatMap(filter=>filter.data).some(entry=>entry.path===path));
 assert.equal(normalizeNativeLink(url),path);
 assert.equal(normalizeNativeLink(url+'#invite='+token),path+'?invite='+token);
 assert.equal(normalizeNativeLink(url+'?invite='+token),'/link-unavailable');
 assert.equal(normalizeNativeLink(url+'#invite='+token+'#other'),'/link-unavailable');
 assert.equal(normalizeNativeLink('https://example.test'+path+'#invite='+token),'/link-unavailable');
});
test('website association uses the actual Play signing certificate without debug or upload keys',()=>{
 const association=JSON.parse(read('public/.well-known/assetlinks.json'));
 assert.equal(association.length,1);
 const [{relation,target}]=association;
 assert.deepEqual(relation,['delegate_permission/common.handle_all_urls']);
 assert.equal(target.namespace,'android_app');assert.equal(target.package_name,config.android.package);
 // Google Play Console's official Digital Asset Links snippet, read under the
 // existing MarketVision account. The EAS upload certificate is different.
 assert.deepEqual(target.sha256_cert_fingerprints,[
  '01:EA:00:12:12:E8:1C:12:6F:A4:1A:CD:86:4E:AB:DF:0A:35:66:3A:65:FC:0B:6F:41:AC:7A:2E:47:57:01:24'
 ]);
 assert.doesNotMatch(JSON.stringify(association),/private_key|client_email|service_account|26:B7:C6:AF/);
});
test('public static association is independent of Auth, while mutations keep origin checks',async()=>{
 let refreshes=0,allowed=true;
 const response={next:()=>({status:200}),json:(_body,options)=>({status:options.status})};
 const ports={
  'next/server.js':{NextResponse:response},
  '@/lib/origin.js':{mutationOriginAllowed:()=>allowed},
  '@/lib/retired-demand':{retiredDemandResponse:()=>({status:410})},
  '@/lib/i18n/core.js':{LOCALE_COOKIE},
  '@/lib/i18n/marketing-routing.js':{MARKETING_LOCALE_HEADER,marketingLocalePage},
  '@/lib/supabase/session-middleware':{refreshSupabaseSession:async()=>{refreshes++;return {status:200};}}
 };
 const source=ts.transpileModule(read('src/middleware.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exported={};
 new Function('require','exports',source)(name=>{assert.ok(Object.hasOwn(ports,name),name);return ports[name];},exported);
 const call=(method,path)=>exported.middleware({method,nextUrl:new URL('https://loadgistic.com'+path),url:'https://loadgistic.com'+path,headers:new Headers()});
 for(const method of ['GET','HEAD'])assert.equal((await call(method,'/.well-known/assetlinks.json')).status,200);
 assert.equal(refreshes,0);
 await call('GET','/app/home');assert.equal(refreshes,1);
 allowed=false;
 assert.equal((await call('POST','/.well-known/assetlinks.json')).status,403);
 assert.equal((await call('POST','/api/account/username')).status,403);
 assert.equal(refreshes,1);
});
