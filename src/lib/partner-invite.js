import {networkPartnersIntent,networkWorkspaceHref} from './network-return-intent.js';

const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const prefix='#invite=';
export const partnerInviteStorageKey='loadgistic.partner-invite.v1';
export const partnerInvitePath='/partner-invite';

export function partnerInviteToken(value){
 return typeof value==='string'&&tokenPattern.test(value)?value:'';
}

export function partnerInviteFromFragment(fragment){
 return typeof fragment==='string'&&fragment.startsWith(prefix)?partnerInviteToken(fragment.slice(prefix.length)):'';
}

export function partnerInviteHref(token){
 const valid=partnerInviteToken(token);
 return valid?partnerInvitePath+prefix+valid:partnerInvitePath;
}
export function partnerInviteNetworkDestination(workspaceId,activeWorkspaceId){
 const target=workspaceId?networkPartnersIntent('private','connections','',workspaceId):'';
 const switchWorkspace=!target||workspaceId!==activeWorkspaceId;
 return {href:switchWorkspace?networkWorkspaceHref(target):target,switchWorkspace};
}

export function partnerInviteFeedback(problem,fallback){
 if(!(problem instanceof Error)||['AbortError','TimeoutError','TypeError','SyntaxError'].includes(problem.name)
  ||['REQUEST_TIMEOUT','CONNECTION_FAILED','INVALID_RESPONSE'].includes(problem.code))return fallback;
 return problem.message||fallback;
}

export function canRetryPartnerInvitePreview(problem){
 const status=problem instanceof Error?problem.status:undefined;
 return typeof status!=='number'||status===0||status===429||status>=500;
}

// The secret is returned only once. A refreshed list, not possession of the
// secret, determines whether the sender may still display or share that link.
export function partnerInviteShareUntil(items,id,now=Date.now()){
 if(!id||!Array.isArray(items))return 0;
 const invite=items.find(item=>item?.id===id);
 if(invite?.status!=='PENDING'||typeof invite.expiresAt!=='string')return 0;
 const until=Date.parse(invite.expiresAt);
 return until>now?until:0;
}
