import { activeGpsReporting, sessionContinuityCase } from '../../../../src/lib/tracking-sessions/continuity-view';
import type { TrackingSessionView } from '../../../../src/lib/tracking-sessions/contracts';
import { useAccountQuery } from '../hooks/account-query';
import { useForegroundRefresh } from '../hooks/foreground-refresh';
import { formatDeviceDate } from '../localization/device-date';
import { useLanguage } from '../localization/provider';
import { AppLink } from './app-link';
import { Card, Copy, Title } from './ui';

export function TrackingContinuityStatus({ session }: { session: TrackingSessionView }) {
  const { t, locale } = useLanguage();
  const sessionId = session.id;
  const result = useAccountQuery<{ ok: boolean; data: unknown }>(`/api/tracking/sessions/${sessionId}/continuity`);
  useForegroundRefresh(result.refresh, true, 60_000);
  const parsed = sessionContinuityCase.safeParse(result.data?.data);
  const review = result.data?.ok && parsed.success ? parsed.data : null;
  if (!review || review.reviewState === 'DISMISSED' || review.reviewState === 'RESTORED') {
    const reporting = activeGpsReporting(session);
    if (!reporting) return null;
    return <Card>
      <Title message="GPS reporting" />
      {reporting.lastReport
        ? <Copy>{t('Last report')} · {formatDeviceDate(reporting.lastReport, locale)}</Copy>
        : <Copy message="No GPS report is available yet." />}
      <AppLink href={{ pathname: '/support', params: { category: 'LOAD_TRACKING' } }} message="Contact Support" />
    </Card>;
  }

  return <Card>
    <Title message={review.reviewState === 'ON_HOLD' ? 'New work for this vehicle is on hold' : 'Tracking interruption under review'} />
    {!!review.recoveredAt && <Copy>{t('GPS reporting resumed')} · {formatDeviceDate(review.recoveredAt, locale)}</Copy>}
    <Copy>{t('Reporting deadline')} · {formatDeviceDate(review.deadlineAt, locale)}</Copy>
    <Copy>{t('Support case reference')} · {review.id}</Copy>
    <AppLink href={{ pathname: '/support', params: { category: 'LOAD_TRACKING', trackingSession: sessionId, trackingCase: review.id } }}
      message="Contact Support" />
  </Card>;
}
