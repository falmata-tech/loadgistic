'use client';

import {ExampleBadge} from '@/components/example-badge';
import React from 'react';
import Link from 'next/link';
import {useDispatchUpdates} from './capacity-dispatch-updates';
import {DriverSignalTools} from './driver-signal-tools';
import {currentRouteSchedule,plannedSpaceSummary} from '@/lib/capacity-space-estimate.js';
import {localizedSavedUpdate} from '@/lib/i18n/update-label.js';
import {previewCoverage,previewReservedPercent,previewSchedule,previewSpaceStatus,transporterPreviewVehicles,type PreviewRole} from '@/lib/transporter-preview';
import {CapacityLocationMap,type CapacityMapSignal} from './capacity-location-map';
import {CapacityEditDialog} from './capacity-edit-dialog';
import {Text,useTranslation} from './localization';
import {PreviewVehicleSharing} from './preview-vehicle-sharing';
import {RouteStops} from './route-stops';
import styles from './driver-workspace-preview.module.css';

type DrivingRole = Exclude<PreviewRole,'fleet'>;
type Signal = CapacityMapSignal | 'PHOTO' | 'SHARING';
const signals = {
  CAPACITY: {label:'Current capacity', action:'Publish capacity'},
  PLANNED: {label:'Planned route', action:'Edit planned route'},
  LOCATION: {label:'Location', action:'Manage location'},
  RECURRING: {label:'Preferred route', action:'Edit preferred coverage'},
  PHOTO: {label:'Current trip photo', action:'Take photo'},
  SHARING: {label:'Who can see it?', action:'Manage vehicle sharing'},
};
const statuses = {EMPTY:'Empty', PARTIAL:'Partial', FULL:'Full', OFF_DUTY:'Off Duty'};

function JourneyTime({starts,ends}:{starts:string;ends:string}){
  const {locale}=useTranslation();
  const {sharedDate,departure,arrival}=currentRouteSchedule(starts,ends,locale);
  return <div className={styles.time}>
    {sharedDate&&<strong>{sharedDate}</strong>}
    <span><Text message="Departs {time} EAT" values={{time:departure}}/></span>
    <span><Text message="Arrives {time} EAT" values={{time:arrival}}/></span>
  </div>;
}

// Only the authenticated editor can persist an estimate. Keep all draft
// state inside this dialog so closing it restores the published example.
export function CapacityTrial({space,href,onCancel}:{space:number;href:string;onCancel:()=>void}){
  const [status,setStatus]:[keyof typeof statuses,(key:keyof typeof statuses)=>void]=React.useState(previewSpaceStatus(space));
  const [estimate,setEstimate]=React.useState(space>0&&space<100?String(space):'');
  const updates=useDispatchUpdates(status);
  const valid=status!=='PARTIAL'||/^[1-9][0-9]?$/.test(estimate);
  const percent=status==='EMPTY'?100:status==='FULL'?0:Number(estimate);
  return <>
    <div className="capacity-signal-dialog-body">
      <div className={styles.choices}>
        {(Object.keys(statuses) as (keyof typeof statuses)[]).map(key=>
          <button key={key} type="button" aria-pressed={status===key} onClick={()=>{if(key==='FULL'||key==='OFF_DUTY')updates.clear();setStatus(key);}}><Text message={statuses[key]}/></button>)}
      </div>
      {status==='PARTIAL'&&<div className={styles.percent}>
        <label htmlFor="preview-space"><Text message="Available space"/></label>
        <input id="preview-space" type="number" inputMode="numeric" min={1} max={99} step={1} required
          aria-invalid={!valid} value={estimate} onChange={event=>setEstimate(event.target.value)}/>
        <span>%</span>
      </div>}
      <div className={styles.value} aria-live="polite">
        {status==='OFF_DUTY'?<Text message="Off Duty hides this vehicle from capacity maps."/>:valid?<Text message="Available space: {percent}%" values={{percent}}/>:<Text message="Enter 1% to 99% of space still free."/>}
        {status!=='OFF_DUTY'&&valid&&<meter min="0" max="100" value={percent} aria-hidden="true"/>}
      </div>
      {updates.fields}
    </div>
    <footer className="capacity-signal-dialog-footer">
      <button className="button secondary" type="button" onClick={onCancel}><Text message="Cancel"/></button>
      {valid&&updates.valid?<Link className="button" href={href}><Text message="Sign in to publish"/></Link>
        :<button type="button" className="button" disabled><Text message="Sign in to publish"/></button>}
    </footer>
  </>;
}

