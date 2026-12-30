// Search presentation only. Authentication and current record grants remain the
// authority for every private response. Never derive the public origin from Host.
import {LANGUAGES,supportedLocale} from './i18n/core.js';
import {marketingLanguagePath,TRANSLATED_MARKETING_PATHS} from './i18n/marketing-routing.js';
import {isMarketingAttribution} from './marketing-attribution.js';
import {CAPACITY_FILTER_CHOICES} from './capacity-filter-values.js';

export const PUBLIC_SITE_ORIGIN='https://loadgistic.com';
export const PUBLIC_SITEMAP_PATHS=Object.freeze(['/','/for-transporters','/for-transporters/logistics-providers','/about','/install','/privacy','/terms']);
export const PLATFORM_DESCRIPTION='Logistics teams and transporters use Loadgistic to manage fleets, share vehicle capacity privately, dispatch freight and track shipments.';
export const SOCIAL_IMAGE=Object.freeze({url:'/social-preview.png',width:1200,height:630,alt:'Loadgistic. Fleet management, private capacity sharing and freight dispatch.'});
const privatePaths=['app','admin','support','track','shared-capacity','capacity','login','apply','signup','username','join-fleet','partner-invite','workspaces','delete-account','legal','help','brokerage','api'];
const legacyDispatchKeys=['vehicle','truck','provider',...Object.keys(CAPACITY_FILTER_CHOICES).filter(key=>key!=='loadType')];
const SOCIAL_LOCALE=Object.freeze({en:'en_US',am:'am_ET',om:'om_ET',so:'so_SO'});
const first=value=>Array.isArray(value)?value[0]:value;

export function legacyDispatchQuery(query){
 return !first(query.view)&&legacyDispatchKeys.some(key=>Boolean(first(query[key])));
}
export function isDispatchQuery(query){
 return ['private','example'].includes(first(query.view))||legacyDispatchQuery(query);
}

// Only the unfiltered page or one of its two directory aliases represents
// the public site. Search terms, selected records and tabs are never previews.
export function isPublicLanding(path,query={}){
 return PUBLIC_SITEMAP_PATHS.includes(path)&&Object.entries(query).every(([key,value])=>
  isMarketingAttribution(key)||value===undefined||value===null||value===''||
  (path==='/'&&key==='view'&&(value==='directory'||value==='open')));
}

