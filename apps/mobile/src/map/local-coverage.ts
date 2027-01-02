import type {Feature,Polygon} from 'geojson';
import {localOffer,type LocalOffer} from '../../../../src/lib/local-availability.js';
import type {CapacitySignal} from '../api/capacity';
import {radiusRing} from './capacity-geometry.ts';

export function localCoverage(signal:CapacitySignal):LocalOffer|null{
 const point=signal.areaCenter?.coordinate;
 if(signal.status==='OFF_DUTY'||!point)return null;
 return localOffer({availability_geometry:signal.availabilityGeometry,
  capacity_area_center_label:signal.areaCenter.label,work_radius_km:signal.workRadiusKm,
  capacity_area_center_lat:point[1],capacity_area_center_lng:point[0],capacity_area_until:signal.capacityAreaUntil});
}

export function workAreaGeometry(area:LocalOffer):Feature<Polygon>{
 return {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[radiusRing(area)]}};
}
