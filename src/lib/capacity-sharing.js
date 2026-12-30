export const CAPACITY_SHARING_CHOICES = [
  ['PRIVATE', 'Selected partners only'],
];

export function capacitySharingMode(value) {
  return value==='UNSHARED'?'UNSHARED':'PRIVATE';
}

export function capacitySharingLabel(value) {
  if (value === 'UNSHARED') return 'Not shared';
  if (['PUBLIC','BOTH','EXCLUSIVE'].includes(value)) return 'Selected partners only';
  return CAPACITY_SHARING_CHOICES.find(([mode]) => mode === value)?.[1] || 'Sharing not specified';
}

// A connection alone never implies access. Use the server's effective
// grant for this specific connection, and keep paused exclusivity visible.
export function partnerVehicleAccessLabel(grant,externallyShareable,hasLegacySharing=false){
  // Legacy grants do not carry a per-connection access result. Do not
  // claim that a partner cannot see a vehicle based on an incomplete read.
  if(hasLegacySharing&&(!grant?.effective||grant.revoked_at||grant.connection_accepted===false))return null;
  if(!grant||grant.revoked_at||grant.connection_accepted===false)return 'Not shared';
  const active=externallyShareable!==false&&grant.effective===true;
  if(grant.exclusive===true)return active?'Exclusive share':'Exclusive share paused';
  return active?'Can see capacity':'Not shared';
}
