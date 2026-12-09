'use client';

import Link from 'next/link';
import React from 'react';
import { browserRequest } from '@/lib/browser-request';
import { activeGpsReporting, sessionContinuityCase, type SessionContinuityCase } from '@/lib/tracking-sessions/continuity-view';
import {supportForTrackingHref} from '@/lib/support/tracking-context';
import type { TrackingSessionView } from '@/lib/tracking-sessions/contracts';
import { DisplayDate } from './display-date';
import { Text } from './localization';

export function TrackingContinuityStatus({ session, compact=false }: { session: TrackingSessionView; compact?:boolean }) {
  type CaseResult = { sessionId: string; value: SessionContinuityCase|null; failed:boolean } | null;
  const [record, setRecord]: [CaseResult, (value: CaseResult) => void] = React.useState(null);
  const [retry,setRetry]=React.useState(0);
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
        const parsed = sessionContinuityCase.nullable().safeParse(data.data);
        const available=response.ok&&data.ok&&parsed.success;
        setRecord(available?{sessionId,value:parsed.data,failed:false}:{sessionId,value:null,failed:true});
      } catch {
        if (!controller.signal.aborted) setRecord({sessionId,value:null,failed:true});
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
  }, [sessionId, acceptedRevision, retry]);

  const review = record?.sessionId === session.id ? record.value : null;
  if (!review || review.reviewState === 'DISMISSED' || review.reviewState === 'RESTORED') {
    const reporting = activeGpsReporting(session);
    if (!reporting) return null;
    return <aside className={compact?'tracking-continuity-compact':'card stack'}>
      <strong><Text message="GPS reporting" /></strong>
      {reporting.lastReport
        ? <p><Text message="Last report" /> · <DisplayDate value={reporting.lastReport} time /></p>
        : <p><Text message="No GPS report is available yet." /></p>}
      {record?.sessionId===sessionId&&record.failed?<div role="status"><p><Text message="Could not load shipment updates. Please try again."/></p><button type="button" className="button secondary small" onClick={()=>{setRecord(null);setRetry((value:number)=>value+1);}}><Text message="Try again"/></button></div>:null}
      <Link href={supportForTrackingHref({sessionId})} className="button secondary small"><Text message="Contact Support" /></Link>
    </aside>;
  }
  return <aside className="permission-note stack" aria-live="polite">
    <strong><Text message={review.reviewState === 'ON_HOLD' ? 'New work for this vehicle is on hold' : 'Tracking interruption under review'} /></strong>
    {review.recoveredAt && <p><Text message="GPS reporting resumed" /> · <DisplayDate value={review.recoveredAt} time /></p>}
    <p><Text message="Reporting deadline" /> · <DisplayDate value={review.deadlineAt} time /></p>
    <p><Text message="Support case reference" /> · <code>{review.id}</code></p>
    <Link href={supportForTrackingHref({sessionId,caseId:review.id})}
      className="button secondary small"><Text message="Contact Support" /></Link>
  </aside>;
}
