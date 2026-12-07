export const TRACKING_REFRESH_INTERVAL_MS=60_000;
export const TRACKING_SESSION_REFRESH_INTERVAL_MS=20_000;
export function trackingShipmentActiveStatus(status){
 return ['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE'].includes(status);
}
export function trackingRefreshAllowed({active,visible,expiresAt,now}){
 return active===true&&visible===true&&Number.isFinite(expiresAt)&&now<expiresAt;
}
function refreshDelay(interval,failures){
 return interval*2**Math.max(0,Math.min(2,failures));
}
export function trackingRefreshDelay(failures=0){return refreshDelay(TRACKING_REFRESH_INTERVAL_MS,failures);}
export function trackingSessionRefreshDelay(failures=0){return refreshDelay(TRACKING_SESSION_REFRESH_INTERVAL_MS,failures);}

export function trackingSessionIsActive(session){
 return !session?.requestExpired&&(session?.state==='PENDING_PROVIDER'||session?.state==='CONNECTED'&&trackingShipmentActiveStatus(session.tracking?.status));
}

export function canManageTrackingRequest(session){
 return session?.state==='PENDING_PROVIDER'&&!session.requestExpired&&
  (session.capabilities.canManageRequest??session.capabilities.canIssueLink)===true;
}

export function canKeepIssuedTrackingLink(session, issued, now=Date.now()){
 if(!session?.capabilities.canIssueLink)return false;
 const saved=session.links.find(link=>link.id===issued.link.id);
 return Boolean(saved&&!saved.revokedAt&&Date.parse(saved.expiresAt)>now);
}
