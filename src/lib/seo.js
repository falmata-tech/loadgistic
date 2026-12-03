// Search presentation only. Authentication and current record grants remain the
// authority for every private response. Never derive the public origin from Host.
export const PUBLIC_SITE_ORIGIN='https://loadgistic.com';
export const PUBLIC_SITEMAP_PATHS=Object.freeze(['/','/about','/featured','/install','/privacy','/terms']);
export const PLATFORM_DESCRIPTION='Find transporters, build your private capacity network, and follow agreed shipments. Freight collaboration for brokers, enterprises and transport providers.';
export const SOCIAL_IMAGE=Object.freeze({url:'/social-preview.png',width:1200,height:630,alt:'Loadgistic — Keep freight moving. Keep partners in sync.'});
const privatePaths=['app','admin','support','track','shared-capacity','login','apply','signup','username','join-fleet','workspaces','delete-account','help','brokerage','api'];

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
 const index=isPublicSearchEnvironment(environment)&&!privateView&&!filtered;
 return {index,follow:!privateView&&isPublicSearchEnvironment(environment),...(privateView||!isPublicSearchEnvironment(environment)?{nosnippet:true,noimageindex:true}:{})};
}
/** @returns {import('next').Metadata} */
export function privatePageMetadata(title,description='Your secure Loadgistic workspace for transport collaboration.'){
 return {title,description,robots:{index:false,follow:false,nosnippet:true,noimageindex:true},alternates:{canonical:null},openGraph:null,twitter:null};
}
/** @returns {import('next').Metadata} */
export function publicPageMetadata({path,title,description,query={},privateView=false,excluded=false,environment=process.env}){
 const knownPath=PUBLIC_SITEMAP_PATHS.includes(path);
 const providerPath=/^\/@[a-z0-9][a-z0-9_-]{1,63}$/.test(path);
 if(!knownPath&&!providerPath)throw new Error('INVALID_PUBLIC_CANONICAL');
 const filtered=Object.keys(query).some(key=>query[key]!==undefined&&query[key]!==null&&query[key]!=='');
 const canonical=privateView?null:PUBLIC_SITE_ORIGIN+path;
 const pageTitle=typeof title==='string'?title:title.absolute;
 return {title,description,alternates:{canonical},robots:searchRobots({privateView,filtered:filtered||excluded,environment}),
  ...(canonical?{openGraph:{type:'website',siteName:'Loadgistic',title:pageTitle,description,url:canonical,images:[SOCIAL_IMAGE]},
   twitter:{card:'summary_large_image',title:pageTitle,description,images:[SOCIAL_IMAGE]}}:{})};
}
export function publicSitemap(environment=process.env){
 return isPublicSearchEnvironment(environment)?PUBLIC_SITEMAP_PATHS.map(path=>({url:PUBLIC_SITE_ORIGIN+path})):[];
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
 return [...privatePaths.map(path=>({source:`/${path}/:path*`,headers})),
  {source:'/',has:[{type:'query',key:'view',value:'private'}],headers},
  ...['/@:handle','/providers/:handle','/companies/:handle'].flatMap(source=>
   ['vehicle','truck'].map(key=>({source,has:[{type:'query',key}],headers})))];
}
