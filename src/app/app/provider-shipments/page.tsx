export const metadata={"title":"Your shipments","description":"Manage the agreed freight your transport service is moving.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';

import {Localized,Text} from '@/components/localization';
import {DemoTrackingLabel} from '@/components/demo-tracking-label';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, ClipboardList, CirclePlus, MapPin, PackageCheck } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getProviderTrackingHistory } from '@/lib/provider-tracking.js';
import {providerShipmentHistoryParams,providerShipmentHistoryQuery} from '@/lib/provider-shipment-history.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import {TrackingRequests} from '@/components/connect-tracking';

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
  return <div className="page"><PageHeader icon={ClipboardList} title={<Text message="Tracking"/>} subtitle={<Text message="Keep brokers and customers informed with private shipment updates."/>} action={mayCreate?<Link className="button" href="/app/provider-shipments/new"><CirclePlus aria-hidden="true"/><Text message="Start Tracking"/></Link>:undefined}/><Flash error={query.error} success={query.success}/>
    {mayCreate&&workspace.vehicles?.length&&!history.reference?<TrackingRequests/>:null}
    <form className="card stack" action={historyPath} key={history.reference}>
      <label htmlFor="shipment-reference"><Text message="Search by your shipment reference"/></label>
      <input id="shipment-reference" type="search" name="reference" defaultValue={history.reference} maxLength={40} autoComplete="off"/>
      <div style={{display:'flex',flexWrap:'wrap',gap:8}}><button className="button secondary"><Text message="Search"/></button>{history.reference?<Link className="button secondary" href={historyPath}><Text message="Clear search"/></Link>:null}</div>
    </form>
    <div className="tracking-list provider-shipment-list">{shipments.map((shipment:any)=><Link href={`${historyPath}/${shipment.id}?${currentParams}`} className="tracking-row" key={shipment.id}>
      <div className="tracking-row-icon"><PackageCheck aria-hidden="true"/></div>
      <div><strong>{shipment.code}</strong>{isDemoTrackingShipment(shipment.id)?<DemoTrackingLabel/>:null}<div className="meta">{shipment.cargo_summary}</div></div>
      <div><div className="route"><MapPin aria-hidden="true"/>{shipment.origin}<span>→</span>{shipment.destination}</div><div className="meta"><CalendarClock aria-hidden="true"/><Text message=" Updated "/><DisplayDate value={shipment.updated_at} time/></div></div>
      <div><strong>{shipment.platform_number}</strong><div className="meta">{shipment.driver_name}</div></div>
      <StatusPill status={shipment.operational_status}/><ArrowRight aria-hidden="true"/>
    </Link>)}</div>
    {!shipments.length?(history.reference?<p role="status"><Text message="No shipments match that reference."/></p>:<div className="empty-state"><ClipboardList aria-hidden="true"/><strong><Text message="No Tracking sessions yet."/></strong><span><Text message="Once the work is agreed, start Tracking and invite your shipment partners to follow its progress."/></span>{mayCreate?<Link className="button" href="/app/provider-shipments/new"><CirclePlus aria-hidden="true"/><Text message="Start Tracking"/></Link>:null}</div>):null}
    {workspace.pageCount>1?<Localized as="nav" className="pagination" copy={['aria-label']} aria-label="Tracking">
      {workspace.page>1?<Localized as="link" className="button secondary icon-only" copy={['aria-label']} aria-label="Previous page" href={historyPage(workspace.page-1)}><ChevronLeft aria-hidden="true"/></Localized>:null}
      <span><Text message="Page {page} of {pages}" values={{page:workspace.page,pages:workspace.pageCount}}/></span>
      {workspace.page<workspace.pageCount?<Localized as="link" className="button secondary icon-only" copy={['aria-label']} aria-label="Next page" href={historyPage(workspace.page+1)}><ChevronRight aria-hidden="true"/></Localized>:null}
    </Localized>:null}
  </div>;
}
