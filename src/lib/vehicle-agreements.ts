import {z} from 'zod';

const id=z.string().uuid();
const days=z.union([z.literal(1),z.literal(7),z.literal(30)]);
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const minuteOfDay=(value:string)=>Number(value.slice(0,2))*60+Number(value.slice(3));
export const gpsHours=z.object({
 source:z.literal('PHONE').optional(),schedule:z.enum(['DAILY','WEEKDAYS']),start:time,end:time,minutes:z.union([z.literal(30),z.literal(60),z.literal(120)])
}).strict().refine(hours=>(minuteOfDay(hours.end)-minuteOfDay(hours.start)+1440)%1440>hours.minutes);
export type GPSHours=z.infer<typeof gpsHours>;

export const agreementChange=z.union([
 z.object({action:z.literal('PROPOSE'),vehicleId:id,days,gps:gpsHours.optional()}).strict(),
 z.object({action:z.literal('ACCEPT'),agreementId:id,gps:gpsHours.optional()}).strict(),
 z.object({action:z.literal('REPORT'),agreementId:id,caseId:id}).strict(),
 z.object({action:z.enum(['DECLINE','CANCEL','END']),agreementId:id}).strict()
]);
const item=z.object({
 vehicleId:id,number:z.string().max(100),gpsReady:z.boolean().optional(),phoneReady:z.boolean().optional(),gpsEnabled:z.boolean().optional(),
 agreement:z.object({id,days,expiresAt:z.string().datetime({offset:true}),status:z.enum(['ACTIVE','INCOMING','OUTGOING']),
  gps:gpsHours.optional(),gpsStatus:z.enum(['SCHEDULED','REPORTING','REVIEW','RECOVERED','STOPPED']).optional(),
  gpsCase:z.object({id,deadline:z.string().datetime({offset:true}).optional(),state:z.enum(['RECORDED','OPEN','RESOLVED','ESCALATED']),recovered:z.boolean()}).strict().optional()}).strict().nullable()
}).strict();
export const agreementList=z.object({
 items:z.array(item).max(8),page:z.number().int().positive(),pageCount:z.number().int().positive(),total:z.number().int().nonnegative().safe()
}).strict().refine(list=>list.page<=list.pageCount&&list.pageCount===Math.max(1,Math.ceil(list.total/8))
 &&list.items.length===Math.min(8,list.total-(list.page-1)*8)
 &&new Set(list.items.map(entry=>entry.vehicleId)).size===list.items.length);
export type AgreementChange=z.infer<typeof agreementChange>;
export type AgreementList=z.infer<typeof agreementList>;
