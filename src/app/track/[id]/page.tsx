import {cookies} from 'next/headers';
import {notFound} from 'next/navigation';
import {PublicHeader} from '@/components/public-header';
import {TrackingUnlockForm} from '@/components/tracking-unlock-form';
import {trackingLinkToken} from '@/lib/tracking-sessions/contracts';
import {parseTrackingLinkGrant,trackingBrowserGrantId,TRACKING_LINK_GRANT_COOKIE} from '@/lib/tracking-sessions/grant.js';
import {trackingSessionCredentialDigests} from '@/lib/security.js';
export const dynamic='force-dynamic';
export const metadata={title:'Track a shipment',description:'Open your private shipment updates with the tracking link and separate code shared with you.',robots:{index:false,follow:false,nosnippet:true,noimageindex:true},referrer:'no-referrer',openGraph:null,twitter:null,alternates:{canonical:null}};
export default async function TrackPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!trackingLinkToken.safeParse(id).success)notFound();
 const store=await cookies(),cookieGrant=store.get(TRACKING_LINK_GRANT_COOKIE)?.value,grant=parseTrackingLinkGrant(cookieGrant);
 const bound=grant&&grant.linkDigest===trackingSessionCredentialDigests(id,'00000000').linkDigest?grant:null;
 return <><PublicHeader/><TrackingUnlockForm key={id} linkToken={id} resumeSessionId={bound?.sessionId} resumeExpiresAt={bound?new Date(bound.expiresAt).toISOString():undefined} resumeBrowserGrant={bound?trackingBrowserGrantId(cookieGrant)??undefined:undefined}/></>;
}
