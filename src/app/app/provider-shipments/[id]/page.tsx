import {AssignedRun} from '@/components/delivery-runs';
import {PrivateTrackingStops} from '@/components/private-tracking-stops';
export const metadata={"title":"Shipment details","description":"Review this shipment, update progress and coordinate delivery with its owner.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';

import {displayStatus} from '@/lib/ui';
import {trackingIssueRecovery,trackingNextStatuses} from '@/lib/tracking-progress.js';
import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import {getTrackingRecovery} from '@/lib/lifecycle.js';
import {TrackingRecoveryControls} from '@/components/lifecycle-controls';
import {TrackingProofLink} from '@/components/tracking-proof-link';
import {DemoTrackingLabel} from '@/components/demo-tracking-label';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import { notFound, redirect } from 'next/navigation';
import {ArrowLeft,CalendarClock,FileText,MailCheck,PackageCheck,Route,ShieldAlert,Star,UserRoundCheck} from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getProviderShipment } from '@/lib/provider-tracking.js';
import {providerShipmentHistoryParams} from '@/lib/provider-shipment-history.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import { ProviderTrackingControls } from '@/components/provider-tracking-controls';
import {TrackingLocationMap} from '@/components/tracking-location-map';
import {trackingMapData} from '@/components/tracking-map-data';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {WorkspaceTaskDialog} from '@/components/workspace-task-dialog';
import {customerLinkGuide} from '@/lib/tracking-sessions/customer-links';
import {TrackingPartnerForm} from '@/components/tracking-partner-form';
import {TrackingShipmentLinks} from '@/components/tracking-session-manager';
import {ProviderShipmentRefresh} from '@/components/provider-shipment-refresh';
import {CustomerTrackingAccess} from '@/components/customer-tracking-access';
import {TrackingActivity} from '@/components/tracking-activity';
import {supportForTrackingHref} from '@/lib/support/tracking-context';
import {RecordTaskDialog} from '@/components/record-task-dialog';
import styles from '@/components/provider-shipment-detail.module.css';

