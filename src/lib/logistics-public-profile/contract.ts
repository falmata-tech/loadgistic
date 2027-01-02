import {z} from 'zod';
import {VEHICLE_CONFIGURATIONS} from '../vehicle-configurations.ts';

const controlCharacters=/[\u0000-\u001f\u007f]/u;
const publicLine=(max:number)=>z.string().trim().max(max).refine(value=>!controlCharacters.test(value));
const internationalPhone=/^\+[1-9][0-9]{6,14}$/;
export const logisticsHandle=z.string().regex(/^[a-z0-9][a-z0-9_-]{2,59}$/);
const phone=z.string().trim().max(30).regex(/^\+[0-9 ().-]+$/).transform(value=>'+'+value.replace(/\D/g,'')).pipe(z.string().regex(internationalPhone)).nullable();
const savedPhone=z.string().regex(internationalPhone).nullable();
const version=z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

export const LOGISTICS_SERVICES=['Freight brokerage','Freight forwarding','Third-party logistics','Courier delivery','Local distribution'] as const;
export const LOGISTICS_VEHICLES=VEHICLE_CONFIGURATIONS.map(item=>item.name);
const unique=(list:string[])=>new Set(list).size===list.length;
function choices(options:readonly string[]){
 return z.array(z.string().refine(value=>options.includes(value))).max(options.length).refine(unique);
}
const services=choices(LOGISTICS_SERVICES),vehicles=choices(LOGISTICS_VEHICLES);
const placeRef=z.string().min(1).max(160).refine(v=>v===v.trim()&&!controlCharacters.test(v));
const place=z.object({placeRef,label:z.string().min(1).max(320)}).strict();
export type LogisticsPlace=z.infer<typeof place>;
function locations<T extends {placeRef:string}>(point:z.ZodType<T>){
 return {
  areas:z.array(point).max(8).refine(rows=>unique(rows.map(p=>p.placeRef))),
  lanes:z.array(z.object({from:point,to:point}).strict()).max(8)
   .refine(rows=>rows.every(p=>p.from.placeRef!==p.to.placeRef)&&unique(rows.map(p=>JSON.stringify([p.from.placeRef,p.to.placeRef]))))
 };
}
export const logisticsOffering=z.object({services,vehicles,...locations(place)}).strict();
export type LogisticsOffering=z.infer<typeof logisticsOffering>;
const offering=logisticsOffering.partial().shape;
function complete(value:Partial<LogisticsOffering>){
 const count=Object.keys(offering).filter(k=>value[k as keyof LogisticsOffering]!==undefined).length;
 return count===0||count===4;
}
const detailedProfile=z.object({
 handle:logisticsHandle,name:z.string().min(2).max(100),city:z.string().min(1).max(200),
 bio:publicLine(280),coverage:publicLine(120),phone:savedPhone,example:z.boolean(),...offering
}).strict();
// Basic cards cannot carry hidden owner fields, even if the backend drifts.
const basicProfile=detailedProfile.extend({
 city:z.literal(''),bio:z.literal(''),coverage:z.literal(''),phone:z.null()
}).refine(value=>Object.keys(offering).every(k=>!(k in value)));
export const logisticsPublicProfile=z.union([detailedProfile.refine(complete),basicProfile]);
export type LogisticsPublicProfile=z.infer<typeof logisticsPublicProfile>;
export type LogisticsDirectoryPage={items:LogisticsPublicProfile[];next:string|null};

const filters=z.object({services,vehicles,area:placeRef,from:placeRef,to:placeRef}).partial().strict();
export type LogisticsCriteria=z.infer<typeof filters>;
export const hasLogisticsCriteria=(v:LogisticsCriteria)=>!!(v.area||v.from||v.to||v.services?.length||v.vehicles?.length);
function validCriteria(value:LogisticsCriteria){
 return !value.from&&!value.to||!!(value.from&&value.to&&!value.area&&value.from!==value.to);
}
export const logisticsCriteria=filters.refine(validCriteria);
export const logisticsDirectoryInput=z.object({
 query:publicLine(100).optional(),after:logisticsHandle.optional(),handle:logisticsHandle.optional(),hideExamples:z.boolean().optional(),
 includeBasic:z.boolean().optional(),structured:z.boolean().optional(),...filters.shape
}).strict().refine(validCriteria)
 .refine(value=>!hasLogisticsCriteria(value)||value.structured===true&&!value.handle)
 .refine(value=>!value.handle||(!value.query&&!value.after));
export type LogisticsDirectoryInput=z.input<typeof logisticsDirectoryInput>;

export const logisticsProfileSettings=z.object({
 published:z.boolean(),bio:publicLine(280),coverage:publicLine(120),phone:savedPhone,version,eligible:z.boolean(),...offering
}).strict().refine(complete);
export const saveLogisticsProfile=z.object({
 published:z.boolean(),bio:publicLine(280),coverage:publicLine(120),phone,expectedRevision:version
}).strict();
// Accept place picker objects and ID-only requests. Never trust a submitted label or coordinate.
export const saveStructuredLogisticsProfile=saveLogisticsProfile.extend({
 services,vehicles,...locations(z.object({placeRef}))
});
export const logisticsConnection=z.object({status:z.enum(['PENDING','ACCEPTED']).nullable(),canRequest:z.boolean()}).strict();
