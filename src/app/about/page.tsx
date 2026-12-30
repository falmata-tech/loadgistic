import {publicPageMetadata} from '@/lib/seo.js';
import {platformAbout} from '@/lib/platform-copy.js';
import {marketingMetadataCopy} from '@/lib/i18n/marketing-metadata';

import type {Metadata} from 'next';
import {getCurrentUser} from '@/lib/auth';
import {PublicHeader} from '@/components/public-header';
import {AboutAudiences} from '@/components/about-audiences';

export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}):Promise<Metadata>{
 const query=await searchParams;
 const copy=await marketingMetadataCopy(platformAbout.title,platformAbout.searchDescription);
 return publicPageMetadata({path:'/about',...copy,title:{absolute:copy.title},query});
}

export default async function AboutPage(){
 const user=await getCurrentUser({allowLimited:true});
 return <>
   <PublicHeader signUpHref="/signup" user={user}/>
   <main className="public-app-page public-information-workspace about-page">
     <AboutAudiences signedIn={Boolean(user)}/>
   </main>
 </>;
}
