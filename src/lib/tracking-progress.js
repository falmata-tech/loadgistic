export const TRACKING_JOURNEY = Object.freeze(['TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','COMPLETED']);

// Callers pass the server timeline in chronological order. A prior correction
// may move the shipment backwards, so the latest event wins over the furthest step.
export function trackingIssueRecovery(recordedStatuses, availableStatuses) {
  let last = null;
  for (let index = recordedStatuses.length - 1; index >= 0; index--) {
    const status = recordedStatuses[index];
    if (status !== 'CREATED' && !TRACKING_JOURNEY.includes(status)) continue;
    last = status;
    break;
  }
  if (!last || last === 'COMPLETED') return { last: null, recommended: null };
  const next = TRACKING_JOURNEY[TRACKING_JOURNEY.indexOf(last) + 1];
  const recommended = availableStatuses.includes(next) ? next : availableStatuses.includes(last) ? last : null;
  return { last, recommended };
}

// Presentation of persisted history, never authorization for a transition.
export function trackingProgress(status, currentStatus, recordedStatuses, nextStatuses, canUpdate=true) {
  const recorded = recordedStatuses.includes(status);
  if (status === currentStatus) return currentStatus === 'COMPLETED' ? 'Completed' : 'Current';
  if (!canUpdate && currentStatus === 'ISSUE') return recorded ? 'Previously recorded' : 'Remaining';
  if (currentStatus === 'ISSUE') return nextStatuses.includes(status) ? (recorded ? 'Resume · previously recorded' : 'Resume here') : 'Remaining';
  if (currentStatus === 'CANCELLED') return recorded ? 'Previously recorded' : 'Not reached';
  const position = TRACKING_JOURNEY.indexOf(status);
  const current = TRACKING_JOURNEY.indexOf(currentStatus);
  if (position < current) return recorded ? 'Completed' : 'Not recorded';
  if (nextStatuses.includes(status)) return currentStatus === 'CREATED' && status === 'LOADING' ? (canUpdate ? 'Or start here' : 'Upcoming') : 'Next';
  return 'Remaining';
}


// Presentation choices only. PostgreSQL remains the mutation authority.
export function trackingNextStatuses(status) {
  const transitions = {
    CREATED: ['TO_PICKUP', 'LOADING', 'ISSUE'], TO_PICKUP: ['LOADING', 'ISSUE'],
    LOADING: ['IN_TRANSIT', 'ISSUE'], IN_TRANSIT: ['UNLOADING', 'ISSUE'],
    UNLOADING: ['ISSUE'], ISSUE: ['TO_PICKUP', 'LOADING', 'IN_TRANSIT', 'UNLOADING']
  };
  return Object.hasOwn(transitions, status) ? [...transitions[status]] : [];
}
