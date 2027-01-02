import { z } from 'zod';
import {DEPOT_STAGES, MAX_PICKUP_SLOTS} from '../capacity-operations.js';

const uuid = z.string().uuid();
const revision = z.number().int().positive().max(2147483647);
const name = z.string().trim().min(1).max(60).regex(/^[^\u0000-\u001f\u007f-\u009f]+$/u);
export const dispatchOperation = z.enum(['GENERAL','FULL','SHARED','TERMINAL','LOCAL']);
export type DispatchOperation = z.infer<typeof dispatchOperation>;
export const dispatchOperationLabels = {
  GENERAL: 'General dispatch', FULL: 'Full truckload', SHARED: 'Shared truckload',
  TERMINAL: 'Terminal transfer', LOCAL: 'Local delivery',
} as const satisfies Record<DispatchOperation,string>;
// The kind of work is independent of how much of the vehicle this job books.
// Keep any saved use-specific hint editable without offering it for new groups.
export const dispatchWorkflows = {
  GENERAL:'Direct freight', LOCAL:'Express parcels', TERMINAL:'Depot transfers',
} as const;
export const dispatchGuidanceLabels = {...dispatchOperationLabels,...dispatchWorkflows};
export function guidanceOptions(saved: DispatchOperation): DispatchOperation[] {
  const options: DispatchOperation[] = ['GENERAL','LOCAL','TERMINAL'];
  if(saved==='FULL'||saved==='SHARED') options.push(saved);
  return options;
}
const operation = dispatchOperation.optional();
const target = { groupId: uuid, revision };
const members = z.array(uuid).max(50).refine(ids => new Set(ids.map(id => id.toLowerCase())).size === ids.length);

export const dispatchGroupCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('CREATE'), name, operation, vehicleIds: members }).strict(),
  z.object({ action: z.literal('RENAME'), ...target, name, operation }).strict(),
  z.object({ action: z.literal('ADD'), ...target, vehicleId: uuid }).strict(),
  z.object({ action: z.literal('REMOVE'), ...target, vehicleId: uuid }).strict(),
  z.object({ action: z.literal('DELETE'), ...target }).strict(),
]);

const group = z.object({ id: uuid, name, revision, operation, vehicleIds: members }).strict();
const vehicle = z.object({
  id: uuid, label: z.string(), vehicleNumber: z.string(), transporterName: z.string(),
}).strict();

export const dispatchGroupData = z.object({
  workspaceId: uuid,
  canManage: z.boolean(),
  groups: z.array(group).max(20),
  vehicles: z.array(vehicle).max(1050),
  hasMore: z.boolean(),
}).strict().refine(data => {
  const visible = new Set(data.vehicles.map(item => item.id));
  return visible.size === data.vehicles.length && data.groups.every(item => item.vehicleIds.every(id => visible.has(id)));
});

export type DispatchGroupData = z.infer<typeof dispatchGroupData>;
export type DispatchGroupCommand = z.infer<typeof dispatchGroupCommand>;
export type DispatchGroup = z.infer<typeof group>;
export type DispatchGroupVehicle = z.infer<typeof vehicle>;

// A vehicle can serve several customers. Only return the current team's
// own bounded Tracking projection, never a count of other customers' loads.
const assignment = z.object({
  id: uuid,
  reference: z.string().min(1),
  origin: z.string(),
  destination: z.string(),
  status: z.enum(['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE']),
}).strict();

export const dispatchWorkPageSize = 3;
const workPage = z.number().int().min(1).max(9999);
export const dispatchWork = z.object({
  groups: z.array(z.object({id:uuid,operation:dispatchOperation}).strict()).max(20).optional(),
  signals: z.object({
    pickup_slots:z.number().int().min(0).max(MAX_PICKUP_SLOTS).optional(),
    depot_stage:z.enum(DEPOT_STAGES).optional(),
    operations_until:z.string().datetime({offset:true}),
  }).strict().refine(row=>row.pickup_slots!==undefined||row.depot_stage!==undefined).optional(),
  activeCount: z.number().int().nonnegative(),
  pendingCount: z.number().int().nonnegative(),
  shipments: z.array(assignment).max(dispatchWorkPageSize),
}).strict();

