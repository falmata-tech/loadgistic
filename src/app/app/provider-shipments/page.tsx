export const metadata={"title":"Your shipments","description":"Manage the agreed freight your transport service is moving.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';

import {Localized,Text} from '@/components/localization';
import {DemoTrackingLabel} from '@/components/demo-tracking-label';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, ClipboardList, CirclePlus, MapPin, PackageCheck, Search, X } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getProviderTrackingHistory } from '@/lib/provider-tracking.js';
import {providerShipmentHistoryParams,providerShipmentHistoryQuery} from '@/lib/provider-shipment-history.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import {TrackingRequests} from '@/components/connect-tracking';
import {WorkspaceFilterForm} from '@/components/workspace-filter-form';
import styles from './history.module.css';

export default async function ProviderShipmentsPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser();
  if(!['TRANSPORTER','DRIVER'].includes(user.role))redirect('/app/home');
  const query=await searchParams;
  const history=providerShipmentHistoryQuery(query);
  const workspace=await getProviderTrackingHistory(user,history);
  const trackingAllowed=workspace.access?.can_manage_tracking!==false;
  if(!trackingAllowed)return <div className="page"><PageHeader icon={ClipboardList} title={<Text message="Tracking"/>} subtitle={<Text message="Your fleet owner controls access to assigned Tracking work."/>}/><Flash error={query.error} success={query.success}/><div className="empty-state"><ClipboardList aria-hidden="true"/><strong><Text message="Tracking access is off."/></strong><span><Text message="Ask your fleet owner to enable Tracking updates in Driver access."/></span><Link className="button secondary" href="/app/home"><Text message="Return to capacity"/></Link></div></div>;
  const shipments=workspace.shipments||[];
  const mayCreate=trackingAllowed;
  const historyPath='/app/provider-shipments';
  const currentParams=providerShipmentHistoryParams({page:workspace.page,reference:history.reference});
  const historyPage=(page:number)=>`${historyPath}?${providerShipmentHistoryParams({page,reference:history.reference})}`;
  const results=<>
    <div className="tracking-list provider-shipment-list">{shipments.map((shipment:any)=><Link href={`${historyPath}/${shipment.id}?${currentParams}`} className="tracking-row" key={shipment.id}>
      <div className="tracking-row-icon"><PackageCheck aria-hidden="true"/></div>
      <div><strong>{shipment.code}</strong>{isDemoTrackingShipment(shipment.id)?<DemoTrackingLabel/>:null}<div className="meta">{shipment.cargo_summary}</div></div>
      <div><div className="route"><MapPin aria-hidden="true"/>{shipment.origin}{shipment.destination!==shipment.origin&&<><span>→</span>{shipment.destination}</>}</div><div className={`meta ${styles.updated}`}><CalendarClock size={15} aria-hidden="true"/><span><Text message=" Updated "/><DisplayDate value={shipment.updated_at} time/></span></div></div>
      <div><strong>{shipment.platform_number}</strong><div className="meta">{shipment.driver_name}</div></div>
      <StatusPill status={shipment.operational_status}/><ArrowRight aria-hidden="true"/>
    </Link>)}</div>
    {!shipments.length?(history.reference?<p role="status"><Text message="No shipments match that reference."/></p>:<div className="empty-state"><ClipboardList aria-hidden="true"/><strong><Text message="No Tracking sessions yet."/></strong><span><Text message="Once the work is agreed, start Tracking and invite your shipment partners to follow its progress."/></span></div>):null}
    {workspace.pageCount>1?<Localized as="nav" className="pagination" copy={['aria-label']} aria-label="Tracking">
      {workspace.page>1?<Localized as="link" className="button secondary icon-only" copy={['aria-label']} aria-label="Previous page" href={historyPage(workspace.page-1)}><ChevronLeft aria-hidden="true"/></Localized>:null}
      <span><Text message="Page {page} of {pages}" values={{page:workspace.page,pages:workspace.pageCount}}/></span>
      {workspace.page<workspace.pageCount?<Localized as="link" className="button secondary icon-only" copy={['aria-label']} aria-label="Next page" href={historyPage(workspace.page+1)}><ChevronRight aria-hidden="true"/></Localized>:null}
    </Localized>:null}
  </>;
  return <div className={`page ${styles.history}`}>
    <PageHeader icon={ClipboardList} title={<Text message="Tracking"/>} subtitle={<Text message="Review requests and update shipments from pickup to delivery."/>} action={mayCreate?<Link className="button" href="/app/provider-shipments/new"><CirclePlus aria-hidden="true"/><Text message="Start Tracking"/></Link>:undefined}/>
    <Flash error={query.error} success={query.success}/>
    <div className={styles.body}>
      {mayCreate&&workspace.vehicles?.length&&!history.reference?<TrackingRequests/>:null}
      {shipments.length||history.reference?<WorkspaceFilterForm className={styles.search} action={historyPath} key={history.reference} results={results}>
        <label htmlFor="shipment-reference"><Text message="Search by your shipment reference"/></label>
        <input id="shipment-reference" type="search" name="reference" defaultValue={history.reference} maxLength={40} autoComplete="off"/>
        <button type="submit" className="button secondary"><Search size={17} aria-hidden="true"/><span><Text message="Search"/></span></button>
        {history.reference?<Link className="button secondary" href={historyPath}><X size={17} aria-hidden="true"/><span><Text message="Clear search"/></span></Link>:null}
      </WorkspaceFilterForm>:results}
    </div>
  </div>;
}
