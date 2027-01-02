'use client';

import Link from 'next/link';
import { gpsAlertLabel } from '@/lib/telematics-copy.js';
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
  const [sending,setSending] = React.useState('');
  const [failedReport,setFailedReport] = React.useState('');
  const [retry,setRetry]=React.useState(0);
  const sessionId = session.id;
  const phone = session.continuityTerms?.reportingSource === 'PHONE';
  const paused = phone && session.continuityTerms?.phoneReportingActive === false;
  const acceptedRevision = session.continuityTerms?.accepted?.revision;
  React.useEffect(() => {
    const controller = new AbortController();
    let reading = false;
    const path = `/api/tracking/sessions/${encodeURIComponent(sessionId)}/continuity?v=2`;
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
      <strong><Text message={phone?'Phone reporting':'GPS reporting'} /></strong>
      {reporting.lastReport
        ? <p><Text message="Last report" /> · <DisplayDate value={reporting.lastReport} time /></p>
        : <p><Text message={paused?'Phone reporting paused':phone?'No phone report is available yet.':'No GPS report is available yet.'} /></p>}
      {record?.sessionId===sessionId&&record.failed?<div role="status"><p><Text message="Could not load shipment updates. Please try again."/></p><button type="button" className="button secondary small" onClick={()=>{setRecord(null);setRetry((value:number)=>value+1);}}><Text message="Try again"/></button></div>:null}
      <Link href={supportForTrackingHref({sessionId})} className="button secondary small"><Text message="Contact Support" /></Link>
    </aside>;
  }
  const savedOnly = review.reviewPolicy === 'PARTNER_REPORT' && !review.reportedAt && review.reviewState === 'NEEDS_REVIEW';
  async function requestReview(current: SessionContinuityCase) {
    if (sending || !current.canReport) return;
    setSending(current.id);
    setFailedReport('');
    try {
      const url = `/api/tracking/sessions/${encodeURIComponent(sessionId)}/continuity`;
      const {response,data} = await browserRequest<{ok:boolean;data?:{caseId:string;reportedAt:string}}>(url, {
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({caseId:current.id}),
      });
      if (!response.ok || !data.ok || data.data?.caseId !== current.id || !data.data.reportedAt) throw Error();
      // Read back the current decision and any other gap that arrived meanwhile.
      setRetry((value:number)=>value+1);
    } catch {
      setFailedReport(current.id);
    } finally {
      setSending('');
    }
  }
  const deviceLabel=gpsAlertLabel(review.deviceAlert);
  const evidence=<>
    {deviceLabel ? <p><Text message="Reported" /> · <DisplayDate value={review.openedAt} time /></p>
      : <p><Text message="Reporting deadline" /> · <DisplayDate value={review.deadlineAt} time /></p>}
    {review.recoveredAt && <p><Text message={deviceLabel?'GPS update received':review.reportingSource==='PHONE'?'Phone reporting resumed':'GPS reporting resumed'} /> · <DisplayDate value={review.recoveredAt} time /></p>}
  </>;
  if (savedOnly) return <aside className="permission-note stack" aria-live="polite">
    <strong><Text message={deviceLabel||'Interruption recorded'} /></strong>
    {evidence}
    {!review.canReport && <small><Text message="The shipment owner can request a review." /></small>}
    {review.canReport && <button type="button" className="button secondary small"
      disabled={!!sending} onClick={()=>void requestReview(review)}>
      <Text message={sending===review.id?'Sending…':'Request review'} />
    </button>}
    {failedReport===review.id && <p role="alert"><Text message="Could not request a review. Try again." /></p>}
  </aside>;
  return <aside className="permission-note stack" aria-live="polite">
    <strong><Text message={review.reviewState === 'ON_HOLD' ? 'New work for this vehicle is on hold' : deviceLabel?'Device alert under review':'Tracking interruption under review'} /></strong>
    {deviceLabel&&<span><Text message={deviceLabel}/></span>}
    {evidence}
    <p><Text message="Support case reference" /> · <code>{review.id}</code></p>
    <Link href={supportForTrackingHref({sessionId,caseId:review.id})}
      className="button secondary small"><Text message="Contact Support" /></Link>
  </aside>;
}