export default async function ProviderShipmentPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser(undefined,{allowLimited:true});
  if(!['TRANSPORTER','DRIVER'].includes(user.role))redirect('/app/home');
  const {id}=await params,query=await searchParams;
  const shipment:any=await getProviderShipment(user,id);
  if(!shipment)notFound();
  const demo=isDemoTrackingShipment(shipment.id),closed=['COMPLETED','CANCELLED'].includes(shipment.operational_status);
  const next=trackingNextStatuses(shipment.operational_status);
  const recovery=await getTrackingRecovery(user,shipment.id);
  const mapShipment=trackingMapData(shipment);
  const driver=providerWorkspaceCapabilities(user);
  const direct=driver.ownsProviderAccount&&shipment.can_add_partner&&!closed;
  const fleet=user.provider_operating_model==='FLEET_TRANSPORTER';
  const selfAssigned=driver.drivesTruck&&shipment.assigned_driver_user_id===user.id;
  const assignedToMe=selfAssigned&&driver.currentDrivenVehicleId===shipment.assigned_vehicle_id;
  const canCaptureProof=assignedToMe;
  const recordedStatuses=shipment.events.map((event:{status:string})=>event.status);
  const nextRegular=next.filter((status:string)=>status!=='ISSUE');
  const eligibleRecovery=nextRegular.filter((status:string)=>!(!selfAssigned&&shipment.tracking_mode==='LOCATION_AND_STATUS'&&['TO_PICKUP','IN_TRANSIT'].includes(status))&&(canCaptureProof||!['LOADING','UNLOADING'].includes(status)));
  const issueRecovery=shipment.operational_status==='ISSUE'?trackingIssueRecovery(recordedStatuses,eligibleRecovery):null;
  const nextLabel=shipment.operational_status==='UNLOADING'?<Text message={shipment.can_add_partner?'Ask the team to review':'Waiting for shipment owner approval'}/>:issueRecovery?<Text message={issueRecovery.recommended?displayStatus(issueRecovery.recommended):'Choose where the shipment resumes.'}/>:nextRegular.length?<>{nextRegular.map((status:string,index:number)=><span key={status}>{index?' · ':null}<Text message={displayStatus(status)}/></span>)}</>:<Text message="No further status update is needed."/>;
  const fromHome=query.from==='driver-home'&&assignedToMe;
  const historyHref=fromHome?'/app/home':query.page||query.reference?`/app/provider-shipments?${providerShipmentHistoryParams(query)}`:'/app/provider-shipments';
  return <div data-provider-shipment={shipment.id} className={`page tracking-detail-page ${styles.page}`}>
    <Localized as="nav" copy={['aria-label']} className={styles.breadcrumb} aria-label="Breadcrumb"><Link href={historyHref}><ArrowLeft size={15} aria-hidden="true"/><Text message={fromHome?'Home':'Tracking'}/></Link><span aria-hidden="true">/</span><span><Text message="Overview"/></span></Localized>
    <PageHeader icon={PackageCheck} title={shipment.code} subtitle={shipment.cargo_summary}/>{demo?<DemoTrackingLabel/>:null}<Flash error={query.error} success={query.success}/>
    <div className={styles.layout}>
     <section className={styles.console}>
      <Localized as="section" copy={['aria-label']} className={styles.statusStrip} aria-label="Shipment progress"><div><small><Text message="Current"/></small><StatusPill status={shipment.operational_status}/>{issueRecovery?.last?<small><Text message="Last confirmed"/> · <Text message={displayStatus(issueRecovery.last)}/></small>:null}</div><div><small><Text message="Next"/></small><strong>{nextLabel}</strong></div></Localized>
      <div className={styles.vehicle}><div><strong>{shipment.platform_number}</strong><span>{shipment.driver_name}</span></div><ProviderShipmentRefresh actorId={user.id} shipmentId={shipment.id} compact/></div>
      {!closed?<RecordTaskDialog key={`progress:${shipment.id}`} title="Tracking update" reference={shipment.code} icon={<Route aria-hidden="true"/>} triggerClassName="button"><ProviderTrackingControls key={shipment.id} trackingId={shipment.id} trackingMode={shipment.tracking_mode} trackingSource={shipment.tracking_location_source??(shipment.latest_location?.location_source==='TELEMATICS'?'GPS':null)} operationalStatus={shipment.operational_status} nextStatuses={next} recordedStatuses={recordedStatuses} allowDeviceLocation={selfAssigned} canCaptureProof={canCaptureProof} defaultPrecisionKm={Number(shipment.latest_location?.location_precision_km)||undefined} focused task trackingReference={shipment.code}/></RecordTaskDialog>:null}
      {shipment.operational_status==='UNLOADING'&&(selfAssigned||shipment.appeals?.length)?<RecordTaskDialog key={`appeal:${shipment.id}`} title="Ask the team to review" reference={shipment.code} icon={<ShieldAlert aria-hidden="true"/>}><p className="meta"><Text message={shipment.can_add_partner?customerLinkGuide.unloading:'The shipment owner can approve unloading in Tracking. Ask Support to review a delay or dispute.'}/></p>{selfAssigned?<form action={`/api/provider-shipments/${id}/appeal`} method="post" className="stack"><label><Text message="Explain the approval problem"/><textarea name="reason" minLength={5} maxLength={1000} required/></label><button className="button secondary"><Text message="Ask the team to review"/></button></form>:null}{shipment.appeals?.map((appeal:any)=><article className={styles.note} key={appeal.id}><p>{appeal.reason}</p><strong><Text message={appeal.status}/></strong>{appeal.resolution_note?<p>{appeal.resolution_note}</p>:null}</article>)}</RecordTaskDialog>:null}
      {!closed&&!direct&&<AssignedRun key={id} shipmentId={id} fromHome={fromHome}/>}
      <div className={styles.tasks}>
       {direct&&(fleet?<TrackingShipmentLinks shipmentId={id} directCustomer/>:
        <RecordTaskDialog title="Customer links" reference={shipment.code} icon={<MailCheck aria-hidden="true"/>}>
         <p><Text message={customerLinkGuide.individual}/></p>
         <p className="meta"><Text message={customerLinkGuide.requirements}/></p>
         <TrackingPartnerForm shipmentId={id}/>
        </RecordTaskDialog>)}
       <RecordTaskDialog key={`details:${shipment.id}`} title="Shipment details" reference={shipment.code} icon={<FileText aria-hidden="true"/>}>
        <section className={styles.details}><h3><Text message="Cargo"/></h3><p>{shipment.cargo_summary}</p><dl className={styles.facts}><div><dt><Text message="Vehicle"/></dt><dd>{shipment.platform_number}</dd></div><div><dt><Text message="Driver"/></dt><dd>{shipment.driver_name}</dd></div><div><dt><Text message="Pickup"/></dt><dd>{shipment.expected_pickup_date?<DisplayDate value={shipment.expected_pickup_date}/>:<Text message="Not set"/>}</dd></div><div><dt><Text message="Delivery"/></dt><dd>{shipment.expected_delivery_date?<DisplayDate value={shipment.expected_delivery_date}/>:<Text message="Not set"/>}</dd></div></dl></section>
        {!closed?<PrivateTrackingStops shipmentId={shipment.id} placeRefs={mapShipment.route.map((stop:{placeRef:string})=>stop.placeRef)}/>:null}
        {shipment.can_add_partner?<TrackingPartnerForm shipmentId={id}/>:<TrackingPartyCard shipment={shipment}/>}
        {!closed&&shipment.email_deliveries?.length?<TrackingEmailCard deliveries={shipment.email_deliveries}/>:null}
        <div className={styles.detailActions}><TrackingShipmentLinks shipmentId={id} providerOnly/><TrackingActivity shipmentId={id}/>{driver.canManageFleet&&!closed&&!direct?<CustomerTrackingAccess key={id} shipmentId={id}/>:null}<Link className="button secondary small" href={supportForTrackingHref({shipmentId:shipment.id})}><Text message="Ask Support about this shipment"/></Link></div>
        <TrackingRecoveryControls context={recovery}/>
       </RecordTaskDialog>
       <RecordTaskDialog key={`history:${shipment.id}`} title="Shipment progress" reference={shipment.code} icon={<CalendarClock aria-hidden="true"/>}>
        {mapShipment.route.length>2?<p className="meta"><Text message="Loading and unloading proof apply to the whole shipment."/></p>:null}<ol className={styles.timeline}>{shipment.events.map((event:any)=><li key={event.id}><div><strong><Text message={displayStatus(event.status)}/></strong>{demo?<DemoTrackingLabel kind="event"/>:null}<p>{event.note||<Text message="Status updated"/>}</p>{event.has_proof?<TrackingProofLink shipmentId={shipment.id} eventId={event.id} captureVerification={event.proof_capture_verification}/>:null}<time dateTime={event.created_at}><DisplayDate value={event.created_at} time/></time></div></li>)}</ol>
       </RecordTaskDialog>
       {closed&&(shipment.email_deliveries?.length||shipment.review)?<RecordTaskDialog key={`completion:${shipment.id}`} title="Completion record" reference={shipment.code} icon={<MailCheck aria-hidden="true"/>}>
        {shipment.email_deliveries?.length?<TrackingEmailCard deliveries={shipment.email_deliveries}/>:null}
        {shipment.review?<section className={styles.details}><h3><Star aria-hidden="true"/><Text message="Shipment owner review"/></h3><strong>{'★'.repeat(shipment.review.rating)}{'☆'.repeat(5-shipment.review.rating)}</strong><p>{shipment.review.note||<Text message="No written comment."/>}</p><span className="status blue"><Text message="Published"/></span>{shipment.review.dispute_status==='PENDING'?<p className="permission-note warning"><Text message="Dispute pending. The rating stays visible and counted during review."/></p>:shipment.review.rating<=3?<WorkspaceTaskDialog title="Dispute this review" triggerLabel="Dispute this review" icon={<ShieldAlert aria-hidden="true"/>}><form action={`/api/provider-reviews/${shipment.review.id}/dispute`} method="post" className="stack"><input type="hidden" name="shipmentId" value={shipment.id}/><div className="form-group"><label htmlFor="review-dispute"><Text message="Reason"/></label><textarea id="review-dispute" name="reason" minLength={5} maxLength={1000} required/></div><button className="button"><Text message="Submit dispute"/></button></form></WorkspaceTaskDialog>:null}</section>:null}
       </RecordTaskDialog>:null}
      </div>
     </section>
     <div className={styles.map}><TrackingLocationMap shipment={mapShipment} showProgress={false} compact/></div>
    </div>
  </div>;
}

