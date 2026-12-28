import {z} from 'zod';
import {providerTrackingRecipientDigest} from '../security.js';

const partner=z.object({workspaceId:z.string().uuid(),ownerId:z.string().uuid(),ownerEmail:z.string().email().max(254)}).strict();

// Server-only preflight. The registration RPC rechecks the original contact
// under lock. Only the owner receives owner privileges, including when the
// transporter contacted an authorized staff member.
export function trackingLogisticsContact(raw){
 const result=partner.safeParse(raw);
 if(!result.success)return null;
 const {ownerEmail,workspaceId}=result.data;
 return {ownerEmail,workspaceId,digest:providerTrackingRecipientDigest(ownerEmail)};
}
