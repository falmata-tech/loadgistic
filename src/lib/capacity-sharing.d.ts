export type CapacitySharingMode = 'PUBLIC' | 'PRIVATE' | 'BOTH' | 'EXCLUSIVE' | 'UNSHARED';
export const CAPACITY_SHARING_CHOICES: [CapacitySharingMode, string][];
export function capacitySharingMode(value: unknown, legacyVisibility?: unknown): CapacitySharingMode;
export function capacitySharingLabel(value: unknown): string;
export function partnerVehicleAccessLabel(
  grant: {effective?:boolean; exclusive?:boolean; revoked_at?:string|null; connection_accepted?:boolean}|undefined,
  externallyShareable?:boolean,
  hasLegacySharing?:boolean
):null|'Can see capacity'|'Exclusive share'|'Exclusive share paused'|'Not shared';
