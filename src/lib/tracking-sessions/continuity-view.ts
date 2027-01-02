import { z } from 'zod';
import type { TrackingSessionView } from './contracts';

export function hasReportingDetails(session: TrackingSessionView) {
  const terms = session.continuityTerms;
  return Boolean(terms && (terms.accepted || terms.proposed || terms.canPropose ||
    session.state === 'CONNECTED' && terms.reportingSource === 'PHONE'));
}

export function activeGpsReporting(session: TrackingSessionView) {
  const shipment = session.tracking;
  if (!session.continuityTerms?.accepted || !shipment || shipment.trackingMode !== 'LOCATION_AND_STATUS') return null;
  const moving = shipment.status === 'IN_TRANSIT' || shipment.status === 'UNLOADING'
    || shipment.status === 'ISSUE' && shipment.events.some(event => event.status === 'IN_TRANSIT');
  if (!moving) return null;
  const terms = session.continuityTerms;
  if ((terms.accepted?.reportingSource ?? terms.reportingSource) === 'PHONE') {
    return {lastReport: terms.phoneReportingActive ? terms.lastPhoneReportAt ?? null : null};
  }
  const fix = shipment.location;
  return { lastReport: fix?.source === 'GPS' && !fix.demo ? fix.updatedAt : null };
}

export const continuityReviewState = z.enum(['NEEDS_REVIEW', 'DISMISSED', 'ON_HOLD', 'RESTORED']);
const timestamp = z.string().datetime({ offset: true });
const timing = {
  deviceAlert: z.enum(['powerCut','tampering','powerOff','gpsAntennaCut','removing']).nullable().optional(),
  reportingSource: z.enum(['GPS','PHONE']).optional(),
  id: z.string().uuid(),
  deadlineAt: timestamp,
  openedAt: timestamp,
  lastUsableFixAt: timestamp.nullable(),
  recoveredAt: timestamp.nullable(),
  trackingEndedAt: timestamp.nullable(),
  reviewState: continuityReviewState,
};

export const sessionContinuityCase = z.object({
  ...timing,
  reviewPolicy: z.enum(['AUTOMATIC', 'PARTNER_REPORT']).optional(),
  reportedAt: timestamp.nullable().optional(),
  canReport: z.boolean().optional(),
  termsRevision: z.number().int().positive() }).strict();
export type SessionContinuityCase = z.infer<typeof sessionContinuityCase>;
export const continuityReviewRow = z.object({
  ...timing,
  reportedAt: timestamp.nullable().optional(),
  operationsShipmentId: z.string().uuid().nullable().optional(),
  reference: z.string(),
  vehicleNumber: z.string().nullable(),
  reviewReason: z.string().nullable(),
  reportingWindowMinutes: z.number().int().min(30),
}).strict();
export const continuityReviewCommand = z.object({
  caseId: z.string().uuid(),
  expectedState: continuityReviewState,
  expectedRecoveredAt: timing.recoveredAt,
  expectedTrackingEndedAt: timing.trackingEndedAt,
  decision: z.enum(['DISMISS', 'HOLD', 'RESTORE']),
  reason: z.string().trim().min(8).max(1000).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u),
}).strict();
