import { createSupabaseAdminClient } from '../supabase-adapter.js';

const allowedTargets = new Set([
  'https://tpwyyzoqijjmbvsmmvcm.supabase.co',
  'http://127.0.0.1:55321',
]);

export function dispatchTrackingContinuity(options) {
  return sweep('sweep_tracking_continuity', options);
}

export function dispatchAgreementContinuity(options) {
  return sweep('sweep_agreement_continuity', options);
}

async function sweep(name, { environment = process.env, createClient = createSupabaseAdminClient } = {}) {
  if (environment.LOADGISTIC_TRACKING_CONTINUITY_ENABLED !== 'true') return { enabled: false };
  if (!allowedTargets.has(environment.NEXT_PUBLIC_SUPABASE_URL) ||
    createClient === createSupabaseAdminClient && environment.NEXT_PUBLIC_SUPABASE_URL !== process.env.NEXT_PUBLIC_SUPABASE_URL) {
    throw Error('LOADGISTIC_TRACKING_CONTINUITY_TARGET_REQUIRED');
  }

  const { data, error } = await createClient().rpc(name, { requested_limit: 50 })
    .abortSignal(AbortSignal.timeout(4500));
  if (error || !data || typeof data.busy !== 'boolean' ||
    !['opened', 'recovered', 'ended'].every(key => Number.isInteger(data[key]) && data[key] >= 0 && data[key] <= 50)) {
    throw Error('TRACKING_CONTINUITY_STORE_UNAVAILABLE');
  }
  return { enabled: true, opened: data.opened, recovered: data.recovered, ended: data.ended, busy: data.busy };
}
