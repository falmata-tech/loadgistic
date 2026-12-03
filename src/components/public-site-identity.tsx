import {PLATFORM_DESCRIPTION,PUBLIC_SITE_ORIGIN} from '@/lib/seo.js';

export function PublicSiteIdentity(){
 const identity={'@context':'https://schema.org','@graph':[
  {'@type':'WebSite','@id':PUBLIC_SITE_ORIGIN+'/#website',name:'Loadgistic',url:PUBLIC_SITE_ORIGIN,description:PLATFORM_DESCRIPTION,publisher:{'@id':PUBLIC_SITE_ORIGIN+'/#organization'}},
  {'@type':'Organization','@id':PUBLIC_SITE_ORIGIN+'/#organization',name:'Loadgistic',url:PUBLIC_SITE_ORIGIN,logo:PUBLIC_SITE_ORIGIN+'/icon-512.png'}
 ]};
 return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(identity).replace(/</g,'\\u003c')}}/>;
}
