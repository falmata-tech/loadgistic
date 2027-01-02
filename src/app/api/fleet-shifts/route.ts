import { z } from 'zod';
import {
  businessActor, businessBody, businessFailure, businessJson, businessLimit, BusinessHttpError,
} from '@/lib/business-workspaces/http';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';
import { fleetBoard, fleetCommand } from '@/lib/fleet-shifts';

export const runtime = 'nodejs';

async function respond(request: Request) {
  try {
    const actor = await businessActor(request);
    const reading = request.method === 'GET';
    await businessLimit(actor, reading ? 'fleet-shift-read' : 'fleet-shift-write', reading ? 90 : 24);
    const params = new URL(request.url).searchParams;
    const team = params.has('workspaceId');
    const scope = z.guid().safeParse(params.get(team ? 'workspaceId' : 'vehicleId'));
    if (params.size !== 1 || !scope.success) throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    const key = scope.data.toLowerCase();
    const mutation = reading ? null : fleetCommand.safeParse(await businessBody(request));
    if (mutation && (!mutation.success || (mutation.data.action === 'REPLY') === team)) {
      throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    }
    const { data, error } = await createSupabaseAdminClient().rpc('manage_fleet_shifts', {
      actor_user_id: actor, target_workspace_id: team ? key : null,
      target_vehicle_id: team ? null : key, command: mutation?.data ?? { action: 'LIST' },
    });
    if (error) {
      if (error.message === 'BUSINESS_FORBIDDEN') throw new BusinessHttpError(403, error.message);
      if (error.message === 'INVALID_BUSINESS_INPUT') throw new BusinessHttpError(400, error.message);
      if (error.message === 'FLEET_SHIFT_CONFLICT') throw new BusinessHttpError(409, error.message);
      throw Error('FLEET_SHIFT_UNAVAILABLE');
    }
    const board = fleetBoard.parse(data);
    if ((team ? board.workspaceId : board.vehicleId) !== key) throw Error('FLEET_SHIFT_UNAVAILABLE');
    return businessJson({ ok: true, data: board });
  } catch (error) {
    return businessFailure(error);
  }
}
export const GET = respond;
export const POST = respond;
