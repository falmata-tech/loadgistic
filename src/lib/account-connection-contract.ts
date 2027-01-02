import {z} from 'zod';

export const accountKind=z.enum(['ORGANIZATION','PROVIDER_PROFILE','BUSINESS','DRIVER']);
export const accountConnectionAccount=z.object({
 kind:accountKind,operatingModel:z.enum(['FLEET_TRANSPORTER','OWNER_OPERATOR','SELF_MANAGED_DRIVER']).optional(),id:z.string().uuid(),name:z.string().min(1).max(140),handle:z.string().nullable(),
 managerName:z.string().nullable(),city:z.string().nullable()
}).strict();
export const accountConnectionSchema=z.object({
 id:z.string().uuid(),status:z.enum(['PENDING','ACCEPTED','DECLINED','CANCELLED','REVOKED']),
 direction:z.enum(['INCOMING','OUTGOING']),canManage:z.boolean(),agreementStatus:z.enum(['ACTIVE','INCOMING','OUTGOING','REVIEW']).optional(),
 account:z.union([accountConnectionAccount,z.object({
  kind:z.literal('UNAVAILABLE'),id:z.null(),name:z.literal('Unavailable account'),handle:z.null(),managerName:z.null(),city:z.null()
 }).strict()]),createdAt:z.string(),updatedAt:z.string()
}).strict();
export const accountConnectionPageSchema=z.object({
 items:z.array(accountConnectionSchema).max(100),total:z.number().int().nonnegative().safe(),page:z.number().int().positive(),
 pageCount:z.number().int().positive(),pageSize:z.union([z.literal(8),z.literal(100)])
}).strict().refine(({items,total,page,pageSize,pageCount})=>
 pageCount===Math.max(1,Math.ceil(total/pageSize))&&page<=pageCount&&
 items.length===Math.min(pageSize,Math.max(0,total-(page-1)*pageSize))&&
 new Set(items.map(item=>item.id)).size===items.length&&
 (pageSize!==100||items.every(item=>item.status==='ACCEPTED')));
export type AccountConnection=z.infer<typeof accountConnectionSchema>;
export type AccountConnectionPage=z.infer<typeof accountConnectionPageSchema>;
