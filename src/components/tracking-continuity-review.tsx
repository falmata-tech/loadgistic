'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import type { z } from 'zod';
import { Text } from './localization';
import { WorkspaceTaskDialog } from './workspace-task-dialog';
import { browserRequest } from '@/lib/browser-request';
import { continuityReviewCommand, continuityReviewState } from '@/lib/tracking-sessions/continuity-view';
import { normalizeHandlingNote } from '@/lib/tracking-sessions/agreement-draft';

export function TrackingContinuityReview({ caseId, state }: {
  caseId: string;
  state: z.infer<typeof continuityReviewState>;
}) {
  const router = useRouter();
  const lock = React.useRef(false);
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState('');
  const decisionId = React.useId();
  const reasonId = React.useId();

  async function review(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = new FormData(event.currentTarget);
    const parsed = continuityReviewCommand.safeParse({
      caseId, expectedState: state, decision: form.get('decision'),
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
  return <WorkspaceTaskDialog key={state} title="Review tracking interruption" triggerLabel="Review tracking interruption">
    <form className="stack" onSubmit={review}>
      <p><Text message="Review the interruption and any evidence from Support before deciding. A missed update alone does not establish fraud." /></p>
      <div className="form-group">
        <label htmlFor={decisionId}><Text message="Decision" /></label>
        <select id={decisionId} name="decision" defaultValue="" required disabled={busy}>
          <option value="" disabled><Text message="Choose a decision" /></option>
          {state === 'ON_HOLD' ? <option value="RESTORE"><Text message="Restore new work" /></option> : <>
            <option value="DISMISS"><Text message="Dismiss interruption review" /></option>
            <option value="HOLD"><Text message="Put new work for this vehicle on hold" /></option>
          </>}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor={reasonId}><Text message="Decision note" /></label>
        <textarea id={reasonId} name="reason" minLength={8} maxLength={1000} required disabled={busy} />
      </div>
      {feedback && <p role="status"><Text message={feedback} /></p>}
      <button type="submit" className="button" disabled={busy}><Text message="Save decision" /></button>
    </form>
  </WorkspaceTaskDialog>;
}
