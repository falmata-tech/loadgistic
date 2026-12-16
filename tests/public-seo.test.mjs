import test from 'node:test';
import assert from 'node:assert/strict';
import {PUBLIC_SITE_ORIGIN,PUBLIC_SITEMAP_PATHS,SOCIAL_IMAGE,isDispatchQuery,isPublicSearchEnvironment,privatePageMetadata,publicPageMetadata,publicRobots,publicSitemap,searchRobots,seoResponseHeaders} from '../src/lib/seo.js';
import {marketingLanguagePath,marketingLocalePage,marketingLocaleRewrites} from '../src/lib/i18n/marketing-routing.js';
import {providerSitemap} from '../src/lib/provider-sitemap.js';
const production={NODE_ENV:'production',VERCEL_ENV:'production',APP_URL:'https://loadgistic.com'};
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
 assert.deepEqual(PUBLIC_SITEMAP_PATHS,['/','/for-transporters','/for-transporters/logistics-providers','/about','/featured','/install','/privacy','/terms']);
 const text=JSON.stringify(sitemap);for(const value of ['@',PUBLIC_SITE_ORIGIN+'/providers/','tracking','track/','shared-capacity','email','token','app/','admin','support','api/','example.test','lastModified'])assert.equal(text.includes(value),false,value);
 assert.deepEqual(publicRobots(production),{rules:{userAgent:'*',allow:'/',disallow:'/api/'},sitemap:PUBLIC_SITE_ORIGIN+'/sitemap.xml'});
});
test('translated marketing pages have reciprocal self-canonicals outside installed app paths',()=>{
 for(const path of ['/','/for-transporters','/for-transporters/logistics-providers','/about','/install'])for(const locale of ['en','am','om','so']){
  const metadata=publicPageMetadata({path,locale,title:'Transport Network',description:'Discover transport providers',environment:production});
  assert.equal(metadata.robots.index,true);
  assert.equal(metadata.alternates.canonical,PUBLIC_SITE_ORIGIN+marketingLanguagePath(path,locale));
  assert.equal(metadata.openGraph.url,metadata.alternates.canonical);
  assert.equal(metadata.alternates.languages[locale],metadata.alternates.canonical);
  assert.deepEqual(Object.keys(metadata.alternates.languages),['en','am','om','so','x-default']);
  assert.equal(metadata.alternates.languages['x-default'],PUBLIC_SITE_ORIGIN+path);
  if(locale!=='en')assert.deepEqual(marketingLocalePage(marketingLanguagePath(path,locale)),{locale,path});
 }
 for(const path of ['/','/browse/en/about','/browse/om/private','/browse/am/track','/browse/ethiopia/not-public'])assert.equal(marketingLocalePage(path),null);
 const privateView=publicPageMetadata({path:'/',locale:'am',title:'Dispatch Vehicles',description:'Private preview',privateView:true,environment:production});
 assert.equal(privateView.alternates.languages,undefined);assert.equal(privateView.alternates.canonical,null);
 const duplicative=publicPageMetadata({path:'/',locale:'so',title:'Discover',description:'Directory',query:{view:'directory'},environment:production});
 assert.equal(duplicative.robots.index,true);assert.equal(duplicative.alternates.canonical,PUBLIC_SITE_ORIGIN+'/browse/so');
 for(const query of [{view:'private'},{view:'example'},{vehicle:'PRIVATE'},{truck:'PRIVATE'},{provider:'PRIVATE'},{status:'EMPTY'},{view:['','directory'],vehicle:['PRIVATE','']}])assert.equal(isDispatchQuery(query),true);
 for(const query of [{},{view:'directory',vehicle:'data'},{q:'search'},{loadType:'FTL'},{vehicle:['','PRIVATE']},{view:['directory','private'],vehicle:'PRIVATE'}])assert.equal(isDispatchQuery(query),false);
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
test('transporter and logistics profile metadata use only their canonical public routes',()=>{
 const data=publicPageMetadata({path:'/@public-provider',title:'Transport Provider',description:'Public profile',environment:production});assert.equal(data.alternates.canonical,PUBLIC_SITE_ORIGIN+'/@public-provider');
 const logisticsPath='/for-transporters/logistics-providers/published-logistics';
 const logistics=publicPageMetadata({path:logisticsPath,title:'Logistics Provider',description:'Public profile',environment:production});
 assert.equal(logistics.alternates.canonical,PUBLIC_SITE_ORIGIN+logisticsPath);
 assert.equal(logistics.robots.index,true);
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
test('provider sitemap follows validated increasing cursors without leaking private or extra fields',async()=>{
 const first=Array.from({length:500},(_,i)=>({handle:'provider-'+String(i).padStart(4,'0')}));
 const cursors=[];
 const rows=await providerSitemap(async after=>{cursors.push(after);return {data:after?[{handle:'provider-last'}]:first};});
 assert.deepEqual(cursors,['','provider-0499']);assert.equal(rows.length,501);
 assert.equal(rows.at(-1).url,PUBLIC_SITE_ORIGIN+'/@provider-last');
 for(const data of [[{handle:'xx',email:'PRIVATE_EMAIL'}],[{handle:'../secret'}],[{handle:'xx'},{handle:'xx'}],[{handle:'zz'},{handle:'aa'}],null]){
  await assert.rejects(providerSitemap(async()=>({data})),/PUBLIC_SITEMAP/);
 }
 await assert.rejects(providerSitemap(async()=>({error:{message:'PRIVATE_DATABASE_ERROR'}})),/PUBLIC_SITEMAP_UNAVAILABLE/);
 await assert.rejects(providerSitemap(async()=>({data:first}),499),/PUBLIC_SITEMAP_LIMIT_REACHED/);
});
test('private HTML and APIs get noindex independently of robots.txt crawling preferences',()=>{
 const rules=seoResponseHeaders(production);for(const path of ['app','admin','support','track','shared-capacity','login','apply','signup','join-fleet','workspaces','delete-account','help','brokerage','api'])assert.equal(rules.some(row=>row.source===`/${path}/:path*`&&row.headers[0].value.includes('noindex')),true,path);
 assert.equal(rules.some(row=>row.source==='/'&&row.has?.some(item=>item.type==='query'&&item.key==='view'&&item.value==='private')),true);
 assert.equal(rules.some(row=>row.source==='/browse/am'&&row.has?.some(item=>item.key==='view'&&item.value==='example')),true);
 assert.equal(rules.some(row=>row.source==='/browse/om'&&row.has?.some(item=>item.key==='vehicle')&&row.missing?.some(item=>item.key==='view')),true);
 assert.deepEqual(seoResponseHeaders({NODE_ENV:'development'}),[{source:'/(.*)',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow, nosnippet, noimageindex'}]}]);
});
