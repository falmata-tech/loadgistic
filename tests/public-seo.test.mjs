import test from 'node:test';
import {publicWorkspaceIntro} from '../src/lib/platform-copy.js';
import assert from 'node:assert/strict';
import {PUBLIC_SITE_ORIGIN,PUBLIC_SITEMAP_PATHS,SOCIAL_IMAGE,isDispatchQuery,isPublicLanding,isPublicSearchEnvironment,privatePageMetadata,publicPageMetadata,publicRobots,publicSitemap,searchRobots,seoResponseHeaders} from '../src/lib/seo.js';
import {marketingLanguagePath,marketingLocalePage,marketingLocaleRewrites,shouldPersistMarketingLocale} from '../src/lib/i18n/marketing-routing.js';
import {readFileSync} from 'node:fs';
const production={NODE_ENV:'production',VERCEL_ENV:'production',APP_URL:'https://loadgistic.com'};
test('only a document visit can persist the language of a translated URL',()=>{
 const saves=(values,method='GET')=>shouldPersistMarketingLocale({method,headers:new Headers(values)});
 assert.equal(saves({}),false);
 assert.equal(saves({accept:'text/html,application/xhtml+xml,*/*;q=0.8'}),true);
 assert.equal(saves({accept:'application/xhtml+xml'}),true);
 for(const accept of ['text/x-component','*/*','application/json','text/html-fragment']){
  assert.equal(saves({accept}),false);
 }
 assert.equal(saves({'sec-fetch-dest':'document'}),true);
 for(const method of ['HEAD','POST'])assert.equal(saves({accept:'text/html'},method),false);
 for(const headers of [
  {rsc:'1'},{'next-router-prefetch':'1'},{'next-router-segment-prefetch':'/_tree'},
  {'sec-fetch-dest':'empty'},{purpose:'prefetch'},{'sec-purpose':'Prefetch;prerender','sec-fetch-dest':'document'}
 ])assert.equal(saves({accept:'text/html',...headers}),false,JSON.stringify(headers));
});
test('only the exact configured Production site permits search indexing',()=>{
 assert.equal(isPublicSearchEnvironment(production),true);
 assert.equal(isPublicSearchEnvironment({...production,CONTEXT:'production'}),true);
 for(const context of ['deploy-preview','branch-deploy','dev','unknown'])assert.equal(isPublicSearchEnvironment({...production,CONTEXT:context}),false);
 for(const environment of [{},{...production,NODE_ENV:'development'},{...production,VERCEL_ENV:'preview'},{...production,APP_URL:''},{...production,APP_URL:'https://preview.test'},{...production,APP_URL:'https://loadgistic.com?token=private'},{...production,APP_URL:'https://user:secret@loadgistic.com'},{...production,APP_URL:'http://loadgistic.com'}]){
  assert.equal(isPublicSearchEnvironment(environment),false);assert.equal(searchRobots({environment}).index,false);assert.deepEqual(publicSitemap(environment),[]);assert.deepEqual(publicRobots(environment),{rules:{userAgent:'*',disallow:'/'}});
 }
});
test('public sitemap contains only fixed public canonicals without database, fixture or private entries',()=>{
 const sitemap=publicSitemap(production);assert.deepEqual(sitemap.map(row=>row.url).sort(),[...PUBLIC_SITEMAP_PATHS,...marketingLocaleRewrites().map(row=>row.source)].map(path=>PUBLIC_SITE_ORIGIN+path).sort());
 assert.deepEqual(PUBLIC_SITEMAP_PATHS,['/','/for-transporters','/for-transporters/logistics-providers','/about','/install','/privacy','/terms']);
 const text=JSON.stringify(sitemap);for(const value of ['@',PUBLIC_SITE_ORIGIN+'/providers/','tracking','track/','shared-capacity','email','token','app/','admin','support','api/','example.test','lastModified'])assert.equal(text.includes(value),false,value);
 assert.deepEqual(publicRobots(production),{rules:{userAgent:'*',allow:'/',disallow:'/api/'},sitemap:PUBLIC_SITE_ORIGIN+'/sitemap.xml'});
});
test('translated marketing pages have reciprocal self-canonicals outside installed app paths',()=>{
 for(const path of ['/','/for-transporters','/for-transporters/logistics-providers','/about','/install'])for(const locale of ['en','am','om','so']){
  const metadata=publicPageMetadata({path,locale,title:'Transport Network',description:'Discover transport providers',environment:production});
  assert.equal(metadata.robots.index,true);
  assert.equal(metadata.alternates.canonical,PUBLIC_SITE_ORIGIN+marketingLanguagePath(path,locale));
  assert.equal(metadata.openGraph.url,metadata.alternates.canonical);
  assert.ok(metadata.openGraph.locale.startsWith(locale+'_'));
  assert.equal(metadata.openGraph.alternateLocale.length,3);
  assert.equal(metadata.openGraph.alternateLocale.includes(metadata.openGraph.locale),false);
  assert.equal(metadata.alternates.languages[locale],metadata.alternates.canonical);
  assert.deepEqual(Object.keys(metadata.alternates.languages),['en','am','om','so','x-default']);
  assert.equal(metadata.alternates.languages['x-default'],PUBLIC_SITE_ORIGIN+path);
  if(locale!=='en')assert.deepEqual(marketingLocalePage(marketingLanguagePath(path,locale)),{locale,path});
 }
 for(const path of ['/','/browse/en/about','/browse/om/private','/browse/am/track','/browse/ethiopia/not-public'])assert.equal(marketingLocalePage(path),null);
 const privateView=publicPageMetadata({path:'/',locale:'am',title:'Dispatch workflow',description:'Private preview',privateView:true,environment:production});
 assert.equal(privateView.alternates.languages,undefined);assert.equal(privateView.alternates.canonical,null);
 const duplicative=publicPageMetadata({path:'/',locale:'so',title:'Discover',description:'Directory',query:{view:'directory'},environment:production});
 assert.equal(duplicative.robots.index,true);assert.equal(duplicative.alternates.canonical,PUBLIC_SITE_ORIGIN+'/browse/so');
 for(const query of [{view:'private'},{view:'example'},{vehicle:'PRIVATE'},{truck:'PRIVATE'},{provider:'PRIVATE'},{status:'EMPTY'},{view:['','directory'],vehicle:['PRIVATE','']}])assert.equal(isDispatchQuery(query),true);
 for(const query of [{},{view:'directory',vehicle:'data'},{q:'search'},{loadType:'FTL'},{vehicle:['','PRIVATE']},{view:['directory','private'],vehicle:'PRIVATE'}])assert.equal(isDispatchQuery(query),false);
});
test('business workspace copy is localized and retired programme paths have no search entries',()=>{
 assert.equal(publicSitemap(production).some(entry=>entry.url.includes('featured')),false);
 for(const locale of ['am','om','so']){
  const messages=JSON.parse(readFileSync(new URL('../src/lib/i18n/messages/'+locale+'.json',import.meta.url),'utf8'));
  assert.equal(marketingLocalePage('/browse/'+locale+'/featured'),null);
  assert.ok(messages[publicWorkspaceIntro.title]);
  assert.ok(messages[publicWorkspaceIntro.description]);
  assert.notEqual(messages[publicWorkspaceIntro.title],publicWorkspaceIntro.title);
 }
});
test('private and filtered Capacity metadata never reflects submitted values or credentials',()=>{
 const base={path:'/',title:'Transport Network',description:'Discover transport providers',environment:production};
 assert.deepEqual(publicPageMetadata(base).robots,{index:true,follow:true});
 const filtered=publicPageMetadata({...base,query:{q:'PRIVATE_SURNAME',nearLat:'12.345678',token:'PRIVATE_TOKEN'}});
 assert.equal(filtered.robots.index,false);assert.equal(filtered.robots.follow,true);assert.equal(filtered.alternates.canonical,PUBLIC_SITE_ORIGIN+'/');
 const privateView=publicPageMetadata({...base,privateView:true,query:{view:'private',email:'PRIVATE_EMAIL'}});
 assert.deepEqual(privateView.robots,{index:false,follow:false,nosnippet:true,noimageindex:true});assert.equal(privateView.alternates.canonical,null);assert.equal(privateView.openGraph,null);assert.equal(privateView.twitter,null);
 for(const value of [filtered,privateView])for(const marker of ['PRIVATE_SURNAME','12.345678','PRIVATE_TOKEN','PRIVATE_EMAIL'])assert.equal(JSON.stringify(value).includes(marker),false);
});
test('search and profile selections have no social card and never become alternate pages',()=>{
 const base={title:'Search',description:'Directory',locale:'om',environment:production};
 for(const path of ['/','/for-transporters','/for-transporters/logistics-providers']){
  for(const query of [{q:'PRIVATE_QUERY'},{role:'driver'},{after:'PRIVATE_CURSOR'}]){
   const data=publicPageMetadata({...base,path,query});
   assert.equal(isPublicLanding(path,query),false);
   assert.equal(data.robots.index,false);
   assert.equal(data.alternates.canonical,PUBLIC_SITE_ORIGIN+marketingLanguagePath(path,'om'));
   assert.equal(data.alternates.languages,undefined);
   assert.equal(data.twitter,null);assert.equal(data.openGraph,null);
   assert.doesNotMatch(JSON.stringify(data),/PRIVATE_/);
  }
 }
 assert.equal(isPublicLanding('/',{view:'directory'}),true);
 assert.equal(isPublicLanding('/admin',{}),false);
});

