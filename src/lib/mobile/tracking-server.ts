import { MobileError } from './server';
import {approximateLocationArea} from '@/lib/approximate-location-area.js';
import { errorMessage } from '@/lib/errors';
export function nativeTrackingLocation(input: { approximateLat: number; approximateLng: number; locationPrecisionKm: number;phoneInstallation?:import('./phone-location').PhoneInstallationProof } | undefined) {
  if (!input) return null;
  return { ...input, locationArea: approximateLocationArea(input.approximateLat, input.approximateLng), locationSource: 'DEVICE_OBSCURED' };
}
export function trackingFailure(error: unknown): never {
  if (error instanceof MobileError) throw error;
  const code = error instanceof Error ? error.message : '';
  if(code==='TRACKING_PROOF_CAPTURE_FORBIDDEN')throw new MobileError(403,code,errorMessage(error));
  if(['TRACKING_PROOF_CAPTURE_REQUIRED','TRACKING_PROOF_CAPTURE_EXPIRED','TRACKING_PROOF_CAPTURE_CHANGED'].includes(code))throw new MobileError(409,code,errorMessage(error));
  if(code==='PHOTO_IMAGE_INVALID')throw new MobileError(400,code,errorMessage(error));
  if(code==='FILE_TOO_LARGE')throw new MobileError(413,code,errorMessage(error));
  if (code === 'TRACKING_GPS_LOCATION_AUTOMATIC') throw new MobileError(409,code,errorMessage(error));
  if (code === 'TRACKING_USE_CONFLICT'||code === 'VEHICLE_DEDICATED'||code === 'VEHICLE_TRACKING_REVIEW_HOLD') throw new MobileError(409, code, errorMessage(error));
  if (['FORBIDDEN', 'SUBSCRIPTION_ACCESS_REQUIRED', 'INVALID_VEHICLE', 'ASSIGNED_DRIVER_LOCATION_REQUIRED','PHONE_LOCATION_UNAVAILABLE'].includes(code)) throw new MobileError(403, 'FORBIDDEN', 'This action is not available for this shipment and account.');
  if(code==='TRACKING_APPROVAL_FORBIDDEN')throw new MobileError(403,'FORBIDDEN',errorMessage(error));
  if(code==='TRACKING_SESSION_EXPIRED')throw new MobileError(401,'EMAIL_REQUIRED',errorMessage(error));
  if (code === 'TRACKING_CHANGED') throw new MobileError(409, 'CHANGED', 'This shipment has changed. Reload its current details before editing again.');
  if (code === 'LIFECYCLE_CONFIRMATION_REQUIRED') throw new MobileError(400, 'INVALID_INPUT', 'Confirm cancellation before continuing.');
  if (code === 'NOT_FOUND') throw new MobileError(404, 'NOT_FOUND', 'This shipment is not available.');
  if (/^(INVALID_|TRACKING_|DRIVER_REQUIRED_|ISSUE_NOTE_|LOCALITY_|ROUTE_LOCATIONS_|PROOF_NOT_ALLOWED_)/.test(code)) throw new MobileError(400, 'INVALID_INPUT', errorMessage(error));
  throw error;
}
