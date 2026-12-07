import { z } from 'zod';
import {dateOnly} from '../date-calendar.js';
import {trackingRoute,trackingMapLocation,trackingPublicTruck} from '../tracking-map.js';
import {phoneInstallationProof} from '../phone-location-contract.js';
const place = z.string().trim().min(1).max(150);
const date = z.string().refine(value=>value===''||Boolean(dateOnly(value))).default('');
const email = z.string().trim().email().max(254);
const trackingCreation = z.object({ vehicleId: z.string().uuid(), originPlaceRef: place, passingPlaceRef:place.optional(), destinationPlaceRef: place,
  cargoSummary: z.string().trim().min(3).max(500), customerEmail: email.or(z.literal('')).optional(),
  additionalRecipientEmails: z.array(email).max(0).optional(), expectedPickupDate: date, expectedDeliveryDate: z.string().refine(value=>Boolean(dateOnly(value))),
  trackingMode: z.enum(['STATUS_ONLY', 'LOCATION_AND_STATUS']),
}).strict();
export const createTracking=trackingCreation.refine(input=>{
 const stops=[input.originPlaceRef,input.passingPlaceRef,input.destinationPlaceRef].filter(Boolean);
 return new Set(stops).size===stops.length;
},{message:'Choose distinct cities for the route.'});
export const trackingLocation = z.object({ approximateLat: z.number().finite().min(-90).max(90), approximateLng: z.number().finite().min(-180).max(180), locationPrecisionKm: z.number().refine(value => [1, 3, 5, 10].includes(value)),phoneInstallation:phoneInstallationProof.optional() }).strict();
export const trackingCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('STATUS'), nextStatus: z.enum(['TO_PICKUP', 'LOADING', 'IN_TRANSIT', 'UNLOADING', 'ISSUE']), note: z.string().trim().max(1000).default(''), location: trackingLocation.optional(), proofCaptureId: z.string().uuid().optional() }).strict(),
  z.object({ action: z.literal('LOCATION'), location: trackingLocation }).strict(),
]);
const row = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const list = (value: unknown): Record<string, unknown>[] => Array.isArray(value) ? value.map(row) : [];
const text = (value: unknown): string => typeof value === 'string' ? value : '';
const trackingEvent=(item:Record<string,unknown>)=>({id:text(item.id),status:text(item.status),note:text(item.note),
  hasProof:item.has_proof===true,proofCaptureVerification:item.has_proof===true&&item.proof_capture_verification==='CAMERA_ONLY'?'CAMERA_ONLY':null,createdAt:text(item.created_at)});
export function trackingSummary(value: unknown) {
  const item = row(value);
  return { id: text(item.id), code: text(item.code), origin: text(item.origin), destination: text(item.destination), cargo: text(item.cargo_summary), status: text(item.operational_status), driver: text(item.driver_name), truck: [item.vehicle_make, item.vehicle_model].filter(Boolean).join(' '), updatedAt: text(item.updated_at) };
}
export function trackingWorkspace(value: unknown) {
  const data = row(value);
  return { canManage: row(data.access).can_manage_tracking === true,
    vehicles: list(data.vehicles).map(item => ({ id: text(item.id), label: [item.make, item.model, item.plate].filter(Boolean).join(' · ') })),
    shipments: list(data.shipments).map(trackingSummary),
  };
}
export function trackingDetail(value: unknown, actor: { id: string; role: string }, nextStatuses: string[]) {
  const data = row(value), location = row(data.latest_location);
  return { ...trackingSummary(data), mode: text(data.tracking_mode), nextStatuses,
    locationSource:data.tracking_mode==='LOCATION_AND_STATUS'&&(data.tracking_location_source==='GPS'||data.tracking_location_source==='MOBILE')?data.tracking_location_source:null, partialLoadOwners:text(data.partial_load_owners),
    canLocate: ['DRIVER','TRANSPORTER'].includes(actor.role) && data.assigned_driver_user_id === actor.id,
    pickupDate: text(data.expected_pickup_date), deliveryDate: text(data.expected_delivery_date),
    canManageRecipients: false, canAddPartner:data.can_add_partner===true,
    route:trackingRoute(data),publicTruck:trackingPublicTruck(data),location:trackingMapLocation(data),
    appeals: list(data.appeals).map(item=>({id:text(item.id),reason:text(item.reason),status:text(item.status),resolutionNote:text(item.resolution_note)})),
    events: list(data.events).map(trackingEvent),
    recipients: list(data.tracking_recipients).map(item => ({ id: text(item.id), email: text(item.recipient_email), owner: item.recipient_role === 'OWNER', revoked: Boolean(item.revoked_at) })),
    deliveries: list(data.email_deliveries).map(item => ({ kind: text(item.delivery_kind), status: text(item.status) })),
  };
}

export function trackingRecovery(value: unknown) {
 const data = row(value);
 return { id: text(data.id), revision: text(data.revision), status: text(data.status),
  cargo: text(data.cargo_summary), origin: { placeRef: text(data.origin_place_ref), label: text(data.origin) }, passing:{placeRef:text(data.passing_place_ref),label:text(data.passing)}, destination: { placeRef: text(data.destination_place_ref), label: text(data.destination) },
  pickupDate: text(data.expected_pickup_date), deliveryDate: text(data.expected_delivery_date),
  vehicleId: text(data.assigned_vehicle_id), actions: Array.isArray(data.actions) ? data.actions.filter(item => ['CORRECT', 'REASSIGN', 'CANCEL'].includes(String(item))) : [],
  vehicles: list(data.vehicles).map(item => ({ id: text(item.id), label: [item.make, item.model, item.platform_number].filter(Boolean).join(' · ') })),
 };
}

export function guestTrackingDetail(value: unknown) {
 const data = row(value), location = row(data.current_location), review = row(data.review);
 return { ...trackingSummary(data), provider: text(data.provider_name), mode: text(data.tracking_mode),
  canShare:data.recipient_role==='OWNER'&&data.can_share===true,canViewLocation:data.can_view_location===true,
  canApprove: data.recipient_role==='OWNER'&&data.can_approve===true,
  canReview: data.recipient_role === 'OWNER' && data.can_review === true,
  events: list(data.events).map(trackingEvent),
  route:trackingRoute(data),publicTruck:trackingPublicTruck(data),location:trackingMapLocation(data),
  review: typeof review.rating === 'number' ? { rating: review.rating, note: text(review.note) } : null,
 };
}
