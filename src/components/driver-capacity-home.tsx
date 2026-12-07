"use client";


import {capacityLocationSource,selectedCapacityFix} from '@/lib/capacity-location-selection.js';
import {Text,FeedbackText,Localized,useTranslation} from '@/components/localization';
import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ownerMapRoutes} from '@/lib/trip-plan';
import { CapacityForm } from './capacity-form';
import {ProviderCargoSpacePhoto} from './cargo-space-photo-panel';
import {CapacityEditDialog} from './capacity-edit-dialog';
import {DriverCapacityLocationEditor} from './driver-capacity-location-editor';
import { StatusPill } from './status-pill';
import { LocateFixed, Power, PowerOff, Truck } from 'lucide-react';
import {type DriverLocation} from '@/lib/capacity-editor-client';
import {capacityPositionSourceLabel,locationSourceLabel} from '@/lib/location-source.js';
import {availableSpacePercent} from '@/lib/capacity-space-estimate.js';
import {localizedSavedUpdate} from '@/lib/i18n/update-label.js';
import {PublicCapacityMap} from './public-capacity-map';
import {CapacityLocationMap,type CapacityMapSignal} from './capacity-location-map';
import {RouteStops} from './route-stops';
import styles from './driver-capacity-home.module.css';

function RestrictedAvailability({vehicles,latestByVehicle,preferredCoverage,canUploadPhoto,renderedAt}:{vehicles:any[];latestByVehicle:Map<string,any>;preferredCoverage:any[];canUploadPhoto:boolean;renderedAt:number}){
  const {t}=useTranslation();
  const router=useRouter();
  const truck=vehicles[0];
  const [busy,setBusy]=React.useState(false),[editing,setEditing]=React.useState(false);
  const [signal,setSignal]=React.useState(null as CapacityMapSignal|'DUTY'|null);
  const [captured,setCaptured]=React.useState(null as DriverLocation|null);
  React.useEffect(()=>{setCaptured(null);setSignal(null);setEditing(false);},[truck?.id]);
  if(!truck)return <section className="restricted-duty-panel"><div className="empty-state"><Truck aria-hidden="true"/><Text message="No vehicle is assigned to your driver account. Ask your fleet owner to assign one."/></div></section>;
  const latest=latestByVehicle.get(truck.id),available=Boolean(latest&&latest.status!=='OFF_DUTY');
  const availableSpace=availableSpacePercent(latest?.status,latest?.available_percent,latest?.available_percent_reported_at);
  const configured=Boolean(truck.duty_configuration_available);
  const phoneSelected=capacityLocationSource(truck.location_selection)==='MOBILE';
  const unselected=capacityLocationSource(truck.location_selection)===null;
  const publishedLocation=(locationSourceLabel(latest?.location_source)&&latest?.location_lat!=null&&latest?.location_lng!=null?{lat:Number(latest.location_lat),lng:Number(latest.location_lng),radius:Number(latest.location_precision_km)||20,area:latest.location_area||'',updatedAt:latest.location_updated_at||''}:null);
  const fix=selectedCapacityFix({selection:truck.location_selection,published:publishedLocation,publishedSource:latest?.location_source,exampleSource:latest?.example_location_source,simulated:latest?.location_is_demo,phone:truck.driver_location,captured});
  const {location}=fix;
  const regular=preferredCoverage.filter(signal=>signal.vehicle_id===truck.id&&signal.driver_user_id===truck.assigned_driver?.id);
  const reportedSource=capacityPositionSourceLabel({source:fix.source,exampleSource:fix.exampleSource,simulated:fix.simulated,latitude:location?.lat,longitude:location?.lng});
  const readyForDuty=available||configured&&(phoneSelected?Boolean(captured):!unselected&&Boolean(location));
  const preferred=regular[0];
  const preferredLabel=preferred?.geometry==='RADIUS'?'Preferred area':'Preferred route';
  function openSignal(next:CapacityMapSignal|'DUTY'){
    if(busy||next==='PLANNED')return;
    setEditing(false);setSignal(next);
  }
  function close(){if(!busy){setEditing(false);setSignal(null);}}
  return <section className={`capacity-console capacity-summary-console restricted-duty-panel ${styles.console}`} data-testid="capacity-summary">
   <section className={`capacity-saved-summary driver-map-summary ${styles.workspace}`} data-testid="restricted-driver-map">
    <header className="capacity-summary-map-header">
      <div className={styles.statusStrip}>
        <strong>{available?<Text message={availableSpace===null?'Available space not reported':'Available space: {percent}%'} values={availableSpace===null?undefined:{percent:availableSpace}}/>:<StatusPill status="OFF_DUTY"/>}</strong>
        {latest?<span>{localizedSavedUpdate(latest.updated_at,t,'capacity',renderedAt)}</span>:null}
        {unselected?<span><Text message="Choose GPS or Phone"/></span>:null}
      </div>
    </header>
    <Localized as="nav" copy={["aria-label"]} className="capacity-summary-toolrail" aria-label="Vehicle duty and location" tabIndex={0}>
      <button type="button" disabled={busy} onClick={()=>openSignal('DUTY')} aria-haspopup="dialog">{available?<PowerOff aria-hidden="true"/>:<Power aria-hidden="true"/>}<span><Text message="Duty status"/></span></button>
      <button type="button" disabled={busy} onClick={()=>openSignal('LOCATION')} aria-haspopup="dialog"><LocateFixed aria-hidden="true"/><span><Text message="Location"/></span></button>
    </Localized>
    <div className="capacity-summary-layout">{location||regular.length||available&&latest.availability_geometry==='ROUTE'&&latest.current_route_points?.length>=2?<CapacityLocationMap controlsAboveMap showTruckLabel={false} onSelectSignal={openSignal} additionalRoutes={ownerMapRoutes(latest)} center={location} source={fix.source} exampleSource={fix.exampleSource} simulated={fix.simulated} radiusKm={location?.radius||0} availabilityStatus={available?latest.status:'OFF_DUTY'} routePoints={available&&latest.availability_geometry==='ROUTE'?latest.current_route_points||[]:[]} regularSignals={regular}/>:<PublicCapacityMap items={[]} viewer={null} selectedId={null} onSelect={()=>{}} onDeselect={()=>{}}/>}</div>
    {location?<div className={styles.locationLine}><LocateFixed aria-hidden="true"/><span>{location.area} · {reportedSource?<><Text message={reportedSource}/> · </>:null}{location.radius}<Text message=" km"/> · {localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</span></div>:null}
    {signal?<CapacityEditDialog
      title={signal==='DUTY'?'Duty status':signal==='LOCATION'?'Approximate location':signal==='RECURRING'?preferredLabel:'Current capacity'}
      truck={`${truck.make} · ${truck.model}`}
      busy={busy}
      onClose={close}
      focusKey={editing?'edit':'review'}
    >
      {signal==='LOCATION'&&editing?<DriverCapacityLocationEditor vehicleId={truck.id} location={location} publishedSource={typeof fix.source==='string'?fix.source:null} onDuty={available} onBusyChange={setBusy} onCancel={()=>setEditing(false)} onSaved={(_mode,value)=>{setCaptured(value);setSignal(null);setEditing(false);router.refresh();}}/>:<>
        <div className={`capacity-signal-dialog-body ${styles.signalReview}`}>
          {signal==='DUTY'?<>
            <StatusPill status={available?'AVAILABLE':'OFF_DUTY'}/>
            <p><Text message="Fleet-managed capacity"/></p>
            {!readyForDuty?<p><Text message={!configured?'Ask your fleet owner to set up capacity before marking this vehicle Available.':phoneSelected?'Refresh your vehicle location before marking it Available.':'Choose GPS or Phone'}/></p>:null}
          </>:signal==='LOCATION'?location?<>
            <p className={styles.reviewValue}>{location.area||t('Approximate location')}</p>
            <p>{reportedSource?t(reportedSource)+' · ':''}<Text message="Within {distance} km" values={{distance:location.radius}}/></p>
            <p className="meta">{localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</p>
          </>:<p><Text message="No driver location shared yet"/></p>
          :signal==='RECURRING'&&preferred?preferred.geometry==='RADIUS'?<ul>{preferred.area_boundary.map((point:{label:string},index:number)=><li key={index}>{point.label}</li>)}</ul>:<RouteStops kind="regular" compact labels={preferred.route_points.map((point:{label:string})=>point.label)}/>
          :<><p><Text message="Fleet-managed capacity"/></p>{available&&latest.current_route_points?.length>=2?<RouteStops kind="current" compact labels={latest.current_route_points.map((point:{label:string})=>point.label)}/>:null}</>}
        </div>
        <footer className="capacity-signal-dialog-footer">
          <button type="button" className="button secondary" onClick={close}><Text message="Close"/></button>
          {signal==='DUTY'?<form action="/api/capacity/duty" method="post">
            <input type="hidden" name="vehicleId" value={truck.id}/>
            {!available?<><input type="hidden" name="onDuty" value="on"/><input type="hidden" name="locationArea" value={captured?.area||''}/><input type="hidden" name="approximateLat" value={captured?.lat??''}/><input type="hidden" name="approximateLng" value={captured?.lng??''}/><input type="hidden" name="locationPrecisionKm" value={captured?captured.radius:''}/><input type="hidden" name="locationSource" value={captured?'DEVICE_OBSCURED':''}/></>:null}
            <button className="button" disabled={busy||!readyForDuty}><Text message={available?'Off Duty':'Available'}/></button>
          </form>:signal==='LOCATION'?<button type="button" className="button" onClick={()=>setEditing(true)}><Text message="Edit"/></button>:null}
        </footer>
      </>}
    </CapacityEditDialog>:null}
   </section>
   <ProviderCargoSpacePhoto key={truck.id} vehicleId={truck.id} canUpload={canUploadPhoto} canRemove={false}/>
  </section>;
}

export function DriverCapacityHome({ review,vehicles, capacities, preferredCoverage, access, ownsFleet=false, canUploadPhoto, query, renderedAt }: { review?:import('@/lib/capacity-reviews').CapacityReview;vehicles: any[]; capacities: any[]; preferredCoverage:any[]; access:any; ownsFleet?:boolean; canUploadPhoto:boolean; query: Record<string,string|undefined>; renderedAt:number }) {
  const latestByVehicle = new Map<string,any>();
  for (const capacity of capacities) if (!latestByVehicle.has(capacity.vehicle_id)) latestByVehicle.set(capacity.vehicle_id,capacity);
  const vehicleOptions = vehicles.map(vehicle => ({ id:String(vehicle.id), label:String(vehicle.label), make:String(vehicle.make||''), model:String(vehicle.model||''), cargoConfiguration:String(vehicle.cargo_configuration||vehicle.category||''), plate:String(vehicle.plate||''), platformNumber:String(vehicle.platform_number||''), driver:vehicle.assigned_driver||null, driverLocation:vehicle.driver_location||null, locationSelection:vehicle.location_selection,dutyConfigured:vehicle.duty_configuration_available===true, current:latestByVehicle.get(vehicle.id) || null }));
  const restricted=access?.kind==='COMPANY'&&!access.can_manage_capacity;
  if(!vehicles.length)return <div className="page capacity-home-page"><section className="capacity-saved-summary driver-map-summary" style={{position:'relative'}}><PublicCapacityMap items={[]} viewer={null} selectedId={null} onSelect={()=>{}} onDeselect={()=>{}}/><section className="driver-empty-fleet" style={{position:'absolute',bottom:20,left:16,right:16,zIndex:450}}><Truck aria-hidden="true"/><div><h1><Text message="No vehicle assigned"/></h1><p><Text message={ownsFleet?'Choose the vehicle you drive under Manage vehicles.':'Ask your fleet owner to assign your vehicle.'}/></p></div>{ownsFleet?<Link className="button success" href="/app/home/vehicles?view=drivers"><Truck aria-hidden="true"/><Text message="Manage vehicles"/></Link>:null}</section></section></div>;
  return <div className="page capacity-home-page">
    <h1 className="sr-only"><Text message="Capacity management"/></h1>
    {query.error?<div className="alert error capacity-home-error" role="alert"><FeedbackText message={query.error} fallback="Could not load this page. Please try again."/></div>:null}
    <Localized as="section" copy={["aria-label"]} className="driver-home-section driver-capacity-workspace" aria-label="Capacity management">
    {restricted?<RestrictedAvailability vehicles={vehicles} latestByVehicle={latestByVehicle} preferredCoverage={preferredCoverage} canUploadPhoto={canUploadPhoto} renderedAt={renderedAt}/>:<CapacityForm driverWorkspace ownsVehicle={ownsFleet} review={review} vehicles={vehicleOptions} lockVehicleSelection preferredCoverage={preferredCoverage} returnTo="/app/home" canManagePreferredCoverage={ownsFleet||access?.kind==='SELF_MANAGED'} canUploadPhoto={canUploadPhoto} canRemovePhoto={ownsFleet||access?.kind==='SELF_MANAGED'} renderedAt={renderedAt}/>}
    </Localized>
  </div>;
}
