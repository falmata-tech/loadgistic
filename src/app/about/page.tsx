import {publicPageMetadata} from '@/lib/seo.js';

import type {Metadata} from 'next';
import {PublicHeader} from '@/components/public-header';
import {AboutAudiences} from '@/components/about-audiences';

export const metadata:Metadata=publicPageMetadata({path:'/about',title:'Freight collaboration for brokers, enterprises and transporters',description:'Discover transporters, manage vehicles and drivers, coordinate dispatch through privately shared vehicle updates, and follow agreed shipments with Loadgistic.'});

export default function AboutPage(){return <><PublicHeader/><main className="public-app-page public-information-workspace about-page"><AboutAudiences/></main></>;}
