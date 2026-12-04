'use client';

import {profileVehicleNumber} from '@/lib/vehicle-number.js';
import {ProfileOriginLink} from './profile-origin-navigation';
import {Phone} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {TruckDocumentSummary} from './truck-document-summary';
import type {VerificationBadge} from './verification-badges';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {PublicIdentityImage} from './public-identity-image';
import {TruckAuthorityBadges,type TruckAuthority} from './truck-authority';

export type TruckDetails = {
  id?:string;vehicle_id?:string;platform_number?:string;
  provider_name: string; provider_handle: string; account_is_demo?:boolean;
  vehicle_make?: string; vehicle_model?: string; cargo_configuration?: string;
  status: string; sharing_mode?: string; assigned_driver_first_name?: string; assigned_driver_phone?: string | null;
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

export function MapTruckIdentity({truck,examplesDisclosed=false}:{truck:TruckDetails;examplesDisclosed?:boolean}){
  const {t}=useTranslation();
  const number=profileVehicleNumber(truck.platform_number);
  return <header className="truck-inspection-hero">
    <div className="truck-inspection-image"><img src={vehicleConfigurationImage(truck.cargo_configuration)} alt=""/></div>
    <div className="truck-inspection-identity"><h3>{[truck.vehicle_make,truck.vehicle_model].filter(Boolean).join(' ')||t(truck.cargo_configuration||'Vehicle')}</h3>
      <small>{[number,truck.cargo_configuration&&t(truck.cargo_configuration)].filter(Boolean).join(' · ')}</small>
      <span>{truck.provider_name} · @{truck.provider_handle}</span>
      {truck.account_is_demo===true&&!examplesDisclosed?<small><Text message="Example vehicle"/></small>:null}
    </div>
  </header>;
}

export function MapTruckDetails({truck,onProfile=false,privateProfile=false,examplePhoto=false,examplesDisclosed=false,includeIdentity=true}:{truck:TruckDetails;onProfile?:boolean;privateProfile?:boolean;examplePhoto?:boolean;examplesDisclosed?:boolean;includeIdentity?:boolean}){
  const {t}=useTranslation();
  const example=truck.account_is_demo===true;
  const number=profileVehicleNumber(truck.platform_number);
  const vehicleQuery=new URLSearchParams(number?{vehicle:number}:{truck:truck.id||''});
  const phone=example?null:truck.assigned_driver_phone||truck.contact_phone;
  return <section className="map-capacity-sheet truck-inspection" aria-label={t('{name} vehicle summary',{name:truck.provider_name})}>
    {includeIdentity?<MapTruckIdentity truck={truck} examplesDisclosed={examplesDisclosed}/>:null}
    <div className="truck-inspection-person driver">
      <PublicIdentityImage path={truck.assigned_driver_portrait_url} kind="person" label={truck.assigned_driver_first_name||''} size="small" className="truck-inspection-avatar"/>
      <div><small><Text message={truck.driver_kind_label||'Driver'}/></small><strong>{truck.assigned_driver_first_name||<Text message="Driver not named"/>}</strong></div>
    </div>
    <TruckAuthorityBadges authority={truck.authority}/>
    <div className="map-truck-documents">
      <TruckDocumentSummary label="Driver documents" badges={truck.driver_verification_badges}/>
      <TruckDocumentSummary label="Vehicle documents" badges={truck.truck_verification_badges}/>
    </div>
    <div className="truck-inspection-person-actions">
      {!onProfile?<ProfileOriginLink origin="capacity" recordId={truck.id} vehicleId={truck.vehicle_id} className="button secondary small" href={'/@'+encodeURIComponent(truck.provider_handle)+(privateProfile?'?'+vehicleQuery+'#vehicle':'')}><Text message={privateProfile?'Vehicle capacity profile':'Transporter profile'}/></ProfileOriginLink>:null}
      {example&&examplePhoto?<a className="button secondary small" href="/signup?audience=BUSINESS"><Text message="Build your network"/></a>:phone?<a className="button secondary small" href={'tel:'+phone}><Phone size={16} aria-hidden="true"/><Text message={truck.assigned_driver_phone?'Call driver':'Call'}/></a>:null}
    </div>
  </section>;
}
