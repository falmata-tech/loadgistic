import {capacityLocationSource,selectedCapacityLocation} from '../capacity-location-selection.js';
import {DEPOT_STAGES,MAX_PICKUP_SLOTS,operationSignals} from '../capacity-operations.js';
import {LOCAL_OFFER_HOURS,LOCAL_WORK_RADII,localOffer} from '../local-availability.js';
import { z } from 'zod';
import { mobileCatalogPlace } from './place-projection.js';
import { capacityLoadPreference } from '../capacity-load-preferences.js';
import {isValidCoordinate} from '../location-privacy.js';
import {regularService} from './regular-contract';
import {phoneInstallationProof} from '../phone-location-contract.js';
import {locationSourceKind} from '../location-source.js';
import {profileVehicleNumber} from '../vehicle-number.js';

const place = z.object({ placeRef: z.string().trim().min(1).max(150) }).strict();
const location = {
  approximateLat: z.number().finite().min(-90).max(90),
  approximateLng: z.number().finite().min(-180).max(180),
  locationPrecisionKm: z.number().refine(value => [1, 3, 5, 10, 20].includes(value)),
  phoneInstallation:phoneInstallationProof.optional(),
};
const vehicleId = z.string().uuid();
export const capacityCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('LOCATION'), vehicleId, ...location }).strict(),
  z.object({ action: z.literal('DUTY'), vehicleId, onDuty: z.boolean(),
    approximateLat: location.approximateLat.optional(), approximateLng: location.approximateLng.optional(),
    locationPrecisionKm: location.locationPrecisionKm.optional(),
    phoneInstallation:phoneInstallationProof.optional(),
  }).strict(),
  z.object({ action: z.literal('PUBLISH'), vehicleId,expectedReportId:z.string().uuid().nullable().optional(),
    status: z.enum(['EMPTY', 'PARTIAL', 'FULL', 'OFF_DUTY']),
    availablePercent: z.number().int().min(1).max(99).optional(),
    pickupSlots:z.number().int().min(0).max(MAX_PICKUP_SLOTS).optional(),
    depotStage:z.enum(DEPOT_STAGES).optional(),
    confirmSpace:z.boolean().optional(),
    capacityReviewEvent:vehicleId.optional(),
    acceptedLoads: z.enum(['FTL', 'PTL', 'BOTH']), availabilityGeometry: z.enum(['ROUTE', 'RADIUS']),
    visibility: z.enum(['PRIVATE', 'OPEN']).default('PRIVATE'),
    sharingMode: z.enum(['PUBLIC','PRIVATE','BOTH']).optional(),
    journeyStartAt: z.string().max(32).nullable().optional(), journeyEndAt: z.string().max(32).nullable().optional(),
    currentRoutePlaces: z.array(place).max(5), capacityAreaCenterPlaceRef: z.string().max(150).optional(),
    workRadiusKm:z.number().int().refine(n=>LOCAL_WORK_RADII.includes(n)).optional(),
    capacityAreaHours:z.number().int().refine(n=>LOCAL_OFFER_HOURS.includes(n)).optional(),
    capacityAreaBoundaryPlaces: z.array(place).max(5).optional(),
    acceptsMultiPick: z.boolean(), acceptsMultiDrop: z.boolean(),
  }).strict(),
]).superRefine((command,context)=>{
  if(command.action==='PUBLISH'&&(command.pickupSlots!==undefined||command.depotStage!==undefined)
    &&command.status!=='EMPTY'&&command.status!=='PARTIAL'){
    context.addIssue({code:z.ZodIssueCode.custom,path:[command.pickupSlots!==undefined?'pickupSlots':'depotStage'],message:'INVALID_CAPACITY_INPUT'});
  }
  if(command.action==='PUBLISH'&&command.availablePercent!=null&&command.status!=='PARTIAL'){
    context.addIssue({code:z.ZodIssueCode.custom,path:['availablePercent'],message:'Available space is only reported for Partial capacity.'});
  }
});

