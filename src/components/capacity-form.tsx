"use client";
import {capacitySetupSteps,nextCapacitySetup} from '@/lib/capacity-setup.js';
import {capacityLocationSource,selectedCapacityFix} from '@/lib/capacity-location-selection.js';
import {capacitySharingMode,capacitySharingLabel} from '@/lib/capacity-sharing';



import {Text,FeedbackText,Localized,useTranslation} from '@/components/localization';
import {DisclosureSummary} from '@/components/disclosure-summary';
import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarDays, Gauge, MapPinned, RefreshCw, Repeat2, Shield, Truck } from 'lucide-react';
import { vehicleConfigurationImage } from '@/lib/vehicle-configurations';
import { nextCapacityPrivacyRadius } from '@/lib/location-privacy.js';
import {localizedSavedUpdate} from '@/lib/i18n/update-label.js';
import {capacityCoverageLabel} from '@/lib/capacity-coverage-label.js';
import {CapacityCoverageIndicators} from './capacity-coverage-indicators';
import { readDriverLocation, saveDriverLocation, type DriverLocation } from '@/lib/capacity-editor-client';
import {ownerMapRoutes} from '@/lib/trip-plan';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';
import { CapacityLocationMap, type CapacityMapSignal } from './capacity-location-map';
import {RouteStops} from './route-stops';
import {TripPlanEditor} from './trip-plan';
import { CapacityMarketPlanning } from './capacity-market-planning';
import { CapacityEditDialog } from './capacity-edit-dialog';
import { CapacitySignalEditor, type CapacitySnapshot, type RegularSignal } from './capacity-signal-editor';
import {DriverCapacityLocationEditor} from './driver-capacity-location-editor';
import {ProviderCargoSpacePhoto} from './cargo-space-photo-panel';
import {capacityPositionSourceLabel} from '@/lib/location-source.js';
import {availableSpacePercent,emptyShipmentPreferenceLabel,routeReportTime} from '@/lib/capacity-space-estimate.js';
import type {CapacityReview} from '@/lib/capacity-reviews';
import {capacityLoadPreference} from '@/lib/capacity-load-preferences';
import driverStyles from './driver-capacity-home.module.css';

type VehicleOption={id:string;label:string;make:string;model:string;cargoConfiguration:string;plate:string;platformNumber?:string;driver?:{id:string;name:string}|null;driverLocation?:DriverLocation|null;locationSelection?:{source:string;selectedAt:string};current?:CapacitySnapshot|null;dutyConfigured?:boolean};
type EditSection='CAPACITY'|'SHARING'|'RECURRING'|'LOCATION';
type DriverSignal=CapacityMapSignal|'SHARING';
const editorTitles={CAPACITY:'Current capacity',SHARING:'Capacity sharing',RECURRING:'Preferred route',LOCATION:'Approximate location'};

function snapshotLocation(current?:CapacitySnapshot|null):DriverLocation|null{
  return current?.location_lat!=null&&current.location_lng!=null?{lat:Number(current.location_lat),lng:Number(current.location_lng),radius:Number(current.location_precision_km)||20,area:current.location_area||'',updatedAt:current.location_updated_at||''}:null;
}