export function DriverWorkspacePreview({role,picker,sharingHref}:{role:DrivingRole;picker:React.ReactNode;sharingHref:string}){
  const {t}=useTranslation();
  const [signal,setSignal]:[Signal|null,(value:Signal|null)=>void]=React.useState(null);
  const [editing,setEditing]=React.useState(false);
  const [now]=React.useState(()=>Date.now());
  const vehicle=transporterPreviewVehicles[role][0];
  const {location,radius,route,planned,preferred}=previewCoverage(role,0);
  const time=previewSchedule(now,0);
  const area=role==='driver';
  const label=(key:Signal)=>area&&key==='RECURRING'?'Preferred area':signals[key].label;
  const available=t('Available space: {percent}%',{percent:vehicle.space});
  const href='/login';
  function dismiss(){setSignal(null);setEditing(false);}
  const mapSignal=signal==='SHARING'||signal==='PHOTO'?null:signal;
  return <div className={styles.driver} data-driver-signal-preview="">
    <div className={styles.role}>
      {picker}
    </div>
    <DriverSignalTools actions={(Object.keys(signals) as Signal[]).map(key=>({
      key, label:label(key), open:()=>setSignal(key)
    }))}/>
    <div className={styles.map}>
      <CapacityLocationMap vehicle={{configuration:vehicle.configuration,space:vehicle.space,updated:localizedSavedUpdate(time.updated,t,'capacity',now)}}
        focusedSignal={mapSignal} controlsAboveMap showTruckLabel={false} onSelectSignal={setSignal}
        source={vehicle.source} center={location} radiusKm={radius} availabilityStatus={previewSpaceStatus(vehicle.space)}
        routePoints={route} additionalRoutes={[{id:'planned',kind:'leg',route_points:planned,inquiries:true}]}
        regularSignals={[{id:'preferred',geometry:area?'RADIUS':'ROUTE',route_points:area?[]:preferred,
          area_boundary:area?preferred:[],area_center_label:location.label}]}/>
    </div>
    {signal&&<CapacityEditDialog title={label(signal)} truck={vehicle.model+' · '+vehicle.number+' · '+vehicle.driver}
      busy={false} onClose={dismiss} focusKey={editing?'edit':'review'} mapReview={Boolean(mapSignal&&!editing)}>
      {editing?<CapacityTrial space={vehicle.space} href={href} onCancel={()=>setEditing(false)}/>:<>
        <div className="capacity-signal-dialog-body">
          <ExampleBadge kind="vehicle"/>
          {signal==='CAPACITY'&&<>
            <div className={styles.value}><span>{available}</span><small>{localizedSavedUpdate(time.updated,t,'capacity',now)}</small></div>
            <h3 className={styles.heading}><Text message="Current route"/></h3>
            <RouteStops compact kind="current" labels={route.map(point=>point.label)}/>
            <JourneyTime starts={time.starts} ends={time.ends}/>
          </>}
          {signal==='PLANNED'&&<>
            <div className={styles.value}>{plannedSpaceSummary(previewReservedPercent,t)}</div>
            <RouteStops compact kind="leg" labels={planned.map(point=>point.label)}/>
            <JourneyTime starts={time.plannedStarts} ends={time.plannedEnds}/>
          </>}
          {signal==='LOCATION'&&<>
            <div className={styles.value}><span>{t('Around {place}',{place:location.label})}</span>
              <small>{localizedSavedUpdate(time.updated,t,'location',now)}</small>
            </div>
            <span><Text message="Within {distance} km" values={{distance:radius}}/> · <Text message={vehicle.source==='GPS'?'GPS device':'Driver’s phone'}/></span>
          </>}
          {signal==='RECURRING'&&(area?<ul className={styles.places}>{preferred.map(point=><li key={point.place_ref}>{point.label}</li>)}</ul>
            :<RouteStops compact kind="regular" labels={preferred.map(point=>point.label)}/>)}
          {signal==='PHOTO'&&(role==='owner'?<img className={styles.photo} src="/marketing/example-cargo-space.jpg" alt={t('Cargo space')}/>:<p><Text message="No photo yet"/></p>)}
          {signal==='SHARING'&&<PreviewVehicleSharing vehicle={vehicle}/>}
        </div>
        <footer className="capacity-signal-dialog-footer">
          <button className="button secondary" type="button" onClick={dismiss}><Text message="Close"/></button>
          {signal==='CAPACITY'?<button type="button" className="button" onClick={()=>setEditing(true)}><Text message="Edit current capacity"/></button>
            :<Link className="button" href={signal==='SHARING'?sharingHref:href}><Text message={signals[signal].action}/></Link>}
        </footer>
      </>}
    </CapacityEditDialog>}
  </div>;
}
