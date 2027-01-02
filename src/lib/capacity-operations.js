// Current vehicle readiness is a short-lived driver report. It is never a
// booking, a count of actual jobs, or a claim about the vehicle's whereabouts.
export const MAX_PICKUP_SLOTS = 50;
export const DEPOT_STAGES = ['TO_DEPOT', 'WAITING', 'READY', 'DEPARTED'];
export const DEPOT_STAGE_LABELS = {
  TO_DEPOT: 'Heading to depot', WAITING: 'Waiting at depot',
  READY: 'Ready to load', DEPARTED: 'Left depot',
};

const available = status => status === 'EMPTY' || status === 'PARTIAL';
const validSlots = value => Number.isInteger(value) && value >= 0 && value <= MAX_PICKUP_SLOTS;

// The web form uses decimal text. The mobile API accepts numbers only.
export function operationFields({status, pickupSlots, depotStage}) {
  if (pickupSlots === undefined && depotStage === undefined) return {};
  const slots = typeof pickupSlots === 'string' && /^(0|[1-9][0-9]?)$/.test(pickupSlots)
    ? Number(pickupSlots) : pickupSlots;
  if (!available(status) || (slots !== undefined && !validSlots(slots))
    || (depotStage !== undefined && !DEPOT_STAGES.includes(depotStage))) {
    throw new Error('INVALID_CAPACITY_INPUT');
  }
  return {
    ...(slots === undefined ? {} : {pickup_slots:slots}),
    ...(depotStage === undefined ? {} : {depot_stage:depotStage}),
  };
}

// The database filters by grant, report and expiry. Recheck the deadline
// when rendering a response that may have aged while a map remained open.
export function operationSignals(item, now = Date.now()) {
  if (!item || item.current_signal_geometry_visible === false || item.matched_preferred === true
    || (item.status !== undefined && !available(item.status))
    || typeof item.operations_until !== 'string' || !(Date.parse(item.operations_until) > now)) return null;
  const slots = validSlots(item.pickup_slots);
  const stage = DEPOT_STAGES.includes(item.depot_stage);
  if (!slots && !stage) return null;
  return {
    ...(slots ? {pickupSlots:item.pickup_slots} : {}),
    ...(stage ? {depotStage:item.depot_stage} : {}),
    operationsUntil:item.operations_until,
  };
}
