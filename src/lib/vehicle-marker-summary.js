import {capacityCoverageLabel,preferredCoverageGroupLabel} from './capacity-coverage-label.js';
import {capacityLoadPreference} from './capacity-load-preferences.js';
import {localOffer} from './local-availability.js';
import {availableSpacePercent,emptyShipmentPreferenceLabel} from './capacity-space-estimate.js';
import {routeEndpoints} from './capacity-trip-summary.js';
import {capacityPositionSource,capacityPositionSourceLabel,capacityReportPosition} from './location-source.js';
import {localizedUpdateAge} from './i18n/update-label.js';

/** Keep the spoken and visible marker summaries on the same visibility rules.
 * A preferred corridor is a work preference, never the current journey.
 */
export function vehicleMarkerSummary(item,t,isOwn=false){
  const unavailable=item.fleet_state==='DRAFT'?'Draft':item.fleet_state==='UNREPORTED'?'No capacity published yet':
    item.fleet_state==='OFF_DUTY'||item.status==='OFF_DUTY'?'Off Duty':'';
  const vehicle=item.vehicle_label||[item.vehicle_make,item.vehicle_model].filter(Boolean).join(' ');
  const title=vehicle||item.provider_name||t(item.cargo_configuration||'Vehicle');
  const config=item.cargo_configuration?t(item.cargo_configuration):'';
  const subtitle=[item.platform_number,config!==title?config:'',isOwn?t('Your vehicle'):''].filter(Boolean).join(' · ');
  const identity={title,subtitle,example:item.account_is_demo?/** @type {const} */ ('vehicle'):undefined};
  const spoken=[isOwn?t('Your vehicle'):'',item.account_is_demo?t('Example vehicle'):'',config,title!==config?title:'',
    item.platform_number,item.provider_name!==title?item.provider_name:''];
  const corridors=item.recurring_corridors||[];
  const route=corridors.find(entry=>entry.geometry==='ROUTE'&&capacityCoverageLabel('preferred','ROUTE',entry.route_points));
  const area=corridors.some(entry=>entry.geometry==='RADIUS'&&capacityCoverageLabel('preferred','RADIUS',entry.area_boundary));
  const preferred=route||area?t(route&&area?preferredCoverageGroupLabel(true,true):route?'Preferred route':'Preferred area'):undefined;
  if(item.matched_preferred){
    const label=preferred||t('Preferred coverage');
    const endpoints=route?routeEndpoints(route.route_points,true):'';
    return {...identity,detail:[label,endpoints].filter(Boolean).join(' · '),detailKind:/** @type {'route'|'area'} */ (route?'route':'area'),
      label:[...spoken,label,endpoints].filter(Boolean).join(' · ')};
  }
  const position=capacityReportPosition(item);
  const device=capacityPositionSource(position);
  const source=device?t(capacityPositionSourceLabel(position)):undefined;
  const freshness={
    capacity:unavailable?undefined:localizedUpdateAge(item.capacity_updated_label,t),
    location:device?localizedUpdateAge(item.location_updated_label,t,'location'):undefined,
    source,phone:device==='MOBILE'
  };
  const location=[source&&item.location_is_last_reported?t('Last reported area'):'',source];
  if(unavailable)return {...identity,freshness,detail:t(unavailable),detailKind:/** @type {const} */ ('fleet'),
    label:[t(unavailable),...spoken,...location].filter(Boolean).join(' · ')};
  const visible=item.current_signal_geometry_visible!==false;
  const local=visible&&item.capacity_area_until?localOffer(item):null;
  const current=local?'Local availability':visible&&capacityCoverageLabel('current',item.availability_geometry,item.current_route_points);
  const endpoints=local?local.label+' · '+local.km+t(' km'):current?routeEndpoints(item.current_route_points):'';
  const planned=visible&&item.planned_legs?.[0]?.route_points?.length>=2?t('Planned route'):undefined;
  const percent=availableSpacePercent(item.status,item.available_percent,item.available_percent_reported_at);
  const preference=emptyShipmentPreferenceLabel(percent,capacityLoadPreference(item.status,item.accepts_full_load,item.accepts_partial_load));
  const load=preference?t(preference):undefined;
  const available=percent===null?t('Available space not reported'):t('Available space: {percent}%',{percent});
  const confirmation=item.capacity_confirmation_needed===true;
  const reading=item.dispatch_reading;
  const update=reading?t(reading.label,reading.values):'';
  return {...identity,freshness,...(update?{detail:update,detailKind:reading.kind}:{}),space:{percent,route:endpoints,planned,preferred,load,confirmation},
    label:[...spoken,update,current?t(current):'',endpoints,available,load,planned,preferred,...location,
      confirmation?t('Availability needs confirmation'):''].filter(Boolean).join(' · ')};
}
