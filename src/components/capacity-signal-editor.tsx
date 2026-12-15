"use client";


import {Text,FeedbackText,useTranslation} from '@/components/localization';
import {CAPACITY_LOAD_CHOICES,capacityLoadExplanation} from '@/lib/capacity-load-preferences';
import {TripPlanEditor} from './trip-plan';
import {DateTimePicker} from './date-picker';
import React from 'react';
import Link from 'next/link';
import { Boxes, MapPin, Plus, PowerOff, RefreshCw, Route, Save, Trash2, Truck, Users } from 'lucide-react';
import { capacityPrivacyRadii,nextCapacityPrivacyRadius } from '@/lib/location-privacy.js';
import { readDriverLocation, submitCapacityForm, type DriverLocation } from '@/lib/capacity-editor-client';
import { EthiopiaPlaceInput } from './ethiopia-place-input';
import {capacityJourneyInput} from '@/lib/capacity-journey.js';

export type PlacePoint={place_ref:string;label:string;lat:number;lng:number};
type EditablePlace={key:string;place_ref:string;label:string};
export type CapacitySnapshot={id?:string;planned_legs?:import('@/lib/trip-plan').TripLeg[];fleet_corridors?:{id:string;route_points:import('@/lib/trip-plan').TripPlace[]}[];journey_start_at?:string|null;journey_end_at?:string|null;status?:string;updated_at?:string;visibility?:string;sharing_mode?:string;exclusive_email?:string;exclusive_name?:string;accepts_full_load?:number;accepts_partial_load?:number;available_percent?:number|null;available_percent_reported_at?:string|null;availability_geometry?:string;location_area?:string;location_lat?:number;location_lng?:number;location_precision_km?:number;location_updated_at?:string;location_source?:string;example_location_source?:string;location_is_demo?:boolean;current_route_points?:PlacePoint[];capacity_area_center_place_ref?:string;capacity_area_center_label?:string;capacity_area_center_lat?:number;capacity_area_center_lng?:number;capacity_area_boundary?:PlacePoint[];accepts_multi_pick?:number;accepts_multi_drop?:number};
export type RegularSignal={id:string;vehicle_id:string;driver_user_id:string;geometry:'ROUTE'|'RADIUS';route_points:PlacePoint[];area_boundary:PlacePoint[];area_center_lat?:number;area_center_lng?:number;area_center_label?:string;area_center_place_ref?:string};

function editable(points:PlacePoint[]|undefined,prefix:string,min:number):EditablePlace[]{
  return Array.from({length:Math.max(points?.length??0,min)},(_,index)=>({
    place_ref:points?.[index]?.place_ref??'',
    label:points?.[index]?.label??'',
    key:`${prefix}-${index}`,
  }));
}

function needsRoute(places:{place_ref:string}[]|undefined){
  return !places||places.length<2||places.some(place=>!place.place_ref)
    ||new Set(places.map(place=>place.place_ref)).size!==places.length;
}

function PlaceSequenceEditor({items,setItems,name,refName,min,label}:{items:EditablePlace[];setItems:React.Dispatch<React.SetStateAction<EditablePlace[]>>;name:string;refName:string;min:number;label:string}){
  const {t}=useTranslation();
  return <div className="multi-place-editor"><div className="multi-place-heading"><strong>{label==='City'?<Text message="Route cities"/>:<Text message="Surrounding cities"/>}</strong><button type="button" className="button secondary small" disabled={items.length>=5} onClick={()=>setItems(values=>[...values,{key:crypto.randomUUID(),place_ref:'',label:''}])}><Plus aria-hidden="true"/><Text message="Add city"/></button></div>
    {items.map((item,index)=><div className="multi-place-row" key={item.key}><span>{index+1}</span><div className="form-group"><label htmlFor={item.key}><MapPin aria-hidden="true"/>{t(label)} {index+1}</label><EthiopiaPlaceInput id={item.key} name={name} placeRefName={refName} defaultPlaceRef={item.place_ref} defaultValue={item.label} onChange={event=>setItems(values=>values.map(value=>value.key===item.key?{...value,label:event.target.value,place_ref:''}:value))} onPlaceSelect={place=>setItems(values=>values.map(value=>value.key===item.key?{...value,place_ref:place.id,label:place.display_name}:value))} required/></div>{items.length>min?<button type="button" className="icon-button" aria-label={t('Remove {label} {number}',{label:t(label),number:index+1})} onClick={()=>setItems(values=>values.filter(value=>value.key!==item.key))}><Trash2 aria-hidden="true"/></button>:null}</div>)}
  </div>;
}

