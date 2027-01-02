import type {ApproximateFix} from './privacy';
import {nextCapacityPrivacyRadius} from '../../../../src/lib/location-privacy.js';

export const capacityLocationInterval = 10 * 60 * 1000;
type LocatedTruck = { id: string; canLocate: boolean; selectedLocationSource?: 'GPS'|'MOBILE'|null; selectedLocationPrecisionKm?: number; current: {status: string; capacityAreaUntil?: string | null} | null; location: {updatedAt: string; radius: number} | null };
export function phoneCapacityRadius(truck: Pick<LocatedTruck,'selectedLocationPrecisionKm'|'location'>) {
  return nextCapacityPrivacyRadius(truck.selectedLocationPrecisionKm??truck.location?.radius);
}
export function foregroundCapacityDue(truck: LocatedTruck, lastAttempt: number, now = Date.now()) {
  return truck.canLocate && (truck.selectedLocationSource===undefined||truck.selectedLocationSource==='MOBILE') && !!truck.current && ['EMPTY', 'PARTIAL'].includes(truck.current.status)
    && (!truck.current.capacityAreaUntil || Date.parse(truck.current.capacityAreaUntil) > now)
    && now - Math.max(lastAttempt, Date.parse(truck.location?.updatedAt || '') || 0) >= capacityLocationInterval;
}

// Capture and persistence are separate ports. Reauthorize before reading GPS and
// discard late fixes after blur/background/editor changes. The server command
// independently reauthorizes any assignment/duty change during capture.
export async function refreshForegroundCapacity(input: {
  vehicleId: string; lastAttempt: number; now?: number; active: () => boolean;
  read: () => Promise<{vehicles: LocatedTruck[]}>;
  capture: (radius: number) => Promise<ApproximateFix>;
  save: (body: ApproximateFix & {action: 'LOCATION'; vehicleId: string}) => Promise<unknown>;
}): Promise<'saved' | 'paused' | 'not-due'> {
  if (!input.active()) return 'paused';
  const truck = (await input.read()).vehicles.find(item => item.id === input.vehicleId);
  if (!input.active()) return 'paused';
  if (!truck || !foregroundCapacityDue(truck, input.lastAttempt, input.now)) return 'not-due';
  const fix = await input.capture(phoneCapacityRadius(truck));
  if (!input.active()) return 'paused';
  await input.save({action: 'LOCATION', vehicleId: truck.id, ...fix});
  return 'saved';
}
