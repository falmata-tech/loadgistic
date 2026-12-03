export const CAPACITY_SHARING_CHOICES = [
  ['PUBLIC', 'Example Network'],
  ['PRIVATE', 'Private Capacity Network'],
  ['BOTH', 'Example Network + Private Network'],
];

export function capacitySharingMode(value, legacyVisibility) {
  if (value === 'EXCLUSIVE' || value === 'UNSHARED') return 'PRIVATE';
  return CAPACITY_SHARING_CHOICES.some(([mode]) => mode === value)
    ? value : legacyVisibility === 'OPEN' ? 'PUBLIC' : 'PRIVATE';
}

export function capacitySharingLabel(value) {
  if (value === 'EXCLUSIVE' || value === 'UNSHARED') return 'Private Capacity Network';
  return CAPACITY_SHARING_CHOICES.find(([mode]) => mode === value)?.[1] || 'Sharing not specified';
}
