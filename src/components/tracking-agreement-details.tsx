'use client';

import {hasReportingDetails} from '@/lib/tracking-sessions/continuity-view';
import React from 'react';
import { RouteStops } from './route-stops';
import { DisplayDate } from './display-date';
import { Text } from './localization';
import { TrackingAgreementFields } from './tracking-agreement-fields';
import type { TrackingSessionView } from '@/lib/tracking-sessions/contracts';
import type { RequestCommand } from '@/lib/tracking-sessions/requests';
import { normalizeHandlingNote, reportingWindowFromInput } from '@/lib/tracking-sessions/agreement-draft';

export type TrackingAgreementCommand = Extract<RequestCommand, { action: 'PROPOSE_TERMS' | 'ACCEPT_TERMS' | 'DECLINE_TERMS' }>;

export function TrackingAgreementDetails({ session, disabled, onChange, standalone = false }: {
  standalone?: boolean;
  session: TrackingSessionView;
  disabled: boolean;
  onChange: (command: TrackingAgreementCommand) => Promise<boolean>;
}) {
  const [draftKey, setDraftKey] = React.useState('');
  const [error, setError] = React.useState('');
  const terms = session.continuityTerms;
  if (!terms || !hasReportingDetails(session)) return null;
  const { proposed, accepted } = terms;
  const draft = proposed ?? accepted;
  const phone = terms.reportingSource === 'PHONE';
  const acceptedPhone = (accepted?.reportingSource ?? terms.reportingSource) === 'PHONE';
  const proposedPhone = (proposed?.reportingSource ?? terms.reportingSource) === 'PHONE';
  const ready = !phone || terms.phoneReady === true;
  const available = terms.continuityAvailable !== false;
  const canSend = available && ready && terms.canPropose;
  const currentKey = `${session.id}:${session.revision}:${terms.reportingSource ?? 'GPS'}`;
  const editing = canSend && draftKey === currentKey;

  async function propose(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || disabled) return;
    const form = new FormData(event.currentTarget);
    const reportingWindowMinutes = reportingWindowFromInput(String(form.get('reportingWindowMinutes') ?? ''));
    if (reportingWindowMinutes === null) {
      setError(phone?'Enter at least 30 whole minutes for the phone reporting window.':'Enter at least 30 whole minutes for the GPS reporting window.');
      return;
    }
    setError('');
    if (await onChange({ action: 'PROPOSE_TERMS', sessionId: session.id, revision: session.revision,
      continuityTerms: { ...(phone?{reportingSource:'PHONE' as const}:{}), reportingWindowMinutes, handlingNote: normalizeHandlingNote(String(form.get('handlingNote') ?? '')) },
    })) setDraftKey('');
  }

  return <section className={standalone ? 'stack tracking-agreement-details' : 'card stack tracking-agreement-details'}>
    {!standalone && <h4><Text message="Tracking agreement" /></h4>}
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
      <strong><Text message={acceptedPhone?'Agreed phone reporting terms':'Agreed GPS reporting terms'} /></strong>
      <p>{accepted.reportingWindowMinutes} <Text message={acceptedPhone?'minutes without a phone update':'minutes without a GPS update'} /></p>
      {acceptedPhone&&terms.phoneReportingActive===false&&<p role="status"><Text message="Phone reporting paused"/></p>}
      <p><Text message={accepted.agreementText} /></p>
      {accepted.handlingNote && <div className="tracking-agreement-note"><strong><Text message="Handling or handover instructions" /></strong><p>{accepted.handlingNote}</p></div>}
    </div>}
    {proposed && <div className="permission-note stack">
      <strong><Text message={proposedPhone?'Proposed phone reporting terms':'Proposed GPS reporting terms'} /></strong>
      <p>{proposed.reportingWindowMinutes} <Text message={proposedPhone?'minutes without a phone update':'minutes without a GPS update'} /></p>
      <p><Text message={proposed.agreementText} /></p>
      {proposed.handlingNote && <div className="tracking-agreement-note"><strong><Text message="Handling or handover instructions" /></strong><p>{proposed.handlingNote}</p></div>}
      {session.state === 'CONNECTED' && (terms.canDecide||terms.canDecline) && <div className="actions">
        {(['ACCEPT_TERMS', 'DECLINE_TERMS'] as const).map(action => <button key={action} type="button"
          className={action === 'ACCEPT_TERMS' ? 'button' : 'button secondary'}
          disabled={disabled || (action === 'ACCEPT_TERMS' ? !terms.canDecide || !ready || !available || phone !== proposedPhone : !(terms.canDecline ?? terms.canDecide))}
          onClick={() => void onChange({ action, sessionId: session.id, revision: session.revision, termsRevision: proposed.revision })}>
          <Text message={action === 'ACCEPT_TERMS' ? 'Agree to these terms' : 'Decline these terms'} />
        </button>)}
      </div>}
    </div>}
    {!proposed && terms.lastDecline && terms.lastDecline.revision > (accepted?.revision ?? 0) &&
      <p><Text message="The proposed reporting terms were declined." /></p>}
    {!available && (proposed || !accepted) ? <small><Text message="Reporting agreements are temporarily unavailable."/></small>
      : phone && ready && proposed && terms.canDecline && !terms.canDecide ?
        <p role="status"><Text message="The driver’s phone changed. Send a new proposal."/></p>
      : phone && !ready && (!accepted || proposed) ?
        <small><Text message="Phone reporting requires a recent update from the assigned driver’s phone."/></small>
      : phone && !terms.canPropose && !accepted && !proposed ?
        <small><Text message="The assigned driver and shipment owner must agree. Missed reports are saved privately."/></small> : null}
    {canSend && (editing ? <form className="stack" onSubmit={propose}>
      <fieldset className="stack tracking-action-fieldset" disabled={disabled}>
        <TrackingAgreementFields phone={phone} alwaysOpen initialWindow={draft?.reportingWindowMinutes} initialNote={draft?.handlingNote} />
        {error && <p role="alert"><Text message={error} /></p>}
        <div className="actions">
          <button className="button" type="submit"><Text message="Send proposal" /></button>
          <button className="button secondary" type="button" onClick={() => { setDraftKey(''); setError(''); }}><Text message="Cancel" /></button>
        </div>
      </fieldset>
    </form> : <button className="button secondary" type="button" disabled={disabled} onClick={() => { setError(''); setDraftKey(currentKey); }}>
      <Text message={proposed || accepted ? 'Propose a different reporting window' : phone?'Propose phone reporting':'Propose a GPS reporting window'} />
    </button>)}
  </section>;
}
