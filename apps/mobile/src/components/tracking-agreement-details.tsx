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
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [windowValue, setWindowValue] = useState(String(minimumReportingWindowMinutes));
  const [handlingNote, setHandlingNote] = useState('');
  const terms = session.continuityTerms;
  if (!terms || (!terms.accepted && !terms.proposed && !terms.canPropose)) return null;
  const { accepted, proposed } = terms;

  async function propose() {
    const reportingWindowMinutes = reportingWindowFromInput(windowValue);
    if (reportingWindowMinutes === null) {
      setError('Enter at least 30 whole minutes for the GPS reporting window.');
      return;
    }
    setError('');
    const saved = await onChange({ action: 'PROPOSE_TERMS', sessionId: session.id, revision: session.revision,
      continuityTerms: { reportingWindowMinutes, handlingNote: normalizeHandlingNote(handlingNote) },
    });
    if (saved) setEditing(false);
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
      <Copy message="Agreed GPS reporting terms" />
      <Copy>{accepted.reportingWindowMinutes} {t('minutes without a GPS update')}</Copy>
      <Copy>{t(accepted.agreementText)}</Copy>
      {!!accepted.handlingNote && <Copy>{t('Handling or handover instructions')} · {accepted.handlingNote}</Copy>}
    </View>}
    {proposed && <View style={{ gap: 8 }}>
      <Copy message="Proposed GPS reporting terms" />
      <Copy>{proposed.reportingWindowMinutes} {t('minutes without a GPS update')}</Copy>
      <Copy>{t(proposed.agreementText)}</Copy>
      {!!proposed.handlingNote && <Copy>{t('Handling or handover instructions')} · {proposed.handlingNote}</Copy>}
      {terms.continuityAvailable === false && <Copy message="GPS reporting agreements are temporarily unavailable." />}
      {session.state === 'CONNECTED' && terms.canDecide && (['ACCEPT_TERMS', 'DECLINE_TERMS'] as const).map(action => <Button
        key={action} secondary={action === 'DECLINE_TERMS'}
        disabled={disabled || action === 'ACCEPT_TERMS' && terms.continuityAvailable === false}
        message={action === 'ACCEPT_TERMS' ? 'Agree to these terms' : 'Decline these terms'}
        onPress={() => void onChange({ action, sessionId: session.id, revision: session.revision, termsRevision: proposed.revision })} />)}
    </View>}
    {!proposed && !!terms.lastDecline && terms.lastDecline.revision > (accepted?.revision ?? 0) &&
      <Copy message="The proposed reporting terms were declined." />}
    {terms.canPropose && (editing ? <>
      <TrackingAgreementFields alwaysOpen include changeInclude={() => {}}
        windowValue={windowValue} changeWindow={setWindowValue} handlingNote={handlingNote}
        changeHandlingNote={setHandlingNote} disabled={disabled} />
      <ErrorText message={error} />
      <Button message="Send proposal" disabled={disabled} onPress={() => void propose()} />
      <Button secondary message="Cancel" disabled={disabled} onPress={() => { setEditing(false); setError(''); }} />
    </> : <Button secondary disabled={disabled} onPress={() => {
      const draft = proposed ?? accepted;
      setWindowValue(String(draft?.reportingWindowMinutes ?? minimumReportingWindowMinutes));
      setHandlingNote(draft?.handlingNote ?? '');
      setEditing(true);
    }}
      message={proposed || accepted ? 'Propose a different reporting window' : 'Propose a GPS reporting window'} />)}
  </Card>;
}
