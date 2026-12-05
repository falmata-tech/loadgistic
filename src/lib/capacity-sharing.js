export const CAPACITY_SHARING_CHOICES = [
  ['PRIVATE', 'Your Dispatch Network'],
];

export function capacitySharingMode(value) {
  return value==='UNSHARED'?'UNSHARED':'PRIVATE';
}

export function capacitySharingLabel(value) {
  if (value === 'UNSHARED') return 'Not shared';
  if (['PUBLIC','BOTH','EXCLUSIVE'].includes(value)) return 'Your Dispatch Network';
  return CAPACITY_SHARING_CHOICES.find(([mode]) => mode === value)?.[1] || 'Sharing not specified';
}
