'use client';

import Link from 'next/link';
import React from 'react';
import { browserRequest } from '@/lib/browser-request';
import { activeGpsReporting, sessionContinuityCase, type SessionContinuityCase } from '@/lib/tracking-sessions/continuity-view';
import type { TrackingSessionView } from '@/lib/tracking-sessions/contracts';
import { DisplayDate } from './display-date';
import { Text } from './localization';

export function TrackingContinuityStatus({ session }: { session: TrackingSessionView }) {
  type CaseResult = { sessionId: string; value: SessionContinuityCase } | null;
  const [record, setRecord]: [CaseResult, (value: CaseResult) => void] = React.useState(null);
  const sessionId = session.id;
  const acceptedRevision = session.continuityTerms?.accepted?.revision;
  React.useEffect(() => {
    const controller = new AbortController();
    let reading = false;
    const path = `/api/tracking/sessions/${encodeURIComponent(sessionId)}/continuity`;
    async function read() {
      if (reading || controller.signal.aborted || document.visibilityState !== 'visible') return;
      reading = true;
      try {
        const { response, data } = await browserRequest<{ ok: boolean; data: unknown }>(path, {
          cache: 'no-store', signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const parsed = sessionContinuityCase.safeParse(data.data);
        setRecord(response.ok && data.ok && parsed.success ? { sessionId, value: parsed.data } : null);
      } catch {
        if (!controller.signal.aborted) setRecord(null);
      } finally {
        reading = false;
      }
    }
    void read();
    const timer = setInterval(() => void read(), 60_000);
    document.addEventListener('visibilitychange', read);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [sessionId, acceptedRevision]);

  const review = record?.sessionId === session.id ? record.value : null;
  if (!review || review.reviewState === 'DISMISSED' || review.reviewState === 'RESTORED') {
    const reporting = activeGpsReporting(session);
    if (!reporting) return null;
    return <aside className="card stack">
      <strong><Text message="GPS reporting" /></strong>
      {reporting.lastReport
        ? <p><Text message="Last report" /> · <DisplayDate value={reporting.lastReport} time /></p>
        : <p><Text message="No GPS report is available yet." /></p>}
      <Link href="/app/support?new=1&category=LOAD_TRACKING" className="button secondary small"><Text message="Contact Support" /></Link>
    </aside>;
  }
  return <aside className="permission-note stack" aria-live="polite">
    <strong><Text message={review.reviewState === 'ON_HOLD' ? 'New work for this vehicle is on hold' : 'Tracking interruption under review'} /></strong>
    {review.recoveredAt && <p><Text message="GPS reporting resumed" /> · <DisplayDate value={review.recoveredAt} time /></p>}
    <p><Text message="Reporting deadline" /> · <DisplayDate value={review.deadlineAt} time /></p>
    <p><Text message="Support case reference" /> · <code>{review.id}</code></p>
    <Link href={`/app/support?${new URLSearchParams({ new: '1', category: 'LOAD_TRACKING', trackingSession: sessionId, trackingCase: review.id })}`}
      className="button secondary small"><Text message="Contact Support" /></Link>
  </aside>;
}
