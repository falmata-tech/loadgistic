import { z } from 'zod';

// Plans specify a team's intended work. Driver telemetry, cargo reports and
// shipment acceptance never pass through this contract.
const id = z.guid().transform(value => value.toLowerCase());
const stamp = z.iso.datetime({ offset: true }).refine(value => Number.isFinite(Date.parse(value)));
const revision = z.number().int().min(1).max(2147483647);
const line = (max: number) => z.string().max(max).regex(/^[^\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]*$/u).trim();
const details = {
  startsAt: stamp, endsAt: stamp, operation: z.enum(['GENERAL', 'TERMINAL', 'LOCAL']),
  point: line(100).pipe(z.string().min(2)), priority: z.enum(['NORMAL', 'URGENT']),
  target: z.number().int().min(1).max(50).nullable(), note: line(200),
};
const reply = line(140);
const plan = z.object({
  action: z.literal('PLAN'),
  agreementIds: z.array(id).min(1).max(50).refine(ids => new Set(ids).size === ids.length),
  ...details,
}).strict();
const validPlan = (row: Pick<z.infer<typeof plan>, 'startsAt'|'endsAt'|'operation'|'target'>) => {
  const duration = Date.parse(row.endsAt) - Date.parse(row.startsAt);
  return duration > 0 && duration <= 86400000 && (row.target === null || row.operation === 'LOCAL');
};
export const fleetCommand = z.discriminatedUnion('action', [
  plan.refine(validPlan),
  z.object({ action: z.literal('CANCEL'), shiftId: id, revision }).strict(),
  z.object({ action: z.literal('REPLY'), shiftId: id, revision, status: z.enum(['READY', 'ISSUE']), reply })
    .strict().refine(row => row.status !== 'ISSUE' || row.reply.length >= 2),
]);
const label = z.string().min(1).max(512);
const vehicle = z.object({
  vehicleId: id, number: label, transporter: label, agreementId: id, until: stamp,
}).strict();
const shift = z.object({
  id, batchId: id, vehicleId: id, number: label, team: label, ...details,
  status: z.enum(['SENT', 'READY', 'ISSUE']), reply, revision, canReply: z.boolean(),
}).strict().refine(validPlan).refine(row => row.status === 'SENT' ? !row.reply : row.status !== 'ISSUE' || row.reply.length >= 2);

export const fleetBoard = z.object({
  workspaceId: id.nullable(), vehicleId: id.nullable(), canPlan: z.boolean(),
  vehicles: z.array(vehicle).max(1000), shifts: z.array(shift),
}).strict().refine(board => {
  if (new Set(board.shifts.map(item => item.id)).size !== board.shifts.length) return false;
  if (board.vehicleId) {
    return !board.workspaceId && !board.canPlan && !board.vehicles.length &&
      board.shifts.every(item => item.vehicleId === board.vehicleId);
  }
  const roster = new Map(board.vehicles.map(row => [row.vehicleId, row]));
  return !!board.workspaceId && roster.size === board.vehicles.length &&
    new Set(board.vehicles.map(row => row.agreementId)).size === roster.size &&
    board.shifts.every(item => !item.canReply && roster.has(item.vehicleId));
});
export type FleetBoard = z.infer<typeof fleetBoard>;
export type FleetShift = z.infer<typeof shift>;
export type FleetVehicle = z.infer<typeof vehicle>;
export type FleetCommand = z.infer<typeof fleetCommand>;

// A shift link can suggest how to enter stops only while the authenticated
// team's current board still includes that exact plan and reservation.
export function assignmentShift(board:FleetBoard|null|undefined, workspaceId:string, vehicleId:string, shiftId:string, now=Date.now()):FleetShift|null {
  if(!board?.canPlan || board.workspaceId!==workspaceId || board.vehicleId!==null)return null;
  const vehicle=board.vehicles.find(item=>item.vehicleId===vehicleId);
  const row=board.shifts.find(item=>item.id===shiftId && item.vehicleId===vehicleId);
  return row && vehicle && row.number===vehicle.number && Date.parse(row.endsAt)>now &&
    Date.parse(vehicle.until)>=Date.parse(row.endsAt) ? row : null;
}

// EAT has a fixed offset. Never interpret the dispatcher's input in the
// device timezone, even while travelling or crossing midnight.
const eatOffsetMs = 3 * 3600000;
export function fleetTimeInput(instant: number) {
  const date = new Date(instant + eatOffsetMs);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 16) : '';
}
export function fleetTimeIso(value: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return '';
  const ms = Date.parse(value + ':00+03:00');
  return fleetTimeInput(ms) === value ? new Date(ms).toISOString() : '';
}
