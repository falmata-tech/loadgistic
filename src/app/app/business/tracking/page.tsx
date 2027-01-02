import {dispatchAuthority} from '@/lib/tracking-sessions/dispatch-access';
export const metadata={"title":"Business shipment tracking","description":"Keep your team informed about the shipments your business is coordinating.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import React from 'react';
import {SurfaceSkeleton} from '@/components/loading-state';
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
 let origin=networkTrackingOrigin(query);
 let suggestion=null,groupExpired=false;
 if(origin){
  if(origin.kind!=='invalid'&&origin.workspace===workspace.id){
   if(origin.kind==='partner'){
    const items=await accountDirectoryPort(undefined,{scope:{id:workspace.id,membershipRevision:workspace.membershipRevision}}).acceptedConnections(user.id);
    suggestion=resolveNetworkTracking(origin,workspace,{items});
   }else if(workspace.permissions.capacity){
    const target:Record<string,string>=origin.vehicle?{vehicle:origin.vehicle}:{truck:origin.report!};
    const group=origin.dispatchGroup;
    let payload=await listBusinessCapacity(user.id,workspace.id,group?{...target,dispatchGroup:group}:target);
    // A group is a filter, never an access grant. Only an empty successful read
    // may retry the same vehicle; keep the workspace, vehicle ID and route checks.
    if(group&&!payload.filterError&&!payload.items.length){
     payload=await listBusinessCapacity(user.id,workspace.id,target);
     origin={...origin,dispatchGroup:undefined};
     groupExpired=true;
    }
    if(!payload.filterError)suggestion=resolveNetworkTracking(origin,workspace,payload);
   }
  }
  if(!suggestion){
   // Invalid or expired deep links must not bounce a tracking-only member
   // into Dispatch or re-open the failed selection on the next attempt.
   const canDispatch=origin.kind!=='invalid'&&origin.workspace===workspace.id&&workspace.permissions.capacity;
   return <div className="page stack">
    <PageHeader icon={ClipboardCheck} title={<Text message="Tracking"/>} subtitle={workspace.name}/>
    <p role="status"><Text message="This selection is no longer available in this workspace."/></p>
    {origin.kind==='partner'?<Link className="button secondary" href={managePartnersHref('connections','',workspace.id)}><Text message="Manage partners"/></Link>
      :canDispatch?<Link className="button secondary" href={'/?'+new URLSearchParams({view:'private',workspace:workspace.id})}><Text message="Dispatch workflow"/></Link>:null}
    <Link className="button" href="/app/business/tracking"><Text message="Tracking sessions"/></Link>
   </div>;
  }
 }
 const dispatch=await dispatchAuthority(user.id,workspace);
 const listQuery=businessTrackingListQuery(groupExpired?{...query,dispatchGroup:undefined}:query,workspace.id);
 const personalTracking=<Link className={styles.personalTracking} href="/app/tracking?view=personal"><Text message="Shipments shared with my account"/><ArrowRight size={16} aria-hidden="true"/></Link>;

 // The main session list is independent of shipments another team shared.
 const sharedShipments=<>{personalTracking}<React.Suspense key={listQuery.page||'1'} fallback={<SurfaceSkeleton label="Loading Tracking"/>}>
  <SharedShipments actorId={user.id} workspaceId={workspace.id} listQuery={listQuery}/>
 </React.Suspense></>;
 const originBack=origin?.kind==='partner'?managePartnersHref('connections','',workspace.id):
  origin?.kind==='vehicle'||origin?.kind==='route'?'/?'+new URLSearchParams({
   view:'private',workspace:workspace.id,...origin.vehicle?{vehicle:origin.vehicle}:{truck:origin.report!},
   ...origin.dispatchGroup?{dispatchGroup:origin.dispatchGroup}:{}
  }):'';
 const back=originBack?<Link className="button secondary small" href={originBack}><ArrowLeft size={16} aria-hidden="true"/><Text message={origin?.kind==='partner'?'Manage partners':'Dispatch workflow'}/></Link>:undefined;
 return <div className="page tracking-detail-page tracking-owner-workspace"><PageHeader icon={ClipboardCheck} title={<Text message="Tracking"/>} subtitle={workspace.name} action={back}/>
  {groupExpired&&<p className="meta" role="status"><Text message="The group filter no longer applies to this vehicle."/></p>}
  <BusinessTrackingSessions key={JSON.stringify([user.id,workspace.id,workspace.membershipRevision,origin])} initialVehicleSearch={suggestion?.query} initialTrip={suggestion?.trip} workspaceId={workspace.id}
   canCreate={dispatch.allowed} canManageTeam={workspace.permissions.team} sharedShipments={sharedShipments} initialShared={query.collection==='shared'}/>
  {dispatch.unavailable&&<p role="alert"><Text message="Could not load dispatch access."/></p>}
 </div>;
}

async function SharedShipments({actorId,workspaceId,listQuery}:{
 actorId:string;workspaceId:string;listQuery:Record<string,string>;
}){
 const result=await listBusinessTracking(actorId,workspaceId,Number(listQuery.page)||1).catch(()=>null);
 if(!result)return <p className="alert error" role="alert"><Text message="Could not load Tracking. Please refresh and try again."/></p>;
 const detailQuery=new URLSearchParams(businessTrackingListQuery({...listQuery,page:String(result.page)},workspaceId)).toString();
 return <>{result.shipments.length?<section className={styles.accountCard}><div className="list">{result.shipments.map(shipment=><Link href={`/app/business/tracking/${encodeURIComponent(shipment.id)}${detailQuery?'?'+detailQuery:''}`} className="list-row" key={shipment.id}><div><strong>{shipment.code}</strong>{isDemoTrackingShipment(shipment.id)?<DemoTrackingLabel/>:null}<p>{shipment.cargo}</p><div className={styles.scope}><Route aria-hidden="true"/><span>{shipment.origin} → {shipment.destination}</span></div><small className="meta"><Text message="Updated"/> <DisplayDate value={shipment.updatedAt} time/></small></div><StatusPill status={shipment.status}/><ArrowRight aria-hidden="true"/></Link>)}</div></section>:<section className={styles.empty}><Package aria-hidden="true"/><h2><Text message="No shipments shared yet"/></h2><p><Text message="When a shipment owner shares tracking with your workspace, it will appear here."/></p></section>}
  {result.pageCount>1?<Pagination path="/app/business/tracking" query={{...listQuery,collection:'shared'}} page={result.page} pageCount={result.pageCount} total={result.total}/>:null}
 </>;
}
