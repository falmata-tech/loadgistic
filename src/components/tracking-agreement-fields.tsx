'use client';

import React from 'react';
import { Text } from './localization';
import { browserRequest } from '@/lib/browser-request';
import { maximumHandlingNoteLength, minimumReportingWindowMinutes } from '@/lib/tracking-sessions/agreement-draft';

export function TrackingAgreementFields({ phone = false, alwaysOpen = false, initialWindow = minimumReportingWindowMinutes, initialNote = '' }: {
  phone?: boolean;
  alwaysOpen?: boolean;
  initialWindow?: number;
  initialNote?: string;
}) {
  const [include, setInclude] = React.useState(false);
  const [available, setAvailable] = React.useState(false);
  const windowId = React.useId();
  const noteId = React.useId();

  React.useEffect(() => {
    if (alwaysOpen) return;
    const controller = new AbortController();
    void browserRequest<{ ok: boolean; data: { available: boolean } }>('/api/tracking/terms-availability', {
      cache: 'no-store', signal: controller.signal,
    }).then(({ response, data }) => {
      if (!controller.signal.aborted) setAvailable(response.ok && data.ok && data.data?.available === true);
    }).catch(() => { if (!controller.signal.aborted) setAvailable(false); });
    return () => controller.abort();
  }, [alwaysOpen]);

  if (!alwaysOpen && !available) return null;

  return <div className={alwaysOpen ? 'stack' : 'card stack'}>
    {!alwaysOpen && <label className="check">
      <input type="checkbox" checked={include} onChange={event => setInclude(event.target.checked)} />
      <Text message="Propose a GPS reporting window" />
    </label>}
    {(alwaysOpen || include) && <>
      <p className="meta"><Text message={phone?'The assigned driver and shipment owner must agree. Missed reports are saved privately.':'GPS stays assigned until delivery ends. Both parties see gaps and alerts. If the shipment owner requests review, authorized staff can see the last approximate area.'} /></p>
      <div className="form-group">
        <label htmlFor={windowId}><Text message={phone?'Minutes without a phone update':'Minutes without a GPS update'} /></label>
        <input id={windowId} type="number" name="reportingWindowMinutes" inputMode="numeric"
          min={minimumReportingWindowMinutes} max={2_147_483_647}
          step={1} defaultValue={initialWindow} required />
      </div>
      <div className="form-group">
        <label htmlFor={noteId}><Text message="Handling or handover instructions (optional)" /></label>
        <textarea id={noteId} name="handlingNote" rows={3} maxLength={maximumHandlingNoteLength} defaultValue={initialNote} />
      </div>
    </>}
  </div>;
}
