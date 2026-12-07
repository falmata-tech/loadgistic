export const metadata={"title":"Shipment tracking details","description":"Follow this agreed shipment and manage its authorized tracking updates.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import Link from 'next/link';
import {requireUser} from '@/lib/auth';
import styles from '@/components/tracking-record.module.css';
import {trackingSessionId} from '@/lib/tracking-sessions/contracts';
import {trackingSessionService,TrackingSessionError} from '@/lib/tracking-sessions/supabase';
import {TrackingSessionManager} from '@/components/tracking-session-manager';
import {Text,Localized} from '@/components/localization';
import {notFound} from 'next/navigation';
import {ArrowLeft} from 'lucide-react';
export const dynamic='force-dynamic';
export default async function SessionPage({params}:{params:Promise<{sessionId:string}>}){
 const user=await requireUser(undefined,{allowLimited:true}),{sessionId}=await params;
 if(!trackingSessionId.safeParse(sessionId).success)notFound();
 let session:Awaited<ReturnType<ReturnType<typeof trackingSessionService>['detail']>>;
 try{session=await trackingSessionService().detail(user.id,sessionId);}
 catch(error){
  if(error instanceof TrackingSessionError&&['NOT_FOUND','FORBIDDEN','TRACKING_SESSION_NOT_FOUND','TRACKING_SESSION_FORBIDDEN','TRACKING_ACCESS_DENIED'].includes(error.code))notFound();
  throw error;
 }
 const businesses=(user.business_workspaces||[]).filter(workspace=>workspace.permissions.tracking&&workspace.permissions.team).map(({id,name,handle})=>({id,name,handle}));
 return <div className="page tracking-detail-page tracking-owner-workspace"><Localized as="nav" copy={['aria-label']} aria-label="Tracking" className={styles.ownerBreadcrumb}><Link className="button secondary small" href="/app/tracking"><ArrowLeft size={16} aria-hidden="true"/><Text message="Tracking"/></Link></Localized><TrackingSessionManager sessionId={sessionId} workspaceId={session.workspaceId||undefined} businesses={businesses}/></div>;
}
