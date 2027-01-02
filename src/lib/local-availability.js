// These values describe the service requested by a driver, never the
// precision of the location reported by a phone or GPS tracker.
export const LOCAL_WORK_RADII = [5, 10, 20, 40];
export const LOCAL_OFFER_HOURS = [1, 2, 4, 8, 12];

export function localCapacityFields(input) {
  if (input.status === 'OFF_DUTY' || input.availabilityGeometry !== 'RADIUS') return {};
  if (!input.capacityAreaHours) throw new Error('PLANNED_ROUTE_REQUIRED');
  if (!LOCAL_OFFER_HOURS.some(value => String(value) === String(input.capacityAreaHours))
    || !LOCAL_WORK_RADII.some(value => String(value) === String(input.workRadiusKm))
    || input.currentRoutePlaces?.length || input.capacityAreaBoundaryPlaces?.length
    || input.journeyStartAt || input.journeyEndAt) throw new Error('INVALID_LOCAL_AVAILABILITY');
  const place = String(input.capacityAreaCenterPlaceRef || '').trim();
  if (!place || place.length > 150) throw new Error('LOCALITY_REQUIRED');
  return {capacity_area_center_place_ref: place, work_radius_km: Number(input.workRadiusKm),
    capacity_area_hours: Number(input.capacityAreaHours)};
}

// Older RADIUS records are legacy coverage polygons, not on-duty offers.
export function localOffer(item) {
  if (!item || item.availability_geometry !== 'RADIUS' || item.current_signal_geometry_visible === false
    || !Number.isFinite(Date.parse(item.capacity_area_until)) || !item.capacity_area_center_label
    || !LOCAL_WORK_RADII.includes(item.work_radius_km)
    || !Number.isFinite(item.capacity_area_center_lat) || !Number.isFinite(item.capacity_area_center_lng)
    || Math.abs(item.capacity_area_center_lat)>90 || Math.abs(item.capacity_area_center_lng)>180) return null;
  return {label:item.capacity_area_center_label,lat:item.capacity_area_center_lat,lng:item.capacity_area_center_lng,
    km:item.work_radius_km,until:item.capacity_area_until};
}
