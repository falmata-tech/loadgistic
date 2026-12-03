import {PUBLIC_SITE_ORIGIN} from './seo.js';

// A sitemap has a protocol limit of 50,000 entries. Static public pages are
// reserved by the caller; use only the consent-filtered, identity-only RPC.
export async function providerSitemap(readPage,limit=49000){
 const rows=[];
 let after='';
 for(let page=0;page<100;page++){
  const result=await readPage(after);
  if(result.error||!Array.isArray(result.data)||result.data.length>500)throw Error('PUBLIC_SITEMAP_UNAVAILABLE');
  for(const row of result.data){
   if(!row||Object.keys(row).length!==1||typeof row.handle!=='string'||!/^([a-z0-9][a-z0-9_-]{1,63})$/.test(row.handle)||row.handle<=after)
    throw Error('INVALID_PUBLIC_SITEMAP_PAGE');
   after=row.handle;
   rows.push({url:PUBLIC_SITE_ORIGIN+'/@'+row.handle});
   if(rows.length>limit)throw Error('PUBLIC_SITEMAP_LIMIT_REACHED');
  }
  if(result.data.length<500)return rows;
 }
 throw Error('PUBLIC_SITEMAP_LIMIT_REACHED');
}
