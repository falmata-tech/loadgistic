'use client';

import React from 'react';
import {formatWeekdayDate} from '@/lib/date-calendar.js';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';
import type {ExampleDispatchGroup} from '@/lib/dispatch-examples.js';
import {DispatchReadiness} from './dispatch-readiness';
import {DispatchAssignmentPreview} from './dispatch-assignment-preview';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import type {VehicleCardActions} from './public-capacity-map-leaflet';
import card from './dispatch-vehicle-card.module.css';
import {ExampleBadge} from '@/components/example-badge';
import {vehicleAuthorityUnverified} from '@/lib/public-truck-authority.js';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {directoryContactLinks} from '@/lib/directory-contact.js';
import {MapVehicleSummary} from './map-vehicle-summary';
import {ProfileOriginLink} from './profile-origin-navigation';
import {ArrowLeft,ArrowUpRight,ClipboardCheck,FileText,Gauge,LockKeyhole,Phone,X} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {TruckDocumentSummary} from './truck-document-summary';
import type {VerificationBadge} from './verification-badges';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {PublicIdentityImage} from './public-identity-image';
import {TruckAuthorityBadges,type TruckAuthority} from './truck-authority';
import styles from './capacity-map-inspector.module.css';

export type TruckDetails = {
  dispatch_reading?:import('@/lib/dispatch-signals.js').DispatchSignal;
  id?:string;vehicle_id?:string;platform_number?:string;
  provider_name: string; provider_handle: string; account_is_demo?:boolean;
  vehicle_make?: string; vehicle_model?: string; cargo_configuration?: string;
  status: string; sharing_mode?: string; exclusive_to_workspace?: boolean; dispatch_unavailable?:boolean; dedicated_until?:string; assigned_driver_first_name?: string; assigned_driver_phone?: string | null;
  accepts_full_load?: boolean | number; accepts_partial_load?: boolean | number;
  accepts_multi_pick?:boolean; accepts_multi_drop?:boolean; geographic_match_sources?:string[]; partial_load_owners?:string;
  available_percent?: number | null; available_percent_reported_at?: string | null;
  contact_phone?: string | null; driver_kind_label?: string; assigned_driver_portrait_url?: string | null;
  capacity_updated_label?: string; location_updated_label?: string;
  capacity_confirmation_needed?: boolean; current_signal_geometry_visible?: boolean;
  location_is_last_reported?:boolean; location_lat?:number|null; location_lng?:number|null;
  availability_geometry?:string|null; current_route_points?:unknown[]; capacity_area_boundary?:unknown[];
  recurring_corridors?: {geometry?:string; route_points?:unknown[]; area_boundary?:unknown[]}[];
  driver_verification_badges?: VerificationBadge[];
  truck_verification_badges?: VerificationBadge[];
  authority?:TruckAuthority|null;
};

type IdentityProps={
  truck:TruckDetails;
  actions:VehicleCardActions;
  workload?:React.ReactNode;
  planShift?:(label:string)=>React.ReactNode;
  onProfile?:boolean;
  privateProfile?:boolean;
  previewDispatchHref?:string;
  previewGroup?:ExampleDispatchGroup;
  startTrackingHref?:string;
};