export function isPublicSearchEnvironment(environment=process.env){
 if(environment.NODE_ENV!=='production'||environment.VERCEL_ENV&&environment.VERCEL_ENV!=='production'
  ||environment.CONTEXT&&environment.CONTEXT!=='production')return false;
 try{
  const configured=new URL(String(environment.APP_URL||''));
  return configured.origin===PUBLIC_SITE_ORIGIN&&!configured.username&&!configured.password
   &&configured.pathname==='/'&&!configured.search&&!configured.hash;
 }catch{return false;}
}
export function searchRobots({privateView=false,filtered=false,environment=process.env}={}){
 const follow=!privateView&&isPublicSearchEnvironment(environment);
 return {index:follow&&!filtered,follow,...(!follow?{nosnippet:true,noimageindex:true}:{})};
}
/** @returns {import('next').Metadata} */
export function privatePageMetadata(title,description='Your secure Loadgistic workspace for transport collaboration.'){
 return {title,description,robots:{index:false,follow:false,nosnippet:true,noimageindex:true},alternates:{canonical:null},openGraph:null,twitter:null};
}
/** @returns {import('next').Metadata} */
export function publicPageMetadata({path,title,description,query={},privateView=false,excluded=false,locale='en',environment=process.env}){
 const knownPath=PUBLIC_SITEMAP_PATHS.includes(path);
 const providerPath=/^\/@[a-z0-9][a-z0-9_-]{1,63}$/.test(path)
  || /^\/for-transporters\/logistics-providers\/[a-z0-9][a-z0-9_-]{2,59}$/.test(path);
 // Profiles belong to the directory, never to a crawler or social unfurl.
 if(providerPath)return privatePageMetadata('Directory profile');
 if(!knownPath)throw new Error('INVALID_PUBLIC_CANONICAL');
 const filtered=!isPublicLanding(path,query);
 const workspace=privateView||excluded||(path==='/'&&isDispatchQuery(query))||
  ((path==='/'||path==='/for-transporters')&&first(query.view)==='partners');
 const language=TRANSLATED_MARKETING_PATHS.includes(path)?supportedLocale(locale):'en';
 const canonical=workspace?null:PUBLIC_SITE_ORIGIN+marketingLanguagePath(path,language);
 const languages=canonical&&!filtered&&TRANSLATED_MARKETING_PATHS.includes(path)?Object.fromEntries([
  ...LANGUAGES.map(({code})=>[code,PUBLIC_SITE_ORIGIN+marketingLanguagePath(path,code)]),['x-default',PUBLIC_SITE_ORIGIN+path]
 ]):undefined;
 // Match the root title template in social cards. A pre-branded title
 // (such as Install Loadgistic) must not receive a second suffix.
 const branded=typeof title==='string'&&title.includes('Loadgistic');
 const pageTitle=typeof title==='string'?(branded?title:title+' | Loadgistic'):title.absolute;
 return {title:branded?{absolute:title}:title,description,alternates:{canonical,...(languages?{languages}:{})},robots:searchRobots({privateView:workspace,filtered,environment}),
  ...(canonical&&!filtered?{openGraph:{type:'website',siteName:'Loadgistic',locale:SOCIAL_LOCALE[language],
   ...(languages?{alternateLocale:LANGUAGES.filter(({code})=>code!==language).map(({code})=>SOCIAL_LOCALE[code])}:{}),title:pageTitle,description,url:canonical,images:[SOCIAL_IMAGE]},
   twitter:{card:'summary_large_image',title:pageTitle,description,images:[SOCIAL_IMAGE]}}:{openGraph:null,twitter:null})};
}
export function publicSitemap(environment=process.env){
 if(!isPublicSearchEnvironment(environment))return [];
 const translatedPaths=TRANSLATED_MARKETING_PATHS.flatMap(path=>LANGUAGES.filter(({code})=>code!=='en').map(({code})=>marketingLanguagePath(path,code)));
 return [...PUBLIC_SITEMAP_PATHS,...translatedPaths].map(path=>({url:PUBLIC_SITE_ORIGIN+path}));
}
export function publicRobots(environment=process.env){
 if(!isPublicSearchEnvironment(environment))return {rules:{userAgent:'*',disallow:'/'}};
 // Private HTML remains crawlable enough for noindex to be observed; its data
 // stays behind authentication. API crawling is unnecessary work, not privacy.
 return {rules:{userAgent:'*',allow:'/',disallow:'/api/'},sitemap:PUBLIC_SITE_ORIGIN+'/sitemap.xml'};
}
export function seoResponseHeaders(environment=process.env){
 const headers=[{key:'X-Robots-Tag',value:'noindex, nofollow, nosnippet, noimageindex'}];
 if(!isPublicSearchEnvironment(environment))return [{source:'/(.*)',headers}];
 const translated=path=>LANGUAGES.map(({code})=>marketingLanguagePath(path,code));
 return [...privatePaths.map(path=>({source:`/${path}/:path*`,headers})),
  ...translated('/for-transporters').map(source=>({source,has:[{type:'query',key:'view',value:'partners'}],headers})),
  ...translated('/').flatMap(source=>[
   ...['private','example','partners'].map(value=>({source,has:[{type:'query',key:'view',value}],headers})),
   ...legacyDispatchKeys.map(key=>({source,has:[{type:'query',key}],missing:[{type:'query',key:'view'}],headers}))
  ]),
  ...['/@:handle','/providers/:handle','/companies/:handle','/for-transporters/logistics-providers/:handle']
    .map(source=>({source,headers}))];
}
