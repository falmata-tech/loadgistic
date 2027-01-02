'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import type { z } from 'zod';
import { Text } from './localization';
import { DisplayDate } from './display-date';
import { WorkspaceTaskDialog } from './workspace-task-dialog';
import { browserRequest } from '@/lib/browser-request';
import { continuityReviewCommand, continuityReviewState } from '@/lib/tracking-sessions/continuity-view';
import { normalizeHandlingNote } from '@/lib/tracking-sessions/agreement-draft';

export function TrackingContinuityReview({ phone=false, deviceAlert=false, caseId, state, recoveredAt, trackingEndedAt }: {
  phone?:boolean;
  deviceAlert?:boolean;
  caseId: string;
  recoveredAt: string | null;
  trackingEndedAt: string | null;
  state: z.infer<typeof continuityReviewState>;
}) {
  const router = useRouter();
  const lock = React.useRef(false);
  const [busy, setBusy] = React.useState(false);
  const snapshot = [caseId, state, recoveredAt, trackingEndedAt].join(':');
  const [staleSnapshot, setStaleSnapshot] = React.useState('');
  const stale = snapshot === staleSnapshot;
  const [feedback, setFeedback] = React.useState('');
  const decisionId = React.useId();
  const reasonId = React.useId();

  async function review(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || stale) return;
    const form = new FormData(event.currentTarget);
    const parsed = continuityReviewCommand.safeParse({
      caseId, expectedState: state, expectedRecoveredAt: recoveredAt, expectedTrackingEndedAt: trackingEndedAt,
      decision: form.get('decision'),
      reason: normalizeHandlingNote(String(form.get('reason') ?? '')),
    });
    if (!parsed.success) return setFeedback('Choose a decision and explain the evidence you reviewed.');
    lock.current = true;
    setBusy(true);
    setFeedback('');
    try {
      const { response, data } = await browserRequest<{ ok: boolean }>('/api/admin/tracking-continuity', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.data),
      });
      if (response.status === 409) {
        setStaleSnapshot(snapshot);
        return;
      }
      if (!response.ok || !data.ok) throw new Error('REVIEW_UNCONFIRMED');
      router.refresh();
      setFeedback('Decision saved.');
    } catch {
      router.refresh();
      setFeedback('Refresh the case to confirm its current status before retrying.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (state !== 'NEEDS_REVIEW' && state !== 'ON_HOLD') return null;
  return <WorkspaceTaskDialog key={snapshot} title="Review tracking interruption" triggerLabel="Review tracking interruption">
    <form className="stack" onSubmit={review} aria-busy={busy}>
      {recoveredAt && <p><Text message={deviceAlert?'GPS update received':phone?'Phone reporting resumed':'GPS reporting resumed'} /> · <DisplayDate value={recoveredAt} time /></p>}
      {trackingEndedAt && <p><Text message="Tracking ended" /> · <DisplayDate value={trackingEndedAt} time /></p>}
      <p><Text message={deviceAlert?'Check the device with the transporter. An alert alone does not prove tampering.':'Review the interruption and Support’s evidence. A missed update alone does not establish fraud.'} /></p>
      <div className="form-group">
        <label htmlFor={decisionId}><Text message="Decision" /></label>
        <select id={decisionId} name="decision" defaultValue="" required disabled={busy || stale}>
          <option value="" disabled><Text message="Choose a decision" /></option>
          {state === 'ON_HOLD' ? <option value="RESTORE"><Text message="Restore new work" /></option> : <>
            <option value="DISMISS"><Text message="Dismiss interruption review" /></option>
            {!phone&&<option value="HOLD"><Text message="Put new work for this vehicle on hold" /></option>}
          </>}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor={reasonId}><Text message="Decision note" /></label>
        <textarea id={reasonId} name="reason" minLength={8} maxLength={1000} required disabled={busy || stale} />
      </div>
      {feedback && <p role="status"><Text message={feedback} /></p>}
      {stale ? <>
        <p role="alert"><Text message="Refresh the case to confirm its current status before retrying." /></p>
        <button type="button" className="button" onClick={() => router.refresh()}><Text message="Refresh" /></button>
      </> : <button type="submit" className="button" disabled={busy}><Text message="Save decision" /></button>}
    </form>
  </WorkspaceTaskDialog>;
}