export function MapTruckIdentity({truck,actions,workload,planShift,onProfile=false,privateProfile=false,previewDispatchHref,previewGroup,startTrackingHref}:IdentityProps){
  const {t,locale}=useTranslation();
  const {compact,dismiss,returnToResults,openDocuments,signals,inspecting}=actions;
  type Sheet='vehicle'|'signals'|'assignment'|null;
  const [sheet,setSheet]:[Sheet,(next:Sheet)=>void]=React.useState(null);
  // A map detail replaces its chooser. Never leave a second open dialog below it.
  React.useEffect(()=>{if(inspecting||!compact)setSheet(null);},[inspecting,compact]);
  const number=profileVehicleNumber(truck.platform_number);
  const example=truck.account_is_demo===true;
  const guestHref=example?previewDispatchHref:undefined;
  // A route's Tracking link carries its ID. Never offer a competing vehicle-only link beside it.
  const unavailable=privateProfile&&truck.dispatch_unavailable===true;
  const reservedUntil=privateProfile&&!unavailable?truck.dedicated_until:undefined;
  const reservationEnded=useTripTimeReached(reservedUntil);
  const reserved=reservedUntil&&!reservationEnded&&Date.parse(reservedUntil)>Date.now()
    ?formatWeekdayDate(reservedUntil,locale,{time:true,timeZone:'Africa/Addis_Ababa'}):'';
  const trackingHref=unavailable||actions.routeTrackingVisible?undefined:guestHref||startTrackingHref;
  const vehicleQuery=new URLSearchParams(number?{vehicle:number}:{truck:truck.id||''});
  const profileHref='/@'+encodeURIComponent(truck.provider_handle)+(privateProfile?'?'+vehicleQuery+'#vehicle':guestHref?'?from=dispatch':'');
  const driver=truck.assigned_driver_first_name;
  const driverIsProvider=driver?.trim().toLocaleLowerCase()===truck.provider_name.trim().toLocaleLowerCase();
  const driverPhone=privateProfile&&!example?directoryContactLinks({phone:truck.assigned_driver_phone}).phoneHref:null;
  const phone=guestHref||driverPhone||(!example?directoryContactLinks({phone:truck.contact_phone}).phoneHref:null);
  const callLabel=t(driverPhone||(guestHref&&driver)?'Call driver':'Call transporter');
  const model=[truck.vehicle_make,truck.vehicle_model].filter(Boolean).join(' ')||t(truck.cargo_configuration||'Vehicle');
  const configuration=truck.cargo_configuration&&t(truck.cargo_configuration);
  const exclusive=privateProfile&&truck.exclusive_to_workspace===true;
  const portrait=driver&&truck.assigned_driver_portrait_url?<PublicIdentityImage path={truck.assigned_driver_portrait_url} kind="person" label={driver} size="small" className={styles.identityPortrait}/>:null;
  const image=<img className={card.thumbnail} src={vehicleConfigurationImage(truck.cargo_configuration)} alt=""/>;
  const badge=example?<ExampleBadge kind="vehicle"/>:null;
  const unverified=vehicleAuthorityUnverified(truck.authority)&&<span className={card.unverified}><Text message="Unverified vehicle"/></span>;
  const sharing=exclusive?<span className={styles.exclusiveBadge}><LockKeyhole size={13} aria-hidden="true"/><Text message="Capacity shared only with your team"/></span>:null;
  const fullIdentity=<div className={card.full}>
    {image}
    <div className={card.facts}>
      <h3>{model} {badge}</h3>
      <small>{[number,configuration!==model&&configuration].filter(Boolean).join(' · ')}</small>
      <span>{driverIsProvider?portrait:null}{privateProfile&&!onProfile
        ?<ProfileOriginLink className={card.transporter} origin="capacity" recordId={truck.id} vehicleId={truck.vehicle_id}
          href={'/@'+encodeURIComponent(truck.provider_handle)+'?from=dispatch'}>
          {truck.provider_name} · @{truck.provider_handle} <ArrowUpRight size={14} aria-hidden="true"/>
        </ProfileOriginLink>
        :<>{truck.provider_name} · @{truck.provider_handle}</>}</span>
      {driver&&!driverIsProvider&&<span>{portrait}<Text message={truck.driver_kind_label||'Driver'}/> · {driver}</span>}
      {unverified}{sharing}
    </div>
  </div>;
  const links=(!onProfile||openDocuments)&&<div className={card.references}>
    {!onProfile&&<ProfileOriginLink origin="capacity" recordId={truck.id} vehicleId={truck.vehicle_id} href={profileHref}>
      <ArrowUpRight size={16} aria-hidden="true"/><Text message={privateProfile?'Vehicle capacity profile':'Transporter profile'}/>
    </ProfileOriginLink>}
    {openDocuments&&<button type="button" aria-haspopup={compact?'dialog':undefined} onClick={openDocuments}>
      <FileText size={16} aria-hidden="true"/><Text message="Documents"/>
    </button>}
  </div>;
  return <>
    <header className={card.header} data-testid="capacity-vehicle-identity" aria-label={t('{name} vehicle summary',{name:truck.provider_name})}>
      <div className={card.top}>
        {compact?<MapVehicleSummary model={model} configuration={truck.cargo_configuration} example={example}
          testId="dispatch-vehicle-details" onOpen={()=>setSheet('vehicle')}
          summary={[number,driver,!driverIsProvider&&truck.provider_name].filter(Boolean).join(' · ')}>
          {unverified}{sharing}
        </MapVehicleSummary>:fullIdentity}
        {!onProfile&&<button type="button" className={'dispatch-card-exit '+card.exit} aria-label={t(returnToResults?'Back to results':'Back to map')} onClick={dismiss}>
          {returnToResults?<ArrowLeft aria-hidden="true"/>:<X aria-hidden="true"/>}
        </button>}
      </div>
      {reserved&&(planShift&&!inspecting?planShift(t('Reserved for your team until {date}',{date:reserved+' EAT'})):<span className={styles.exclusiveBadge}>
        <Text message="Reserved for your team until {date}" values={{date:reserved+' EAT'}}/>
      </span>)}
      {!unavailable&&!inspecting&&truck.dispatch_reading&&<DispatchReadiness reading={truck.dispatch_reading} context/>}
      {unavailable?<span className={styles.exclusiveBadge}><LockKeyhole size={13} aria-hidden="true"/><Text message="Unavailable for new shipments"/></span>:!inspecting&&workload}
      <div className={card.actions}>
        {phone?<a className={card.call} aria-label={callLabel} title={callLabel} href={phone}><Phone size={18} aria-hidden="true"/>{!compact&&callLabel}</a>
          :privateProfile&&!actions.routeTrackingVisible?<button type="button" className={card.call} disabled aria-label={callLabel} title={t('Phone not published')} aria-description={t('Phone not published')}><Phone size={18} aria-hidden="true"/>{!compact&&callLabel}</button>:null}
        {trackingHref&&(guestHref&&!privateProfile&&previewGroup!==undefined
          ?<button type="button" className={card.tracking} aria-haspopup="dialog" onClick={()=>setSheet('assignment')}>
            <ClipboardCheck size={17} aria-hidden="true"/><Text message="Assign shipment"/>
          </button>
          :<a className={card.tracking} href={trackingHref}><ClipboardCheck size={17} aria-hidden="true"/><Text message="Assign shipment"/></a>)}
        {compact&&signals&&<button type="button" className={card.signals} data-testid="dispatch-signal-chooser"
          aria-haspopup="dialog" onClick={()=>setSheet('signals')}><Gauge size={17} aria-hidden="true"/><Text message="Capacity signals"/></button>}
      </div>
      {!compact&&links}
    </header>
    {!compact&&signals}
    {sheet==='assignment'&&guestHref&&!privateProfile&&previewGroup!==undefined&&
      <DispatchAssignmentPreview key={previewGroup+':'+truck.id} truck={truck} model={model} group={previewGroup} href={guestHref} onClose={()=>setSheet(null)}/>}
    {compact&&sheet&&sheet!=='assignment'&&!inspecting&&<TrackingDetailDialog title={sheet==='vehicle'?'Vehicle details':'Capacity signals'} closeLabel="Close" onClose={()=>setSheet(null)}>
      {sheet==='vehicle'?<>{fullIdentity}{links}</>:<><strong>{model}{number?' · '+number:''}</strong>
          {!unavailable&&truck.dispatch_reading&&<DispatchReadiness reading={truck.dispatch_reading} context/>}
          {signals}</>}
    </TrackingDetailDialog>}
  </>;
}

export function MapTruckDocuments({truck}:{truck:TruckDetails}){
  return <div className={styles.identityDocuments}>
    <TruckAuthorityBadges authority={truck.authority}/>
    <div className="map-truck-documents">
      <TruckDocumentSummary label="Driver documents" badges={truck.driver_verification_badges}/>
      <TruckDocumentSummary label="Vehicle documents" badges={truck.truck_verification_badges}/>
    </div>
  </div>;
}