test('both partner tabs and legacy capacity entries stay outside public previews',()=>{
 const rules=seoResponseHeaders(production);
 for(const path of ['/','/for-transporters']){
  for(const locale of ['en','am','om','so']){
   const source=marketingLanguagePath(path,locale);
   assert.ok(rules.some(row=>row.source===source&&row.has?.some(item=>item.key==='view'&&item.value==='partners')&&row.headers[0].value.includes('noindex')));
   for(const view of ['partners',['partners','directory']]){
    const data=publicPageMetadata({path,title:'Manage partners',description:'Partners',locale,query:{view},environment:production});
    assert.equal(data.robots.follow,false);
    assert.equal(data.alternates.canonical,null);
    assert.equal(data.twitter,null);assert.equal(data.openGraph,null);
   }
  }
 }
 assert.ok(rules.some(row=>row.source==='/capacity/:path*'));
 const legacy=publicPageMetadata({path:'/',title:'Dispatch',description:'Vehicle',query:{vehicle:'PRIVATE_ID'},environment:production});
 assert.equal(legacy.alternates.canonical,null);assert.equal(legacy.openGraph,null);
});

test('tab titles and social cards share one brand and a supported language',()=>{
 for(const title of ['Install Loadgistic','Loadgisticን ይጫኑ','Loadgistic feʼaa','Ku rakib Loadgistic']){
  const meta=publicPageMetadata({path:'/install',title,description:'Install',environment:production});
  assert.deepEqual(meta.title,{absolute:title});assert.equal(meta.twitter.title,title);assert.equal(meta.openGraph.title,title);
 }
 const meta=publicPageMetadata({path:'/for-transporters',title:'Fleet management',description:'Fleets',locale:'invalid',environment:production});
 assert.equal(meta.openGraph.title,'Fleet management | Loadgistic');
 assert.equal(meta.openGraph.locale,'en_US');assert.equal(meta.openGraph.alternateLocale.length,3);
 assert.ok(!meta.openGraph.alternateLocale.includes(meta.openGraph.locale));
 assert.equal(meta.openGraph.url,meta.alternates.languages.en);
});

