import {z} from 'zod';

const controlCharacters=/[\u0000-\u001f\u007f]/u;
const publicLine=(max:number)=>z.string().trim().max(max).refine(value=>!controlCharacters.test(value));
const internationalPhone=/^\+[1-9][0-9]{6,14}$/;
export const logisticsHandle=z.string().regex(/^[a-z0-9][a-z0-9_-]{2,59}$/);
const phone=z.string().trim().max(30).regex(/^\+[0-9 ().-]+$/).transform(value=>'+'+value.replace(/\D/g,'')).pipe(z.string().regex(internationalPhone)).nullable();
const savedPhone=z.string().regex(internationalPhone).nullable();
const version=z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

export const logisticsPublicProfile=z.object({
 handle:logisticsHandle,name:z.string().min(2).max(100),city:z.string().min(1).max(200),
 bio:publicLine(280),coverage:publicLine(120),phone:savedPhone,example:z.boolean()
}).strict();
export type LogisticsPublicProfile=z.infer<typeof logisticsPublicProfile>;
export type LogisticsDirectoryPage={items:LogisticsPublicProfile[];next:string|null};

export const logisticsDirectoryInput=z.object({
 query:publicLine(100).optional(),after:logisticsHandle.optional(),handle:logisticsHandle.optional(),hideExamples:z.boolean().optional()
}).strict().refine(value=>!value.handle||(!value.query&&!value.after));
export type LogisticsDirectoryInput=z.input<typeof logisticsDirectoryInput>;

export const logisticsProfileSettings=z.object({
 published:z.boolean(),bio:publicLine(280),coverage:publicLine(120),phone:savedPhone,version,eligible:z.boolean()
}).strict();
export const saveLogisticsProfile=z.object({
 published:z.boolean(),bio:publicLine(280),coverage:publicLine(120),phone,expectedRevision:version
}).strict();
export const logisticsConnection=z.object({status:z.enum(['PENDING','ACCEPTED']).nullable(),canRequest:z.boolean()}).strict();
