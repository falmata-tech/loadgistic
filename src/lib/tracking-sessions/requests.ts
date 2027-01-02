import {z} from 'zod';
import {trackingSessionId as id,partialLoadOwnersSchema,connectedTermsInput,continuityTermsView,shipmentOperation,vehicleUse,stopTime} from './contracts';

const revision=z.number().int().nonnegative();
export const requestCommand=z.discriminatedUnion('action',[
 z.object({action:z.literal('INBOX')}).strict(),
 z.object({action:z.literal('SEARCH'),sessionId:id,query:z.string().trim().max(100)}).strict(),
 z.object({action:z.literal('SELECT'),sessionId:id,revision,vehicleId:id,driverId:id}).strict(),
 z.object({action:z.enum(['WITHDRAW','DECLINE']),sessionId:id,revision}).strict(),
 z.object({action:z.literal('ACCEPT'),sessionId:id,revision,vehicleUse:vehicleUse.optional(),trackingMode:z.enum(['STATUS_ONLY','LOCATION_AND_STATUS']),termsRevision:z.number().int().positive().optional()}).strict(),
 z.object({action:z.literal('PROPOSE_TERMS'),sessionId:id,revision,continuityTerms:connectedTermsInput}).strict(),
 z.object({action:z.enum(['ACCEPT_TERMS','DECLINE_TERMS']),sessionId:id,revision,termsRevision:z.number().int().positive()}).strict()
]);
export type RequestCommand=z.infer<typeof requestCommand>;
// Only a neutral pause crosses the API. The dispatcher can still withdraw,
// and the transporter can decline while the decision is unavailable.
const acceptancePaused=z.boolean().optional();
export const targetResult=z.object({revision,acceptancePaused,selected:z.string().nullable(),selectedPartialLoadOwners:partialLoadOwnersSchema.nullish(),status:z.enum(['NOT_REQUESTED','REQUESTED','DECLINED','WITHDRAWN','EXPIRED']).optional(),items:z.array(z.object({
 vehicleId:id,driverId:id,label:z.string(),connected:z.boolean(),partialLoadOwners:partialLoadOwnersSchema.nullish()
})).max(25)});
const requestWindow=z.object({start:stopTime,end:stopTime}).strict().refine(({start,end})=>start<end);
export const incomingResult=z.array(z.object({
 acceptancePaused,vehicleUse:vehicleUse.optional(),dispatchOperation:shipmentOperation.optional(),pickupWindow:requestWindow.optional(),deliveryWindow:requestWindow.optional(),
 continuityTerms:continuityTermsView.optional(),
 id,revision,partialLoadOwners:partialLoadOwnersSchema.nullish(),reference:z.string(),cargo:z.string(),broker:z.string(),vehicle:z.string(),
 route:z.array(z.object({label:z.string()})).min(2).max(3),pickupDate:z.string().nullable(),deliveryDate:z.string().nullable()
})).max(50);
export const acceptedResult=z.object({shipmentId:id});

export const requestStatusMessages={
 NOT_REQUESTED:'',
 REQUESTED:'Waiting for this transporter to accept.',
 DECLINED:'The transporter declined the request.',
 WITHDRAWN:'The tracking request was withdrawn.',
 EXPIRED:'This tracking request has expired.',
} as const;