const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown): string => typeof value === 'string' ? value : '';
const points = (value: unknown) => list(value).map(mobileCatalogPlace);
// Read-only facts from an already authorized plan. Retain valid offset and
// microsecond timestamps, while rejecting JavaScript's invalid-day rollover.
const planTime = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length > 40) return null;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return null;
  const [, date, hour, minute, second = '0', offset] = match;
  const day = new Date(`${date}T00:00:00Z`), instant = new Date(value);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date || date.startsWith('0000') ||
      Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59 ||
      !Number.isFinite(instant.getTime()) || instant.getUTCFullYear() < 1 || instant.getUTCFullYear() > 9999) return null;
  if (offset !== 'Z') {
    const hours = Number(offset.slice(1, 3)), minutes = Number(offset.slice(4));
    if (hours > 14 || minutes > 59 || hours === 14 && minutes !== 0) return null;
  }
  return value;
};
const approximateLocation = (value: Record<string, unknown>, publishedReport = false) => {
  const lat = Number(publishedReport ? value.location_lat : value.lat), lng = Number(publishedReport ? value.location_lng : value.lng);
  const radius = Number(publishedReport ? value.location_precision_km : value.radius);
  const present = publishedReport ? value.location_lat != null && value.location_lng != null : value.lat != null && value.lng != null;
  return { area: text(publishedReport ? value.location_area : value.area), radius, updatedAt: text(publishedReport ? value.location_updated_at : value.updatedAt),
    coordinate: present && isValidCoordinate(lat,lng) && [1,3,5,10,20,40].includes(radius) ? [lng,lat] : null };
};
// This projection accepts only an already caller-authorized workspace, never raw tables.
export function projectMobileCapacity(workspace: unknown, actorId: string, role: string) {
  const data = object(workspace), access = object(data.access), capacities = list(data.capacities).map(object);
  return { canPublish: role === 'TRANSPORTER' || access.can_manage_capacity === true,
    vehicles: list(data.vehicles).map(value => {
      const row = object(value), driver = object(row.assigned_driver), location = object(row.driver_location);
      const current = capacities.find(item => item.vehicle_id === row.id);
      const currentStatus=text(current?.status),reportedAt=text(current?.available_percent_reported_at);
      const storedPercent=Number(current?.available_percent);
      const availablePercent=currentStatus==='FULL'?0:currentStatus==='EMPTY'?100:currentStatus==='PARTIAL'&&reportedAt
        &&Number.isFinite(Date.parse(reportedAt))&&Number.isInteger(storedPercent)
        &&storedPercent>=1&&storedPercent<=99?storedPercent:null;
      const reportedSource=locationSourceKind(current?.location_source);
      const exampleSource=current?.example_location_source;
      const publishedSource=reportedSource==='EXAMPLE'&&(exampleSource==='MOBILE'||exampleSource==='GPS')
        ?exampleSource:reportedSource;
      const selection=object(row.location_selection),published=current?.location_updated_at&&reportedSource
        ?approximateLocation(current,true):null;
      const phone=location.updatedAt?approximateLocation(location):null;
      const chosen=selectedCapacityLocation({selection,published,phone});
      const source=capacityLocationSource(selection);
      const isCurrentDriver=['DRIVER','TRANSPORTER'].includes(role)&&driver.id===actorId;
      const selectedPrecision=typeof selection.precisionKm==='number'&&[1,3,5,10,20,40].includes(selection.precisionKm)
        ?Math.min(20,selection.precisionKm):undefined;
      return {
        ...(typeof row.external_sharing_permitted==='boolean'?{externallyShareable:row.external_sharing_permitted}:{}),
        selectedLocationSource:source,
        selectedLocationPrecisionKm:source==='MOBILE'&&isCurrentDriver?selectedPrecision:undefined,
        publishedLocationSource:chosen===phone&&phone?'MOBILE':chosen===published&&published?publishedSource:null,
        locationIsDemo:chosen===phone&&phone?location.location_is_demo===true:chosen===published&&published?current?.location_is_demo===true||current?.location_source==='EXAMPLE':false,
        configuration:text(row.cargo_configuration),
        id: text(row.id), label: [row.make, row.model].filter(Boolean).join(' '), platformNumber:profileVehicleNumber(row.platform_number), plate: text(row.plate),
        driver: text(driver.name), driverId:text(driver.id), canLocate: source==='MOBILE' && isCurrentDriver,
        canSetPhoneLocation:isCurrentDriver,
        regularServices:regularService({preferredCoverage:list(data.preferredCoverage).map(object).filter(signal=>signal.vehicle_id===row.id&&signal.driver_user_id===driver.id)}).slice(0,1),
        dutyConfigured: row.duty_configuration_available === true,
        location:chosen,
        current: current ? {
          id:text(current.id), status: text(current.status), visibility: text(current.visibility), sharingMode: text(current.sharing_mode), exclusiveEmail: text(current.exclusive_email), exclusiveName: text(current.exclusive_name), updatedAt: text(current.updated_at),
          ...operationSignals(current),
          availablePercent,availablePercentReportedAt:availablePercent!==null&&currentStatus==='PARTIAL'?reportedAt:'',
          acceptedLoads: capacityLoadPreference(current.status, current.accepts_full_load, current.accepts_partial_load),
          availabilityGeometry: current.availability_geometry === 'ROUTE' ? 'ROUTE' : localOffer(current)?'RADIUS':null,
          ...(localOffer(current)?{workRadiusKm:current.work_radius_km,capacityAreaUntil:current.capacity_area_until}:{}),
          journeyStartAt:text(current.journey_start_at),journeyEndAt:text(current.journey_end_at),
          mapRoutes:[
            ...list(current.planned_legs).slice(0,1).map(object).map(leg=>({
              id:text(leg.route_id)||undefined,kind:'leg',geometry:'ROUTE',places:points(leg.route_points),
              starts:planTime(leg.starts),ends:planTime(leg.ends),
              reserved:typeof leg.reserved==='number'&&Number.isInteger(leg.reserved)&&leg.reserved>=0&&leg.reserved<=100?leg.reserved:null,
              inquiries:leg.inquiries===true,spaceUpdatedAt:planTime(leg.space_updated_at),
            })),
            ...list(current.fleet_corridors).map(object).map(corridor=>{
              const geometry=corridor.geometry==='RADIUS'?'RADIUS':'ROUTE';
              return {id:text(corridor.id)||text(corridor.route_id)||undefined,kind:'preferred',geometry,places:points(geometry==='RADIUS'?corridor.area_boundary:corridor.route_points)};
            }),
          ],
          route: points(current.current_route_points), areaCenter: mobileCatalogPlace({place_ref:current.capacity_area_center_place_ref,label:current.capacity_area_center_label,lat:current.capacity_area_center_lat,lng:current.capacity_area_center_lng}),
          boundary: points(current.capacity_area_boundary), acceptsMultiPick: Boolean(current.accepts_multi_pick), acceptsMultiDrop: Boolean(current.accepts_multi_drop),
        } : null,
      };
    }),
  };
}
