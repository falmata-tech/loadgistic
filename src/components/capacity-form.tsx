"use client";
import {capacitySetupSteps,nextCapacitySetup} from '@/lib/capacity-setup.js';
import {capacityLocationSource,selectedCapacityFix} from '@/lib/capacity-location-selection.js';
import {capacitySharingMode,capacitySharingLabel} from '@/lib/capacity-sharing';



import {Text,FeedbackText,Localized,useTranslation} from '@/components/localization';
import {DisclosureSummary} from '@/components/disclosure-summary';
import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {vehicleSharingHref} from '@/lib/fleet-navigation.js';
import { useRouter } from 'next/navigation';
import { CalendarDays, ChevronRight, Gauge, MapPinned, RefreshCw, Repeat2, Shield, Truck } from 'lucide-react';
import { vehicleConfigurationImage } from '@/lib/vehicle-configurations';
import {locationAreaLabel} from '@/lib/i18n/location-area-label.js';
import {locationOutOfDate} from '@/lib/domain.js';
import {localizedSavedUpdate} from '@/lib/i18n/update-label.js';
import {capacityCoverageLabel,preferredCoverageGroupLabel} from '@/lib/capacity-coverage-label.js';
import {SavedDispatchUpdates} from './capacity-dispatch-updates';
import {CapacityCoverageIndicators} from './capacity-coverage-indicators';
import {type DriverLocation} from '@/lib/capacity-editor-client';
import {useCapacityPhoneLocation} from '@/lib/use-capacity-phone-location';
import {driverPreferredCoverage,ownerMapRoutes} from '@/lib/trip-plan';
import {DriverPreferredReview} from './driver-preferred-review';
import {localOffer} from '@/lib/local-availability.js';
import {LocalOfferSummary} from './local-offer-summary';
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
import {availableSpacePercent,emptyShipmentPreferenceLabel,currentRouteSchedule} from '@/lib/capacity-space-estimate.js';
import type {CapacityReview} from '@/lib/capacity-reviews';
import {capacityLoadPreference} from '@/lib/capacity-load-preferences';
import {DriverSignalTools} from './driver-signal-tools';
import driverStyles from './driver-capacity-home.module.css';

type VehicleOption={id:string;label:string;make:string;model:string;cargoConfiguration:string;plate:string;platformNumber?:string;driver?:{id:string;name:string}|null;driverLocation?:DriverLocation|null;locationSelection?:{source:string;selectedAt:string};current?:CapacitySnapshot|null;dutyConfigured?:boolean};
type EditSection='CAPACITY'|'RECURRING'|'LOCATION';
type DriverSignal=CapacityMapSignal|'SHARING';
const editorTitles={CAPACITY:'Current capacity',RECURRING:'Preferred route',LOCATION:'Approximate location'};

function snapshotLocation(current?:CapacitySnapshot|null):DriverLocation|null{
  return current?.location_lat!=null&&current.location_lng!=null?{lat:Number(current.location_lat),lng:Number(current.location_lng),radius:Number(current.location_precision_km)||20,area:current.location_area||'',updatedAt:current.location_updated_at||''}:null;
}

function savedLoadLabel(space:number|null,current?:CapacitySnapshot|null){
  return emptyShipmentPreferenceLabel(space,capacityLoadPreference(current?.status,current?.accepts_full_load,current?.accepts_partial_load));
}

// The saved facts are the same for a fleet operator and their assigned
// driver. The surrounding dialog owns the separate editing permissions.
export function SavedCapacityConditions({current}:{current:CapacitySnapshot}){
  const {locale}=useTranslation();
  if(current.status==='OFF_DUTY')return null;
  const space=availableSpacePercent(current.status,current.available_percent,current.available_percent_reported_at);
  const load=savedLoadLabel(space,current);
  const stops=current.accepts_multi_pick&&current.accepts_multi_drop?'Accepts multiple pickups and drops'
    :current.accepts_multi_pick?'Accepts multiple pickups':current.accepts_multi_drop?'Accepts multiple drops':null;
  const local=current.capacity_area_until?localOffer(current):null;
  const points=current.current_route_points||[];
  const {sharedDate,departure,arrival}=currentRouteSchedule(current.journey_start_at,current.journey_end_at,locale);
  return <>
    {load?<p><Text message={load}/></p>:null}
    {stops?<p><Text message={stops}/></p>:null}
    {current.operations_until&&<SavedDispatchUpdates current={current}/>}
    {local&&<><h3><Text message="Local availability"/></h3><LocalOfferSummary offer={local}/></>}
    {points.length>=2?<><h3><Text message="Current route"/></h3>
      <RouteStops kind="current" compact labels={points.map(point=>point.label)}/>
      {departure&&arrival?<p className="meta">{sharedDate?sharedDate+' · ':''}{departure} – {arrival} EAT</p>
        :departure?<p className="meta"><Text message="Departs {time} EAT" values={{time:departure}}/></p>
        :arrival?<p className="meta"><Text message="Arrives {time} EAT" values={{time:arrival}}/></p>:null}
    </>:null}
  </>;
}

