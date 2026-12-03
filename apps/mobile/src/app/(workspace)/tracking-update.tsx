import { Redirect, useLocalSearchParams } from 'expo-router';
import { TrackingSessionManager } from '../../components/tracking-session-manager';
import { Page } from '../../components/ui';
import { useAccount } from '../../session/provider';
import { trackingSessionId } from '../../../../../src/lib/tracking-sessions/contracts';

export default function TrackingUpdate() {
  const account = useAccount();
  const { sessionId } = useLocalSearchParams<{sessionId?: string}>();
  const id = trackingSessionId.safeParse(sessionId);
  if (!account.session) return <Redirect href="/account"/>;
  if (!id.success) return <Redirect href="/workspaces"/>;
  return <Page><TrackingSessionManager sessionId={id.data}/></Page>;
}
