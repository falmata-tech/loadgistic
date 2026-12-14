import {publicPageMetadata} from '@/lib/seo.js';
import {platformAbout} from '@/lib/platform-copy.js';

import type {Metadata} from 'next';
import {PublicHeader} from '@/components/public-header';
import {AboutAudiences} from '@/components/about-audiences';

export const metadata:Metadata=publicPageMetadata({path:'/about',title:platformAbout.title,description:platformAbout.body});

export default function AboutPage(){return <><PublicHeader/><main className="public-app-page public-information-workspace about-page"><AboutAudiences/></main></>;}
