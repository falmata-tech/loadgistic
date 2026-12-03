import { z } from 'zod';
import { businessActor, businessBody, businessFailure, businessJson, businessLimit, BusinessHttpError } from '@/lib/business-workspaces/http';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';

const acknowledgement = z.object({caseId: z.string().uuid(), sessionId: z.string().uuid()}).strict();

export async function POST(request: Request) {
  try {
    const actorId = await businessActor(request);
    await businessLimit(actorId, 'continuity-update-read', 60);
    const input = acknowledgement.safeParse(await businessBody(request));
    if (!input.success) throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    const { data, error } = await createSupabaseAdminClient().rpc('acknowledge_tracking_continuity_update', {
      actor_user_id: actorId, target_case_id: input.data.caseId, target_session_id: input.data.sessionId,
    });
    if (error?.message === 'NOT_FOUND') throw new BusinessHttpError(404, 'NOT_FOUND');
    if (error || data !== true) throw Error('TRACKING_CONTINUITY_UNAVAILABLE');
    return businessJson({ok: true});
  } catch (error) { return businessFailure(error); }
}
