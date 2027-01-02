import { mobileProfilePublished } from '@/lib/mobile/profile-state';
import { mobileActor, mobileBody, mobileFailure, mobileJson, MobileError } from '@/lib/mobile/server';
import { capacityCommand, projectMobileCapacity } from '@/lib/mobile/capacity-contract';
import { getProviderCapacityWorkspace, publishProviderCapacity, refreshProviderCapacityLocation, setProviderAssignedVehicleDuty } from '@/lib/provider-capacity.js';
import { errorMessage } from '@/lib/errors';
import { readCapacityReviews } from '@/lib/capacity-reviews';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  try {
    const user = await mobileActor(request);
    const [workspace,profilePublished,reviews]=await Promise.all([getProviderCapacityWorkspace(user),mobileProfilePublished(user),readCapacityReviews(user.id)]);
    return mobileJson({ ...projectMobileCapacity(workspace, user.id, user.role), profilePublished, reviews });
  } catch (error) { return mobileFailure(error); }
}
export async function POST(request: Request) {
  try {
    const user = await mobileActor(request), parsed = capacityCommand.safeParse(await mobileBody(request));
    if (!parsed.success) {
      if (parsed.error.issues.some(issue => issue.path[0] === 'pickupSlots' || issue.path[0] === 'depotStage'))
        throw new MobileError(400, 'INVALID_INPUT', errorMessage(new Error('INVALID_CAPACITY_INPUT')));
      if (parsed.error.issues.some(issue => issue.path[0] === 'availablePercent'))
        throw new MobileError(400, 'INVALID_AVAILABLE_PERCENT', errorMessage(new Error('INVALID_AVAILABLE_PERCENT')));
      throw new MobileError(400, 'INVALID_INPUT', 'Check the capacity details and choose cities from the suggestions.');
    }
    const input = parsed.data;
    try {
      if (input.action === 'LOCATION') await refreshProviderCapacityLocation(user, input);
      else if (input.action === 'DUTY') await setProviderAssignedVehicleDuty(user, input.vehicleId, input.onDuty, { ...input, locationSource: 'DEVICE_OBSCURED' });
      else await publishProviderCapacity(user, { ...input, locationSource: 'PRESERVE_DRIVER' });
      return mobileJson({ ok: true });
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (['TRUCK_NOT_LIVE','PROVIDER_VERIFICATION_REQUIRED','LOCATION_SOURCE_PENDING','CAPACITY_REPORT_CHANGED','CAPACITY_REVIEW_CHANGED'].includes(code)) throw new MobileError(409, code, errorMessage(error));
      if (['INVALID_AVAILABLE_PERCENT','PLANNED_ROUTE_REQUIRED','INVALID_CAPACITY_JOURNEY_TIME','INVALID_CAPACITY_JOURNEY_RANGE','INVALID_TRIP_ORDER'].includes(code)) throw new MobileError(400, code, errorMessage(error));
      if (['FORBIDDEN', 'SUBSCRIPTION_ACCESS_REQUIRED', 'INVALID_VEHICLE', 'NOT_FOUND', 'DEVICE_LOCATION_DRIVER_ONLY'].includes(code)) throw new MobileError(403, 'FORBIDDEN', 'This action is not available for this vehicle and account.');
      if (/^(INVALID_|DRIVER_REQUIRED_|CAPACITY_|PARTIAL_CAPACITY_|ACCEPTED_LOADS_|LOCALITY_|CONTACT_NAME_)/.test(code)) throw new MobileError(400, 'INVALID_INPUT', errorMessage(error));
      throw error;
    }
  } catch (error) { return mobileFailure(error); }
}
