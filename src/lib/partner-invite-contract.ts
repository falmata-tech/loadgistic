export type InviteStatus='PENDING'|'USED'|'REVOKED'|'EXPIRED';
export type PartnerInvite={id:string;recipientHint:string;createdAt:string;expiresAt:string;status:InviteStatus};
export type InvitePreview={audience:'BUSINESS'|'PROVIDER';expiresAt:string};
export type InviteSender={senderName:string};
export type InviteResult={status:'PENDING'|'ACCEPTED'};
export type InviteCompletion={outcome:InviteResult;workspace?:{id:string;name:string}};
export const partnerInvitesEndpoint='/api/partner-invites';
