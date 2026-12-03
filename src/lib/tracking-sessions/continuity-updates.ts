import 'server-only';
import { createSupabaseAdminClient } from '../supabase-adapter.js';
import { continuityUpdateSnapshot } from '../chat-read-policy.js';

export async function readContinuityUpdates(actorId: string) {
  const { data, error } = await createSupabaseAdminClient().rpc('tracking_continuity_updates', { actor_user_id: actorId });
  if (error) throw Error('TRACKING_CONTINUITY_UNAVAILABLE');
  return continuityUpdateSnapshot(data);
}
