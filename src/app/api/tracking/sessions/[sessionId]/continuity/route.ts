import { z } from 'zod';
import { BusinessHttpError, businessActor, businessBody, businessFailure, businessJson, businessLimit } from '@/lib/business-workspaces/http';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';
import { sessionContinuityCase } from '@/lib/tracking-sessions/continuity-view';

export const runtime = 'nodejs';

export async function POST(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const actor = await businessActor(request);
    await businessLimit(actor, 'report-trip-interruption', 12);
    const sessionId = z.string().uuid().safeParse((await context.params).sessionId);
    const input = z.object({ caseId: z.string().uuid() }).strict().safeParse(await businessBody(request));
    if (!sessionId.success || !input.success || new URL(request.url).search) throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    const { data, error } = await createSupabaseAdminClient().rpc('report_tracking_interruption', {
      actor_user_id: actor, target_session_id: sessionId.data, target_case_id: input.data.caseId,
    });
    if (error?.message === 'NOT_FOUND') throw new BusinessHttpError(404, 'NOT_FOUND');
    if (error?.message === 'FORBIDDEN') throw new BusinessHttpError(403, 'BUSINESS_FORBIDDEN');
    if (error?.message === 'TRACKING_CONTINUITY_CASE_CHANGED') throw new BusinessHttpError(409, 'BUSINESS_REVISION_CONFLICT');
    if (error) throw new Error('TRACKING_CONTINUITY_UNAVAILABLE');
    const receipt = z.object({ caseId: z.literal(input.data.caseId), reportedAt: z.string().datetime({offset:true}) }).strict();
    return businessJson({ ok: true, data: receipt.parse(data) });
  } catch (error) {
    return businessFailure(error);
  }
}

export async function GET(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const actor = await businessActor(request);
    const search = new URL(request.url).search;
    if (search && search !== '?v=2') throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    const sessionId = z.string().uuid().parse((await context.params).sessionId);
    const { data, error } = await createSupabaseAdminClient().rpc('tracking_continuity_session_case', {
      actor_user_id: actor, target_session_id: sessionId,
    });
    if (error?.message === 'NOT_FOUND') throw new BusinessHttpError(404, 'NOT_FOUND');
    if (error) throw new Error('TRACKING_CONTINUITY_UNAVAILABLE');
    const review = sessionContinuityCase.nullable().parse(data);
    if (search === '?v=2' || !review) return businessJson({ ok: true, data: review });
    // Earlier apps treat every returned interruption as a GPS investigation.
    if (review.deviceAlert || review.reportingSource === 'PHONE' || (review.reviewPolicy === 'PARTNER_REPORT' && !review.reportedAt)) {
      return businessJson({ ok: true, data: null });
    }
    const legacy = sessionContinuityCase.omit({ deviceAlert:true, reportingSource: true, reviewPolicy: true, reportedAt: true, canReport: true }).strip();
    return businessJson({ ok: true, data: legacy.parse(review) });
  } catch (error) {
    return businessFailure(error instanceof z.ZodError ? new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT') : error);
  }
}
