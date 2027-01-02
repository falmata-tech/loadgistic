import {z} from 'zod';

export const shiftState=z.enum(['OPEN','ESCALATED','RESOLVED']);
export const shiftReview=z.object({
 caseId:z.string().uuid(),version:z.number().int().positive(),
 outcome:z.enum(['ESCALATED','RESOLVED']),
 explanation:z.string().trim().min(8).max(1000).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u)
}).strict();

const instant=z.string().datetime({offset:true});
export const shiftReviewRows=z.array(z.object({
 source:z.enum(['GPS','PHONE']).optional(),requestedAt:instant.nullable().optional(),
 id:z.string().uuid(),version:z.number().int().positive(),vehicle:z.string().nullable(),state:shiftState,
 minutes:z.union([z.literal(30),z.literal(60),z.literal(120)]),shiftStart:instant,shiftEnd:instant,gapStarted:instant,deadline:instant,
 opened:instant,recovered:instant.nullable(),ended:instant.nullable(),reason:z.string().nullable()
}).strict()).max(21);
export type ShiftCase=z.infer<typeof shiftReviewRows>[number];
