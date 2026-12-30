'use client';

import React from 'react';
import { RouteStops } from './route-stops';
import { DisplayDate } from './display-date';
import { Text } from './localization';
import { TrackingAgreementFields } from './tracking-agreement-fields';
import type { TrackingSessionView } from '@/lib/tracking-sessions/contracts';
import type { RequestCommand } from '@/lib/tracking-sessions/requests';
import { normalizeHandlingNote, reportingWindowFromInput } from '@/lib/tracking-sessions/agreement-draft';

export type TrackingAgreementCommand = Extract<RequestCommand, { action: 'PROPOSE_TERMS' | 'ACCEPT_TERMS' | 'DECLINE_TERMS' }>;

export function TrackingAgreementDetails({ session, disabled, onChange }: {
  session: TrackingSessionView;
  disabled: boolean;
  onChange: (command: TrackingAgreementCommand) => Promise<boolean>;
}) {
  const [editing, setEditing] = React.useState(false);
  const [error, setError] = React.useState('');
  const terms = session.continuityTerms;
  if (!terms || (!terms.accepted && !terms.proposed && !terms.canPropose)) return null;
  const { proposed, accepted } = terms;
  const draft = proposed ?? accepted;

  async function propose(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const reportingWindowMinutes = reportingWindowFromInput(String(form.get('reportingWindowMinutes') ?? ''));
    if (reportingWindowMinutes === null) {
      setError('Enter at least 30 whole minutes for the GPS reporting window.');
      return;
    }
    setError('');
    if (await onChange({ action: 'PROPOSE_TERMS', sessionId: session.id, revision: session.revision,
      continuityTerms: { reportingWindowMinutes, handlingNote: normalizeHandlingNote(String(form.get('handlingNote') ?? '')) },
    })) setEditing(false);
  }

  return <section className="card stack">
    <h4><Text message="Tracking agreement" /></h4>
    {(accepted || proposed || editing) && <div className="stack">
      <p>{session.cargoSummary}</p>
      <RouteStops compact kind="current" labels={session.route.map(point => point.label)} />
      <dl className="tracking-agreement-dates">
        {session.pickupDate && <div><dt><Text message="Pickup" /></dt><dd><DisplayDate value={session.pickupDate} /></dd></div>}
        {session.deliveryDate && <div><dt><Text message="Delivery" /></dt><dd><DisplayDate value={session.deliveryDate} /></dd></div>}
      </dl>
      <p className="meta"><Text message="Status and approximate location" /> · <Text message="Photos required at loading and unloading" /></p>
    </div>}
    {accepted && <div className="stack">
      <strong><Text message="Agreed GPS reporting terms" /></strong>
      <p>{accepted.reportingWindowMinutes} <Text message="minutes without a GPS update" /></p>
      <p><Text message={accepted.agreementText} /></p>
      {accepted.handlingNote && <div className="tracking-agreement-note"><strong><Text message="Handling or handover instructions" /></strong><p>{accepted.handlingNote}</p></div>}
    </div>}
    {proposed && <div className="permission-note stack">
      <strong><Text message="Proposed GPS reporting terms" /></strong>
      <p>{proposed.reportingWindowMinutes} <Text message="minutes without a GPS update" /></p>
      <p><Text message={proposed.agreementText} /></p>
      {proposed.handlingNote && <div className="tracking-agreement-note"><strong><Text message="Handling or handover instructions" /></strong><p>{proposed.handlingNote}</p></div>}
      {terms.continuityAvailable === false && <p><Text message="GPS reporting agreements are temporarily unavailable." /></p>}
      {session.state === 'CONNECTED' && terms.canDecide && <div className="actions">
        {(['ACCEPT_TERMS', 'DECLINE_TERMS'] as const).map(action => <button key={action} type="button"
          className={action === 'ACCEPT_TERMS' ? 'button' : 'button secondary'}
          disabled={disabled || action === 'ACCEPT_TERMS' && terms.continuityAvailable === false}
          onClick={() => void onChange({ action, sessionId: session.id, revision: session.revision, termsRevision: proposed.revision })}>
          <Text message={action === 'ACCEPT_TERMS' ? 'Agree to these terms' : 'Decline these terms'} />
        </button>)}
      </div>}
    </div>}
    {!proposed && terms.lastDecline && terms.lastDecline.revision > (accepted?.revision ?? 0) &&
      <p><Text message="The proposed reporting terms were declined." /></p>}
    {terms.canPropose && (editing ? <form className="stack" onSubmit={propose}>
      <fieldset className="stack" disabled={disabled}>
        <TrackingAgreementFields alwaysOpen initialWindow={draft?.reportingWindowMinutes} initialNote={draft?.handlingNote} />
        {error && <p role="alert"><Text message={error} /></p>}
        <div className="actions">
          <button className="button" type="submit"><Text message="Send proposal" /></button>
          <button className="button secondary" type="button" onClick={() => { setEditing(false); setError(''); }}><Text message="Cancel" /></button>
        </div>
      </fieldset>
    </form> : <button className="button secondary" type="button" disabled={disabled} onClick={() => setEditing(true)}>
      <Text message={proposed || accepted ? 'Propose a different reporting window' : 'Propose a GPS reporting window'} />
    </button>)}
  </section>;
}
