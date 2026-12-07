'use client';

import React from 'react';
import Link from 'next/link';
import {ClipboardCheck,List,Phone,RefreshCw,Settings2,Truck} from 'lucide-react';
import {fleetMapRefreshResult,type FleetMapVehicle} from '@/lib/fleet-map.js';
import {fleetVehicleMatches,fleetRosterParams} from '@/lib/fleet-roster.js';
import {fleetReturnPath} from '@/lib/fleet-navigation.js';
import {directoryContactLinks} from '@/lib/directory-contact.js';
import {directoryVehicleHasCoverage} from '@/lib/transporter-directory';
import {capacityUpdatePresentation} from '@/lib/domain.js';
import {offerNeedsConfirmation} from '@/lib/capacity-offer-decision.js';
import {browserRequest} from '@/lib/browser-request';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {PublicCapacityMap} from './public-capacity-map';
import {ProviderCargoSpacePhoto} from './cargo-space-photo-panel';
import {Text,Localized,useTranslation} from './localization';
import {DisplayDate} from './display-date';
import {LoadingIndicator} from './loading-state';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './fleet-dispatch-map.module.css';

type Filters={query:string;publication:string;space:string};
function hasCoverage(vehicle:FleetMapVehicle){
 return directoryVehicleHasCoverage({
  routes:vehicle.preferredCoverage.filter(item=>item.geometry==='ROUTE').map(item=>item.route_points.map(p=>({label:p.label,point:[p.lng,p.lat] as [number,number]}))),
  areas:vehicle.preferredCoverage.filter(item=>item.geometry==='RADIUS').map(item=>item.area_boundary.map(p=>({label:p.label,point:[p.lng,p.lat] as [number,number]})))
 });
}
function mapSignal(vehicle:FleetMapVehicle){
 const capacity=vehicle.capacity,fix=vehicle.location;
 return {id:vehicle.id,vehicle_id:vehicle.id,platform_number:vehicle.number,provider_name:[vehicle.label,vehicle.number].filter(Boolean).join(' · '),cargo_configuration:vehicle.configuration,
  status:capacity?.status||'OFF_DUTY',fleet_state:vehicle.publicationState!=='LIVE'?'DRAFT':!capacity?'UNREPORTED':capacity.status==='OFF_DUTY'?'OFF_DUTY':undefined,
  map_position_only:true,current_signal_geometry_visible:true,availability_geometry:capacity?.currentRoute?'ROUTE':null,
  current_route_id:capacity?.currentRoute?.id,current_route_points:capacity?.currentRoute?.points||[],journey_start_at:capacity?.currentRoute?.starts,journey_end_at:capacity?.currentRoute?.ends,
  planned_legs:capacity?.plannedRoutes||[],recurring_corridors:vehicle.preferredCoverage,
  available_percent:capacity?.availablePercent,available_percent_reported_at:capacity?.availablePercentReportedAt,
  accepts_multi_pick:capacity?.acceptsMultiPick,accepts_multi_drop:capacity?.acceptsMultiDrop,accepts_full_load:capacity?.acceptsFullLoad,accepts_partial_load:capacity?.acceptsPartialLoad,
  location_lat:fix?.coordinate[1],location_lng:fix?.coordinate[0],location_area:fix?.area,location_precision_km:fix?.radiusKm,location_updated_at:fix?.updatedAt,
  location_source:fix?.simulated?'EXAMPLE':fix?.source,example_location_source:fix?.simulated?fix.source:undefined,location_is_demo:fix?.simulated,
  capacity_updated_label:capacityUpdatePresentation(capacity?.updatedAt).label,location_updated_label:capacityUpdatePresentation(fix?.updatedAt,{kind:'location'}).label,
  location_is_last_reported:capacityUpdatePresentation(fix?.updatedAt,{kind:'location'}).lastReported,
  capacity_confirmation_needed:capacity?offerNeedsConfirmation(capacity.status,capacity.updatedAt,capacity.availablePercentReportedAt):false};
}

