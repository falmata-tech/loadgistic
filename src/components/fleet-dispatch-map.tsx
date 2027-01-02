'use client';

import React from 'react';
import {FleetShifts} from './fleet-shifts';
import Link from 'next/link';
import {ArrowLeft,ChevronRight,ClipboardCheck,Clock3,Gauge,List,Phone,RefreshCw,Satellite,Settings2,ShieldCheck,Smartphone,Truck,X} from 'lucide-react';
import mapCard from './dispatch-vehicle-card.module.css';
import {fleetMapRefreshResult,type FleetMapVehicle} from '@/lib/fleet-map.js';
import {fleetVehicleMatches,fleetRosterParams,fleetPublicationLabel} from '@/lib/fleet-roster.js';
import {fleetReturnPath,vehicleSharingHref} from '@/lib/fleet-navigation.js';
import {directoryContactLinks} from '@/lib/directory-contact.js';
import {directoryVehicleHasCoverage} from '@/lib/transporter-directory';
import {locationSourceLabel} from '@/lib/location-source.js';
import {capacityUpdatePresentation,locationOutOfDate} from '@/lib/domain.js';
import {offerNeedsConfirmation} from '@/lib/capacity-offer-decision.js';
import {browserRequest} from '@/lib/browser-request';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {PublicCapacityMap} from './public-capacity-map';
import type {VehicleCardActions} from './public-capacity-map-leaflet';
import {ProviderCargoSpacePhoto} from './cargo-space-photo-panel';
import {Text,Localized,useTranslation} from './localization';
import {DisplayDate} from './display-date';
import {localizedSavedUpdate} from '@/lib/i18n/update-label.js';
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
function sourceFact(vehicle:FleetMapVehicle){
 const reported=vehicle.location?.source;
 const selected=vehicle.locationSource;
 const source=selected||reported;
 if(!source)return null;
 const Icon=source==='GPS'?Satellite:Smartphone;
 const switched=reported&&selected&&reported!==selected;
 return <>
  <span className={styles.source}><Icon aria-hidden="true"/><span>{switched?<><Text message="Selected source"/> · </>:null}<Text message={locationSourceLabel(source)}/></span></span>
  {switched?<span className={styles.previous}><Text message="Last report"/> · <Text message={locationSourceLabel(reported)}/></span>:null}
 </>;
}

function outdatedLocation(vehicle:FleetMapVehicle){
 return locationOutOfDate(vehicle.location?.updatedAt)
  ?<span className={styles.stale}><Clock3 aria-hidden="true"/><Text message="Location out of date"/></span>:null;
}