test('profile metadata stays private on both sides of the marketplace, even when called with identity details',()=>{
 const logisticsPath='/for-transporters/logistics-providers/published-logistics';
 for(const path of ['/@published-transport',logisticsPath]){
  const data=publicPageMetadata({path,title:'PRIVATE_NAME',description:'PRIVATE_BIO',environment:production});
  assert.deepEqual(data,privatePageMetadata('Directory profile'));
  assert.doesNotMatch(JSON.stringify(data),/PRIVATE_|published-/);
 }
 const rules=seoResponseHeaders(production);
 for(const source of ['/@:handle','/companies/:handle','/providers/:handle','/for-transporters/logistics-providers/:handle']){
  assert.ok(rules.some(row=>row.source===source&&!row.has&&row.headers[0].value.includes('noindex')));
 }
 assert.equal(publicPageMetadata({path:'/for-transporters/logistics-providers',title:'Discover logistics providers',description:'Directory',environment:production}).robots.index,true);
 for(const path of ['/track/private-id','/app/home','https://other.test','//other.test','/?email=private','/@handle?token=secret','/@<script>','/@x',logisticsPath+'?phone=secret',logisticsPath+'/team','/@'+'x'.repeat(65)])assert.throws(()=>publicPageMetadata({path,title:'Profile',description:'Public',environment:production}),/INVALID_PUBLIC_CANONICAL/);
});
test('social previews use the shared branded landscape asset and private profiles have no public preview',()=>{
 const publicPage=publicPageMetadata({path:'/',title:'Transport Network',description:'Plan with your partners',environment:production});
 assert.deepEqual(publicPage.openGraph.images,[SOCIAL_IMAGE]);
 assert.equal(publicPage.twitter.card,'summary_large_image');
 assert.deepEqual(publicPage.twitter.images,[SOCIAL_IMAGE]);
 assert.equal(SOCIAL_IMAGE.width,1200);assert.equal(SOCIAL_IMAGE.height,630);
 const privatePage=privatePageMetadata('Vehicle capacity profile');
 assert.equal(privatePage.robots.index,false);assert.equal(privatePage.robots.nosnippet,true);
 assert.equal(privatePage.alternates.canonical,null);assert.equal(privatePage.openGraph,null);assert.equal(privatePage.twitter,null);
 const example=publicPageMetadata({path:'/@sample-provider',title:'Provider',description:'Published profile',excluded:true,environment:production});
 assert.equal(example.robots.index,false);assert.equal(example.alternates.canonical,null);assert.equal(example.openGraph,null);
});
test('the served sitemap reads only the fixed public marketing catalog',()=>{
 const sitemap=readFileSync(new URL('../src/app/sitemap.ts',import.meta.url),'utf8');
 assert.match(sitemap,/return publicSitemap\(\)/);
 assert.doesNotMatch(sitemap,/Supabase|public_transporter_sitemap|providerSitemap|\.rpc\(/);
});
test('private HTML and APIs get noindex independently of robots.txt crawling preferences',()=>{
 const rules=seoResponseHeaders(production);for(const path of ['app','admin','support','track','shared-capacity','login','apply','signup','join-fleet','workspaces','delete-account','help','brokerage','api'])assert.equal(rules.some(row=>row.source===`/${path}/:path*`&&row.headers[0].value.includes('noindex')),true,path);
 assert.equal(rules.some(row=>row.source==='/'&&row.has?.some(item=>item.type==='query'&&item.key==='view'&&item.value==='private')),true);
 assert.equal(rules.some(row=>row.source==='/browse/am'&&row.has?.some(item=>item.key==='view'&&item.value==='example')),true);
 assert.equal(rules.some(row=>row.source==='/browse/om'&&row.has?.some(item=>item.key==='vehicle')&&row.missing?.some(item=>item.key==='view')),true);
 assert.deepEqual(seoResponseHeaders({NODE_ENV:'development'}),[{source:'/(.*)',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow, nosnippet, noimageindex'}]}]);
});

test('public campaign links preview the clean landing page without reflecting campaign identifiers',()=>{
 for(const path of PUBLIC_SITEMAP_PATHS){
  const metadata=query=>publicPageMetadata({path,title:'Loadgistic',description:'Freight',environment:production,query});
  const tagged={utm_source:'news',utm_campaign:'pilot',fbclid:'PRIVATE_CLICK_ID'};
  assert.deepEqual(metadata(tagged),metadata({}));
  for(const field of ['q','token','code','vehicle','utm_token']){
   const mixed=metadata({...tagged,[field]:'PRIVATE_RECORD'});
   assert.equal(mixed.robots.index,false);
   assert.equal(mixed.openGraph,null);
   assert.equal(mixed.twitter,null);
  }
 }
});
