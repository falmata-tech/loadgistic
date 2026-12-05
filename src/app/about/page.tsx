import {AppInstallLink,GooglePlayLink} from '@/components/app-install';
import {publicPageMetadata} from '@/lib/seo.js';

import type {Metadata} from 'next';
import {PublicHeader} from '@/components/public-header';
import {AboutAudiences} from '@/components/about-audiences';

export const metadata:Metadata=publicPageMetadata({path:'/about',title:'Freight collaboration for brokers, enterprises and transporters',description:'Build a trusted transport network. See how brokers and enterprises plan with privately shared vehicle capacity and follow agreed shipments on Loadgistic.'});

export default function AboutPage(){return <><PublicHeader/><main className="public-app-page public-information-workspace about-page"><AboutAudiences/><div className="container about-install"><AppInstallLink className="button secondary"/><GooglePlayLink/></div></main></>;}
