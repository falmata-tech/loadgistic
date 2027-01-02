import {
  manifestCommand, manifestView,
  type Delivery, type Manifest, type ManifestView,
} from '../../../../src/lib/tracking-sessions/manifests.ts';

import {canDissolve as allOpen,deliveryPins,moveStop,runLimit} from '../../../../src/lib/tracking-sessions/run-draft.ts';

export {moveStop,runLimit};
export type DraftStop = Delivery & { recipient: string };
export type RunScope = { workspaceId: string } | { shipmentId: string };

export function runPath(scope: RunScope, page = 1, candidatePage = 1) {
  const query: Record<string, string> = 'shipmentId' in scope ? { shipmentId: scope.shipmentId } :
    { workspaceId: scope.workspaceId, page: String(page), candidatePage: String(candidatePage) };
  return '/api/tracking/manifests?' + new URLSearchParams(query);
}

// A driver has no access to candidate loads or team actions. Do not render
// a mixed assignment even if an older or malformed API sends one.
export function readRuns(value: unknown, scope: RunScope): ManifestView | null {
  const response = value as { ok?: boolean; data?: unknown } | null;
  if (response?.ok !== true) return null;
  const parsed = manifestView.safeParse(response.data);
  if (!parsed.success) return null;
  const data = parsed.data;
  if ('shipmentId' in scope && (data.canManage || data.candidates.length || data.manifests.length > 1 ||
    data.manifests.some(run => !run.stops.some(stop => stop.shipmentId === scope.shipmentId)))) return null;
  if (data.manifests.some(run => !sameVehicle(run.stops) ||
    new Set(run.stops.map(stop => stop.shipmentId)).size !== run.stops.length)) return null;
  return data;
}

function sameVehicle(stops: Delivery[]) {
  return stops.length > 0 && stops.every(item => item.vehicleId === stops[0].vehicleId);
}

export function toggleStop(stops: DraftStop[], delivery: Delivery) {
  if (stops.some(stop => stop.sessionId === delivery.sessionId))
    return stops.filter(stop => stop.sessionId !== delivery.sessionId);
  if (stops.length >= runLimit || !sameVehicle([...stops, delivery])) return stops;
  return [...stops, { ...delivery, recipient: '' }];
}

export function createRun(workspaceId: string, title: string, stops: DraftStop[]) {
  if (!sameVehicle(stops)) return null;
  const result = manifestCommand.safeParse({
    action: 'CREATE', workspaceId, title,
    stops: stops.map(({ sessionId, recipient }) => ({ sessionId, recipient })),
  });
  return result.success ? result.data : null;
}

export function canDissolve(run: Manifest) {
  return allOpen(run.stops);
}

// A city center may stand for several stops. Cycle the members at that
// position without inventing extra addresses or hiding a stop behind another.
export function runMarkers(stops: Pick<Delivery,'point'>[]) {
  return deliveryPins(stops.map(({point},index)=>({label:String(index+1),point}))).map(({position,indices})=>({
    coordinate:[position[1],position[0]] as [number,number], indexes:indices,
  }));
}
