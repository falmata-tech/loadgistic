import {z} from 'zod';

const id=z.string().uuid().transform(value=>value.toLowerCase());
const label=z.string().trim().min(1).max(80).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u);
const plan=z.enum(['DELIVER','RETRY','RETURN']);
const page=z.string().regex(/^[1-9]\d{0,3}$/).transform(Number).optional();
export const manifestQuery=z.union([
 z.object({workspaceId:id,page,candidatePage:page}).strict(),
 z.object({shipmentId:id}).strict()
]);
const edit={workspaceId:id,manifestId:id,revision:z.number().int().positive().max(2147483647)};
export const manifestCommand=z.discriminatedUnion('action',[
 z.object({action:z.literal('CREATE'),workspaceId:id,title:label,
  stops:z.array(z.object({sessionId:id,recipient:label}).strict()).min(2).max(12)
   .refine(items=>new Set(items.map(item=>item.sessionId)).size===items.length)}).strict(),
 z.object({...edit,action:z.literal('PLAN'),sessionId:id,plan}).strict(),
 z.object({...edit,action:z.literal('DISSOLVE')}).strict()
]);
const delivery=z.object({
 sessionId:id,shipmentId:id,vehicleId:id,vehicleLabel:z.string(),reference:z.string(),
 pickup:z.string(),delivery:z.string(),deliveryDate:z.string(),hasProof:z.boolean(),
 status:z.enum(['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE','COMPLETED','CANCELLED']),
 cargoSummary:z.string(),brokerReference:z.string(),
 point:z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),kind:z.enum(['PIN','CITY'])}).strict().nullable()
}).strict();
const stop=delivery.extend({recipient:label,plan});
const manifest=z.object({id,title:label,revision:z.number().int().positive(),stops:z.array(stop).min(1).max(12)}).strict();
export const manifestView=z.object({
 canManage:z.boolean(),manifests:z.array(manifest).max(12),candidates:z.array(delivery).max(60),
 page:z.number().int().positive(),hasMore:z.boolean(),candidatePage:z.number().int().positive(),hasMoreCandidates:z.boolean()
}).strict();

export type ManifestView=z.infer<typeof manifestView>;
export type Delivery=z.infer<typeof delivery>;
export type ManifestStop=z.infer<typeof stop>;
export type Manifest=z.infer<typeof manifest>;
export type ManifestCommand=z.infer<typeof manifestCommand>;
