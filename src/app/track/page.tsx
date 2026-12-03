import {PublicHeader} from '@/components/public-header';
import {TrackingUnlockForm} from '@/components/tracking-unlock-form';
export const dynamic='force-dynamic';
export const metadata={title:'Track a shipment',description:'Open your private shipment updates with the tracking link and separate code shared with you.',robots:{index:false,follow:false,nosnippet:true,noimageindex:true},referrer:'no-referrer'};
export default function TrackingPage(){return <><PublicHeader/><TrackingUnlockForm/></>;}
