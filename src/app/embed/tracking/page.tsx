import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {TrackingWidget} from '@/components/tracking-widget';
import {privatePageMetadata} from '@/lib/seo.js';
import {trackingFrameOrigins} from '@/lib/tracking-sessions/embed.js';

export const dynamic='force-dynamic';
export const metadata={
 ...privatePageMetadata('Track a shipment','Open your private shipment updates with the tracking ID and code shared with you.'),
 referrer:'no-referrer',manifest:null,
};

export default async function TrackingWidgetPage(){
 if((await headers()).get('x-loadgistic-frame-layout')!=='tracking'||!trackingFrameOrigins().length)notFound();
 return <TrackingWidget/>;
}
