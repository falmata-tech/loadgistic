import {capacityProviderHandles} from '../capacity-filter-values.js';
import {demoDispatchProviders, MAX_DEMO_DISPATCH_VEHICLES, type DemoDispatchProvider} from '../demo-dispatch-providers.js';
import {createSupabaseAdminClient} from '../supabase-adapter.js';

export type {DemoDispatchProvider};

// Keep the public map's audience, ordering and visibility rules. Select just
// enough to count distinct vehicles even when a report changes between pages.
const pageSize = 16;
const projection = [
  'id:payload->>id', 'updated_at:payload->>updated_at', 'vehicle_id:payload->>vehicle_id',
  'organization:payload->>provider_organization_id', 'profile:payload->>provider_profile_id',
  'handle:payload->>provider_handle', 'name:payload->>provider_name',
  'visible:payload->current_signal_geometry_visible'
].join(',');
type Row = {
  id: string; updated_at: string; vehicle_id: string;
  organization: string | null; profile: string | null;
  handle: string; name: string; visible: boolean;
};

async function loadProviders(provider?: string): Promise<DemoDispatchProvider[]> {
  const client = createSupabaseAdminClient();
  const vehicles = new Map<string, Row>();
  const owners = new Map<string, 'ORGANIZATION' | 'PROVIDER_PROFILE'>();
  let cursor: Row | undefined;
  for (let offset = 0; ; offset += pageSize) {
    // A stuck cursor, an unbounded dataset or a failed RPC must never produce
    // an apparently complete roster with missing partners or reduced counts.
    if (offset >= MAX_DEMO_DISPATCH_VEHICLES) throw Error('DEMO_DISPATCH_PAGE_LIMIT');
    const {data, error}: {data: unknown; error: unknown} = await client.rpc('demo_dispatch_page', {
      query: {example_itineraries: true, provider: provider ?? null},
      cursor_updated_at: cursor?.updated_at ?? null, cursor_id: cursor?.id ?? null,
      requested_page_size: pageSize
    }).select(projection);
    if (error || !Array.isArray(data) || data.length > pageSize + 1) throw Error('DEMO_DISPATCH_READ_FAILED');
    const rows: Row[] = data.slice(0, pageSize);
    for (const row of rows) {
      if (row.visible !== true || !row.vehicle_id || Boolean(row.organization) === Boolean(row.profile)) continue;
      if (provider && row.handle?.toLowerCase() !== provider) continue;
      if (vehicles.has(row.vehicle_id)) continue;
      vehicles.set(row.vehicle_id, row);
      if (row.organization) owners.set(row.organization, 'ORGANIZATION');
      else if (row.profile) owners.set(row.profile, 'PROVIDER_PROFILE');
    }
    if (data.length <= pageSize) break;
    const tail = rows.at(-1);
    if (!tail?.id || !tail.updated_at || tail.id === cursor?.id) throw Error('DEMO_DISPATCH_INVALID_CURSOR');
    cursor = tail;
  }

  // Confirm provenance independently of editable display names, driver
  // metadata and simulated GPS flags. The owner RPC accepts at most 100 IDs.
  const accepted = new Set<string>();
  const ids = [...owners.keys()];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100);
    const {data, error} = await client.rpc('capacity_owner_documents', {
      organization_ids: batch.filter(id => owners.get(id) === 'ORGANIZATION'),
      provider_ids: batch.filter(id => owners.get(id) === 'PROVIDER_PROFILE')
    });
    if (error || !Array.isArray(data)) throw Error('DEMO_DISPATCH_PROVENANCE_FAILED');
    for (const owner of data) {
      if (owner?.account_is_demo === true && owners.get(owner.subject_id) === owner.subject_type) {
        accepted.add(owner.subject_id);
      }
    }
  }

  const groups = new Map<string, DemoDispatchProvider>();
  for (const row of vehicles.values()) {
    const owner = row.organization || row.profile;
    if (!owner || !accepted.has(owner)) continue;
    const [handle] = capacityProviderHandles([row.handle]);
    const group = groups.get(handle);
    if (group) group.vehicleCount++;
    else groups.set(handle, {handle, name: row.name, vehicleCount: 1});
  }
  return demoDispatchProviders({items: [...groups.values()]})
    .sort((a, b) => a.name.localeCompare(b.name, 'en') || a.handle.localeCompare(b.handle, 'en'));
}

// Simultaneous guest requests share the read. Never retain the roster across
// requests after completion, since an example may no longer be visible.
let pending: Promise<DemoDispatchProvider[]> | undefined;
export async function readDemoDispatchProviders(handle?: string): Promise<DemoDispatchProvider[]> {
  if (handle !== undefined) {
    const [provider] = capacityProviderHandles([handle]);
    return loadProviders(provider);
  }
  pending ??= loadProviders().finally(() => { pending = undefined; });
  return pending;
}