export function CapacityForm({vehicles,initialVehicleId,allowDeviceLocation=true,lockVehicleSelection=false,showTruckIdentity=true,review,ownsVehicle=false,preferredCoverage=[],returnTo='/app/home',canManagePreferredCoverage=false,canUploadPhoto,canRemovePhoto=false,driverWorkspace=false,renderedAt}:{vehicles:VehicleOption[];initialVehicleId?:string;allowDeviceLocation?:boolean;lockVehicleSelection?:boolean;showTruckIdentity?:boolean;review?:CapacityReview;ownsVehicle?:boolean;preferredCoverage?:RegularSignal[];returnTo?:string;canManagePreferredCoverage?:boolean;canUploadPhoto:boolean;canRemovePhoto?:boolean;driverWorkspace?:boolean;renderedAt:number}){
  const {t,locale}=useTranslation();
  const router=useRouter();
  const [controlsReady,setControlsReady]=React.useState(false);
  React.useEffect(()=>{setControlsReady(true);},[]);
  const [syncing,startSync]=React.useTransition();
  const [vehicleId,setVehicleId]=React.useState(initialVehicleId||vehicles[0]?.id||'');
  const selectedVehicle=vehicles.find(vehicle=>vehicle.id===vehicleId)||vehicles[0];
  const selectedId=selectedVehicle?.id||'';
  const expectedDriverId=selectedVehicle?.driver?.id||'';
  const current=selectedVehicle?.current;
  const availableSpace=availableSpacePercent(current?.status,current?.available_percent,current?.available_percent_reported_at);
  const loadLabel=emptyShipmentPreferenceLabel(availableSpace,capacityLoadPreference(current?.status,current?.accepts_full_load,current?.accepts_partial_load));
  const [editSection,setEditSection]=React.useState(null as EditSection|null);
  const [reviewSignal,setReviewSignal]=React.useState(null as DriverSignal|null);
  const [planning,setPlanning]=React.useState(false);
  const [removedPreferredIds,setRemovedPreferredIds]=React.useState(()=>new Set<string>());
  const [busy,setBusy]=React.useState(false);
  const [refreshing,setRefreshing]=React.useState(false);
  const [notice,setNotice]=React.useState(null as {text:string;error?:boolean}|null);
  const [localLocation,setLocalLocation]=React.useState(null as {vehicleId:string;value:DriverLocation}|null);
  const requestActive=React.useRef(false);
  const activeVehicle=React.useRef(selectedId);activeVehicle.current=selectedId;
  const lastAutomaticRefresh=React.useRef({vehicleId:'',at:0});
  const phoneSelected=capacityLocationSource(selectedVehicle?.locationSelection)==='MOBILE';
  const unselected=capacityLocationSource(selectedVehicle?.locationSelection)===null;
  const canReadPhone=allowDeviceLocation&&phoneSelected;
  const fix=React.useMemo(()=>selectedCapacityFix({selection:selectedVehicle?.locationSelection,
    published:snapshotLocation(current),publishedSource:current?.location_source,exampleSource:current?.example_location_source,simulated:current?.location_is_demo,phone:selectedVehicle?.driverLocation,
    captured:localLocation?.vehicleId===selectedId?localLocation.value:null}),
    [current,localLocation,selectedId,selectedVehicle?.driverLocation,selectedVehicle?.locationSelection]);
  const {location}=fix;
  const sourcePosition={source:fix.source,exampleSource:fix.exampleSource,simulated:fix.simulated,latitude:location?.lat,longitude:location?.lng};
  const reportedSource=capacityPositionSourceLabel(sourcePosition);
  const scopedPreferredCoverage:RegularSignal[]=React.useMemo(()=>selectedId&&expectedDriverId?preferredCoverage.filter(signal=>signal.vehicle_id===selectedId&&signal.driver_user_id===expectedDriverId&&!removedPreferredIds.has(signal.id)).slice(0,1):[],[preferredCoverage,selectedId,expectedDriverId,removedPreferredIds]);
  const regularSignals=React.useMemo(()=>scopedPreferredCoverage.filter(signal=>signal.geometry==='RADIUS'?signal.area_boundary?.length>=3:signal.route_points?.length>=2),[scopedPreferredCoverage]);
  // Opening or typing in a dialog must not refit the saved map's bounds.
  const hasCoverage=Boolean(current?.availability_geometry==='ROUTE'&&(current.current_route_points?.length||0)>=2||regularSignals.length);
  const onDuty=Boolean(current&&current.status!=='OFF_DUTY');
  const needsRouteReview=useTripTimeReached(onDuty&&expectedDriverId&&current?.availability_geometry==='ROUTE'&&(current.current_route_points?.length??0)>=2?current.journey_end_at:null);
  const openSignal=React.useCallback((signal:DriverSignal)=>{
    if(!controlsReady||refreshing||syncing)return;
    if(driverWorkspace||signal==='PLANNED'){
      if(signal==='PLANNED'&&(!onDuty||!expectedDriverId))return;
      setReviewSignal(signal);
    }else setEditSection(signal);
  },[controlsReady,refreshing,syncing,driverWorkspace,onDuty,expectedDriverId]);
  const savedMap=React.useMemo(()=>location||hasCoverage?<CapacityLocationMap controlsAboveMap={driverWorkspace} showTruckLabel={!driverWorkspace} onSelectSignal={driverWorkspace?openSignal:undefined} additionalRoutes={ownerMapRoutes(current)} key={selectedId} center={location} source={fix.source} exampleSource={fix.exampleSource} simulated={fix.simulated} radiusKm={location?.radius||0} routePoints={current?.availability_geometry==='ROUTE'?current.current_route_points||[]:[]} regularSignals={regularSignals} availabilityStatus={current?.status}/>:null,[location,fix,hasCoverage,current,regularSignals,selectedId,driverWorkspace,openSignal]);


  async function refreshLocation(radius=nextCapacityPrivacyRadius(location?.radius),automatic=false){
    if(requestActive.current||!canReadPhone||!onDuty)return;
    requestActive.current=true;setRefreshing(true);if(!automatic)setNotice(null);
    const target=selectedId;
    try{
      const saved=await saveDriverLocation(target,await readDriverLocation(radius));
      if(activeVehicle.current===target){setLocalLocation({vehicleId:target,value:saved});if(!automatic)setNotice({text:'Approximate vehicle location saved.'});}
    }catch(reason){if(!automatic&&activeVehicle.current===target)setNotice({text:reason instanceof Error?reason.message:'Vehicle location could not be saved.',error:true});}
    finally{requestActive.current=false;setRefreshing(false);}
  }
  React.useEffect(()=>{
    if(!canReadPhone||!onDuty||editSection||reviewSignal)return;
    const refreshWhenDue=()=>{
      if(document.visibilityState!=='visible'||requestActive.current)return;
      const last=lastAutomaticRefresh.current;
      if(last.vehicleId===selectedId&&Date.now()-last.at<600_000)return;
      lastAutomaticRefresh.current={vehicleId:selectedId,at:Date.now()};
      void refreshLocation(nextCapacityPrivacyRadius(location?.radius),true);
    };
    refreshWhenDue();
    const interval=window.setInterval(refreshWhenDue,60_000);
    document.addEventListener('visibilitychange',refreshWhenDue);
    return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',refreshWhenDue);};
  },[canReadPhone,onDuty,selectedId,editSection,reviewSignal,location?.radius]);
  React.useEffect(()=>{
    if(expectedDriverId)return;
    setReviewSignal((signal:DriverSignal|null)=>signal==='RECURRING'||signal==='PLANNED'?null:signal);
    setEditSection((section:EditSection|null)=>section==='RECURRING'?null:section);
  },[expectedDriverId]);
  React.useEffect(()=>{if(!notice)return;const timeout=window.setTimeout(()=>setNotice(null),4500);return()=>window.clearTimeout(timeout);},[notice]);

  function close(){if(!busy){setPlanning(false);setEditSection(null);setReviewSignal(null);}}
  function cancelEdit(){if(driverWorkspace&&reviewSignal&&!busy){setPlanning(false);setEditSection(null);}else close();}
  function saved(message='Current capacity saved.'){
    setBusy(false);setPlanning(false);setEditSection(null);setReviewSignal(null);setNotice({text:message});startSync(()=>router.refresh());
  }
  if(!selectedVehicle)return <div className="empty-state"><Text message="No active vehicle is assigned to this account."/></div>;
  const setupFacts={assigned:Boolean(selectedVehicle.driver),source:capacityLocationSource(selectedVehicle.locationSelection),reported:Boolean(location),hasOffer:Boolean(selectedVehicle.dutyConfigured||current&&current.status!=='OFF_DUTY'),canPublish:true,ownsVehicle,drives:allowDeviceLocation};
  const setup=nextCapacitySetup(setupFacts);
  const awaitingReview=review?.vehicleId===selectedId;
  const availabilityDisplay=!current?t('Not set'):current.status==='OFF_DUTY'?t('Off Duty'):availableSpace===null?t('Available space not reported'):t('Available space: {percent}%',{percent:availableSpace});
  const planned=onDuty?capacityCoverageLabel('current',current?.availability_geometry,current?.current_route_points):null;
  const regular:RegularSignal|undefined=regularSignals[0];
  const preferred=capacityCoverageLabel('preferred',regular?.geometry,regular?.geometry==='ROUTE'?regular.route_points:regular?.area_boundary);
  const regularArea=preferred==='Preferred area';
  const regularTitle=regularArea?'Preferred area':'Preferred route';
  const regularValue=regularSignals[0]?(regularArea?'Area':'Route'):'None';
  const sharingValue=capacitySharingLabel(capacitySharingMode(current?.sharing_mode,current?.visibility));
  const sharingDisplay=t(sharingValue),regularDisplay=t(regularValue);
  const requestedSignal=(editSection||reviewSignal) as DriverSignal|null;
  const missingSignalAssignment=!expectedDriverId&&(requestedSignal==='RECURRING'||requestedSignal==='PLANNED');
  const activeSignal=missingSignalAssignment?null:requestedSignal;
  const routePoints=current?.current_route_points||[];
  const showDriverReview=driverWorkspace&&reviewSignal&&reviewSignal!=='PLANNED'&&!editSection;
  const canEditReview=reviewSignal==='CAPACITY'||reviewSignal==='LOCATION'&&allowDeviceLocation
    ||reviewSignal==='RECURRING'&&canManagePreferredCoverage&&Boolean(expectedDriverId);
  const truckLabel=`${selectedVehicle.make} ${selectedVehicle.model} · ${selectedVehicle.platformNumber||selectedVehicle.label}`;
  return <div className={`capacity-console capacity-summary-console${driverWorkspace?` ${driverStyles.console}`:''}`} data-testid="capacity-summary">
    {setup?<details className="meta"><DisclosureSummary><Text message={setup}/></DisclosureSummary><ul>{capacitySetupSteps(setupFacts).map(step=><li key={step.label}><Text message={step.label}/> · <Text message={step.done?'Done':'To do'}/></li>)}</ul></details>:null}
    {awaitingReview?<div className="alert warning"><Text message="Review available space after loading"/> <button type="button" className="button secondary small" onClick={()=>openSignal('CAPACITY')}><Text message="Review available space"/></button></div>:null}
    {needsRouteReview?<button className="button secondary small" disabled={!controlsReady||refreshing||syncing} type="button" onClick={()=>openSignal('PLANNED')}><CalendarDays aria-hidden="true"/><Text message="Review route timing"/></button>:null}
    {!showTruckIdentity&&(planned||preferred||current)?<div className="capacity-vehicle-summary-row"><CapacityCoverageIndicators planned={planned} preferred={preferred}/>{current?<span className="capacity-saved-update">{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</span>:null}</div>:null}
    <section className={`capacity-saved-summary driver-map-summary${savedMap?'':' has-no-map'}${driverWorkspace?` ${driverStyles.workspace}`:''}`}>
      {driverWorkspace?<header className="capacity-summary-map-header">
        <div className={driverStyles.statusStrip}>
          <strong>{current?availabilityDisplay:<Text message="No capacity published yet"/>}</strong>
          {syncing?<span role="status"><Text message="Updating…"/></span>:current?<span>{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</span>:null}
        </div>
      </header>:showTruckIdentity?<header className="capacity-summary-map-header"><section className="capacity-truck-bar"><Image src={vehicleConfigurationImage(selectedVehicle.cargoConfiguration)} alt={t(selectedVehicle.cargoConfiguration||'Vehicle')} width={112} height={88}/><div className="capacity-truck-copy"><small><Text message="Current vehicle"/></small><strong>{selectedVehicle.make} {selectedVehicle.model}</strong><span>{selectedVehicle.platformNumber} · {t(selectedVehicle.cargoConfiguration||'Vehicle')} · {!current?<Text message="Not published"/>:<Text message={capacitySharingLabel(capacitySharingMode(current.sharing_mode,current.visibility))}/>}</span>{loadLabel?<span className="capacity-space-summary"><Text message={loadLabel}/></span>:null}<CapacityCoverageIndicators planned={planned} preferred={preferred}/>{current?<div className="capacity-saved-update">{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</div>:null}<span className="capacity-assigned-driver">{selectedVehicle.driver?t('Driver: {name}',{name:selectedVehicle.driver.name}):<Link href={`/app/fleet?vehicle=${selectedId}#driver-access`}><Text message="No driver assigned · Assign driver"/></Link>}</span></div>{lockVehicleSelection?null:<div className="form-group compact-truck-select"><label htmlFor="capacity-vehicle"><Truck aria-hidden="true"/><Text message="Vehicle"/></label><select id="capacity-vehicle" value={selectedId} disabled={!controlsReady||refreshing||syncing} onChange={event=>{setVehicleId(event.target.value);setNotice(null);}}>{vehicles.map(vehicle=><option value={vehicle.id} key={vehicle.id}>{vehicle.platformNumber} · {vehicle.make} {vehicle.model}</option>)}</select></div>}</section></header>:null}
      <Localized as="nav" copy={["aria-label"]} className="capacity-summary-toolrail" aria-label={driverWorkspace?"Capacity signals":"Edit capacity signals"} tabIndex={0}>
        <button
          type="button"
          onClick={()=>openSignal('CAPACITY')}
          disabled={!controlsReady||refreshing||syncing}
          aria-haspopup="dialog"
          aria-label={driverWorkspace?t('Current capacity'):t('Edit current capacity: {value}',{value:availabilityDisplay})}
          title={t('Current capacity · {value}',{value:availabilityDisplay})}
        >
          <Gauge aria-hidden="true"/>
          {driverWorkspace?<span><Text message="Current capacity"/></span>:<span><small><Text message="Current capacity"/></small><strong>{availabilityDisplay}</strong></span>}
        </button>
        {driverWorkspace&&onDuty&&expectedDriverId?<button type="button" disabled={!controlsReady||refreshing||syncing} onClick={()=>openSignal('PLANNED')} aria-haspopup="dialog"><CalendarDays aria-hidden="true"/><span><Text message="Planned route"/></span></button>:null}
        {onDuty?<button type="button" onClick={()=>openSignal('SHARING')} disabled={!controlsReady||refreshing||syncing} aria-haspopup="dialog" aria-label={driverWorkspace?t('Who can see it?'):t('Edit capacity sharing: {value}',{value:sharingDisplay})} title={t('Capacity sharing · {value}',{value:sharingDisplay})}><Shield aria-hidden="true"/><span><small><Text message={driverWorkspace?"Who can see it?":"Sharing"}/></small><strong>{sharingDisplay}</strong></span></button>:null}
        {canManagePreferredCoverage?<button type="button" onClick={()=>{if(expectedDriverId)openSignal('RECURRING');}} disabled={!expectedDriverId||!controlsReady||refreshing||syncing} aria-haspopup="dialog" aria-label={driverWorkspace?t(regularTitle):t(regularArea?'Edit preferred area: {value}':'Edit preferred route: {value}',{value:regularDisplay})} title={t(regularArea?'Preferred area · {value}':'Preferred route · {value}',{value:regularDisplay})}><Repeat2 aria-hidden="true"/><span><small><Text message={regularTitle}/></small><strong>{regularDisplay}</strong></span></button>:null}
        {allowDeviceLocation?<Localized as="button" copy={["aria-label","title"]} type="button" onClick={()=>openSignal('LOCATION')} disabled={!controlsReady||refreshing||syncing} aria-haspopup="dialog" aria-label={driverWorkspace?"Location":"Edit approximate location"} title="Approximate location"><MapPinned aria-hidden="true"/><span><small><Text message="Location"/></small><strong>{location?`${location.radius} km`:reportedSource?<Text message={reportedSource}/>:<Text message="Not set"/>}</strong></span></Localized>:<Link href={`${returnTo}?view=location`} aria-label="Manage location source" title="Manage location source"><MapPinned aria-hidden="true"/><span><small><Text message="Location"/></small><strong>{location?`${location.radius} km`:<Text message="Not set"/>}</strong></span></Link>}
      </Localized>
      <div className="capacity-summary-layout">{savedMap||<div className="capacity-map-empty">
        <MapPinned aria-hidden="true"/>
        <strong>{current?<Text message="No Driver location"/>:driverWorkspace?null:<Text message="No capacity published yet"/>}</strong>
        <span>{!current&&unselected?<Text message="Choose GPS or Phone"/>:!current?<Text message="Set availability, coverage and approximate location for this vehicle."/>:onDuty?allowDeviceLocation?<Text message="Add an approximate location to show this vehicle’s map."/>:<Text message="The assigned Driver can add an approximate location for this vehicle."/>:<Text message="Set capacity when this vehicle is ready to work."/>}</span>
        {!driverWorkspace&&(!current||!onDuty||allowDeviceLocation)?<button type="button" className="button" disabled={!controlsReady||refreshing||syncing} aria-haspopup="dialog" onClick={()=>setEditSection('CAPACITY')}>
          <Gauge aria-hidden="true"/><Text message="Set capacity"/>
        </button>:null}
      </div>}</div>
      {location?<Localized as="section" copy={["aria-label"]} className={`capacity-location-dock${canReadPhone&&onDuty?'':' capacity-location-dock--source'}`} aria-label="Approximate vehicle location controls"><MapPinned aria-hidden="true"/><span className="capacity-location-dock-copy"><strong>{location.area||'Approximate location'}</strong>{driverWorkspace?<small className="capacity-saved-update">{reportedSource?<><Text message={reportedSource}/> · </>:null}{localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</small>:<><small>{reportedSource?<Text message={reportedSource}/>:null}{reportedSource?' · ':''}{location.radius}<Text message=" km"/></small><small className="capacity-saved-update">{localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</small></>}</span>{allowDeviceLocation?<Localized as="button" copy={["aria-label","title"]} type="button" className="capacity-radius-action" aria-haspopup="dialog" aria-label={driverWorkspace?"Approximate location radius":"Edit approximate location"} title="Edit approximate location" onClick={()=>openSignal('LOCATION')} disabled={!controlsReady||refreshing||syncing}>{location.radius}<Text message=" km"/></Localized>:<Link className="capacity-radius-action" href={`${returnTo}?view=location`} aria-label="Manage location source" title="Manage location source">{location.radius}<Text message=" km"/></Link>}{canReadPhone&&onDuty?<Localized as="button" copy={["aria-label","title"]} type="button" className="button secondary" onClick={()=>void refreshLocation()} disabled={!controlsReady||refreshing||syncing} aria-label="Refresh vehicle location" title="Refresh vehicle location"><RefreshCw aria-hidden="true"/><span>{refreshing?<Text message="Updating…"/>:<Text message="Refresh"/>}</span></Localized>:null}</Localized>:null}
      {notice?<div className={`capacity-location-toast ${notice.error?'warning':'success'}`} role={notice.error?'alert':'status'} data-testid="capacity-location-state"><FeedbackText message={notice.text} fallback={notice.error?"Vehicle location could not be saved.":"Your request was completed."}/></div>:null}
    </section>
    {expectedDriverId?<ProviderCargoSpacePhoto key={selectedId} vehicleId={selectedId} canUpload={canUploadPhoto} canRemove={canRemovePhoto}/>:null}
    {activeSignal?<CapacityEditDialog
      title={activeSignal==='PLANNED'?'Planned route':activeSignal==='RECURRING'?regularTitle:activeSignal==='SHARING'&&driverWorkspace?'Who can see it?':editSection==='CAPACITY'&&planning?'Planned route':editorTitles[activeSignal]}
      truck={truckLabel}
      busy={busy}
      onClose={close}
      focusKey={driverWorkspace?(showDriverReview?'review':'edit'):undefined}
    >
      {showDriverReview?<>
        <section className={`capacity-signal-dialog-body ${driverStyles.signalReview}`}>
          {reviewSignal==='CAPACITY'?<>
            <p className={driverStyles.reviewValue}>{current?availabilityDisplay:<Text message="No capacity published yet"/>}</p>
            {current?<p className="meta">{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</p>:null}
            {loadLabel?<p><Text message={loadLabel}/></p>:null}
            {onDuty&&routePoints.length>=2?<><h3><Text message="Current route"/></h3><RouteStops kind="current" compact labels={routePoints.map(point=>point.label)}/>
              {current?.journey_start_at&&current.journey_end_at?<p className="meta">{routeReportTime(current.journey_start_at,locale)} – {routeReportTime(current.journey_end_at,locale)} EAT</p>:null}
            </>:null}
          </>:reviewSignal==='RECURRING'?regular?regularArea?<ul>{regular.area_boundary.map((point,index)=><li key={index}>{point.label}</li>)}</ul>
            :<RouteStops kind="regular" compact labels={regular.route_points.map(point=>point.label)}/>
            :<p><Text message="No preferred route published."/></p>
          :reviewSignal==='LOCATION'?location?<>
            <p className={driverStyles.reviewValue}>{location.area||t('Approximate location')}</p>
            <p>{reportedSource?t(reportedSource)+' · ':''}<Text message="Within {distance} km" values={{distance:location.radius}}/></p>
            <p className="meta">{localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</p>
          </>:<p><Text message="No driver location shared yet"/></p>
          :<><p className={driverStyles.reviewValue}><Text message={sharingValue}/></p><p><Text message="Only the accounts you share with can see this vehicle."/></p></>}
        </section>
        <footer className="capacity-signal-dialog-footer">
          <button type="button" className="button secondary" onClick={close}><Text message="Close"/></button>
          {reviewSignal==='SHARING'&&canManagePreferredCoverage?<Link className="button" href="/app/network"><Text message="Manage vehicle sharing"/></Link>:null}
          {canEditReview?<button type="button" className="button" onClick={()=>setEditSection(reviewSignal as EditSection)}><Text message={reviewSignal==='CAPACITY'&&!current?'Set capacity':'Edit'}/></button>:null}
        </footer>
      </>:activeSignal==='PLANNED'?<TripPlanEditor key={`${selectedId}:${expectedDriverId}`} vehicle={selectedId} currentEndsAt={current?.journey_end_at} embedded onBusyChange={setBusy} onStart={()=>saved()} onDismiss={close} onCurrent={()=>{setReviewSignal('CAPACITY');setEditSection('CAPACITY');}}/>:
      editSection==='RECURRING'?<><CapacityMarketPlanning key={`${selectedId}:${expectedDriverId}`} vehicleId={selectedId} expectedDriverId={expectedDriverId} preferredCoverage={scopedPreferredCoverage} returnTo={returnTo} onBusyChange={setBusy} onSaved={geometry=>saved(geometry==='RADIUS'?'Preferred area saved.':'Preferred route saved.')} onRemoved={id=>{setRemovedPreferredIds((previous:Set<string>)=>new Set([...previous,id]));startSync(()=>router.refresh());}} onCancel={cancelEdit}/><a className="button secondary small" href={'/app/company-page?vehicle='+encodeURIComponent(selectedId)+'#preferred-corridors'}><Text message="Manage preferred routes"/></a></>:editSection==='LOCATION'?<>
<DriverCapacityLocationEditor key={selectedId} vehicleId={selectedId} location={location} publishedSource={typeof fix.source==='string'?fix.source:null} onDuty={onDuty} onBusyChange={setBusy} onCancel={cancelEdit} onSaved={(_mode,value)=>{if(value)setLocalLocation({vehicleId:selectedId,value});else setLocalLocation(null);saved('Phone location selected.');}}/></>:<CapacitySignalEditor key={`${selectedId}:${expectedDriverId}`} locationSetup={setup||undefined} reviewEvent={awaitingReview?review.eventId:undefined} section={editSection} hasAssignedDriver={Boolean(selectedVehicle.driver)} vehicleId={selectedId} current={current} location={location} allowDeviceLocation={canReadPhone} onPlanningChange={setPlanning} onBusyChange={setBusy} onSaved={()=>saved()} onCancel={cancelEdit} onRecheck={()=>{setBusy(false);setPlanning(false);setEditSection(null);setReviewSignal(null);setNotice(null);startSync(()=>router.refresh());}}/>}
    </CapacityEditDialog>:null}
  </div>;
}