export function FleetDispatchMap({initial,filters,actorId,basePath,initialSelected=''}:{initial:FleetMapVehicle[];filters:Filters;actorId:string;basePath:string;initialSelected?:string}){
 const {locale}=useTranslation();
 const frame=React.useRef(null as HTMLDivElement|null);
 const [items,setItems]=React.useState(initial) as [FleetMapVehicle[],(items:FleetMapVehicle[])=>void],[selectedId,setSelectedId]=React.useState(initialSelected),[chooser,setChooser]=React.useState(false);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(false),[denied,setDenied]=React.useState(false);
 const refresh=React.useRef(null as (()=>void)|null);
 // Fit the phone map beneath the actual translated controls and above navigation.
 React.useEffect(()=>{
  const element=frame.current;if(!element)return;
  const update=()=>{
   if(window.innerWidth>760){element.style.removeProperty('--fleet-frame-height');return;}
   const bottom=document.querySelector('.public-mobile-nav')?.getBoundingClientRect().height||64;
   const height=Math.max(320,Math.floor((window.visualViewport?.height||window.innerHeight)-Math.max(60,element.getBoundingClientRect().top)-bottom-12));
   const value=height+'px';if(element.style.getPropertyValue('--fleet-frame-height')!==value)element.style.setProperty('--fleet-frame-height',value);
  };
  update();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);
  if(element.parentElement)observer?.observe(element.parentElement);
  window.addEventListener('resize',update);window.visualViewport?.addEventListener('resize',update);
  return()=>{observer?.disconnect();window.removeEventListener('resize',update);window.visualViewport?.removeEventListener('resize',update);};
 },[locale]);
 React.useEffect(()=>{setItems(initial);setDenied(false);},[initial]);
 React.useEffect(()=>{
  let disposed=false,running=false,timer:ReturnType<typeof setTimeout>|undefined,controller:AbortController|undefined;
  const read=async()=>{
   clearTimeout(timer);
   if(disposed||running||document.visibilityState!=='visible')return;
   running=true;controller=new AbortController();setBusy(true);
   try{
    const {response,data}=await browserRequest<unknown>('/api/fleet/map',{cache:'no-store',signal:controller.signal});
    if(disposed)return;
    const result=fleetMapRefreshResult(response.status,data,actorId);
    if(result.kind==='denied'){setItems([]);setSelectedId('');setChooser(false);setDenied(true);setError(true);return;}
    if(result.kind==='unavailable'){setError(true);return;}
    setItems(result.items);setError(false);setDenied(false);
   }catch{if(!disposed&&!controller.signal.aborted)setError(true);}
   finally{running=false;if(!disposed){setBusy(false);timer=setTimeout(read,15000);}}
  };
  refresh.current=()=>{void read();};
  const focus=()=>{if(document.visibilityState==='visible')void read();};
  timer=setTimeout(read,15000);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
  return()=>{disposed=true;controller?.abort();clearTimeout(timer);refresh.current=null;window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};
 },[actorId]);
 const visible=items.filter(item=>fleetVehicleMatches({number:item.number,plate:item.plate,make:item.label,driver:item.driver?.name,publication:item.publicationState,capacityStatus:item.reportedSpace?'EMPTY':item.capacity?.status},filters));
 const selected=visible.find(item=>item.id===selectedId)||null;
 const signals=visible.map(mapSignal);
 function select(id:string){
  setSelectedId(id);setChooser(false);
  const url=new URL(window.location.href);if(id)url.searchParams.set('mapVehicle',id);else url.searchParams.delete('mapVehicle');
  window.history.replaceState(window.history.state,'',url);
 }
 const returnHref=(vehicle:FleetMapVehicle)=>basePath+'?'+fleetRosterParams(filters,undefined,{layout:'map',selected:vehicle.id});
 const manageHref=(vehicle:FleetMapVehicle,view='details')=>{
  const query=fleetRosterParams(filters,undefined,{layout:'map',selected:vehicle.id});query.set('view',view);
  return fleetReturnPath(`/app/fleet/${vehicle.id}?${query}`);
 };
 const identity=selected?<header className={styles.identity} data-testid="fleet-map-selected-vehicle">
  <div className={styles.identityRow}><img src={vehicleConfigurationImage(selected.configuration)} alt=""/><div><h2>{selected.label}</h2><p>{selected.number}<span className={styles.configuration}> · <Text message={selected.configuration}/></span></p><p>{selected.driver?.name||<Text message="No driver assigned"/>}{selected.publicationState!=='LIVE'?<span className={styles.mobileState}> · <Text message="Draft"/></span>:selected.capacity?.status==='OFF_DUTY'?<span className={styles.mobileState}> · <Text message="Off Duty"/></span>:!selected.capacity?<span className={styles.mobileState}> · <Text message="No capacity published yet"/></span>:null}</p></div></div>
  <div className={styles.facts}><span><Text message={selected.publicationState==='LIVE'?'Live':'Draft'}/></span><span><Text message={selected.capacity?.status==='EMPTY'?'Empty':selected.capacity?.status==='PARTIAL'?'Partial':selected.capacity?.status==='FULL'?'Full':selected.capacity?.status==='OFF_DUTY'?'Off Duty':'No capacity published yet'}/></span></div>
  {!selected.location?<p className={styles.notice}><Text message="Location not updated"/></p>:null}
  {!hasCoverage(selected)?<p className={styles.notice}><Text message="Add preferred coverage to show this vehicle on the Discovery map."/></p>:null}
  {selected.capacity?.needsPlanReview?<p className={styles.notice}><Text message="Review saved planned routes before adding another."/></p>:null}
  <div className={styles.actions}>
   {selected.driver?.id!==actorId&&directoryContactLinks({phone:selected.driver?.phone}).phoneHref?<a className="button secondary small" href={directoryContactLinks({phone:selected.driver?.phone}).phoneHref!}><Phone aria-hidden="true"/><Text message="Call driver"/></a>:null}
   {selected.canStartTracking?<Link className="button small" href={'/app/provider-shipments/new?'+new URLSearchParams({vehicleId:selected.id,returnTo:returnHref(selected)})}><ClipboardCheck aria-hidden="true"/><Text message="Start Tracking"/></Link>:null}
   <Link className="button secondary small" href={manageHref(selected)}><Settings2 aria-hidden="true"/><Text message="Manage vehicle"/></Link>
  </div>
 </header>:null;
 const located=visible.filter(item=>item.location).length;
 return <Localized as="section" copy={['aria-label']} className={styles.workspace} aria-label="Fleet map">
  <div className={styles.toolbar}><button type="button" className="button secondary small" disabled={denied} onClick={()=>setChooser(true)}><List aria-hidden="true"/><Text message="Vehicles"/> · {visible.length}</button><button type="button" className="button secondary small" disabled={busy} onClick={()=>refresh.current?.()}><RefreshCw aria-hidden="true"/><Text message="Refresh"/></button></div>
  {error?<div role="alert" className="alert error"><Text message={denied?'Fleet access changed. Open your workspace to continue.':'Could not refresh your fleet. Please try again.'}/>{denied?<Link className="button secondary small" href="/login"><Text message="Open workspace"/></Link>:null}</div>:null}
  {!denied&&visible.length>located?<p className={styles.locationNote}><Text message="Vehicles without a reported location stay in List."/></p>:null}
  <div ref={frame} className={styles.frame} aria-busy={busy}>
   {busy?<LoadingIndicator label="Refreshing map"/>:null}
   <PublicCapacityMap items={signals} fleetWorkspace viewer={null} selectedId={selected?.id||null} onSelect={select} onDeselect={()=>select('')} keepItemsInView workspaceInspector truckIdentity={()=>identity}
    currentPhoto={selected?.capacity?.currentRoute?.id?<ProviderCargoSpacePhoto key={selected.id+selected.capacity.currentRoute.id} vehicleId={selected.id} expectedRouteId={selected.capacity.currentRoute.id||undefined} canUpload={selected.driver?.id===actorId} canRemove/>:null}/>
   {!error&&!visible.length?<div className={styles.empty}><Truck aria-hidden="true"/><strong><Text message={items.length?'No vehicles match your filters.':'No vehicles added yet.'}/></strong></div>:null}
  </div>
  {chooser?<TrackingDetailDialog title="Vehicles" closeLabel="Close" onClose={()=>setChooser(false)}><div className={styles.choices}>{visible.map(vehicle=><button type="button" key={vehicle.id} onClick={()=>select(vehicle.id)}><img src={vehicleConfigurationImage(vehicle.configuration)} alt=""/><span><strong>{vehicle.label}</strong><small>{vehicle.number} · {vehicle.driver?.name||<Text message="No driver assigned"/>}</small>{!vehicle.location?<small><Text message="Location not updated"/></small>:<small>{vehicle.location.area} · <DisplayDate value={vehicle.location.updatedAt} time/></small>}</span></button>)}</div></TrackingDetailDialog>:null}
 </Localized>;
}