export function CapacitySignalEditor({section,vehicleId,hasAssignedDriver,current,location,allowDeviceLocation,locationSetup,reviewEvent,onPlanningChange,onBusyChange,onSaved,onCancel,onRecheck}:{section:'CAPACITY'|'SHARING';vehicleId:string;hasAssignedDriver:boolean;current?:CapacitySnapshot|null;location:DriverLocation|null;allowDeviceLocation:boolean;locationSetup?:string;reviewEvent?:string;onPlanningChange?:(open:boolean)=>void;onBusyChange:(busy:boolean)=>void;onSaved:()=>void;onCancel:()=>void;onRecheck?:()=>void}){
  const {t}=useTranslation();
  const [status,setStatus]=React.useState(current?.status||'EMPTY');
  const [openedReview]=React.useState(reviewEvent),[openedReport]=React.useState(current?.id??null);
  const sharingMode='PRIVATE',visibility='PRIVATE';
  const [acceptedLoads,setAcceptedLoads]=React.useState(current?.accepts_partial_load?(current.accepts_full_load?'BOTH':'PTL'):'FTL');
  const [availablePercent,setAvailablePercent]=React.useState(current?.status==='PARTIAL'&&current.available_percent_reported_at&&current.available_percent!=null?String(current.available_percent):'');
  const [multiPick,setMultiPick]=React.useState(Boolean(current?.accepts_multi_pick));
  const [multiDrop,setMultiDrop]=React.useState(Boolean(current?.accepts_multi_drop));
  const [routePoints,setRoutePoints]=React.useState(editable(current?.availability_geometry==='ROUTE'?current.current_route_points:undefined,'current-route',2));
  const [captured,setCaptured]=React.useState(null as DriverLocation|null);
  const [radius,setRadius]=React.useState(nextCapacityPrivacyRadius(location?.radius));
  const [busy,setBusy]=React.useState(false);
  const [error,setError]=React.useState('');
  const [needsReview,setNeedsReview]=React.useState(false);
  const submitting=React.useRef(false);
  const onDuty=status!=='OFF_DUTY';
  const needsCoverage=current?.availability_geometry!=='ROUTE'||current.status==='OFF_DUTY'
    ||needsRoute(current.current_route_points);
  const showCoverage=onDuty&&(section==='CAPACITY'||needsCoverage);
  const needsLocation=onDuty&&allowDeviceLocation&&!location;
  const waitingForDriverLocation=onDuty&&!allowDeviceLocation&&!location;
  const draftLocation=captured||location;
  const invalidCoverage=onDuty&&needsRoute(routePoints);

  const spaceField=<div className="form-group capacity-available-percent"><label htmlFor="capacity-available-percent"><Boxes aria-hidden="true"/><Text message="Available space"/></label><div className="capacity-percent-field"><input id="capacity-available-percent" name="availablePercent" type="number" min="1" max="99" step="1" inputMode="numeric" required aria-describedby="capacity-available-percent-help" value={availablePercent} onChange={event=>setAvailablePercent(event.target.value)}/><span aria-hidden="true">%</span></div><small id="capacity-available-percent-help" className="meta"><Text message="Enter 1% to 99% of space still free."/></small></div>;

  function chooseStatus(value:string){
    setStatus(value);
  }

  async function capture(){
    if(submitting.current)return;
    submitting.current=true;setBusy(true);onBusyChange(true);setError('');
    try{setCaptured(await readDriverLocation(radius));}catch(reason){setError(reason instanceof Error?reason.message:'Location could not be read.');}
    finally{submitting.current=false;setBusy(false);onBusyChange(false);}
  }
  async function save(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(submitting.current||invalidCoverage||needsReview)return;
    const form=event.currentTarget;
    submitting.current=true;setBusy(true);onBusyChange(true);setError('');
    try{await submitCapacityForm(form);onSaved();}
    catch(reason){if(reason instanceof Error&&'capacityRecovery' in reason){if(reason.capacityRecovery==='DENIED'){(onRecheck||onCancel)();return;}if(reason.capacityRecovery==='CHECK')setNeedsReview(true);}setError(reason instanceof Error?reason.message:'Changes could not be saved. Please try again.');}
    finally{submitting.current=false;setBusy(false);onBusyChange(false);}
  }
  return <><form action="/api/capacity" method="post" onSubmit={save} className="capacity-signal-form" data-testid="capacity-form">
    <input type="hidden" name="expectedReportId" value={openedReport||''}/><input type="hidden" name="vehicleId" value={vehicleId}/><input type="hidden" name="status" value={status}/><input type="hidden" name="acceptedLoads" value={status==='PARTIAL'?'PTL':acceptedLoads}/><input type="hidden" name="availabilityGeometry" value="ROUTE"/><input type="hidden" name="visibility" value={visibility}/><input type="hidden" name="sharingMode" value={sharingMode}/>
    <input type="hidden" name="locationSource" value={captured?'DEVICE_OBSCURED':'PRESERVE_DRIVER'}/><input type="hidden" name="approximateLat" value={captured?.lat??''}/><input type="hidden" name="approximateLng" value={captured?.lng??''}/><input type="hidden" name="locationPrecisionKm" value={captured?.radius??''}/>
    <input type="hidden" name="acceptsMultiPick" value={multiPick?'on':''}/><input type="hidden" name="acceptsMultiDrop" value={multiDrop?'on':''}/>
    {section==='CAPACITY'&&openedReview?<input type="hidden" name="capacityReviewEvent" value={openedReview}/>:null}
    <div className="capacity-signal-dialog-body">
      <fieldset disabled={busy} className="capacity-signal-fields">
        {onDuty&&!hasAssignedDriver?<p className="alert warning"><Text message="Assign a driver before publishing this vehicle. "/><Link href={`/app/fleet?vehicle=${vehicleId}#driver-access`}><Text message="Assign driver"/></Link></p>:null}
        {section==='CAPACITY'?<section className="capacity-signal-group">
          <h3><Truck aria-hidden="true"/><Text message="Availability"/></h3>
          <div className="capacity-status-load-grid">
            <div className="capacity-status-choice-column">
              <div className="segmented-control capacity-status-choices">{[{value:'EMPTY',label:'Empty',Icon:Truck},{value:'PARTIAL',label:'Partial',Icon:Boxes},{value:'FULL',label:'Full',Icon:Boxes},{value:'OFF_DUTY',label:'Off Duty',Icon:PowerOff}].map(({value,label,Icon})=><button key={value} type="button" data-capacity-status={value} aria-pressed={status===value} onClick={()=>chooseStatus(value)}><Icon aria-hidden="true"/><strong><Text message={label}/></strong></button>)}</div>
              {!current&&onDuty?<p className="meta"><Text message="Only selected partners can see your private capacity and location updates."/></p>:null}
              {!onDuty?<p className="meta"><Text message="Off Duty hides this vehicle from capacity maps. Your preferred route stays saved."/></p>:null}
            </div>
            {onDuty?<div className="capacity-load-choice-column">
              {status==='EMPTY'?<><fieldset className="capacity-load-choices"><legend><Boxes aria-hidden="true"/><Text message="Shipments accepted"/></legend>{CAPACITY_LOAD_CHOICES.map(([value,label])=><label key={value}><input type="radio" name="loadChoice" value={value} checked={acceptedLoads===value} onChange={()=>setAcceptedLoads(value)}/><Text message={label}/></label>)}</fieldset><p className="meta"><Text message={capacityLoadExplanation(acceptedLoads)}/></p></>:status==='PARTIAL'?spaceField:<p className="meta"><Text message="No space available on the current route."/></p>}
            </div>:null}
          </div>
          {onDuty&&(openedReview||status==='PARTIAL'&&current?.available_percent_reported_at)?<label className="checkbox-label"><input type="checkbox" name="confirmSpace" value="on"/><Text message="I confirmed the available space"/></label>:null}
        </section>:null}
        {section==='SHARING'?<section className="capacity-signal-group">
          <h3><Users aria-hidden="true"/><Text message="Who can see it?"/></h3>
          <p className="meta"><Text message="Only selected partners can see your private capacity and location updates."/></p>
          {status==='PARTIAL'&&(!current?.available_percent_reported_at||current.available_percent==null)?spaceField:null}
          <Link className="button secondary small" href="/app/network"><Text message="Manage vehicle sharing"/></Link>
        </section>:null}
        {showCoverage?<section className="capacity-signal-group">
          <h3 tabIndex={-1} data-current-capacity-route-heading><Route aria-hidden="true"/><Text message="Current route"/></h3>
          {status==='PARTIAL'&&invalidCoverage?<p className="meta"><Text message={routePoints.every((point:EditablePlace)=>point.place_ref)?'Choose each city only once in this route or area.':'Partial capacity needs a route. Choose the cities below.'}/></p>:null}
          <PlaceSequenceEditor items={routePoints} setItems={setRoutePoints} name="currentRoutePlace" refName="currentRoutePlaceRef" min={2} label="City"/>
          <fieldset className="capacity-journey-fields">
            <legend><Text message="Journey times (optional)"/></legend>
            <div className="capacity-journey-inputs">
            <DateTimePicker label="Journey departure" name="journeyStartAt" defaultValue={capacityJourneyInput(current?.journey_start_at)}/>
            <DateTimePicker label="Journey arrival" name="journeyEndAt" defaultValue={capacityJourneyInput(current?.journey_end_at)}/>
            </div>
            <p className="meta"><Text message="Times are in Ethiopia (EAT)."/></p>
          </fieldset>
          {onDuty&&section==='CAPACITY'?<div className="capacity-editor-subgroup"><h4><Route aria-hidden="true"/><Text message="Stops"/></h4><div className="capacity-stop-choices"><label><input type="checkbox" checked={multiPick} onChange={event=>setMultiPick(event.target.checked)}/><Text message="Multiple pickups"/></label><label><input type="checkbox" checked={multiDrop} onChange={event=>setMultiDrop(event.target.checked)}/><Text message="Multiple drop-offs"/></label></div></div>:null}
        </section>:<>
          {(current?.current_route_points||[]).map(point=><React.Fragment key={point.place_ref}><input type="hidden" name="currentRoutePlace" value={point.label}/><input type="hidden" name="currentRoutePlaceRef" value={point.place_ref}/></React.Fragment>)}
        </>}
        {waitingForDriverLocation?<p className="alert warning"><Text message={locationSetup||"Waiting for the assigned driver’s first Phone report"}/></p>:null}
        {needsLocation?<section className="capacity-signal-group"><h3><MapPin aria-hidden="true"/><Text message="Vehicle location"/></h3><p className="meta"><Text message="A Driver location is needed to publish this vehicle."/></p><label htmlFor="new-location-radius"><Text message="Approximate location radius"/><select id="new-location-radius" value={radius} onChange={event=>{setRadius(Number(event.target.value));setCaptured(null);}}>{capacityPrivacyRadii('BOTH').map(value=><option key={value} value={value}>{value}<Text message=" km"/></option>)}</select></label><button type="button" className="button secondary" onClick={capture}><RefreshCw aria-hidden="true"/>{captured?<Text message="Refresh location"/>:<Text message="Use my location"/>}</button>{captured?<p role="status" className="meta"><Text message="Location ready · {radius} km radius" values={{radius:captured.radius}}/></p>:null}</section>:null}
      </fieldset>
    </div>
    {error?<p className="alert error capacity-save-feedback" role="alert"><FeedbackText message={error} fallback="Changes could not be saved. Please try again."/></p>:null}
    <footer className={'capacity-signal-dialog-footer'+(needsReview?' capacity-recovery-footer':'')}><button type="button" className="button secondary" disabled={busy} onClick={onCancel}><Text message="Cancel"/></button>{needsReview?<button type="button" className="button" disabled={busy} onClick={onRecheck||onCancel}><RefreshCw aria-hidden="true"/><Text message="Refresh"/></button>:null}<button className="button" disabled={busy||needsReview||waitingForDriverLocation||(onDuty&&!hasAssignedDriver)||Boolean(invalidCoverage)||(needsLocation&&!draftLocation)}><Save aria-hidden="true"/>{busy?<Text message="Saving…"/>:<Text message="Save"/>}</button></footer>
  </form>{!needsReview&&section==='CAPACITY'&&hasAssignedDriver&&current&&current.status!=='OFF_DUTY'?<TripPlanEditor key={vehicleId} vehicle={vehicleId} currentEndsAt={current.journey_end_at} onStart={onSaved} onOpenChange={onPlanningChange}/>:null}</>;
}
