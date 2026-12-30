import {capacityProviderHandles} from './capacity-filter-values.js';

// Guest Dispatch returns a small, complete roster of transporters whose
// vehicles are actually visible in the preview. Never pass through extra data.
export const MAX_DEMO_DISPATCH_VEHICLES = 1024;

export function demoDispatchProviders(value) {
  if (!Array.isArray(value?.items) || value.items.length > MAX_DEMO_DISPATCH_VEHICLES) {
    throw Error('INVALID_DEMO_DISPATCH_PROVIDERS');
  }
  const seen = new Set();
  let total = 0;
  return value.items.map(item => {
    const [handle] = capacityProviderHandles([item?.handle]);
    const {name, vehicleCount} = item;
    if (seen.has(handle) || typeof name !== 'string' || name.length > 140 || !name.trim()
      || /[\x00-\x1f\x7f]/.test(name) || !Number.isSafeInteger(vehicleCount) || vehicleCount < 1
      || total + vehicleCount > MAX_DEMO_DISPATCH_VEHICLES) {
      throw Error('INVALID_DEMO_DISPATCH_PROVIDERS');
    }
    seen.add(handle);
    total += vehicleCount;
    return {handle, name: name.trim(), vehicleCount};
  });
}
