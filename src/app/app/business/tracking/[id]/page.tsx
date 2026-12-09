export const metadata={"title":"Business shipment details","description":"Follow this shipment using the tracking access granted to your business.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ArrowLeft,CalendarClock,FileText,ListChecks,MessageSquare} from 'lucide-react';
import {Text} from '@/components/localization';
import {StatusPill} from '@/components/status-pill';
import {PageHeader} from '@/components/page-header';
import {TrackingLocationMap} from '@/components/tracking-location-map';
import {RecordTaskDialog} from '@/components/record-task-dialog';
import {ProviderShipmentRefresh} from '@/components/provider-shipment-refresh';
import {PartialLoadWarning} from '@/components/partial-load-warning';
import {TrackingSharing} from '@/components/tracking-sharing';
import {TrackingShipmentLinks} from '@/components/tracking-session-manager';
import {TrackingActivity} from '@/components/tracking-activity';
import {TrackingProofLink} from '@/components/tracking-proof-link';
import {BusinessTrackingOwnerActions} from '@/components/business-tracking-owner-actions';
import {DemoTrackingLabel} from '@/components/demo-tracking-label';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import {trackingMapData} from '@/components/tracking-map-data';
import {displayStatus} from '@/lib/ui';
import {requireBusinessWorkspace} from '@/lib/identity/require-business';
import {TrackingSharingError} from '@/lib/tracking-sharing/domain';
import {getBusinessTrackingDetail} from '@/lib/tracking-sharing/server';
import {accountOwnerVerification} from '@/lib/tracking-sharing/account-owner';
import {getProviderGuestTracking} from '@/lib/provider-tracking.js';
import {businessTrackingListQuery} from '@/lib/tracking-sessions/network-origin.js';
import {supportForTrackingHref} from '@/lib/support/tracking-context';
import styles from '@/components/tracking-record.module.css';
export const dynamic='force-dynamic';
const text=(value:unknown)=>typeof value==='string'?value:'';
const record=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
export default async function BusinessTrackingDetailPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|undefined>>}){
 const {user,workspace}=await requireBusinessWorkspace('tracking'),{id}=await params;
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))notFound();
 let detail:Awaited<ReturnType<typeof getBusinessTrackingDetail>>;
 try{detail=await getBusinessTrackingDetail(user.id,workspace.id,id);}
 catch(error){if(error instanceof TrackingSharingError&&['NOT_FOUND','TRACKING_ACCESS_DENIED','BUSINESS_FORBIDDEN'].includes(error.code))notFound();throw error;}
 if(!detail)notFound();
 const shipment=record(detail.shipment),map=trackingMapData(shipment),demo=isDemoTrackingShipment(id);
 const owner=detail.isOwner?record(await getProviderGuestTracking(id,accountOwnerVerification(user.email||'',true).digest)):null;
 if(detail.isOwner&&owner?.recipient_role!=='OWNER')notFound();
 const events=Array.isArray(owner?.events)?owner.events.map(record):Array.isArray(shipment.events)?shipment.events.map(record):[];
 const listQuery=new URLSearchParams({...businessTrackingListQuery(await searchParams,workspace.id),collection:'shared'}).toString();
 const listHref='/app/business/tracking'+(listQuery?'?'+listQuery:'');
 const reference=text(shipment.code);
 const unloadingProof=events.slice().reverse().find(event=>event.status==='UNLOADING'&&event.has_proof===true);
 return <div data-provider-shipment={id} className={`page tracking-detail-page ${styles.page} ${styles.sharedOverview}`}>
  <PageHeader icon={CalendarClock} title={reference} subtitle={<>{workspace.name} · {text(shipment.cargo_summary)}</>} action={<Link className="button secondary small" href={listHref}><ArrowLeft aria-hidden="true"/><Text message="Tracking"/></Link>}/>
  {demo?<DemoTrackingLabel/>:null}
  <div className={styles.sharedStatus}><StatusPill status={text(shipment.operational_status)}/><ProviderShipmentRefresh actorId={user.id} shipmentId={id}/></div>
  <div className={`${styles.recordActions} ${styles.ownerActions}`}>
   <RecordTaskDialog title="Shipment details" reference={reference} icon={<FileText size={17} aria-hidden="true"/>}>
    <div className={styles.ownerDetails}>
     <dl className={styles.facts}><div><dt><Text message="Cargo"/></dt><dd>{text(shipment.cargo_summary)}</dd></div><div><dt><Text message="Workspace"/></dt><dd>{workspace.name}</dd></div></dl>
     <PartialLoadWarning value={detail.partialLoadOwners}/>
     <div className={styles.actions}><TrackingActivity shipmentId={id}/><Link className="button secondary small" href={supportForTrackingHref({shipmentId:id})}><MessageSquare size={16} aria-hidden="true"/><Text message="Support"/></Link></div>
     {detail.isOwner?<div className={styles.actions}><TrackingSharing shipmentId={id} endpoint={`/api/business-workspaces/${workspace.id}/tracking/${id}/sharing`}/><TrackingShipmentLinks shipmentId={id} workspaceId={workspace.id}/></div>:null}
    </div>
   </RecordTaskDialog>
   {events.length?<RecordTaskDialog title="Shipment progress" reference={reference} icon={<ListChecks size={17} aria-hidden="true"/>}>
    <ol className={styles.timeline}>{events.map(event=><li key={text(event.id)}><div><strong><Text message={displayStatus(text(event.status))}/></strong>{demo?<DemoTrackingLabel kind="event"/>:null}{text(event.note)?<p>{text(event.note)}</p>:null}{event.has_proof===true&&owner?<TrackingProofLink shipmentId={id} eventId={text(event.id)} endpoint={`/api/business-workspaces/${workspace.id}/tracking/${id}/proof/${text(event.id)}`} captureVerification={event.proof_capture_verification}/>:null}<time dateTime={text(event.created_at)}><DisplayDate value={text(event.created_at)} time/></time></div></li>)}</ol>
   </RecordTaskDialog>:null}
  </div>
  {owner?<div className={styles.sharedOwnerActions}>
   {owner.can_approve===true&&unloadingProof?<TrackingProofLink shipmentId={id} eventId={text(unloadingProof.id)} endpoint={`/api/business-workspaces/${workspace.id}/tracking/${id}/proof/${text(unloadingProof.id)}`} captureVerification={unloadingProof.proof_capture_verification}/>:null}
   <BusinessTrackingOwnerActions key={`${user.id}:${id}`} actorId={user.id} endpoint={`/api/business-workspaces/${workspace.id}/tracking/${id}/actions`} canApprove={owner.can_approve===true} canReview={owner.can_review===true} review={typeof record(owner.review).rating==='number'?{rating:Number(record(owner.review).rating),note:text(record(owner.review).note)}:null} compact/>
  </div>:null}
  <div className={styles.sessionMap}><TrackingLocationMap shipment={map} showProgress={false} compact/></div>
 </div>;
}