function mapSignal(vehicle:FleetMapVehicle){
 const capacity=vehicle.capacity,fix=vehicle.location;
 return {id:vehicle.id,vehicle_id:vehicle.id,platform_number:vehicle.number,vehicle_label:vehicle.label,provider_name:vehicle.label,cargo_configuration:vehicle.configuration,
  status:capacity?.status||'OFF_DUTY',fleet_state:vehicle.publicationState!=='LIVE'?'DRAFT':!capacity?'UNREPORTED':capacity.status==='OFF_DUTY'?'OFF_DUTY':undefined,
  map_position_only:true,current_signal_geometry_visible:true,availability_geometry:capacity?.currentRoute?'ROUTE':capacity?.localArea?'RADIUS':null,
  ...(capacity?.localArea?{capacity_area_until:capacity.localArea.until,work_radius_km:capacity.localArea.km,
    capacity_area_center_lat:capacity.localArea.lat,capacity_area_center_lng:capacity.localArea.lng,capacity_area_center_label:capacity.localArea.label}:{}),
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

export function FleetDispatchMap({initial,filters,actorId,basePath,initialSelected='',listLink,filterButton}:{initial:FleetMapVehicle[];filters:Filters;actorId:string;basePath:string;initialSelected?:string;listLink:React.ReactNode;filterButton:React.ReactNode}){
 const {locale,t}=useTranslation();
 const [signalVehicle,setSignalVehicle]=React.useState('');
 const [mapKeyHost,setMapKeyHost]=React.useState(null as HTMLDivElement|null);
 const frame=React.useRef(null as HTMLDivElement|null);
 const [items,setItems]=React.useState(initial) as [FleetMapVehicle[],(items:FleetMapVehicle[])=>void],[selectedId,setSelectedId]=React.useState(initialSelected),[chooser,setChooser]=React.useState(false);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState(false),[denied,setDenied]=React.useState(false);
 const refresh=React.useRef(null as (()=>void)|null);
 // Fit the phone map beneath the actual translated controls and above navigation.
 React.useEffect(()=>{
  const element=frame.current;if(!element)return;
  const update=()=>{
   const mobile=window.innerWidth<=760;
   const bottom=mobile?(document.querySelector('.public-mobile-nav')?.getBoundingClientRect().height||64):0;
   const minimum=mobile&&window.innerWidth>=600&&window.innerHeight<=500?170:268;
   const height=Math.max(minimum,Math.floor((window.visualViewport?.height||window.innerHeight)-Math.max(60,element.getBoundingClientRect().top+window.scrollY)-bottom-12));
   const value=height+'px';if(element.style.getPropertyValue('--fleet-frame-height')!==value)element.style.setProperty('--fleet-frame-height',value);
  };
  update();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);
  if(element.parentElement)observer?.observe(element.parentElement);
  const navigation=element.closest('.page')?.querySelector('nav');
  if(navigation)observer?.observe(navigation);
  window.addEventListener('resize',update);window.visualViewport?.addEventListener('resize',update);
  return()=>{observer?.disconnect();window.removeEventListener('resize',update);window.visualViewport?.removeEventListener('resize',update);};
 },[locale]);
 React.useEffect(()=>{setItems(initial);setDenied(false);},[initial]);
 // Filter navigation preserves the map instance. Only restore a selection
 // explicitly requested by the new URL, never the previous filter's vehicle.
 React.useEffect(()=>{setSelectedId(initialSelected);setChooser(false);},[initialSelected,filters.query,filters.publication,filters.space]);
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
 const selected=visible.find(item=>item.id===selectedId&&item.location)||null;
 const signals=visible.filter(item=>item.location).map(mapSignal);
 // Never restore a pin that disappeared while the current filter was active.
 React.useEffect(()=>{
  if(selectedId&&!selected&&new URL(window.location.href).searchParams.get('mapVehicle')===selectedId)select('');
 },[selectedId,selected]);
 function select(id:string){
  setSelectedId(id);setChooser(false);setSignalVehicle('');
  const url=new URL(window.location.href);if(id)url.searchParams.set('mapVehicle',id);else url.searchParams.delete('mapVehicle');
  window.history.replaceState(window.history.state,'',url);
 }
 const returnHref=(vehicle:FleetMapVehicle)=>basePath+'?'+fleetRosterParams(filters,undefined,{layout:'map',selected:vehicle.id});
 const manageHref=(vehicle:FleetMapVehicle,view='details')=>{
  const query=fleetRosterParams(filters,undefined,{layout:'map',selected:vehicle.location?vehicle.id:undefined});query.set('view',view);
  return fleetReturnPath(`/app/fleet/${vehicle.id}?${query}`);
 };
 React.useEffect(()=>{if(signalVehicle!==selected?.id)setSignalVehicle('');},[selected?.id,signalVehicle]);
 function vehicleCard({compact,dismiss,signals:rows,inspecting}:VehicleCardActions){
  if(!selected)return null;
  const phone=selected.driver?.id!==actorId?directoryContactLinks({phone:selected.driver?.phone}).phoneHref:null;
  const showSignals=compact&&Boolean(rows);
  const editor=manageHref(selected,'signals');
  const sharing=<Link className={styles.sharing} prefetch={false} href={vehicleSharingHref(selected.id,returnHref(selected))}>
   <ShieldCheck size={18} aria-hidden="true"/><Text message="Who can see it?"/><ChevronRight size={17} aria-hidden="true"/>
  </Link>;
  return <>
  <header className={styles.identity} data-testid="fleet-map-selected-vehicle">
  <div className={styles.identityRow}><img src={vehicleConfigurationImage(selected.configuration)} alt=""/><div><h2>{selected.label}</h2><p>{selected.number}<span className={styles.configuration}> · <Text message={selected.configuration}/></span></p><p className={styles.assignment}><span>{selected.driver?.name||<Text message="No driver assigned"/>}</span>{sourceFact(selected)}{outdatedLocation(selected)}{selected.publicationState!=='LIVE'?<span className={styles.mobileState}> · <Text message="Draft"/></span>:selected.capacity?.status==='OFF_DUTY'?<span className={styles.mobileState}> · <Text message="Off Duty"/></span>:!selected.capacity?<span className={styles.mobileState}> · <Text message="No capacity published yet"/></span>:null}</p></div>
   {compact&&<div className={styles.identityControls}>
    {phone&&<a className="button secondary icon-button" aria-label={t('Call driver')} title={t('Call driver')} href={phone}><Phone aria-hidden="true"/></a>}
    <button type="button" className={mapCard.exit} aria-label={t('Back to map')} onClick={dismiss}><X aria-hidden="true"/></button>
   </div>}
  </div>
  <div className={styles.facts}><span><Text message={fleetPublicationLabel(selected.publicationState,selected.externallyShareable)}/></span><span><Text message={selected.capacity?.status==='EMPTY'?'Empty':selected.capacity?.status==='PARTIAL'?'Partial':selected.capacity?.status==='FULL'?'Full':selected.capacity?.status==='OFF_DUTY'?'Off Duty':'No capacity published yet'}/></span></div>
  {selected.publicationState==='LIVE'&&selected.externallyShareable===false?<p className={styles.notice}><Text message="This vehicle stays private until ownership or permission to use it is verified."/></p>:!hasCoverage(selected)?<p className={styles.notice}><Text message="Add preferred coverage to show this vehicle on the Discovery map."/></p>:null}
  <div className={styles.actions}>
   {!compact&&phone?<a className="button secondary small" href={phone}><Phone aria-hidden="true"/><Text message="Call driver"/></a>:null}
   <Link className="button secondary small" href={manageHref(selected)}><Settings2 aria-hidden="true"/><Text message="Manage vehicle"/></Link>
   {showSignals?<button type="button" className="button secondary small" aria-haspopup="dialog" onClick={()=>setSignalVehicle(selected.id)}><Gauge aria-hidden="true"/><Text message="Capacity signals"/></button>:
    <Link className="button secondary small" href={editor}><Gauge aria-hidden="true"/><Text message="Capacity signals"/></Link>}
   {selected.canStartTracking?<Link className="button small" href={'/app/provider-shipments/new?'+new URLSearchParams({vehicleId:selected.id,returnTo:returnHref(selected)})}><ClipboardCheck aria-hidden="true"/><Text message="Start Tracking"/></Link>:null}
  </div>
  <FleetShifts key={selected.id} position="fleet" vehicleId={selected.id}/>
  </header>
  {!compact&&rows}
  {!compact&&!inspecting&&sharing}
  {showSignals&&!inspecting&&signalVehicle===selected.id&&<TrackingDetailDialog title="Capacity signals" closeLabel="Close" onClose={()=>setSignalVehicle('')}>
   <strong>{selected.label} · {selected.number}</strong>
   {rows}
   {sharing}
   <Link className={'button '+styles.editSignals} href={editor}><Gauge aria-hidden="true"/><Text message="Manage vehicle capacity"/></Link>
  </TrackingDetailDialog>}
  </>;
 }
 const located=signals.length;
 const showRoster=!selected&&visible.length>0;
 const choices=<div className={styles.choices}>
  {visible.map(vehicle=>{
   const summary=<>
    <img src={vehicleConfigurationImage(vehicle.configuration)} loading="lazy" alt=""/>
    <span>
     <strong>{vehicle.label}</strong>
     <small>{vehicle.number||vehicle.plate} · {vehicle.driver?.name||<Text message="No driver assigned"/>}</small>
     {vehicle.locationSource||vehicle.location?<small className={styles.assignment}>{sourceFact(vehicle)}{outdatedLocation(vehicle)}</small>:null}
     {vehicle.location?<small>{vehicle.location.area} · {locationOutOfDate(vehicle.location.updatedAt)?<DisplayDate value={vehicle.location.updatedAt} time/>:localizedSavedUpdate(vehicle.location.updatedAt,t,'location')}</small>:<small><Text message="Location not updated"/></small>}
    </span>
    <ChevronRight size={17} aria-hidden="true"/>
   </>;
   // A vehicle without a fix has no pin to focus. Open its record directly
   // and return to this filtered map without an orphaned selection.
   return vehicle.location
    ?<button type="button" key={vehicle.id} disabled={!mapKeyHost} onClick={()=>select(vehicle.id)}>{summary}</button>
    :<Link prefetch={false} key={vehicle.id} href={manageHref(vehicle)}>{summary}</Link>;
  })}
 </div>;
 return <Localized as="section" copy={['aria-label']} className={styles.workspace} data-fleet-map="" data-fleet-selection={selected?'active':undefined} aria-label="Fleet map">
  <div className={styles.toolbar}>
   {selected?<button type="button" className={'button secondary small '+styles.backToRoster} onClick={()=>select('')}>
    <ArrowLeft aria-hidden="true"/><Text message="Back to vehicles"/>
   </button>:null}
   {visible.length?<button type="button" className={'button secondary small '+styles.compactOnly}
     aria-label={t('Vehicle list')} aria-haspopup="dialog" disabled={!mapKeyHost} onClick={()=>setChooser(true)}><List aria-hidden="true"/><Text message="List"/></button>:null}
   {filterButton}
   {!denied&&!visible.length?listLink:null}
   <div ref={setMapKeyHost} className={styles.keySlot}/>
   <Localized as="button" copy={['aria-label','title']} aria-label="Refresh" title="Refresh" type="button"
    className="button secondary icon-button" disabled={!mapKeyHost||busy} onClick={()=>refresh.current?.()}><RefreshCw aria-hidden="true"/></Localized>
  </div>
  {error?<div role="alert" className="alert error"><Text message={denied?'Fleet access changed. Open your workspace to continue.':'Could not refresh your fleet. Please try again.'}/>{denied?<Link className="button secondary small" href="/login"><Text message="Open workspace"/></Link>:null}</div>:null}
  {showRoster&&located>0&&visible.length>located?<p className={styles.locationNote}><Text message="Vehicles without a reported location stay in List."/></p>:null}
  <div ref={frame} className={[styles.frame,showRoster?styles.withRoster:''].join(' ')} aria-busy={busy}>
   {busy?<LoadingIndicator label="Refreshing map"/>:null}
   <PublicCapacityMap items={signals} fleetWorkspace viewer={null} selectedId={selected?.id||null} onSelect={select} onDeselect={()=>select('')} keepItemsInView workspaceInspector dialogMapKey mapKeyHost={mapKeyHost} renderVehicleCard={vehicleCard}
    currentPhoto={selected?.capacity?.currentRoute?.id?<ProviderCargoSpacePhoto key={selected.id+selected.capacity.currentRoute.id} vehicleId={selected.id} expectedRouteId={selected.capacity.currentRoute.id||undefined} canUpload={selected.driver?.id===actorId} canRemove/>:null}/>
   {showRoster?<aside className={styles.sideList}>
    <h2><Text message="Vehicles"/> · {visible.length}</h2>
    {choices}
    <div className={styles.chooserFooter}>{listLink}</div>
   </aside>:null}
   {!error&&showRoster&&!located?<div className={styles.empty}><Truck aria-hidden="true"/><strong><Text message="Location not updated"/></strong></div>:null}
   {!error&&!visible.length?<div className={styles.empty}><Truck aria-hidden="true"/><strong><Text message={items.length?'No vehicles match your filters.':'No vehicles added yet.'}/></strong></div>:null}
  </div>
  {chooser&&visible.length?<TrackingDetailDialog className={styles.chooser} title="Vehicles" closeLabel="Close" onClose={()=>setChooser(false)}>
   {choices}
   <div className={styles.chooserFooter}>{listLink}</div>
  </TrackingDetailDialog>:null}
 </Localized>;
}
