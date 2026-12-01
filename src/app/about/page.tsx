import {AppInstallLink} from '@/components/app-install';
import {publicPageMetadata} from '@/lib/seo.js';

import type {Metadata} from 'next';
import {PublicHeader} from '@/components/public-header';
import {AboutAudiences} from '@/components/about-audiences';

export const metadata:Metadata=publicPageMetadata({path:'/about',title:'How Loadgistic works for brokers, shippers and transporters',description:'See how transporters share available space and routes, and how brokers and shippers plan freight and track agreed shipments on Loadgistic.'});

export default function AboutPage(){return <><PublicHeader/><main className="public-app-page public-information-workspace"><AboutAudiences/><div className="container about-install"><AppInstallLink className="button secondary"/></div></main></>;}
