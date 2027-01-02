"use client";


import {capacityLocationSource,selectedCapacityFix} from '@/lib/capacity-location-selection.js';
import {Text,FeedbackText,Localized,useTranslation} from '@/components/localization';
import React from 'react';
import {FleetShifts} from './fleet-shifts';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {driverPreferredCoverage,ownerMapRoutes} from '@/lib/trip-plan';
import {preferredCoverageGroupLabel} from '@/lib/capacity-coverage-label.js';
import {DriverPreferredReview} from './driver-preferred-review';
import {DriverActiveShipments} from './driver-active-shipments';
import { CapacityForm, SavedCapacityConditions } from './capacity-form';
import {ProviderCargoSpacePhoto} from './cargo-space-photo-panel';
import {CapacityEditDialog} from './capacity-edit-dialog';
import {DriverCapacityLocationEditor} from './driver-capacity-location-editor';
import { StatusPill } from './status-pill';
import { LocateFixed, RefreshCw, Truck } from 'lucide-react';
import {type DriverLocation} from '@/lib/capacity-editor-client';
import {useCapacityPhoneLocation} from '@/lib/use-capacity-phone-location';
import {capacityPositionSourceLabel,locationSourceLabel} from '@/lib/location-source.js';
import {availableSpacePercent,plannedSpaceSummary,routeReportTime} from '@/lib/capacity-space-estimate.js';
import {locationAreaLabel} from '@/lib/i18n/location-area-label.js';
import {locationOutOfDate} from '@/lib/domain.js';
import {localizedSavedUpdate} from '@/lib/i18n/update-label.js';
import {PublicCapacityMap} from './public-capacity-map';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';
import {localOffer} from '@/lib/local-availability.js';
import {CapacityLocationMap,type CapacityMapSignal} from './capacity-location-map';
import {RouteStops} from './route-stops';
import styles from './driver-capacity-home.module.css';
import {DriverSignalTools} from './driver-signal-tools';

