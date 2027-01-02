import { z } from 'zod';
import { businessActor, businessFailure, businessJson, businessLimit, BusinessHttpError } from '@/lib/business-workspaces/http';
import { dispatchWork, dispatchWorkPage, lastDispatchWorkPage, scopedDispatchWork } from '@/lib/business-workspaces/dispatch-groups';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';

type Context = {params: Promise<{workspaceId: string; vehicleId: string}>};
const scope = z.object({
  workspaceId: z.string().uuid().toLowerCase(),
  vehicleId: z.string().uuid().toLowerCase(),
}).strict();

export async function GET(request: Request, {params}: Context) {
  try {
    const actor = await businessActor(request);
    const target = scope.safeParse(await params);
    const query = new URL(request.url).search;
    const match = /^\?page=([1-9]\d{0,3})$/.exec(query);
    if (!target.success || (query && !match)) {
      throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    }
    await businessLimit(actor, 'dispatch-vehicle-work', 90);
    const page = match ? Number(match[1]) : undefined;
    const {data, error} = await createSupabaseAdminClient().rpc(page ? 'dispatch_vehicle_work_page' : 'dispatch_vehicle_work', {
      actor_user_id: actor,
      target_workspace_id: target.data.workspaceId,
      target_vehicle_id: target.data.vehicleId,
      ...(page ? {requested_page: page} : {}),
    });
    if (error) {
      if (error.message === 'BUSINESS_FORBIDDEN') throw new BusinessHttpError(403, error.message);
      if (error.message === 'NOT_FOUND') throw new BusinessHttpError(404, error.message);
      throw Error('DISPATCH_WORK_UNAVAILABLE');
    }
    const result = scopedDispatchWork.parse({
      ...(page ? dispatchWorkPage : dispatchWork).parse(data),
      ...target.data,
    });
    if (page && result.page !== Math.min(page, lastDispatchWorkPage(result.activeCount))) {
      throw Error('DISPATCH_WORK_UNAVAILABLE');
    }
    return businessJson({ok:true, data:result});
  } catch (error) {
    return businessFailure(error);
  }
}
