'use client';

import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {directoryContactLinks} from '@/lib/directory-contact.js';
import {ProfileOriginLink} from './profile-origin-navigation';
import {ArrowUpRight,ClipboardCheck,FileText,LockKeyhole,Phone,Truck} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {TruckDocumentSummary} from './truck-document-summary';
import type {VerificationBadge} from './verification-badges';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {PublicIdentityImage} from './public-identity-image';
import {TruckAuthorityBadges,type TruckAuthority} from './truck-authority';
import styles from './capacity-map-inspector.module.css';

export type TruckDetails = {
  id?:string;vehicle_id?:string;platform_number?:string;
  provider_name: string; provider_handle: string; account_is_demo?:boolean;
  vehicle_make?: string; vehicle_model?: string; cargo_configuration?: string;
  status: string; sharing_mode?: string; exclusive_to_workspace?: boolean; assigned_driver_first_name?: string; assigned_driver_phone?: string | null;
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

export function MapTruckIdentity({truck,onProfile=false,privateProfile=false,examplesDisclosed=false,previewDispatchHref,startTrackingHref,openDocuments,documentsDialog=false}:{truck:TruckDetails;onProfile?:boolean;privateProfile?:boolean;examplesDisclosed?:boolean;previewDispatchHref?:string;startTrackingHref?:string;openDocuments?:()=>void;documentsDialog?:boolean}){
  const {t}=useTranslation();
  const number=profileVehicleNumber(truck.platform_number);
  const example=truck.account_is_demo===true;
  const vehicleQuery=new URLSearchParams(number?{vehicle:number}:{truck:truck.id||''});
  const driverPhone=privateProfile&&!example?directoryContactLinks({phone:truck.assigned_driver_phone}).phoneHref:null;
  const phone=driverPhone||(!example?directoryContactLinks({phone:truck.contact_phone}).phoneHref:null);
  const driver=truck.assigned_driver_first_name;
  const driverIsProvider=driver?.trim().toLocaleLowerCase()===truck.provider_name.trim().toLocaleLowerCase();
  const portrait=driver&&truck.assigned_driver_portrait_url?<PublicIdentityImage path={truck.assigned_driver_portrait_url} kind="person" label={driver} size="small" className={styles.identityPortrait}/>:null;
  return <header className={styles.vehicleHeader} data-testid="capacity-vehicle-identity" aria-label={t('{name} vehicle summary',{name:truck.provider_name})}>
    <div className="truck-inspection-hero">
      <div className="truck-inspection-image"><img src={vehicleConfigurationImage(truck.cargo_configuration)} alt=""/></div>
      <div className="truck-inspection-identity"><h3>{[truck.vehicle_make,truck.vehicle_model].filter(Boolean).join(' ')||t(truck.cargo_configuration||'Vehicle')}</h3>
        <small>{[number,truck.cargo_configuration&&t(truck.cargo_configuration)].filter(Boolean).join(' · ')}</small>
        <span className={styles.identityPerson}>{driverIsProvider?portrait:null}<span>{truck.provider_name} · @{truck.provider_handle}</span></span>
        {driver&&!driverIsProvider?<small className={styles.identityPerson}>{portrait}<span><Text message={truck.driver_kind_label||'Driver'}/> · {driver}</span></small>:null}
        {example&&!examplesDisclosed?<small><Text message="Example vehicle"/></small>:null}
        {privateProfile&&truck.exclusive_to_workspace===true?<span className={styles.exclusiveBadge}><LockKeyhole size={13} aria-hidden="true"/><Text message="Exclusive to your workspace"/></span>:null}
      </div>
    </div>
    {!onProfile||phone||privateProfile||openDocuments?<div className={styles.identityActions}>
      {example&&previewDispatchHref?<a className="button small" href={previewDispatchHref}><Truck size={15} aria-hidden="true"/><Text message="Dispatch Vehicle"/></a>:null}
      {phone?<a className="button secondary small" href={phone}><Phone size={15} aria-hidden="true"/><Text message={driverPhone?'Call driver':'Call transporter'}/></a>:privateProfile?<button type="button" disabled className="button secondary small" title={t('Phone not published')} aria-description={t('Phone not published')}><Phone size={15} aria-hidden="true"/><Text message="Call transporter"/></button>:null}
      {startTrackingHref?<a className="button small" href={startTrackingHref}><ClipboardCheck size={15} aria-hidden="true"/><Text message="Start Tracking"/></a>:null}
      {!onProfile?<ProfileOriginLink origin="capacity" recordId={truck.id} vehicleId={truck.vehicle_id} className="button secondary small" href={'/@'+encodeURIComponent(truck.provider_handle)+(privateProfile?'?'+vehicleQuery+'#vehicle':'')}><ArrowUpRight size={15} aria-hidden="true"/><Text message={privateProfile?'Vehicle capacity profile':'Transporter profile'}/></ProfileOriginLink>:null}
      {openDocuments?<button className="button secondary small" type="button" aria-haspopup={documentsDialog?'dialog':undefined} onClick={openDocuments}><FileText size={15} aria-hidden="true"/><Text message="Documents"/></button>:null}
    </div>:null}
  </header>;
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
