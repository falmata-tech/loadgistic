import {RouteStops} from './route-stops';
import { useState } from 'react';
import { View } from 'react-native';
import type { TrackingSessionView } from '../../../../src/lib/tracking-sessions/contracts';
import type { RequestCommand } from '../../../../src/lib/tracking-sessions/requests';
import { minimumReportingWindowMinutes, normalizeHandlingNote, reportingWindowFromInput } from '../../../../src/lib/tracking-sessions/agreement-draft';
import { useLanguage } from '../localization/provider';
import { formatDeviceDate } from '../localization/device-date';
import { TrackingAgreementFields } from './tracking-agreement-fields';
import { Button, Card, Copy, ErrorText, Title } from './ui';

export type TrackingAgreementCommand = Extract<RequestCommand, { action: 'PROPOSE_TERMS' | 'ACCEPT_TERMS' | 'DECLINE_TERMS' }>;

export function TrackingAgreementDetails({ session, disabled, onChange }: {
  session: TrackingSessionView;
  disabled: boolean;
  onChange: (command: TrackingAgreementCommand) => Promise<boolean>;
}) {
  const { locale, t } = useLanguage();
  const [draftSource, setDraftSource] = useState<'PHONE'|'GPS'|null>(null);
  const [error, setError] = useState('');
  const [windowValue, setWindowValue] = useState(String(minimumReportingWindowMinutes));
  const [handlingNote, setHandlingNote] = useState('');
  const terms = session.continuityTerms;
  const phone = session.state==='CONNECTED' && terms?.reportingSource==='PHONE';
  if (!terms || (!terms.accepted && !terms.proposed && !terms.canPropose && !phone)) return null;
  const { accepted, proposed } = terms;
  const source = phone?'PHONE':'GPS';
  const editing = source===draftSource;
  const acceptedPhone=(accepted?.reportingSource??terms.reportingSource)==='PHONE';
  const proposedPhone=!!proposed&&(proposed.reportingSource??terms.reportingSource)==='PHONE';
  const canSend=terms.canPropose&&terms.continuityAvailable!==false&&(!phone||terms.phoneReady===true);
  const canAccept=terms.canDecide&&terms.continuityAvailable!==false&&proposedPhone===phone&&(!phone||terms.phoneReady===true);
  const declinedOnly=proposedPhone&&terms.canDecline&&!terms.canDecide&&terms.phoneReady;
  const availability=terms.continuityAvailable===false?<Copy message="Reporting agreements are temporarily unavailable."/>:
    declinedOnly?<Copy message="The driver’s phone changed. Send a new proposal."/>:
    phone&&!terms.phoneReady&&(!accepted||proposedPhone)?<Copy message="Phone reporting requires a recent update from the assigned driver’s phone."/>:
    phone&&!terms.canPropose&&!proposed&&!accepted?<Copy message="The assigned driver and shipment owner must agree. Missed reports are saved privately."/>:null;

  async function propose() {
    if(!editing||disabled||!canSend)return;
    const reportingWindowMinutes = reportingWindowFromInput(windowValue);
    if (reportingWindowMinutes === null) {
      setError(phone?'Enter at least 30 whole minutes for the phone reporting window.':'Enter at least 30 whole minutes for the GPS reporting window.');
      return;
    }
    setError('');
    const saved = await onChange({ action: 'PROPOSE_TERMS', sessionId: session.id, revision: session.revision,
      continuityTerms: { reportingWindowMinutes, handlingNote: normalizeHandlingNote(handlingNote),...(phone?{reportingSource:'PHONE'}:{}) },
    });
    if (saved) setDraftSource(null);
  }

  return <Card>
    <Title message="Tracking agreement" />
    {(accepted || proposed || editing) && <View style={{ gap: 6 }}>
      <Copy>{session.cargoSummary}</Copy><RouteStops compact kind="current" stops={session.route.map(point=>point.label)}/>
      {!!session.pickupDate && <Copy>{t('Pickup')} · {formatDeviceDate(session.pickupDate, locale, false)}</Copy>}
      {!!session.deliveryDate && <Copy>{t('Delivery')} · {formatDeviceDate(session.deliveryDate, locale, false)}</Copy>}
      <Copy>{t('Status and approximate location')} · {t('Photos required at loading and unloading')}</Copy>
    </View>}
    {accepted && <View style={{ gap: 8 }}>
      <Copy message={acceptedPhone?'Agreed phone reporting terms':'Agreed GPS reporting terms'} />
      {acceptedPhone&&terms.phoneReportingActive===false&&<Copy message="Phone reporting paused"/>}
      <Copy>{accepted.reportingWindowMinutes} {t(acceptedPhone?'minutes without a phone update':'minutes without a GPS update')}</Copy>
      <Copy>{t(accepted.agreementText)}</Copy>
      {!!accepted.handlingNote && <Copy>{t('Handling or handover instructions')} · {accepted.handlingNote}</Copy>}
    </View>}
    {proposed && <View style={{ gap: 8 }}>
      <Copy message={proposedPhone?'Proposed phone reporting terms':'Proposed GPS reporting terms'} />
      <Copy>{proposed.reportingWindowMinutes} {t(proposedPhone?'minutes without a phone update':'minutes without a GPS update')}</Copy>
      <Copy>{t(proposed.agreementText)}</Copy>
      {!!proposed.handlingNote && <Copy>{t('Handling or handover instructions')} · {proposed.handlingNote}</Copy>}
      {availability}
      {session.state === 'CONNECTED' && (terms.canDecide||terms.canDecline) && (['ACCEPT_TERMS', 'DECLINE_TERMS'] as const).map(action => <Button
        key={action} secondary={action === 'DECLINE_TERMS'}
        disabled={disabled || (action==='ACCEPT_TERMS'?!canAccept:!(terms.canDecline??terms.canDecide))}
        message={action === 'ACCEPT_TERMS' ? 'Agree to these terms' : 'Decline these terms'}
        onPress={() => void onChange({ action, sessionId: session.id, revision: session.revision, termsRevision: proposed.revision })} />)}
    </View>}
    {!proposed&&availability}
    {!proposed && !!terms.lastDecline && terms.lastDecline.revision > (accepted?.revision ?? 0) &&
      <Copy message="The proposed reporting terms were declined." />}
    {terms.canPropose && (editing ? <>
      <TrackingAgreementFields alwaysOpen include phone={phone} changeInclude={() => {}}
        windowValue={windowValue} changeWindow={setWindowValue} handlingNote={handlingNote}
        changeHandlingNote={setHandlingNote} disabled={disabled} />
      <ErrorText message={error} />
      <Button message="Send proposal" disabled={disabled||!canSend} onPress={() => void propose()} />
      <Button secondary message="Cancel" disabled={disabled} onPress={() => { setDraftSource(null); setError(''); }} />
    </> : <Button secondary disabled={disabled||!canSend} onPress={() => {
      const draft = proposed ?? accepted;
      setWindowValue(String(draft?.reportingWindowMinutes ?? minimumReportingWindowMinutes));
      setHandlingNote(draft?.handlingNote ?? '');
      setDraftSource(source);
    }}
      message={proposed || accepted ? 'Propose a different reporting window' : phone?'Propose phone reporting':'Propose a GPS reporting window'} />)}
  </Card>;
}
