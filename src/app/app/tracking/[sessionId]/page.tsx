export const metadata={"title":"Shipment tracking details","description":"Follow this agreed shipment and manage its authorized tracking updates.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import Link from 'next/link';
import {requireUser} from '@/lib/auth';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import styles from '@/components/tracking-record.module.css';
import {trackingSessionId} from '@/lib/tracking-sessions/contracts';
import {trackingSessionService,TrackingSessionError} from '@/lib/tracking-sessions/supabase';
import {TrackingSessionManager} from '@/components/tracking-session-manager';
import {Text,Localized} from '@/components/localization';
import {notFound} from 'next/navigation';
import {ArrowLeft} from 'lucide-react';
export const dynamic='force-dynamic';
export default async function SessionPage({params,searchParams}:{params:Promise<{sessionId:string}>;searchParams:Promise<{from?:string;fromDispatch?:string;vehicleId?:string;dispatchGroup?:string}>}){
 const user=await requireUser(undefined,{allowLimited:true}),{sessionId}=await params;
 if(!trackingSessionId.safeParse(sessionId).success)notFound();
 const query=await searchParams;
 const workspace=user.selected_business_workspace;
 // The office preview links by ID only. Never accept a return URL or use
 // client-supplied vehicle numbers to build the Dispatch breadcrumb.
 const fromDispatch=Boolean(workspace?.permissions.capacity&&workspace.permissions.tracking
  &&query?.fromDispatch===workspace.id&&trackingSessionId.safeParse(query?.vehicleId).success);
 let session:Awaited<ReturnType<ReturnType<typeof trackingSessionService>['detail']>>;
 try{
  const service=trackingSessionService();
  session=fromDispatch
   ?await service.detail(user.id,sessionId,true,false,false,'legacy',true)
   :await service.detail(user.id,sessionId);
 }
 catch(error){
  if(error instanceof TrackingSessionError&&['NOT_FOUND','FORBIDDEN','TRACKING_SESSION_NOT_FOUND','TRACKING_SESSION_FORBIDDEN','TRACKING_ACCESS_DENIED'].includes(error.code))notFound();
  throw error;
 }
 // A second, shared delivery only suggests the first vehicle. Recheck
 // the dispatcher's current grant before offering it and keep the query
 // free of driver names, addresses and vehicle numbers.
 const from=query?.from;
 let suggestion;
 if(session.workspaceId&&session.state==='PENDING_PROVIDER'&&from!==session.id&&trackingSessionId.safeParse(from).success){
  try{
   const origin=await trackingSessionService().detail(user.id,from!,true,false,false,'legacy',true);
   if(origin.workspaceId===session.workspaceId&&origin.canAddDelivery&&origin.assignedVehicleNumber&&origin.assignedVehicleId){
    suggestion={id:origin.assignedVehicleId,number:origin.assignedVehicleNumber};
   }
  }catch(e){
   if(!(e instanceof TrackingSessionError))throw e;
  }
 }
 const businesses=(user.business_workspaces||[]).filter(workspace=>workspace.permissions.tracking&&workspace.permissions.team).map(({id,name,handle})=>({id,name,handle}));
 let dispatchHref='';
 if(fromDispatch&&workspace&&session.workspaceId===workspace.id){
  const back=new URLSearchParams({view:'private',workspace:workspace.id});
  const vehicle=profileVehicleNumber(session.assignedVehicleNumber);
  if(vehicle&&session.assignedVehicleId===query.vehicleId)back.set('vehicle',vehicle);
  if(query.dispatchGroup&&trackingSessionId.safeParse(query.dispatchGroup).success)back.set('dispatchGroup',query.dispatchGroup);
  dispatchHref='/?'+back;
 }
 return <div className="page tracking-detail-page tracking-owner-workspace">
  <Localized as="nav" copy={['aria-label']} aria-label="Tracking" className={styles.ownerBreadcrumb}>
   {/* Dispatch and Tracking have separate shells. Cross that boundary with
       one document request, so a refresh of the open shipment cannot retry
       or interrupt the switch back to the map. */}
   {dispatchHref?<a className="button secondary small" href={dispatchHref}>
    <ArrowLeft size={16} aria-hidden="true"/><Text message="Dispatch workflow"/>
   </a>:<Link className="button secondary small" href="/app/tracking">
    <ArrowLeft size={16} aria-hidden="true"/><Text message="Tracking"/>
   </Link>}
  </Localized>
  <TrackingSessionManager key={sessionId} sessionId={sessionId} initialVehicleId={suggestion?.id} initialVehicleSearch={suggestion?.number} workspaceId={session.workspaceId||undefined} businesses={businesses}/>
 </div>;
}
