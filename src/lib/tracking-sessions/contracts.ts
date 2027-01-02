import {z} from 'zod';
import {dateOnly} from '../date-calendar.js';

export const partialLoadOwnersSchema=z.enum(['VERIFIED','UNVERIFIED','UNCONFIRMED']);
export const continuityTermsInput=z.object({
 reportingWindowMinutes:z.number().int().min(30).max(2147483647),
 handlingNote:z.string().trim().max(500).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u).optional()
}).strict();
const reportingSource=z.enum(['GPS','PHONE']).optional();
export const connectedTermsInput=continuityTermsInput.extend({reportingSource});
const continuityTerm=z.object({
 reportingSource,
 revision:z.number().int().positive(),reportingWindowMinutes:continuityTermsInput.shape.reportingWindowMinutes,
 proposedBySide:z.enum(['OWNER','PROVIDER']),handlingNote:z.string(),agreementText:z.string().min(1),proposedAt:z.string().datetime({offset:true}),acceptedAt:z.string().datetime({offset:true}).nullable()
}).strict();
export const continuityTermsView=z.object({
 reportingSource,phoneReady:z.boolean().optional(),phoneReportingActive:z.boolean().optional(),canDecline:z.boolean().optional(),
 lastPhoneReportAt:z.string().datetime({offset:true}).nullable().optional(),
 continuityAvailable:z.boolean().optional(),lastDecline:z.object({revision:z.number().int().positive(),decidedAt:z.string().datetime({offset:true})}).strict().nullish(),
 proposed:continuityTerm.nullable(),accepted:continuityTerm.nullable(),canPropose:z.boolean(),canDecide:z.boolean()
}).strict();
export const trackingSessionId=z.string().uuid();
export const trackingActivityScopeSchema=z.union([
 z.object({sessionId:trackingSessionId}).strict(),z.object({shipmentId:trackingSessionId}).strict()
]);
export const trackingCustomerAccessSchema=z.object({canEnd:z.boolean(),ended:z.boolean()}).strict()
 .refine(access=>!access.canEnd||!access.ended);
export type TrackingCustomerAccess=z.infer<typeof trackingCustomerAccessSchema>;
export const trackingActivityCommandSchema=z.union([
 z.object({action:z.literal('OPEN'),sessionId:trackingSessionId,openId:trackingSessionId}).strict(),
 z.object({action:z.literal('OPEN'),shipmentId:trackingSessionId,openId:trackingSessionId}).strict(),
 z.object({action:z.literal('SHARE'),sessionId:trackingSessionId,linkId:trackingSessionId,openId:trackingSessionId}).strict(),
 z.object({action:z.literal('GUEST_OPEN'),sessionId:trackingSessionId,openId:trackingSessionId}).strict()
]);
const trackingActivityEvent=z.object({
 id:trackingSessionId,kind:z.enum(['LINK_CREATED','LINK_SHARED','GUEST_OPENED','OWNER_OPENED','PROVIDER_OPENED','DRIVER_OPENED']),
 occurredAt:z.string().datetime({offset:true}),linkId:trackingSessionId.nullable()
}).strict().refine(event=>Boolean(event.linkId)===['LINK_CREATED','LINK_SHARED','GUEST_OPENED'].includes(event.kind));
export const trackingActivityViewSchema=z.object({events:z.array(trackingActivityEvent).max(100),nextCursor:trackingSessionId.nullable()}).strict()
 .refine(page=>page.nextCursor===null||page.events.length===100&&page.nextCursor===page.events.at(-1)?.id);
export type TrackingActivityScope=z.infer<typeof trackingActivityScopeSchema>;
export type TrackingActivityView=z.infer<typeof trackingActivityViewSchema>;
export const trackingLinkToken=z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const trackingLinkCode=z.string().trim().toUpperCase().transform(value=>value.replace(/-/g,''))
 .pipe(z.string().regex(/^[0-9A-HJKMNP-TV-Z]{8}$/));
