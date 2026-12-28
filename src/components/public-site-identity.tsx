import {LANGUAGES} from '@/lib/i18n/core.js';
import {PLATFORM_DESCRIPTION,PUBLIC_SITE_ORIGIN} from '@/lib/seo.js';

export function PublicSiteIdentity(){
 const inLanguage=LANGUAGES.map(({code})=>code);
 const identity={'@context':'https://schema.org','@graph':[
  {'@type':'WebSite','@id':PUBLIC_SITE_ORIGIN+'/#website',name:'Loadgistic',url:PUBLIC_SITE_ORIGIN,description:PLATFORM_DESCRIPTION,inLanguage,
   about:{'@id':PUBLIC_SITE_ORIGIN+'/#application'},publisher:{'@id':PUBLIC_SITE_ORIGIN+'/#organization'}},
  {'@type':'SoftwareApplication','@id':PUBLIC_SITE_ORIGIN+'/#application',name:'Loadgistic',
   applicationCategory:'BusinessApplication',operatingSystem:'Web, Android',url:PUBLIC_SITE_ORIGIN,
   description:PLATFORM_DESCRIPTION,inLanguage,
   featureList:['Transporter discovery','Fleet and driver management','Private capacity sharing','Vehicle dispatch','Shipment tracking'],
   publisher:{'@id':PUBLIC_SITE_ORIGIN+'/#organization'}},
  {'@type':'Organization','@id':PUBLIC_SITE_ORIGIN+'/#organization',name:'Loadgistic',url:PUBLIC_SITE_ORIGIN,logo:PUBLIC_SITE_ORIGIN+'/icon-512.png'}
 ]};
 return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(identity).replace(/</g,'\\u003c')}}/>;
}
