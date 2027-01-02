import {LANGUAGES} from './core.js';

export const MARKETING_LOCALE_HEADER='x-loadgistic-marketing-locale';
export const TRANSLATED_MARKETING_PATHS=Object.freeze(['/','/for-transporters','/for-transporters/logistics-providers','/about','/install']);
const translatedLocales=LANGUAGES.map(({code})=>code).filter(code=>code!=='en');

export function marketingLocalePage(pathname){
 const match=/^\/browse\/([a-z]+)(\/.*)?$/.exec(pathname);
 const locale=translatedLocales.find(code=>code===match?.[1]);
 const path=match?.[2]||'/';
 return locale&&TRANSLATED_MARKETING_PATHS.includes(path)?{locale,path}:null;
}

// Background requests can finish after a visitor chooses a different language.
// Render in the URL's language without changing that preference.
export function shouldPersistMarketingLocale({method,headers}){
 if(method!=='GET'||headers.has('rsc')||headers.has('next-router-prefetch')||headers.has('next-router-segment-prefetch'))return false;
 const destination=headers.get('sec-fetch-dest');
 // Next can consume the router headers before middleware. Browsers which
 // omit Fetch Metadata still advertise HTML when navigating to a page.
 if(destination===null){
  const acceptsDocument=(headers.get('accept')||'').split(',').some(item=>
   ['text/html','application/xhtml+xml'].includes(item.split(';')[0].trim().toLowerCase()));
  if(!acceptsDocument)return false;
 }else if(destination!=='document')return false;
 return !['purpose','sec-purpose'].some(key=>/\bprefetch\b/i.test(headers.get(key)||''));
}

export function marketingLanguagePath(path,locale){
 if(!TRANSLATED_MARKETING_PATHS.includes(path)||!translatedLocales.some(code=>code===locale))return path;
 return `/browse/${locale}${path==='/'?'':path}`;
}

export function marketingLocaleRewrites(){
 return translatedLocales.flatMap(locale=>TRANSLATED_MARKETING_PATHS.map(path=>({source:marketingLanguagePath(path,locale),destination:path})));
}