export const brokerReference=z.string().trim().max(80).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u);
const date=z.string().refine(value=>value===''||Boolean(dateOnly(value)));
export const trackingRoutePoint=z.object({placeRef:z.string().min(1).max(150),label:z.string().min(1).max(150),coordinate:z.tuple([z.number().finite().min(-180).max(180),z.number().finite().min(-90).max(90)])}).strict();
export const trackingSessionLink=z.object({id:trackingSessionId,createdAt:z.string(),expiresAt:z.string(),revokedAt:z.string().nullable(),allowLocation:z.boolean()}).strict();
const location=z.object({coordinate:trackingRoutePoint.shape.coordinate,radiusKm:z.number().positive().max(20),label:z.string(),updatedAt:z.string(),source:z.enum(['GPS','MOBILE']),demo:z.literal(true).optional()}).strict();
// A shipment can use a different operation from the office's vehicle group.
export const shipmentOperation=z.enum(['GENERAL','FULL','SHARED','TERMINAL','LOCAL']);
export const vehicleUse=z.enum(['EXCLUSIVE','SHARED']);
export const handoverResult=z.object({
 state:z.enum(['RECEIVED','ISSUE']),
 note:z.string().trim().min(1).max(300).regex(/^[^\u0000-\u001f\u007f-\u009f]+$/u)
}).strict();
export const handoverCommand=handoverResult.extend({workspaceId:trackingSessionId,sessionId:trackingSessionId}).strict();
// Private projections only. A general vehicle group or past descriptive
// shipment label never establishes consent for a new exclusive assignment.
export const dispatchDetail=z.object({
 vehicleUse:vehicleUse.optional(),
 relatedSessionId:trackingSessionId.optional(),
 handoverFromId:trackingSessionId.optional(),
 onwardSessionId:trackingSessionId.optional(),
 handoverState:z.enum(['WAITING','ISSUE','RECEIVED']).optional(),
 handoverNote:handoverResult.shape.note.optional(),
 canRecordHandover:z.boolean().optional(),
 canAddHandover:z.boolean().optional(),canAddDelivery:z.boolean().optional(),
 priorReference:z.string().optional(),priorCargo:z.string().optional(),
 assignedVehicleId:z.guid().optional(),assignedVehicleNumber:z.string().optional()
});
export const trackingSessionView=z.object({
 ...dispatchDetail.shape,
 dispatchOperation:shipmentOperation.optional(),
 continuityTerms:continuityTermsView.optional(),
 partialLoadOwners:partialLoadOwnersSchema.nullish(),
 id:trackingSessionId,reference:z.string(),brokerReference:brokerReference.optional(),requestExpired:z.boolean().optional(),state:z.enum(['PENDING_PROVIDER','CONNECTED','CANCELLED']),revision:z.number().int().nonnegative(),
 workspaceId:trackingSessionId.nullable(),shipmentId:trackingSessionId.nullable(),route:z.array(trackingRoutePoint).min(2).max(3),cargoSummary:z.string(),pickupDate:date,deliveryDate:date,
 capabilities:z.object({
  teamLinkVerificationRequired:z.literal(true).optional(),
  directLinkRequirements:z.array(z.enum(['NATIONAL_ID','BUSINESS_LICENSE','BUSINESS_ADDRESS','VEHICLE_AUTHORITY','FLEET_MINIMUM'])).max(5).optional(),
  canIssueLink:z.boolean(),canRevokeLink:z.boolean(),canAcceptProvider:z.boolean(),canApprove:z.boolean().optional(),canReadProof:z.boolean().optional(),canReview:z.boolean().optional(),canManageTeam:z.boolean().optional(),canManageRequest:z.boolean().optional()}).strict(),links:z.array(trackingSessionLink).max(100),
 tracking:z.object({shipmentId:trackingSessionId,code:z.string(),status:z.string(),updatedAt:z.string(),trackingMode:z.enum(['STATUS_ONLY','LOCATION_AND_STATUS']),location:location.nullable(),events:z.array(z.object({id:trackingSessionId,status:z.string(),note:z.string(),createdAt:z.string(),hasProof:z.boolean().optional(),proofCaptureVerification:z.literal('CAMERA_ONLY').optional()}).strict()).max(1000),review:z.object({rating:z.number().int().min(1).max(5),note:z.string(),createdAt:z.string().optional()}).strict().nullable().optional()}).strict().nullable()
}).strict();
export type TrackingSessionView=z.infer<typeof trackingSessionView>;
export type TrackingSessionLink=z.infer<typeof trackingSessionLink>;
export type TrackingSessionAccess={session:TrackingSessionView;grant:string;expiresAt:string};
export type TrackingSessionIssue={link:{id:string;url:string;code:string;expiresAt:string;allowLocation:boolean}};
const stopType=z.enum(['PICKUP','CONSOLIDATION','DELIVERY','OTHER']);
const singleLine=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u);
const stopPlace=singleLine(150);
export const stopTime=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const latitude=z.number().min(-90).max(90);
const longitude=z.number().min(-180).max(180);
const pin={label:singleLine(120),latitude,longitude};
const pairedWindow=(s:{windowStart?:string|null;windowEnd?:string|null})=>
 s.windowStart==null?s.windowEnd==null:s.windowEnd!=null&&s.windowStart<s.windowEnd;

// A catalog place anchors every route. Private instructions and coordinates
// travel only through authenticated operational requests, never trackingRoutePoint.
export const trackingStopInput=z.object({
 placeRef:stopPlace,
 pin:z.object({...pin,saveAs:stopType.optional()}).strict().optional(),
 savedStopId:trackingSessionId.optional(),
 instructions:singleLine(300).optional(),
 windowStart:stopTime.optional(),windowEnd:stopTime.optional()
}).strict().refine(s=>!(s.pin&&s.savedStopId)).refine(pairedWindow);

export const savedTrackingStop=z.object({
 id:trackingSessionId,placeRef:stopPlace,placeLabel:singleLine(320),...pin,saveAs:stopType
}).strict();
export const privateTrackingStop=z.object({
 placeRef:stopPlace,placeLabel:singleLine(320),
 label:pin.label.nullable(),latitude:latitude.nullable(),longitude:longitude.nullable(),
 instructions:singleLine(300).nullable(),windowStart:stopTime.nullable(),windowEnd:stopTime.nullable()
}).strict().refine(pairedWindow).refine(s=>s.label===null?
 s.latitude===null&&s.longitude===null:s.latitude!==null&&s.longitude!==null);
