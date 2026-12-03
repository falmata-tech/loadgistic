import { z } from 'zod';
import type { TrackingSessionView } from './contracts';

export function activeGpsReporting(session: TrackingSessionView) {
  const shipment = session.tracking;
  if (!session.continuityTerms?.accepted || !shipment || shipment.trackingMode !== 'LOCATION_AND_STATUS') return null;
  const moving = shipment.status === 'IN_TRANSIT' || shipment.status === 'UNLOADING'
    || shipment.status === 'ISSUE' && shipment.events.some(event => event.status === 'IN_TRANSIT');
  if (!moving) return null;
  const fix = shipment.location;
  return { lastReport: fix?.source === 'GPS' && !fix.demo ? fix.updatedAt : null };
}

export const continuityReviewState = z.enum(['NEEDS_REVIEW', 'DISMISSED', 'ON_HOLD', 'RESTORED']);
const timestamp = z.string().datetime({ offset: true });
const timing = {
  id: z.string().uuid(),
  deadlineAt: timestamp,
  openedAt: timestamp,
  lastUsableFixAt: timestamp.nullable(),
  recoveredAt: timestamp.nullable(),
  trackingEndedAt: timestamp.nullable(),
  reviewState: continuityReviewState,
};

export const sessionContinuityCase = z.object({ ...timing, termsRevision: z.number().int().positive() }).strict();
export type SessionContinuityCase = z.infer<typeof sessionContinuityCase>;
export const continuityReviewRow = z.object({
  ...timing,
  reference: z.string(),
  vehicleNumber: z.string().nullable(),
  reviewReason: z.string().nullable(),
  reportingWindowMinutes: z.number().int().min(30),
}).strict();
export const continuityReviewCommand = z.object({
  caseId: z.string().uuid(),
  expectedState: continuityReviewState,
  decision: z.enum(['DISMISS', 'HOLD', 'RESTORE']),
  reason: z.string().trim().min(8).max(1000).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u),
}).strict();