function TrackingPartyCard({shipment}:{shipment:any}){
  const recipients=Array.isArray(shipment.tracking_recipients)?shipment.tracking_recipients:[];
  const owner=recipients.find((recipient:{recipient_role:string})=>recipient.recipient_role==='OWNER');
  return <section className={`card ${styles.party}`}><h3><UserRoundCheck aria-hidden="true"/><Text message="Shipment owner"/></h3>
    {owner?<p><strong>{owner.recipient_email}</strong></p>:null}
    <p className="meta"><Text message="The shipment owner manages who can follow this shipment."/></p>
  </section>;
}

function TrackingEmailCard({deliveries}:{deliveries:any[]}){
 return <section className={styles.details}><h3><Text message="Email updates"/></h3>{deliveries.map((delivery:any,index:number)=><p key={`${delivery.delivery_kind}-${delivery.party_role}-${index}`}><strong>{delivery.delivery_kind==='TRACKING_ACCESS'?<Text message="Tracking access"/>:<Text message="Completion record"/>}:</strong> <Text message={delivery.status==='SENT'?'Sent':delivery.status==='FAILED'?'Delivery failed':'Pending'}/>{delivery.attempts?<> · <Text message="Attempts: {count}" values={{count:delivery.attempts}}/></>:null}</p>)}</section>;
}