export const trackingStopsQuery=z.union([
 z.object({workspaceId:trackingSessionId,sessionId:trackingSessionId.optional()}).strict(),
 z.object({shipmentId:trackingSessionId}).strict()
]);
export const removeTrackingStop=z.object({workspaceId:trackingSessionId,stopId:trackingSessionId}).strict();

type StopInput=z.infer<typeof trackingStopInput>;
function distinctStops(stop:StopInput,index:number,route:StopInput[]){
 if(index===0)return true;
 const prev=route[index-1];
 if(prev.pin&&stop.pin)return prev.pin.latitude!==stop.pin.latitude||prev.pin.longitude!==stop.pin.longitude;
 if(prev.savedStopId&&stop.savedStopId)return prev.savedStopId.toLowerCase()!==stop.savedStopId.toLowerCase();
 // A saved pin is resolved and checked against the precise coordinates in SQL.
 return prev.placeRef!==stop.placeRef||Boolean((prev.pin||prev.savedStopId)&&(stop.pin||stop.savedStopId));
}
// A date-free intermediate point may belong to either day on an overnight trip.
function possibleWindows(input:{pickupDate:string;deliveryDate:string;route:StopInput[]}){
 if(!input.pickupDate||input.pickupDate!==input.deliveryDate)return true;
 let earliest='00:00';
 for(const {windowStart,windowEnd} of input.route){
  if(!windowStart||!windowEnd)continue;
  if(windowEnd<=earliest)return false;
  if(windowStart>earliest)earliest=windowStart;
 }
 return true;
}
export const trackingSessionCreate=z.object({
 vehicleUse:vehicleUse.optional(),
 relatedSessionId:trackingSessionId.optional(),
 handoverFromId:trackingSessionId.optional(),
 dispatchOperation:shipmentOperation.optional(),
 workspaceId:trackingSessionId,clientRequestId:trackingSessionId.optional(),
 route:z.array(trackingStopInput).min(2).max(3),brokerReference:brokerReference.optional(),
 cargoDescription:z.string().trim().min(3).max(500),pickupDate:date,
 deliveryDate:z.string().refine(value=>Boolean(dateOnly(value))),continuityTerms:continuityTermsInput.optional()
}).strict()
 .refine(input=>!input.relatedSessionId||input.vehicleUse==='EXCLUSIVE'&&!input.handoverFromId)
 .refine(input=>input.vehicleUse!=='EXCLUSIVE'||Boolean(input.pickupDate))
 .refine(input=>input.route.every(distinctStops),{message:'Choose different stops.'})
 .refine(input=>!input.route[0]?.windowStart||Boolean(input.pickupDate),{path:['pickupDate'],message:'Choose a pickup date for the pickup window.'})
 .refine(possibleWindows,{message:'Choose a later time for the next stop.'})
 .refine(input=>!input.pickupDate||input.deliveryDate>=input.pickupDate,{message:'Delivery cannot be before pickup.'});
export const trackingSessionReferenceSearch=z.object({workspaceId:trackingSessionId,page:z.number().int().min(1).max(10000),reference:brokerReference.refine(value=>value.length>0)}).strict();
export const trackingSessionIssueInput=z.object({workspaceId:trackingSessionId.optional(),expiresInDays:z.number().int().min(1).max(30).default(7),allowLocation:z.boolean()}).strict();
export const trackingSessionConnect=z.object({linkToken:trackingLinkToken,code:trackingLinkCode,vehicleId:trackingSessionId,trackingMode:z.enum(['STATUS_ONLY','LOCATION_AND_STATUS'])}).strict();
export type TrackingSessionCreate=z.infer<typeof trackingSessionCreate>;
export const trackingSessionViewSchema=trackingSessionView;
export const trackingSessionAccessSchema=z.object({session:trackingSessionView,grant:z.string().min(1),expiresAt:z.string()}).strict();
export const trackingSessionIssueSchema=z.object({link:z.object({id:trackingSessionId,url:z.string().url(),code:z.string().regex(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/),expiresAt:z.string(),allowLocation:z.boolean()}).strict()}).strict();
export const trackingSessionListSchema=z.object({workspaceId:trackingSessionId.nullable(),total:z.number().int().nonnegative(),page:z.number().int().positive(),pageCount:z.number().int().positive(),sessions:z.array(trackingSessionView).max(50)}).strict();

const staffGrant={
 userId:trackingSessionId,revision:z.number().int().positive().safe(),enabled:z.boolean()
};
export const dispatchAccessChange=z.object({
 workspaceId:trackingSessionId,...staffGrant,expectedEnabled:z.boolean()
}).strict().refine(command=>command.expectedEnabled!==command.enabled);
export const dispatchAccessView=z.object({
 canDispatch:z.boolean(),members:z.array(z.object(staffGrant).strict())
}).strict();