export function CapacityForm({vehicles,initialVehicleId,allowDeviceLocation=true,lockVehicleSelection=false,showTruckIdentity=true,review,ownsVehicle=false,preferredCoverage=[],returnTo='/app/home',locationSourceHref,canManagePreferredCoverage=false,canUploadPhoto,canRemovePhoto=false,driverWorkspace=false,tracking,renderedAt}:{tracking?:React.ReactNode;vehicles:VehicleOption[];initialVehicleId?:string;allowDeviceLocation?:boolean;lockVehicleSelection?:boolean;showTruckIdentity?:boolean;review?:CapacityReview;ownsVehicle?:boolean;preferredCoverage?:RegularSignal[];returnTo?:string;locationSourceHref?:string;canManagePreferredCoverage?:boolean;canUploadPhoto:boolean;canRemovePhoto?:boolean;driverWorkspace?:boolean;renderedAt:number}){
  const {t}=useTranslation();
  const router=useRouter();
  const [preferredId,setPreferredId]=React.useState(null as string|null);
  const [compactFleet,setCompactFleet]=React.useState(false);
  React.useEffect(()=>{
    if(driverWorkspace)return;
    const phone=window.matchMedia('(max-width: 760px)');
    const sync=()=>setCompactFleet(phone.matches);
    sync();
    phone.addEventListener('change',sync);
    return ()=>phone.removeEventListener('change',sync);
  },[driverWorkspace]);
  const [controlsReady,setControlsReady]=React.useState(false);
  React.useEffect(()=>{setControlsReady(true);},[]);
  const [syncing,startSync]=React.useTransition();
  const [vehicleId,setVehicleId]=React.useState(initialVehicleId||vehicles[0]?.id||'');
  const selectedVehicle=vehicles.find(vehicle=>vehicle.id===vehicleId)||vehicles[0];
  const selectedId=selectedVehicle?.id||'';
  const expectedDriverId=selectedVehicle?.driver?.id||'';
  const current=selectedVehicle?.current;
  const availableSpace=availableSpacePercent(current?.status,current?.available_percent,current?.available_percent_reported_at);
  const loadLabel=savedLoadLabel(availableSpace,current);
  const [editSection,setEditSection]=React.useState(null as EditSection|null);
  const [reviewSignal,setReviewSignal]=React.useState(null as DriverSignal|null);
  const [planning,setPlanning]=React.useState(false);
  const preferredScope=`${selectedId}:${expectedDriverId}`;
  const [preferredDraft,setPreferredDraft]=React.useState(null as {scope:string;geometry:RegularSignal['geometry']}|null);
  if(preferredDraft&&preferredDraft.scope!==preferredScope)setPreferredDraft(null);
  const [removedPreferredIds,setRemovedPreferredIds]=React.useState(()=>new Set<string>());
  const [busy,setBusy]=React.useState(false);
  const [notice,setNotice]=React.useState(null as {text:string;error?:boolean}|null);
  const [localLocation,setLocalLocation]=React.useState(null as {vehicleId:string;value:DriverLocation}|null);
  const phoneSelected=capacityLocationSource(selectedVehicle?.locationSelection)==='MOBILE';
  const unselected=capacityLocationSource(selectedVehicle?.locationSelection)===null;
  const canReadPhone=allowDeviceLocation&&phoneSelected&&Boolean(expectedDriverId);
  const manageLocationHref=locationSourceHref??`/app/fleet/${encodeURIComponent(selectedId)}?view=location`;
  const fix=React.useMemo(()=>selectedCapacityFix({selection:selectedVehicle?.locationSelection,
    published:snapshotLocation(current),publishedSource:current?.location_source,exampleSource:current?.example_location_source,simulated:current?.location_is_demo,phone:selectedVehicle?.driverLocation,
    captured:localLocation?.vehicleId===selectedId?localLocation.value:null}),
    [current,localLocation,selectedId,selectedVehicle?.driverLocation,selectedVehicle?.locationSelection]);
  const {location}=fix;
  const staleLocation=locationOutOfDate(location?.updatedAt,renderedAt);
  const sourcePosition={source:fix.source,exampleSource:fix.exampleSource,simulated:fix.simulated,latitude:location?.lat,longitude:location?.lng};
  const reportedSource=capacityPositionSourceLabel(sourcePosition);
  const scopedPreferredCoverage:RegularSignal[]=React.useMemo(()=>selectedId&&expectedDriverId?preferredCoverage.filter(signal=>signal.vehicle_id===selectedId&&signal.driver_user_id===expectedDriverId&&!removedPreferredIds.has(signal.id)).slice(0,1):[],[preferredCoverage,selectedId,expectedDriverId,removedPreferredIds]);
  const regularSignals=React.useMemo(()=>scopedPreferredCoverage.filter(signal=>signal.geometry==='RADIUS'?signal.area_boundary?.length>=3:signal.route_points?.length>=2),[scopedPreferredCoverage]);
  const coverage:ReturnType<typeof driverPreferredCoverage>=React.useMemo(()=>driverPreferredCoverage(regularSignals,current),[regularSignals,current]);
  const chosen=coverage.length===1?coverage[0]:coverage.find(item=>item.id===preferredId);
  const groupLabel=preferredCoverageGroupLabel(coverage.some(item=>item.geometry==='ROUTE'),coverage.some(item=>item.geometry==='RADIUS'));
  const preferredLabel=chosen?.geometry==='RADIUS'?'Preferred area':chosen||!coverage.length?'Preferred route':groupLabel;
  // Opening or typing in a dialog must not refit the saved map's bounds.
  const hasCoverage=Boolean(current?.capacity_area_until||current?.availability_geometry==='ROUTE'&&(current.current_route_points?.length||0)>=2||coverage.length);
  const localEnded=useTripTimeReached(current?.capacity_area_until);
  const onDuty=Boolean(current&&!localEnded&&current.status!=='OFF_DUTY');
  const needsRouteReview=useTripTimeReached(onDuty&&expectedDriverId&&current?.availability_geometry==='ROUTE'&&(current.current_route_points?.length??0)>=2?current.journey_end_at:null);
  const {refreshing,refreshLocation}=useCapacityPhoneLocation({vehicleId:selectedId,driverId:expectedDriverId,
    source:capacityLocationSource(selectedVehicle?.locationSelection),canLocate:allowDeviceLocation,available:onDuty,
    paused:Boolean(editSection||reviewSignal||busy||syncing),radius:location?.radius,
    onManualStart:()=>setNotice(null),
    onSaved:(value,automatic)=>{setLocalLocation({vehicleId:selectedId,value});if(!automatic)setNotice({text:'Approximate vehicle location saved.'});},
    onError:text=>setNotice({text,error:true})});
  const openSignal=React.useCallback((signal:DriverSignal,inspect=false)=>{
    if(!controlsReady||refreshing||syncing||busy)return;
    if(inspect||driverWorkspace||signal==='PLANNED'||signal==='SHARING'){
      if(signal==='PLANNED'&&(!onDuty||!expectedDriverId))return;
      setReviewSignal(signal);
    }else setEditSection(signal);
  },[controlsReady,refreshing,syncing,busy,driverWorkspace,onDuty,expectedDriverId]);
  // Map taps always inspect the saved report first, including the fleet
  // manager's single-vehicle editor. The explicit Edit controls keep their
  // direct shortcuts and the assigned driver's location stays read-only.
  const inspectSignal=React.useCallback((signal:CapacityMapSignal,preferredId?:string)=>{
    setPreferredId(preferredId||null);
    openSignal(signal,true);
  },[openSignal]);
  const mapSignal=reviewSignal==='SHARING'?null:reviewSignal;
  const markerCarriesSpace=Boolean(location&&onDuty&&availableSpace!==null);
  const capacityAge=current?localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt):undefined;
  const savedMap=React.useMemo(()=>location||hasCoverage?<CapacityLocationMap
    local={onDuty&&current?.capacity_area_until?localOffer(current):null}
    vehicle={{configuration:selectedVehicle?.cargoConfiguration||'',space:onDuty?availableSpace:null,updated:capacityAge}}
    focusedSignal={mapSignal} focusedPreferredId={mapSignal==='RECURRING'?chosen?.id:undefined} controlsAboveMap={driverWorkspace||compactFleet} showTruckLabel={showTruckIdentity&&!driverWorkspace} onSelectSignal={inspectSignal} additionalRoutes={ownerMapRoutes(current).filter(item=>item.kind==='leg')} key={selectedId} center={location} source={fix.source} exampleSource={fix.exampleSource} simulated={fix.simulated} radiusKm={location?.radius||0} routePoints={current?.availability_geometry==='ROUTE'?current.current_route_points||[]:[]} regularSignals={coverage} availabilityStatus={current?.status??'OFF_DUTY'}/>:null,[location,fix,hasCoverage,current,coverage,chosen?.id,selectedId,showTruckIdentity,driverWorkspace,compactFleet,inspectSignal,mapSignal,selectedVehicle?.cargoConfiguration,onDuty,availableSpace,capacityAge]);


  React.useEffect(()=>{
    if(expectedDriverId)return;
    setReviewSignal((signal:DriverSignal|null)=>signal==='RECURRING'||signal==='PLANNED'?null:signal);
    setEditSection((section:EditSection|null)=>section==='RECURRING'?null:section);
  },[expectedDriverId]);
  React.useEffect(()=>{if(!notice)return;const timeout=window.setTimeout(()=>setNotice(null),4500);return()=>window.clearTimeout(timeout);},[notice]);

  function close(){if(!busy){setPreferredId(null);setPlanning(false);setPreferredDraft(null);setEditSection(null);setReviewSignal(null);}}
  function cancelEdit(){if(reviewSignal&&!busy){setPlanning(false);setPreferredDraft(null);setEditSection(null);}else close();}
  function saved(message='Current capacity saved.'){
    setBusy(false);setPreferredId(null);setPlanning(false);setPreferredDraft(null);setEditSection(null);setReviewSignal(null);setNotice({text:message});startSync(()=>router.refresh());
  }
  if(!selectedVehicle)return <div className="empty-state"><Text message="No active vehicle is assigned to this account."/></div>;
  const setupFacts={assigned:Boolean(selectedVehicle.driver),source:capacityLocationSource(selectedVehicle.locationSelection),reported:Boolean(location),hasOffer:Boolean(selectedVehicle.dutyConfigured||current&&current.status!=='OFF_DUTY'),canPublish:true,ownsVehicle,drives:allowDeviceLocation};
  const setup=nextCapacitySetup(setupFacts);
  const awaitingReview=review?.vehicleId===selectedId;
  const availabilityDisplay=!current?t('Not set'):localEnded?t('Availability ended'):current.status==='OFF_DUTY'?t('Off Duty'):availableSpace===null?t('Available space not reported'):t('Available space: {percent}%',{percent:availableSpace});
  const planned=onDuty?capacityCoverageLabel('current',current?.availability_geometry,current?.current_route_points):null;
  const regular:RegularSignal|undefined=regularSignals[0];
  const preferred=capacityCoverageLabel('preferred',regular?.geometry,regular?.geometry==='ROUTE'?regular.route_points:regular?.area_boundary);
  const regularArea=preferred==='Preferred area';
  const regularTitle=regularArea?'Preferred area':'Preferred route';
  const preferredEditorTitle=editSection==='RECURRING'&&preferredDraft?.scope===preferredScope
    ?preferredDraft.geometry==='RADIUS'?'Preferred area':'Preferred route'
    :regularTitle;
  const regularValue=regularSignals[0]?(regularArea?'Area':'Route'):'None';
  // Routes inherited from the fleet are visible but are not a personal
  // route that this particular assignment can overwrite.
  const inherited=coverage.some(item=>!item.editable);
  const coverageName=coverage.length>1?groupLabel:preferredLabel;
  const fleetPreferredName=inherited?t(coverageName):t(regularArea?'Edit preferred area: {value}':'Edit preferred route: {value}',{value:t(regularValue)});
  const openFleetPreferred=()=>inherited?inspectSignal('RECURRING'):openSignal('RECURRING');
  const sharingValue=capacitySharingLabel(capacitySharingMode(current?.sharing_mode,current?.visibility));
  const sharingDisplay=t(sharingValue),regularDisplay=t(regularValue);
  const requestedSignal=(editSection||reviewSignal) as DriverSignal|null;
  const missingSignalAssignment=!expectedDriverId&&(requestedSignal==='RECURRING'||requestedSignal==='PLANNED');
  const activeSignal=missingSignalAssignment?null:requestedSignal;
  const showSignalReview=reviewSignal&&reviewSignal!=='PLANNED'&&!editSection;
  const canEditReview=reviewSignal==='CAPACITY'||reviewSignal==='LOCATION'&&allowDeviceLocation
    ||reviewSignal==='RECURRING'&&canManagePreferredCoverage&&Boolean(expectedDriverId)&&(!coverage.length||chosen?.editable);
  const truckLabel=`${selectedVehicle.make} ${selectedVehicle.model} · ${selectedVehicle.platformNumber||selectedVehicle.label}`;
  return <div className={`capacity-console capacity-summary-console${driverWorkspace?` ${driverStyles.console}`:''}`} data-testid="capacity-summary">
    {setup?<details className="meta"><DisclosureSummary><Text message={setup}/></DisclosureSummary><ul>{capacitySetupSteps(setupFacts).map(step=><li key={step.label}><Text message={step.label}/> · <Text message={step.done?'Done':'To do'}/></li>)}</ul></details>:null}
    {awaitingReview&&<button type="button" className={driverStyles.reviewSpace} aria-haspopup="dialog"
      disabled={!controlsReady||refreshing||syncing||busy} onClick={()=>openSignal('CAPACITY')}>
      <Gauge size={18} aria-hidden="true"/>
      <span><Text message="Review available space after loading"/></span>
      <ChevronRight size={18} aria-hidden="true"/>
    </button>}
    {needsRouteReview&&!driverWorkspace&&!(compactFleet&&savedMap)?<button className="button secondary small" disabled={!controlsReady||refreshing||syncing} type="button" onClick={()=>openSignal('PLANNED')}><CalendarDays aria-hidden="true"/><Text message="Review route timing"/></button>:null}
    {!showTruckIdentity&&(planned||preferred||current)?<div className="capacity-vehicle-summary-row">
      <CapacityCoverageIndicators planned={planned} preferred={preferred}/>
      {current&&<>
        <strong className="capacity-vehicle-space">{availabilityDisplay}</strong>
        <span className="capacity-saved-update">{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</span>
      </>}
    </div>:null}
    <section className={`capacity-saved-summary driver-map-summary${savedMap?'':' has-no-map'}${driverWorkspace?` ${driverStyles.workspace}`:''}`}>
      {driverWorkspace?<header className={markerCarriesSpace&&!syncing?'sr-only':'capacity-summary-map-header'}>
        <div className={driverStyles.statusStrip}>
          <strong>{current?availabilityDisplay:<Text message="No capacity published yet"/>}</strong>
          {syncing?<span role="status"><Text message="Updating…"/></span>:current?<span>{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</span>:null}
        </div>
      </header>:showTruckIdentity?<header className="capacity-summary-map-header"><section className="capacity-truck-bar"><Image src={vehicleConfigurationImage(selectedVehicle.cargoConfiguration)} alt={t(selectedVehicle.cargoConfiguration||'Vehicle')} width={112} height={88}/><div className="capacity-truck-copy"><small><Text message="Current vehicle"/></small><strong>{selectedVehicle.make} {selectedVehicle.model}</strong><span>{selectedVehicle.platformNumber} · {t(selectedVehicle.cargoConfiguration||'Vehicle')} · {!current?<Text message="Not published"/>:<Text message={capacitySharingLabel(capacitySharingMode(current.sharing_mode,current.visibility))}/>}</span>{loadLabel?<span className="capacity-space-summary"><Text message={loadLabel}/></span>:null}<CapacityCoverageIndicators planned={planned} preferred={preferred}/>{current?<div className="capacity-saved-update">{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</div>:null}<span className="capacity-assigned-driver">{selectedVehicle.driver?t('Driver: {name}',{name:selectedVehicle.driver.name}):<Link href={`/app/fleet?vehicle=${selectedId}#driver-access`}><Text message="No driver assigned · Assign driver"/></Link>}</span></div>{lockVehicleSelection?null:<div className="form-group compact-truck-select"><label htmlFor="capacity-vehicle"><Truck aria-hidden="true"/><Text message="Vehicle"/></label><select id="capacity-vehicle" value={selectedId} disabled={!controlsReady||refreshing||syncing} onChange={event=>{setVehicleId(event.target.value);setNotice(null);}}>{vehicles.map(vehicle=><option value={vehicle.id} key={vehicle.id}>{vehicle.platformNumber} · {vehicle.make} {vehicle.model}</option>)}</select></div>}</section></header>:null}
      {driverWorkspace||compactFleet&&savedMap?<DriverSignalTools
        label={driverWorkspace?'Capacity signals':'Edit capacity signals'}
        floating={Boolean(savedMap)}
        disabled={!controlsReady||refreshing||syncing}
        actions={driverWorkspace?[
        {key:'CAPACITY',label:'Current capacity',open:()=>openSignal('CAPACITY')},
        onDuty&&Boolean(expectedDriverId)&&{key:'PLANNED',label:'Planned route',attention:needsRouteReview?'Review route timing':undefined,open:()=>openSignal('PLANNED')},
        allowDeviceLocation?{key:'LOCATION',label:'Location',open:()=>openSignal('LOCATION')}
          :{key:'LOCATION',label:'Manage location source',href:manageLocationHref},
        (canManagePreferredCoverage||coverage.length>0)&&{key:'RECURRING',label:coverage.length>1?groupLabel:preferredLabel,disabled:!expectedDriverId,open:()=>inspectSignal('RECURRING')},
        Boolean(expectedDriverId)&&!current?.capacity_area_until&&{key:'PHOTO',render:disabled=><ProviderCargoSpacePhoto key={selectedId} disabled={disabled} vehicleId={selectedId}
          driverVehicleLabel={truckLabel} canUpload={canUploadPhoto} canRemove={canRemovePhoto}/>},
        onDuty&&{key:'SHARING',label:'Who can see it?',open:()=>openSignal('SHARING')},
      ]:[
        {key:'CAPACITY',label:t('Edit current capacity: {value}',{value:availabilityDisplay}),open:()=>openSignal('CAPACITY')},
        onDuty&&Boolean(expectedDriverId)&&{key:'PLANNED',label:'Planned route',attention:needsRouteReview?'Review route timing':undefined,open:()=>openSignal('PLANNED')},
        allowDeviceLocation?{key:'LOCATION',label:'Edit approximate location',open:()=>openSignal('LOCATION')}
          :{key:'LOCATION',label:'Manage location source',href:manageLocationHref},
        canManagePreferredCoverage&&{key:'RECURRING',label:fleetPreferredName,disabled:!expectedDriverId,open:openFleetPreferred},
        onDuty&&{key:'SHARING',label:'Who can see it?',open:()=>openSignal('SHARING')},
      ]}/>:<Localized as="nav" copy={["aria-label"]} className="capacity-summary-toolrail" aria-label="Edit capacity signals" tabIndex={0}>
        <button
          type="button"
          onClick={()=>openSignal('CAPACITY')}
          disabled={!controlsReady||refreshing||syncing}
          aria-haspopup="dialog"
          aria-label={t('Edit current capacity: {value}',{value:availabilityDisplay})}
          title={t('Current capacity · {value}',{value:availabilityDisplay})}
        >
          <Gauge aria-hidden="true"/>
          <span><small><Text message="Current capacity"/></small><strong>{availabilityDisplay}</strong></span>
        </button>
        {allowDeviceLocation?<Localized as="button" copy={["aria-label","title"]} type="button" onClick={()=>openSignal('LOCATION')} disabled={!controlsReady||refreshing||syncing} aria-haspopup="dialog" aria-label="Edit approximate location" title="Approximate location"><MapPinned aria-hidden="true"/><span><small><Text message="Location"/></small><strong>{location?`${location.radius} km`:reportedSource?<Text message={reportedSource}/>:<Text message="Not set"/>}</strong></span></Localized>:<Link href={manageLocationHref} aria-label={t("Manage location source")} title={t("Manage location source")}><MapPinned aria-hidden="true"/><span><small><Text message="Location"/></small><strong>{location?`${location.radius} km`:<Text message="Not set"/>}</strong></span></Link>}
        {canManagePreferredCoverage?<button type="button" onClick={openFleetPreferred}
          disabled={!expectedDriverId||!controlsReady||refreshing||syncing} aria-haspopup="dialog"
          aria-label={fleetPreferredName} title={fleetPreferredName}>
          <Repeat2 aria-hidden="true"/>
          <span><small><Text message={inherited?coverageName:regularTitle}/></small>
            <strong>{inherited?coverage.length:regularDisplay}</strong></span>
        </button>:null}
        {onDuty?<button type="button" onClick={()=>openSignal('SHARING')} disabled={!controlsReady||refreshing||syncing} aria-haspopup="dialog" aria-label={t('Who can see it?')} title={t('Capacity sharing · {value}',{value:sharingDisplay})}><Shield aria-hidden="true"/><span><small><Text message="Who can see it?"/></small><strong>{sharingDisplay}</strong></span></button>:null}
      </Localized>}
      <div className="capacity-summary-layout">{savedMap||<div className="capacity-map-empty">
        <MapPinned aria-hidden="true"/>
        <strong>{current?<Text message="No Driver location"/>:driverWorkspace?null:<Text message="No capacity published yet"/>}</strong>
        <span>{!current&&unselected?<Text message="Choose GPS or Phone"/>:!current?<Text message="Set availability, coverage and approximate location for this vehicle."/>:onDuty?allowDeviceLocation?<Text message="Add an approximate location to show this vehicle’s map."/>:<Text message="The assigned Driver can add an approximate location for this vehicle."/>:<Text message="Set capacity when this vehicle is ready to work."/>}</span>
        {!driverWorkspace&&(!current||!onDuty||allowDeviceLocation)?<button type="button" className="button" disabled={!controlsReady||refreshing||syncing} aria-haspopup="dialog" onClick={()=>setEditSection('CAPACITY')}>
          <Gauge aria-hidden="true"/><Text message="Set capacity"/>
        </button>:null}
      </div>}{driverWorkspace?tracking:null}</div>
      {location?<Localized as="section" copy={["aria-label"]} className={`capacity-location-dock${canReadPhone&&onDuty?'':' capacity-location-dock--source'}`} aria-label="Approximate vehicle location controls">
        <MapPinned aria-hidden="true"/>
        <span className="capacity-location-dock-copy">
          <strong>{locationAreaLabel(location.area||'',t)||t('Approximate location')}</strong>
          {driverWorkspace&&markerCarriesSpace&&!syncing?<small className={driverStyles.capacityAge}>{capacityAge}</small>:null}
          <small className="capacity-saved-update">
            {reportedSource?<><Text message={reportedSource}/> · </>:null}
            {staleLocation?<b className={driverStyles.outdated}><Text message="Location out of date"/></b>:localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}
          </small>
        </span>
        {allowDeviceLocation?<Localized as="button" copy={["aria-label","title"]} type="button" className="capacity-radius-action" aria-haspopup="dialog" aria-label={driverWorkspace?"Approximate location radius":"Edit approximate location"} title="Edit approximate location" onClick={()=>openSignal('LOCATION')} disabled={!controlsReady||refreshing||syncing}>{location.radius}<Text message=" km"/></Localized>
          :<Link className="capacity-radius-action" href={manageLocationHref} aria-label={t("Manage location source")} title={t("Manage location source")}>{location.radius}<Text message=" km"/></Link>}
        {canReadPhone&&onDuty?<Localized as="button" copy={["aria-label","title"]} type="button" className={staleLocation?'button':'button secondary'} onClick={()=>void refreshLocation()} disabled={!controlsReady||refreshing||syncing} aria-label="Refresh vehicle location" title="Refresh vehicle location"><RefreshCw aria-hidden="true"/><span>{refreshing?<Text message="Updating…"/>:<Text message="Refresh"/>}</span></Localized>:null}
      </Localized>:null}
      {notice?<div className={`capacity-location-toast ${notice.error?'warning':'success'}`} role={notice.error?'alert':'status'} data-testid="capacity-location-state"><FeedbackText message={notice.text} fallback={notice.error?"Vehicle location could not be saved.":"Your request was completed."}/></div>:null}
    </section>
    {!driverWorkspace&&expectedDriverId&&!current?.capacity_area_until?<ProviderCargoSpacePhoto key={selectedId} vehicleId={selectedId} canUpload={canUploadPhoto} canRemove={canRemovePhoto}/>:null}
    {activeSignal?<CapacityEditDialog
      title={activeSignal==='PLANNED'?'Planned route':activeSignal==='RECURRING'?(editSection?preferredEditorTitle:preferredLabel):activeSignal==='SHARING'?'Who can see it?':editSection==='CAPACITY'&&planning?'Planned route':editorTitles[activeSignal]}
      truck={truckLabel}
      busy={busy}
      onClose={close}
      focusKey={reviewSignal?(showSignalReview?'review'+(chosen?.id||''):'edit'):undefined} mapReview={Boolean(mapSignal&&showSignalReview)}
    >
      {showSignalReview?<>
        <section className={`capacity-signal-dialog-body ${driverStyles.signalReview}`}>
          {reviewSignal==='CAPACITY'?<>
            <p className={driverStyles.reviewValue}>{current?availabilityDisplay:<Text message="No capacity published yet"/>}</p>
            {current?<p className="meta">{localizedSavedUpdate(current.updated_at,t,'capacity',renderedAt)}</p>:null}
            {current?<SavedCapacityConditions current={current}/>:null}
          </>:reviewSignal==='RECURRING'?<DriverPreferredReview items={coverage} selected={chosen} onSelect={setPreferredId}/>
          :reviewSignal==='LOCATION'?location?<>
            <p className={driverStyles.reviewValue}>{locationAreaLabel(location.area||'',t)||t('Approximate location')}</p>
            <p>{reportedSource?t(reportedSource)+' · ':''}<Text message="Within {distance} km" values={{distance:location.radius}}/></p>
            {staleLocation?<p className={driverStyles.outdated}><Text message="Location out of date"/></p>:null}
            <p className="meta">{localizedSavedUpdate(location.updatedAt,t,'location',renderedAt)}</p>
          </>:<p><Text message="No driver location shared yet"/></p>
          :<><p className={driverStyles.reviewValue}><Text message={sharingValue}/></p><p><Text message="Only selected partners can see your private capacity and location updates."/></p></>}
        </section>
        <footer className="capacity-signal-dialog-footer">
          <button type="button" className="button secondary" onClick={close}><Text message="Close"/></button>
          {reviewSignal==='SHARING'&&canManagePreferredCoverage?<Link className="button" href={vehicleSharingHref(selectedId,returnTo)}><Text message="Manage vehicle sharing"/></Link>:null}
          {reviewSignal==='RECURRING'&&canManagePreferredCoverage&&coverage.length>0&&!regular&&<button type="button" className="button" onClick={()=>setEditSection('RECURRING')}><Text message="Add preferred route"/></button>}
          {canEditReview?<button type="button" className="button" onClick={()=>setEditSection(reviewSignal as EditSection)}><Text message={reviewSignal==='CAPACITY'&&!current?'Set capacity':'Edit'}/></button>:null}
        </footer>
      </>:activeSignal==='PLANNED'?<TripPlanEditor key={`${selectedId}:${expectedDriverId}`} vehicle={selectedId} currentEndsAt={current?.journey_end_at} embedded onBusyChange={setBusy} onStart={()=>saved()} onDismiss={close} onCurrent={()=>{setReviewSignal('CAPACITY');setEditSection('CAPACITY');}}/>:
      editSection==='RECURRING'?<><CapacityMarketPlanning key={preferredScope} vehicleId={selectedId} expectedDriverId={expectedDriverId} preferredCoverage={scopedPreferredCoverage} returnTo={returnTo} onGeometryChange={geometry=>setPreferredDraft({scope:preferredScope,geometry})} onBusyChange={setBusy} onSaved={geometry=>saved(geometry==='RADIUS'?'Preferred area saved.':'Preferred route saved.')} onRemoved={id=>{setRemovedPreferredIds((previous:Set<string>)=>new Set([...previous,id]));startSync(()=>router.refresh());}} onCancel={cancelEdit}/><a className="button secondary small" href={'/app/company-page?vehicle='+encodeURIComponent(selectedId)+'#preferred-corridors'}><Text message="Manage preferred routes"/></a></>:editSection==='LOCATION'?<>
<DriverCapacityLocationEditor key={selectedId} vehicleId={selectedId} location={location} publishedSource={typeof fix.source==='string'?fix.source:null} onDuty={onDuty} onBusyChange={setBusy} onCancel={cancelEdit} onSaved={(_mode,value)=>{if(value)setLocalLocation({vehicleId:selectedId,value});else setLocalLocation(null);saved('Phone location selected.');}}/></>:<CapacitySignalEditor key={`${selectedId}:${expectedDriverId}`} locationSetup={setup||undefined} reviewEvent={awaitingReview?review.eventId:undefined} hasAssignedDriver={Boolean(selectedVehicle.driver)} vehicleId={selectedId} current={current} location={location} allowDeviceLocation={canReadPhone} configuration={selectedVehicle.cargoConfiguration} showPlanShortcut={needsRouteReview||!(driverWorkspace||compactFleet&&savedMap)} onPlanningChange={setPlanning} onBusyChange={setBusy} onSaved={()=>saved()} onCancel={cancelEdit} onRecheck={()=>{setBusy(false);setPlanning(false);setEditSection(null);setReviewSignal(null);setNotice(null);startSync(()=>router.refresh());}}/>}
    </CapacityEditDialog>:null}
  </div>;
}
