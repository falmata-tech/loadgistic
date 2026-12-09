import { Redirect, useLocalSearchParams } from 'expo-router';
import { TrackingSessionManager } from '../../components/tracking-session-manager';
import { LoadingSpinner,Page } from '../../components/ui';
import { useAccount } from '../../session/provider';
import { trackingSessionId } from '../../../../../src/lib/tracking-sessions/contracts';

export default function TrackingUpdate() {
  const account = useAccount();
  const { sessionId } = useLocalSearchParams<{sessionId?: string}>();
  const id = trackingSessionId.safeParse(sessionId);
  if (account.busy) return <Page><LoadingSpinner accessibilityLabel="Restoring your account"/></Page>;
  if (!id.success) return <Redirect href="/link-unavailable"/>;
  if (!account.session) return <Redirect href="/account"/>;
  return <Page><TrackingSessionManager sessionId={id.data}/></Page>;
}
