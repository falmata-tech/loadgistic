import {approximateLocationPlace} from '../../../../src/lib/place-labels.js';
import {locationSourceLabel} from '../../../../src/lib/location-source.js';
import type {TrackingLocation} from '../api/tracking';
import {formatDeviceDate} from './device-date.ts';

type Translate = (message:string,values?:Record<string,string|number>)=>string;
// The database generates this prefix from the nearest place to the obscured fix.
// Translate its application wording; preserve the catalog city label itself.
export function locationAreaLabel(area:string,t:Translate) {
 if(area==='Around current device area')return t('Approximate area');
 const place=area.match(/^Around (.+)$/)?.[1];
 return place?t('Around {place}',{place}):area;
}

export function trackingLocationCopy(location:Pick<TrackingLocation,'area'|'radius'|'updatedAt'|'source'|'demo'>,t:Translate,locale:string){
 const place=approximateLocationPlace(location.area);
 const approximation=t(location.demo?'Demo location':'Approximate location');
 const source=locationSourceLabel(location.source);
 const name=place?t('Around {place}',{place}):location.demo?approximation:t('Reported approximate area');
 const radius=t('Within {distance} km of the map pin',{distance:location.radius});
 return {
  headline:[name,radius,place&&location.demo&&approximation].filter(Boolean).join(' · '),
  details:[place&&!location.demo&&approximation,source&&t(source),t('Location updated {date}',{date:formatDeviceDate(location.updatedAt,locale)})].filter(Boolean).join(' · '),
 };
}
