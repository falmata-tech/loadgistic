import { z } from 'zod';
import { businessActor, businessBody, businessFailure, BusinessHttpError, businessJson, businessLimit } from '@/lib/business-workspaces/http';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';

export const runtime = 'nodejs';

const revision = z.string().uuid();
const permission = z.object({ enabled: z.boolean(), revision }).strict();
const state = permission.extend({ available: z.boolean(), revision: revision.nullable() })
  .refine(row => !row.enabled && !row.available || !!row.revision);

async function phoneConsent(request: Request) {
  try {
    const actor = await businessActor(request);
    const reading = request.method === 'GET';
    await businessLimit(actor, reading ? 'phone-consent-read' : 'phone-consent-change', reading ? 60 : 12);
    const query = new URL(request.url).searchParams;
    const vehicle = revision.safeParse(query.get('vehicleId'));
    if (!vehicle.success || query.size !== 1) throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    const command = reading ? null : permission.safeParse(await businessBody(request));
    if (command && !command.success) throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
    // Never block revocation when monitoring is paused.
    const live = process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED === 'true';
    if (!live && command?.data?.enabled) throw new BusinessHttpError(409, 'AGREEMENT_GPS_DISABLED');
    const { data, error } = await createSupabaseAdminClient().rpc('agreement_phone_consent', {
      actor_user_id: actor, target_vehicle_id: vehicle.data, command: command?.data ?? {},
    });
    if (error?.message === 'FORBIDDEN') throw new BusinessHttpError(403, 'BUSINESS_FORBIDDEN');
    if (error && ['AGREEMENT_CONFLICT', 'AGREEMENT_GPS_REQUIRED'].includes(error.message))
      throw new BusinessHttpError(409, 'BUSINESS_REVISION_CONFLICT');
    if (error) throw new Error('PHONE_CONSENT_UNAVAILABLE');
    const grant = state.parse(data);
    return businessJson({ ...grant, available: live && grant.available });
  } catch (error) {
    return businessFailure(error);
  }
}
export const GET = phoneConsent;
export const POST = phoneConsent;
