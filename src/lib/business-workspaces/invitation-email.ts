import {sendManagedEmail} from '../email-provider.js';
import {buildEmailMessage} from '../email-templates.js';
import {businessId,BusinessWorkspaceError} from './domain.js';
import type {BusinessInvitationDelivery,BusinessWorkspacePort} from './contracts';
export interface BusinessInvitationEmailPort {send(message:{to:string;subject:string;text:string;html:string},idempotencyKey:string):Promise<unknown>}
export async function deliverBusinessInvitation(port:BusinessWorkspacePort,actorId:string,workspaceId:string,invitationId:string,
 sender:BusinessInvitationEmailPort={send:sendManagedEmail},appUrl=process.env.APP_URL):Promise<BusinessInvitationDelivery>{
 const actor=businessId(actorId),workspace=businessId(workspaceId),invitation=businessId(invitationId);
 const claimed=await port.claimInvitationEmail(actor,workspace,invitation);
 if(!claimed)return 'PENDING';
 let sent=false;
 try{
  const origin=new URL(appUrl||'');
  if(!['http:','https:'].includes(origin.protocol)||origin.username||origin.password)throw new Error('INVALID_APP_ORIGIN');
  const link=new URL('/workspaces',origin.origin).toString();
  const {subject,text,html}=buildEmailMessage({template:'business-team-invitation',organizationName:claimed.businessName,url:link});
  await sender.send({to:claimed.email,subject,text,html},`loadgistic/business-invitation/${claimed.id}/${claimed.lease}`);
  sent=true;
 }catch{/* A durable invitation remains available; no private provider failure is returned. */}
 if(!await port.recordInvitationEmail(actor,workspace,invitation,claimed.lease,sent))throw new BusinessWorkspaceError('BUSINESS_UNAVAILABLE');
 return sent?'SENT':'FAILED';
}
