import { z } from 'zod';
import { BusinessHttpError, businessActor, businessBody, businessFailure, businessJson, businessLimit } from '@/lib/business-workspaces/http';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';
import { continuityReviewCommand, continuityReviewState } from '@/lib/tracking-sessions/continuity-view';

export const runtime = 'nodejs';

function reviewError(message: string) {
  if (message === 'FORBIDDEN') return new BusinessHttpError(403, 'FORBIDDEN');
  if (message === 'TRACKING_CONTINUITY_CASE_CHANGED') return new BusinessHttpError(409, 'TRACKING_CONTINUITY_CASE_CHANGED');
  return new Error('TRACKING_CONTINUITY_UNAVAILABLE');
}

export async function POST(request: Request) {
  try {
    const actor = await businessActor(request);
    await businessLimit(actor, 'tracking-continuity-review', 20);
    const command = continuityReviewCommand.parse(await businessBody(request));
    const { data, error } = await createSupabaseAdminClient().rpc('review_tracking_continuity_case', {
      actor_user_id: actor, case_id: command.caseId, expected_state: command.expectedState,
      expected_recovered_at: command.expectedRecoveredAt,
      expected_tracking_ended_at: command.expectedTrackingEndedAt,
      decision: command.decision, reason: command.reason,
    });
    if (error) throw reviewError(error.message);
    return businessJson({ ok: true, data: continuityReviewState.parse(data) });
  } catch (error) {
    return businessFailure(error instanceof z.ZodError ? new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT') : error);
  }
}
