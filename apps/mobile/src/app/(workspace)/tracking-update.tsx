import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { TrackingSessionManager } from '../../components/tracking-session-manager';
import { LoadingSkeleton,Page } from '../../components/ui';
import { customerAppLinkHref } from '../../navigation/customer-app-link';
import { useAccount } from '../../session/provider';
import { trackingSessionId } from '../../../../../src/lib/tracking-sessions/contracts';

export default function TrackingUpdate() {
  const account = useAccount();
  const { sessionId } = useLocalSearchParams<{sessionId?: string}>();
  const id = trackingSessionId.safeParse(sessionId);
  if (account.busy) return <Page><LoadingSkeleton accessibilityLabel="Restoring your account"/></Page>;
  if (!id.success) return <Redirect href="/link-unavailable"/>;
  if (!account.session) {
    return <Redirect href={customerAppLinkHref('/account','/tracking-update?'+new URLSearchParams({sessionId:id.data}))}/>;
  }
  const role=account.session.user.role;
  const goBack=()=>{
    if(router.canGoBack())router.back();
    else router.replace(role==='DRIVER'||role==='TRANSPORTER'?'/shipments':'/business-tracking');
  };
  return <View style={{flex:1}}><TrackingSessionManager sessionId={id.data} onBack={goBack}/></View>;
}