function RestrictedAvailability({tracking,vehicles,latestByVehicle,preferredCoverage,canUploadPhoto,renderedAt}:{tracking?:React.ReactNode;vehicles:any[];latestByVehicle:Map<string,any>;preferredCoverage:any[];canUploadPhoto:boolean;renderedAt:number}){
  const {t,locale}=useTranslation();
  const router=useRouter();
  const truck=vehicles[0];
  const [preferredId,setPreferredId]=React.useState(null as string|null);
  const [controlsReady,setControlsReady]=React.useState(false);
  const [busy,setBusy]=React.useState(false),[editing,setEditing]=React.useState(false);
  const [signal,setSignal]=React.useState(null as CapacityMapSignal|'DUTY'|null);
  const [refreshError,setRefreshError]=React.useState('');
  const [captured,setCaptured]=React.useState(null as DriverLocation|null);
  // Keep SSR actions disabled until the initial local-state reset has finished.
  React.useEffect(()=>{setRefreshError('');setCaptured(null);setSignal(null);setEditing(false);setControlsReady(true);},[truck?.id,truck?.assigned_driver?.id]);
  const latest=truck?latestByVehicle.get(truck.id):undefined;
  const localEnded=useTripTimeReached(latest?.capacity_area_until);
  const available=Boolean(latest&&!localEnded&&latest.status!=='OFF_DUTY');
  const availableSpace=availableSpacePercent(latest?.status,latest?.available_percent,latest?.available_percent_reported_at);
  const configured=Boolean(truck?.duty_configuration_available&&!localEnded);
  const phoneSelected=capacityLocationSource(truck?.location_selection)==='MOBILE';
  const unselected=capacityLocationSource(truck?.location_selection)===null;
  const fix=React.useMemo(()=>{
    const published=(locationSourceLabel(latest?.location_source)&&latest?.location_lat!=null&&latest?.location_lng!=null?{lat:Number(latest.location_lat),lng:Number(latest.location_lng),radius:Number(latest.location_precision_km)||20,area:latest.location_area||'',updatedAt:latest.location_updated_at||''}:null);
    return selectedCapacityFix({selection:truck?.location_selection,published,publishedSource:latest?.location_source,exampleSource:latest?.example_location_source,simulated:latest?.location_is_demo,phone:truck?.driver_location,captured});
  },[latest,truck?.location_selection,truck?.driver_location,captured]);
  const {location}=fix;
  const staleLocation=locationOutOfDate(location?.updatedAt,renderedAt);
  const {refreshing,refreshLocation}=useCapacityPhoneLocation({vehicleId:truck?.id||'',driverId:truck?.assigned_driver?.id||'',
    source:capacityLocationSource(truck?.location_selection),canLocate:Boolean(truck),available,
    paused:Boolean(signal||editing||busy),radius:location?.radius,
    // Do not set captured: it records the driver's deliberate fresh fix for duty.
    onManualStart:()=>setRefreshError(''),onError:setRefreshError,
    onSaved:()=>{setRefreshError('');router.refresh();}});
  const regular=React.useMemo(()=>preferredCoverage.filter(signal=>signal.vehicle_id===truck?.id&&signal.driver_user_id===truck?.assigned_driver?.id),[preferredCoverage,truck?.id,truck?.assigned_driver?.id]);
  const reportedSource=capacityPositionSourceLabel({source:fix.source,exampleSource:fix.exampleSource,simulated:fix.simulated,latitude:location?.lat,longitude:location?.lng});
  const readyForDuty=available||configured&&(phoneSelected?Boolean(captured):!unselected&&Boolean(location));
  const coverage:ReturnType<typeof driverPreferredCoverage>=React.useMemo(()=>driverPreferredCoverage(regular,latest),[regular,latest]);
  const chosen=coverage.length===1?coverage[0]:coverage.find(item=>item.id===preferredId);
  const groupLabel=preferredCoverageGroupLabel(coverage.some(item=>item.geometry==='ROUTE'),coverage.some(item=>item.geometry==='RADIUS'));
  const preferredLabel=chosen?.geometry==='RADIUS'?'Preferred area':chosen||!coverage.length?'Preferred route':groupLabel;
  const planned:import('@/lib/trip-plan').TripLeg|undefined=latest?.planned_legs?.[0];
  const departure=routeReportTime(planned?.starts??null,locale);
  const arrival=routeReportTime(planned?.ends??null,locale);
  const estimateUpdated=routeReportTime(planned?.space_updated_at??null,locale);
  const hasPlan=Boolean(planned&&planned.route_points.length>=2);
  const openSignal=React.useCallback((next:CapacityMapSignal|'DUTY',preferredId?:string)=>{
    if(!controlsReady||busy||refreshing||next==='PLANNED'&&!hasPlan)return;
    setPreferredId(preferredId||null);setEditing(false);setSignal(next);
  },[controlsReady,busy,refreshing,hasPlan]);
  const mapSignal=signal==='DUTY'?null:signal;
  const markerCarriesSpace=Boolean(location&&available&&availableSpace!==null&&!unselected);
  const capacityAge=latest?localizedSavedUpdate(latest.updated_at,t,'capacity',renderedAt):undefined;
  const savedMap=React.useMemo(()=>location||coverage.length||available&&latest.capacity_area_until||available&&latest.availability_geometry==='ROUTE'&&latest.current_route_points?.length>=2?<CapacityLocationMap
    local={available&&latest.capacity_area_until?localOffer(latest):null}
    vehicle={{configuration:truck?.cargo_configuration||truck?.category||'',space:available?availableSpace:null,updated:capacityAge}}
    focusedSignal={mapSignal} focusedPreferredId={mapSignal==='RECURRING'?chosen?.id:undefined} controlsAboveMap showTruckLabel={false} onSelectSignal={openSignal} additionalRoutes={ownerMapRoutes(latest).filter(item=>item.kind==='leg')} center={location} source={fix.source} exampleSource={fix.exampleSource} simulated={fix.simulated} radiusKm={location?.radius||0} availabilityStatus={available?latest.status:'OFF_DUTY'} routePoints={available&&latest.availability_geometry==='ROUTE'?latest.current_route_points||[]:[]} regularSignals={coverage}/>:<PublicCapacityMap items={[]} viewer={null} selectedId={null} onSelect={()=>{}} onDeselect={()=>{}}/>,[location,coverage,chosen?.id,available,latest,fix,openSignal,mapSignal,truck?.cargo_configuration,truck?.category,availableSpace,capacityAge]);
  if(!truck)return <section className="restricted-duty-panel"><div className="empty-state"><Truck aria-hidden="true"/><Text message="No vehicle is assigned to your driver account. Ask your fleet owner to assign one."/></div></section>;
  function close(){if(!busy&&!refreshing){setEditing(false);setSignal(null);}}
  return <section className={`capacity-console capacity-summary-console restricted-duty-panel ${styles.console}`} data-testid="capacity-summary">
   <section className={`capacity-saved-summary driver-map-summary ${styles.workspace}`} data-testid="restricted-driver-map">
    <header className={markerCarriesSpace?'sr-only':'capacity-summary-map-header'}>
      <div className={styles.statusStrip}>
        <strong>{available?<Text message={availableSpace===null?'Available space not reported':'Available space: {percent}%'} values={availableSpace===null?undefined:{percent:availableSpace}}/>:<StatusPill status="OFF_DUTY"/>}</strong>
        {latest?<span>{localizedSavedUpdate(latest.updated_at,t,'capacity',renderedAt)}</span>:null}
        {unselected?<span><Text message="Choose GPS or Phone"/></span>:null}
      </div>
    </header>
    <DriverSignalTools label="Vehicle duty and location" disabled={!controlsReady||busy||refreshing} actions={[
      {key:available?'OFF':'ON',label:'Duty status',open:()=>openSignal('DUTY')},
      available&&{key:'CAPACITY',label:'Current capacity',open:()=>openSignal('CAPACITY')},
      hasPlan&&{key:'PLANNED',label:'Planned route',open:()=>openSignal('PLANNED')},
      {key:'LOCATION',label:'Location',open:()=>openSignal('LOCATION')},
      coverage.length>0&&{key:'RECURRING',label:coverage.length>1?groupLabel:preferredLabel,open:()=>openSignal('RECURRING')},
      !latest?.capacity_area_until&&{key:'PHOTO',render:disabled=><ProviderCargoSpacePhoto key={truck.id} disabled={disabled} vehicleId={truck.id}
        driverVehicleLabel={`${truck.make} · ${truck.model}`} canUpload={canUploadPhoto} canRemove={false}/>},

    ]}/>
    <div className="capacity-summary-layout">{savedMap}{tracking}</div>
    {location?<div className={styles.locationLine}>
      <LocateFixed aria-hidden="true"/>
      <span>{locationAreaLabel(location.area||'',t)||t('Approximate location')}{markerCarriesSpace?<small className={styles.capacityAge}>{capacityAge}</small>:null} · {reportedSource?<><Text message={reportedSource}/> · </>:null}{location.radius}<Text message=" km"/> · {staleLocation?<b className={styles.outdated}><Text message="Location out of date"/></b>:localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</span>
      {staleLocation&&phoneSelected&&available?<button type="button" className="button" aria-label={t('Refresh vehicle location')} title={t('Refresh vehicle location')} onClick={()=>void refreshLocation()} disabled={!controlsReady||busy||refreshing||Boolean(signal)}><RefreshCw aria-hidden="true"/></button>:null}
      {staleLocation&&refreshError?<span role="alert"><FeedbackText message={refreshError} fallback="Vehicle location could not be saved."/></span>:null}
    </div>:null}
    {signal?<CapacityEditDialog
      title={signal==='DUTY'?'Duty status':signal==='LOCATION'?'Approximate location':signal==='RECURRING'?preferredLabel:signal==='PLANNED'?'Planned route':'Current capacity'}
      truck={`${truck.make} · ${truck.model}`}
      busy={busy||refreshing}
      onClose={close}
      focusKey={editing?'edit':'review'+(chosen?.id||'')} mapReview={Boolean(mapSignal&&!editing)}
    >
      {signal==='LOCATION'&&editing?<DriverCapacityLocationEditor vehicleId={truck.id} location={location} publishedSource={typeof fix.source==='string'?fix.source:null} onDuty={available} onBusyChange={setBusy} onCancel={()=>setEditing(false)} onSaved={(_mode,value)=>{setRefreshError('');setCaptured(value);setSignal(null);setEditing(false);router.refresh();}}/>:<>
        <div className={`capacity-signal-dialog-body ${styles.signalReview}`}>
          {signal==='DUTY'?<>
            <StatusPill status={available?'AVAILABLE':'OFF_DUTY'}/>
            <p><Text message="Fleet-managed capacity"/></p>
            {!readyForDuty?<p><Text message={!configured?'Ask your fleet owner to set up capacity before going On Duty.':phoneSelected?'Refresh the vehicle location before going On Duty.':'Choose GPS or Phone'}/></p>:null}
          </>:signal==='LOCATION'?location?<>
            <p className={styles.reviewValue}>{locationAreaLabel(location.area||'',t)||t('Approximate location')}</p>
            <p>{reportedSource?t(reportedSource)+' · ':''}<Text message="Within {distance} km" values={{distance:location.radius}}/></p>
            {staleLocation?<p className={styles.outdated}><Text message="Location out of date"/></p>:null}
            <p className="meta">{localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</p>
          </>:<p><Text message="No driver location shared yet"/></p>
          :signal==='PLANNED'?planned&&<article key={planned.route_id} className={styles.signalReview}>
              <p className={styles.reviewValue}>{plannedSpaceSummary(planned.reserved,t)}</p>
              {departure?<p className="meta"><Text message="Departs {time} EAT" values={{time:departure}}/></p>:null}
              {arrival?<p className="meta"><Text message="Arrives {time} EAT" values={{time:arrival}}/></p>:null}
              {!departure&&!arrival?<p className="meta"><Text message="Dates not provided"/></p>:null}
              <RouteStops kind="leg" compact labels={planned.route_points.map(point=>point.label)}/>
              <p><Text message={planned.inquiries?'Open to freight inquiries':'Route information only'}/></p>
              {estimateUpdated?<p className="meta"><Text message="Estimate updated {time} EAT" values={{time:estimateUpdated}}/></p>:null}
            </article>
          :signal==='RECURRING'?<DriverPreferredReview items={coverage} selected={chosen} onSelect={setPreferredId}/>
          :<><p><Text message="Fleet-managed capacity"/></p>
            {available?<><p className={styles.reviewValue}><Text message={availableSpace===null?'Available space not reported':'Available space: {percent}%'} values={availableSpace===null?undefined:{percent:availableSpace}}/></p>
              <p className="meta">{localizedSavedUpdate(latest.updated_at,t,'capacity',renderedAt)}</p>
              <SavedCapacityConditions current={latest}/>
            </>:null}
          </>}
        </div>
        <footer className="capacity-signal-dialog-footer">
          <button type="button" className="button secondary" disabled={busy||refreshing} onClick={close}><Text message="Close"/></button>
          {signal==='DUTY'?<form action="/api/capacity/duty" method="post">
            <input type="hidden" name="vehicleId" value={truck.id}/>
            {!available?<><input type="hidden" name="onDuty" value="on"/><input type="hidden" name="locationArea" value={captured?.area||''}/><input type="hidden" name="approximateLat" value={captured?.lat??''}/><input type="hidden" name="approximateLng" value={captured?.lng??''}/><input type="hidden" name="locationPrecisionKm" value={captured?captured.radius:''}/><input type="hidden" name="locationSource" value={captured?'DEVICE_OBSCURED':''}/></>:null}
            <button className="button" disabled={busy||refreshing||!readyForDuty}><Text message={available?'Go Off Duty':'Go On Duty'}/></button>
          </form>:signal==='LOCATION'?<button type="button" className="button" onClick={()=>setEditing(true)}><Text message="Edit"/></button>:null}
        </footer>
      </>}
    </CapacityEditDialog>:null}
   </section>
  </section>;
}

// Receiving a shift is independent of permission to start Tracking.
function DriverWorkActions({vehicleId,trackingActorId}:{vehicleId:string;trackingActorId?:string}){
  return <>
    {trackingActorId&&<DriverActiveShipments key={trackingActorId+':'+vehicleId} actorId={trackingActorId} vehicleId={vehicleId}/>}
    <FleetShifts key={vehicleId} position="driver" vehicleId={vehicleId}/>
  </>;
}

export function DriverCapacityHome({ trackingActorId, setup, practice, review,vehicles, capacities, preferredCoverage, access, ownsFleet=false, canUploadPhoto, query, renderedAt }: { trackingActorId?:string;setup?:{action:'add'|'assign';href:string};practice?:React.ReactNode;review?:import('@/lib/capacity-reviews').CapacityReview;vehicles: any[]; capacities: any[]; preferredCoverage:any[]; access:any; ownsFleet?:boolean; canUploadPhoto:boolean; query: Record<string,string|undefined>; renderedAt:number }) {
  const latestByVehicle = new Map<string,any>();
  for (const capacity of capacities) if (!latestByVehicle.has(capacity.vehicle_id)) latestByVehicle.set(capacity.vehicle_id,capacity);
  const vehicleOptions = vehicles.map(vehicle => ({ id:String(vehicle.id), label:String(vehicle.label), make:String(vehicle.make||''), model:String(vehicle.model||''), cargoConfiguration:String(vehicle.cargo_configuration||vehicle.category||''), plate:String(vehicle.plate||''), platformNumber:String(vehicle.platform_number||''), driver:vehicle.assigned_driver||null, driverLocation:vehicle.driver_location||null, locationSelection:vehicle.location_selection,dutyConfigured:vehicle.duty_configuration_available===true, current:latestByVehicle.get(vehicle.id) || null }));
  const restricted=access?.kind==='COMPANY'&&!access.can_manage_capacity;
  const tracking=vehicles.length===1?<DriverWorkActions vehicleId={vehicles[0].id} trackingActorId={trackingActorId}/>:null;
  if(!vehicles.length){
    const adding=setup?.action==='add';
    return <div className="page capacity-home-page">
      <section className={`capacity-saved-summary driver-map-summary ${styles.firstUse}`}>
        <PublicCapacityMap items={[]} viewer={null} selectedId={null} onSelect={()=>{}} onDeselect={()=>{}}/>
        <section className={`driver-empty-fleet ${styles.setupCard}`}>
          <Truck aria-hidden="true"/>
          <div className={styles.setupCopy}>
            <h1><Text message={adding?'No vehicles added yet.':'No vehicle assigned'}/></h1>
            <p><Text message={!setup?'Ask your fleet owner to assign your vehicle.':adding?
              'Add your vehicle to start reporting available space.':'Choose the vehicle you drive to report available space.'}/></p>
          </div>
          <div className={styles.setupActions}>
            {setup&&<Link className="button" href={setup.href}><Text message={adding?'Add vehicle':'Choose a vehicle'}/></Link>}
            {practice}
          </div>
        </section>
      </section>
    </div>;
  }
  return <div className="page capacity-home-page">
    <h1 className="sr-only"><Text message="Capacity management"/></h1>
    {query.error?<div className="alert error capacity-home-error" role="alert"><FeedbackText message={query.error} fallback="Could not load this page. Please try again."/></div>:null}
    {vehicles.length===1&&vehicles[0].publication_status==='LIVE'&&vehicles[0].external_sharing_permitted===false?<p className="permission-note"><Text message="This vehicle stays private until ownership or permission to use it is verified."/></p>:null}
    <Localized as="section" copy={["aria-label"]} className="driver-home-section driver-capacity-workspace" aria-label="Capacity management">
    {restricted?<RestrictedAvailability tracking={tracking} vehicles={vehicles} latestByVehicle={latestByVehicle} preferredCoverage={preferredCoverage} canUploadPhoto={canUploadPhoto} renderedAt={renderedAt}/>:<CapacityForm driverWorkspace tracking={tracking} ownsVehicle={ownsFleet} review={review} vehicles={vehicleOptions} lockVehicleSelection preferredCoverage={preferredCoverage} returnTo="/app/home" canManagePreferredCoverage={ownsFleet||access?.kind==='SELF_MANAGED'} canUploadPhoto={canUploadPhoto} canRemovePhoto={ownsFleet||access?.kind==='SELF_MANAGED'} renderedAt={renderedAt}/>}
    </Localized>
  </div>;
}
