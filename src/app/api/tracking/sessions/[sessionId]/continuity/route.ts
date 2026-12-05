import { z } from 'zod';
import { BusinessHttpError, businessActor, businessFailure, businessJson } from '@/lib/business-workspaces/http';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';
import { sessionContinuityCase } from '@/lib/tracking-sessions/continuity-view';

export const runtime = 'nodejs';

export async function GET(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const actor = await businessActor(request);
    const sessionId = z.string().uuid().parse((await context.params).sessionId);
    const { data, error } = await createSupabaseAdminClient().rpc('tracking_continuity_session_case', {
      actor_user_id: actor, target_session_id: sessionId,
    });
    if (error?.message === 'NOT_FOUND') throw new BusinessHttpError(404, 'NOT_FOUND');
    if (error) throw new Error('TRACKING_CONTINUITY_UNAVAILABLE');
    return businessJson({ ok: true, data: sessionContinuityCase.nullable().parse(data) });
  } catch (error) {
    return businessFailure(error instanceof z.ZodError ? new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT') : error);
  }
}
