'use client';

import {capacitySharingLabel} from '@/lib/capacity-sharing';
import {Building2, CalendarClock, MapPinned, Phone, Route} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {localizedUpdateLabel,localizedSavedUpdate} from '@/lib/i18n/update-label.js';
import {PartialLoadWarning} from './partial-load-warning';
import {capacityMatchMessages} from '@/lib/capacity-offer-decision.js';
import {capacityCoverageLabel} from '@/lib/capacity-coverage-label.js';
import {CapacityCoverageIndicators} from './capacity-coverage-indicators';
import {capacityLoadPreference} from '@/lib/capacity-load-preferences';
import {availableSpacePercent,emptyShipmentPreferenceLabel,routeReportTime} from '@/lib/capacity-space-estimate.js';
import {TruckDocumentSummary} from './truck-document-summary';
import type {VerificationBadge} from './verification-badges';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {PublicIdentityImage} from './public-identity-image';
import {TruckAuthorityBadges,type TruckAuthority} from './truck-authority';
import {ExampleCargoPhoto} from './example-cargo-photo';
import {BusinessCargoSpacePhoto} from './cargo-space-photo-panel';

export type TruckDetails = {
  id?:string;platform_number?:string;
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

export function MapTruckDetails({truck,compact=false,privatePhoto,examplePhoto=false,examplesDisclosed=false}:{compact?:boolean;examplePhoto?:boolean;truck:TruckDetails;privatePhoto?:{workspaceId:string;vehicleId:string};examplesDisclosed?:boolean}) {
  const {t,locale}=useTranslation();
  const percent=availableSpacePercent(truck.status,truck.available_percent,truck.available_percent_reported_at);
  const loadLabel=emptyShipmentPreferenceLabel(percent,capacityLoadPreference(truck.status,truck.accepts_full_load,truck.accepts_partial_load));
  const visible=truck.current_signal_geometry_visible!==false;
  const example=truck.account_is_demo===true;
  const driverPhone=example?null:truck.assigned_driver_phone;
  const providerPhone=example?null:truck.contact_phone;
  const hasLocation=Number.isFinite(truck.location_lat)&&Number.isFinite(truck.location_lng);
  const planned=visible?capacityCoverageLabel('planned',truck.availability_geometry,truck.availability_geometry==='ROUTE'?truck.current_route_points:truck.capacity_area_boundary):null;
  const currentReportTime=compact&&percent!==null&&truck.status==='PARTIAL'?routeReportTime(truck.available_percent_reported_at,locale):'';
  const currentStops=planned==='Planned route'?(truck.current_route_points||[]).map(point=>point&&typeof point==='object'&&'label' in point&&typeof point.label==='string'?point.label:''):[];
  const regular=truck.recurring_corridors?.[0];
  const preferred=capacityCoverageLabel('preferred',regular?.geometry,regular?.geometry==='ROUTE'?regular.route_points:regular?.area_boundary);
  const summaryLabel=t('{name} vehicle summary',{name:truck.provider_name});
  if(compact)return <section className="map-capacity-sheet truck-inspection" aria-label={summaryLabel}>
    <header className="truck-inspection-hero">
      <div className="truck-inspection-image"><img src={vehicleConfigurationImage(truck.cargo_configuration)} alt=""/></div>
      <div className="truck-inspection-identity"><h3>{[truck.vehicle_make,truck.vehicle_model].filter(Boolean).join(' ')}</h3>
       <small>{[truck.platform_number,truck.cargo_configuration?t(truck.cargo_configuration):''].filter(Boolean).join(' · ')}</small>
       <span>{[truck.assigned_driver_first_name,truck.provider_name].filter(Boolean).join(' · ')}</span>
      </div>
    </header>
    {currentStops.length>=2&&currentStops.every(Boolean)&&<div className="truck-compact-route"><Route aria-hidden="true"/><p className="truck-current-route"><strong><Text message="Current route"/></strong><span>{currentStops.join(' → ')}</span></p></div>}
    <div className="truck-space-estimate"><strong>{percent===null?<Text message="Available space not reported"/>:<Text message="Available space: {percent}%" values={{percent}}/>}</strong>
      {percent!==null&&<span className="truck-space-track" aria-hidden="true"><span style={{width:percent+'%'}}/></span>}
      {loadLabel?<small className="truck-load-preference"><Text message={loadLabel}/></small>:null}
      <small className="meta">{currentReportTime?t('Estimate updated {time} EAT',{time:currentReportTime}):localizedUpdateLabel(truck.capacity_updated_label,t)}</small></div>
    {truck.capacity_confirmation_needed?<p className="meta"><Text message="Confirm availability directly."/></p>:null}
    {truck.status==='PARTIAL'?<PartialLoadWarning value={truck.partial_load_owners} example={example}/>:null}
    {privatePhoto?<BusinessCargoSpacePhoto key={privatePhoto.workspaceId+privatePhoto.vehicleId} {...privatePhoto}/>:examplePhoto&&example?<ExampleCargoPhoto/>:null}
    <div className="truck-inspection-person-actions"><a className="button secondary small" href={'/@'+encodeURIComponent(truck.provider_handle)+'?truck='+encodeURIComponent(truck.id||'')+(examplePhoto?'&example=1':'')+'#vehicle'}><Text message="View truck profile"/></a>
    {driverPhone||providerPhone?<a className="button secondary small" href={'tel:'+(driverPhone||providerPhone)}><Text message={driverPhone?'Call driver':'Call'}/></a>:null}</div>
  </section>;
  return <section className="map-capacity-sheet truck-inspection" aria-label={example&&examplesDisclosed?`${summaryLabel} · ${t('Example vehicle')}`:summaryLabel}>
    <div className="truck-inspection-hero">
      <div className="truck-inspection-image"><img src={vehicleConfigurationImage(truck.cargo_configuration)} alt=""/></div>
      <div className="truck-inspection-identity">
        <h3>{truck.vehicle_make} {truck.vehicle_model}</h3>
        {example&&!examplesDisclosed?<small className="meta"><Text message="Example vehicle"/></small>:null}
        <div className="truck-inspection-tags">
          {truck.cargo_configuration?<span><Text message={truck.cargo_configuration}/></span>:null}
          {truck.sharing_mode?<span><Text message={capacitySharingLabel(truck.sharing_mode)}/></span>:null}
        </div>
        <div className="truck-inspection-status-line">
          <span className={`status ${truck.status==='FULL'?'full':truck.status==='PARTIAL'?'partial':'empty'}`}>{percent===null?<Text message="Available space not reported"/>:<Text message="Available space: {percent}%" values={{percent}}/>}</span>
          {loadLabel?<span className="truck-load-preference"><Text message={loadLabel}/></span>:null}
        </div>
      </div>
    </div>
    {truck.status==='PARTIAL'&&percent!==null?<p className="meta">{localizedSavedUpdate(truck.available_percent_reported_at,t,'space')} · <Text message="Estimated space"/></p>:null}
    <div className="truck-inspection-updates">
      <div><CalendarClock aria-hidden="true"/><p>{localizedUpdateLabel(truck.capacity_updated_label,t)}</p></div>
      {visible?<div><MapPinned aria-hidden="true"/><p>{hasLocation?<>{truck.location_is_last_reported?<><Text message="Last reported area"/> · </>:null}{localizedUpdateLabel(truck.location_updated_label,t,'location')}</>:<Text message="Location unavailable"/>}</p></div>:null}
      {truck.capacity_confirmation_needed?<p className="truck-inspection-confirm"><Text message={example?'Availability needs confirmation':'Confirm availability directly.'}/></p>:null}
    </div>
    <div className="truck-inspection-flags">
      {truck.status==='PARTIAL'?<PartialLoadWarning value={truck.partial_load_owners} example={truck.account_is_demo===true}/>:null}
      {capacityMatchMessages(truck.geographic_match_sources).map(message=><small className="meta" key={message}><Text message={message}/></small>)}
      <TruckAuthorityBadges authority={truck.authority}/>
      <CapacityCoverageIndicators planned={planned} preferred={preferred}/>
    </div>
    {(truck.accepts_multi_pick||truck.accepts_multi_drop)?<p className="meta"><Text message={truck.accepts_multi_pick&&truck.accepts_multi_drop?'Accepts multiple pickups and drops':truck.accepts_multi_pick?'Accepts multiple pickups':'Accepts multiple drops'}/></p>:null}
    <div className="truck-inspection-people">
      <div className="truck-inspection-person transporter">
        <Building2 aria-hidden="true"/>
        <div><small><Text message="Transport Provider"/></small><strong>{truck.provider_name}</strong></div>
        <div className="truck-inspection-person-actions"><a className="truck-inspection-action profile" href={`/@${truck.provider_handle}`}><Text message="Profile"/><span aria-hidden="true">↗</span></a>{!driverPhone&&providerPhone?<a className="truck-inspection-action call" href={`tel:${providerPhone}`}><Phone aria-hidden="true"/><Text message="Call"/></a>:null}</div>
      </div>
      <div className="truck-inspection-person driver">
        <PublicIdentityImage path={truck.assigned_driver_portrait_url} kind="person" label={truck.assigned_driver_first_name||''} size="small" className="truck-inspection-avatar"/>
        <div><small><Text message={truck.driver_kind_label||'Driver'}/></small><strong>{truck.assigned_driver_first_name||<Text message="Driver not named"/>}</strong>
          {driverPhone?<span className="truck-inspection-phone">{driverPhone}</span>:!example?<span className="truck-inspection-phone"><Text message="Phone not published"/></span>:null}
        </div>
        {driverPhone?<a className="truck-inspection-action call" href={`tel:${driverPhone}`}><Phone aria-hidden="true"/><Text message="Call driver"/></a>:null}
      </div>
    </div>
    {!visible&&preferred?<p className="truck-inspection-private"><Text message="Current vehicle location isn’t shared."/></p>:null}
    {example&&examplePhoto?<ExampleCargoPhoto key={truck.provider_handle+truck.vehicle_make+truck.vehicle_model}/>:null}
    {privatePhoto?<BusinessCargoSpacePhoto key={`${privatePhoto.workspaceId}:${privatePhoto.vehicleId}`} workspaceId={privatePhoto.workspaceId} vehicleId={privatePhoto.vehicleId}/>:null}
    <div className="map-truck-documents">
      <TruckDocumentSummary label="Driver documents" badges={truck.driver_verification_badges}/>
      <TruckDocumentSummary label="Vehicle documents" badges={truck.truck_verification_badges}/>
    </div>
  </section>;
}
