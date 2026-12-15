import {publicPageMetadata} from '@/lib/seo.js';
import {platformAbout} from '@/lib/platform-copy.js';
import {marketingMetadataCopy} from '@/lib/i18n/marketing-metadata';

import type {Metadata} from 'next';
import {PublicHeader} from '@/components/public-header';
import {AboutAudiences} from '@/components/about-audiences';

export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}):Promise<Metadata>{
 const query=await searchParams;
 return publicPageMetadata({path:'/about',...await marketingMetadataCopy(platformAbout.title,platformAbout.searchDescription),query});
}

export default function AboutPage(){return <><PublicHeader/><main className="public-app-page public-information-workspace about-page"><AboutAudiences/></main></>;}
