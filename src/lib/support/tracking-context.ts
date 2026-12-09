import {z} from 'zod';

const recordId=z.string().uuid();
export const supportTrackingContextInput=z.object({
 trackingSession:recordId.optional(),
 trackingShipment:recordId.optional(),
 trackingCase:recordId.optional(),
}).strict().refine(input=>Boolean(input.trackingSession)!==Boolean(input.trackingShipment)&&(!input.trackingCase||Boolean(input.trackingSession)));
export type SupportTrackingContextInput=z.infer<typeof supportTrackingContextInput>;

export function supportForTrackingHref(record:{sessionId:string;caseId?:string}|{shipmentId:string}) {
 const query=new URLSearchParams({new:'1',category:'LOAD_TRACKING'});
 if ('sessionId' in record) {
  query.set('trackingSession',record.sessionId);
  if(record.caseId)query.set('trackingCase',record.caseId);
 }
 else query.set('trackingShipment',record.shipmentId);
 return '/app/support?'+query;
}

export const supportTrackingPreview=z.object({reference:z.string().min(1),status:z.string().min(1),trackingCase:recordId.optional()}).strict();
