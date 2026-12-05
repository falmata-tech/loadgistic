export const CAPACITY_SHARING_CHOICES = [
  ['PRIVATE', 'Your Dispatch Network'],
];

export function capacitySharingMode() {
  return 'PRIVATE';
}

export function capacitySharingLabel(value) {
  if (['PUBLIC','BOTH','EXCLUSIVE','UNSHARED'].includes(value)) return 'Your Dispatch Network';
  return CAPACITY_SHARING_CHOICES.find(([mode]) => mode === value)?.[1] || 'Sharing not specified';
}