// Bare requests keep the original three-job preview. Explicit pages repeat
// the count so the client can follow the last job when a trip finishes.
export const dispatchWorkPage = dispatchWork.extend({page: workPage});
export function lastDispatchWorkPage(activeCount: number) {
  return Math.max(1, Math.ceil(activeCount / dispatchWorkPageSize));
}
export const scopedDispatchWork = dispatchWork.extend({
  workspaceId: uuid, vehicleId: uuid, page: workPage.optional(),
}).refine(row => {
  const page = row.page ?? 1;
  const remaining = row.activeCount - dispatchWorkPageSize * (page - 1);
  return page <= lastDispatchWorkPage(row.activeCount) &&
    row.shipments.length === Math.min(dispatchWorkPageSize, remaining) &&
    new Set(row.shipments.map(s => s.id.toLowerCase())).size === row.shipments.length;
});
export type DispatchWork = z.infer<typeof scopedDispatchWork>;

// Never infer an operation from a vehicle's body, owner, or membership in
// another group. A general view must also work for mixed-purpose teams.
export function operationForSelection(work: DispatchWork, selectedGroupId?: string): DispatchOperation {
  return work.groups?.find(g => g.id === selectedGroupId)?.operation ?? 'GENERAL';
}

// The team's job preview is ordered by issue and date, not by the driver's
// next stop. Never promise a collection time from a count or group name.
export function assignmentWorkCheck(activeCount:number,vehicleUse?:'EXCLUSIVE'|'SHARED') {
  if(activeCount<1)return '';
  if(vehicleUse==='EXCLUSIVE')return 'Check when existing work ends.';
  if(vehicleUse==='SHARED')return 'Check remaining space and delivery order.';
  return 'Check the pickup pin, delivery window and stop order.';
}

// A group can prompt a check, never a shipment term. Keep the dispatcher's
// explicit choice ahead of any previous use attached to the group.
export function assignmentGroupCheck(operation:DispatchOperation,vehicleUse?:'EXCLUSIVE'|'SHARED') {
  if (operation==='GENERAL') return '';
  if (operation==='TERMINAL') return 'Check the depot, handover time and next leg.';
  if (operation==='LOCAL') return 'Check the pickup pin, delivery window and stop order.';
  const shared=vehicleUse ? vehicleUse==='SHARED' : operation==='SHARED';
  return shared ? 'Check remaining space and delivery order.' : 'Confirm the pickup time and the full route.';
}

export type DispatchFacts = {
  configuration?: string; status?: string; acceptsFull?: boolean; acceptsPartial?: boolean;
  multiDrop?: boolean; multiPick?: boolean; hasRoute?: boolean; currentVisible?: boolean;
  // Only a validated live offer, never the driver's preferred area or GPS radius.
  localArea?: {until:string}|null;
  stale?: boolean; activeCount?: number;
};

// These are operator prompts. Only a request accepted in Tracking assigns
// work. Never turn a preference, a plan or a zero count into a booking.
export function dispatchCheck(operation: DispatchOperation, data: DispatchFacts, now=Date.now()): string {
  if (data.currentVisible===false) return 'Confirm space and location with the driver.';
  if (data.status === 'FULL') return 'No space reported. Check the next trip.';
  if (data.stale || (data.status!=='EMPTY' && data.status!=='PARTIAL') ||
    (data.localArea && !(Date.parse(data.localArea.until)>now))) return 'Confirm space and location with the driver.';
  // The same car can run a depot leg, a shared load or a courier round.
  // Use parcel fit as a fallback after the selected job's constraints.
  const courier = data.configuration === 'Courier motorcycle' || data.configuration === 'Courier car';
  const parcelFit = 'Confirm parcel size and weight with the driver.';
  // Unfiltered dispatch still follows the current offer: an available driver
  // can be working within a radius, with no fixed route to confirm.
  switch (operation==='GENERAL' && data.localArea ? 'LOCAL' : operation) {
    case 'FULL':
      if (data.status === 'PARTIAL' || data.acceptsFull === false) return 'Confirm full-load availability before assigning.';
      return data.activeCount ? 'Check when existing work ends.' : 'Confirm the pickup time and the full route.';
    case 'SHARED':
      if (data.acceptsPartial === false && data.status !== 'PARTIAL') return 'Check whether the driver accepts shared loads.';
      if (data.multiDrop === false) return 'Confirm extra stops with the driver.';
      return 'Check remaining space and delivery order.';
    case 'TERMINAL':
      if (data.multiPick === false) return 'Confirm extra pickups with the driver.';
      return 'Check the depot, handover time and next leg.';
    case 'LOCAL':
      if (!data.localArea) return 'Confirm the service area with the driver.';
      if (data.multiDrop === false) return 'Confirm extra stops with the driver.';
      if (courier) return parcelFit;
      return 'Check the pickup pin, delivery window and stop order.';
    default:
      if (courier) return parcelFit;
      return data.hasRoute === false ? 'Confirm the route with the driver.' : 'Check space and pickup time.';
  }
}
