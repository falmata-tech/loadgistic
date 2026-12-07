export const metadata={"title":"Business shipment tracking","description":"Keep your team informed about the shipments your business is coordinating.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {businessTrackingListQuery,networkTrackingOrigin,resolveNetworkTracking} from '@/lib/tracking-sessions/network-origin.js';
import {listBusinessCapacity} from '@/lib/business-capacity/supabase';
import {accountDirectoryPort} from '@/lib/account-directory';
import {managePartnersHref} from '@/lib/partner-workspace.js';
import {DisplayDate} from '@/components/display-date';
import Link from 'next/link';
import {ArrowLeft,ArrowRight,ClipboardCheck,Package,Route} from 'lucide-react';
import {PageHeader} from '@/components/page-header';
import {StatusPill} from '@/components/status-pill';
import {Pagination} from '@/components/pagination';
import {Text} from '@/components/localization';
import {DemoTrackingLabel} from '@/components/demo-tracking-label';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import {requireBusinessWorkspace} from '@/lib/identity/require-business';
import {listBusinessTracking} from '@/lib/tracking-sharing/server';
import {BusinessTrackingSessions} from '@/components/tracking-session-manager';
import styles from '@/components/business-workspace.module.css';
export const dynamic='force-dynamic';
export default async function BusinessTrackingPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const {user,workspace}=await requireBusinessWorkspace('tracking'),query=await searchParams;
 const origin=networkTrackingOrigin(query);
 let suggestion=null;
 if(origin){
  if(origin.kind!=='invalid'&&origin.workspace===workspace.id){
   const payload=(origin.kind==='vehicle'||origin.kind==='route')&&workspace.permissions.capacity
    ?await listBusinessCapacity(user.id,workspace.id,origin.vehicle?{vehicle:origin.vehicle}:{truck:origin.report!})
    :origin.kind==='partner'
     ?{items:await accountDirectoryPort(undefined,{scope:{id:workspace.id,membershipRevision:workspace.membershipRevision}}).acceptedConnections(user.id)}:null;
   suggestion=resolveNetworkTracking(origin,workspace,payload);
  }
  if(!suggestion)return <div className="page stack"><PageHeader icon={ClipboardCheck} title={<Text message="Tracking"/>}/><p><Text message="This selection is no longer available in this workspace."/></p><Link className="button secondary" href={origin.kind==='partner'?managePartnersHref('connections','',workspace.id):'/?view=private'}><Text message={origin.kind==='partner'?'Manage partners':'Dispatch Vehicles'}/></Link></div>;
 }
 const listQuery=businessTrackingListQuery(query,workspace.id);
 const result=await listBusinessTracking(user.id,workspace.id,Number(listQuery.page)||1);
 const detailQuery=new URLSearchParams(businessTrackingListQuery({...listQuery,page:String(result.page)},workspace.id)).toString();
 const personalTracking=<Link className="text-link" href="/app/tracking?view=personal"><Text message="Shipments shared with my account"/></Link>;

 const sharedShipments=<>{result.shipments.length?<section className={styles.accountCard}><div className="list">{result.shipments.map(shipment=><Link href={`/app/business/tracking/${encodeURIComponent(shipment.id)}${detailQuery?'?'+detailQuery:''}`} className="list-row" key={shipment.id}><div><strong>{shipment.code}</strong>{isDemoTrackingShipment(shipment.id)?<DemoTrackingLabel/>:null}<p>{shipment.cargo}</p><div className={styles.scope}><Route aria-hidden="true"/><span>{shipment.origin} → {shipment.destination}</span></div><small className="meta"><Text message="Updated"/> <DisplayDate value={shipment.updatedAt} time/></small></div><StatusPill status={shipment.status}/><ArrowRight aria-hidden="true"/></Link>)}</div></section>:<section className={styles.empty}><Package aria-hidden="true"/><h2><Text message="No shipments shared yet"/></h2><p><Text message="When a shipment owner shares tracking with your workspace, it will appear here."/></p></section>}
  {result.pageCount>1?<Pagination path="/app/business/tracking" query={{...listQuery,collection:'shared'}} page={result.page} pageCount={result.pageCount} total={result.total}/>:null}
 </>;
 const listActions=<>{personalTracking}{suggestion&&!suggestion.trip?<section className={styles.accountCard}><strong>{suggestion.label}</strong></section>:null}</>;
 const originBack=origin?.kind==='partner'?managePartnersHref('connections','',workspace.id):
  origin?.kind==='vehicle'||origin?.kind==='route'?'/?'+new URLSearchParams({view:'private',workspace:workspace.id,...origin.vehicle?{vehicle:origin.vehicle}:{truck:origin.report||''}}):'';
 const back=originBack?<Link className="button secondary small" href={originBack}><ArrowLeft size={16} aria-hidden="true"/><Text message={origin?.kind==='partner'?'Manage partners':'Dispatch Vehicles'}/></Link>:undefined;
 return <div className="page tracking-detail-page tracking-owner-workspace"><PageHeader icon={ClipboardCheck} title={<Text message="Tracking"/>} subtitle={workspace.name} action={back}/>
  <BusinessTrackingSessions initialVehicleSearch={suggestion?.query} initialTrip={suggestion?.trip} workspaceId={workspace.id}
   canCreate={workspace.permissions.tracking&&workspace.permissions.team} sharedShipments={sharedShipments} listActions={listActions} initialShared={query.collection==='shared'}/>
 </div>;
}
