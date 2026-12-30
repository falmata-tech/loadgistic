import {Stack} from 'expo-router';
import {NavigationShell} from '../../components/navigation-shell';
import {WorkspaceRecovery} from '../../components/workspace-recovery';
import {useAccount} from '../../session/provider';
export const unstable_settings={initialRouteName:'account'};
export default function AreaLayout(){
 const account=useAccount(),user=account.session?.user,workspace=user?.selectedBusinessWorkspace;
 // Keep the route and its parameters in the navigator until the saved login
 // can be checked. Mounting the screen early would redirect to the role home.
 // After recovery each screen still checks the current user and permissions.
 const recovering=!account.session&&account.restoreRetryable&&!account.cleanupRequired;
 return <NavigationShell>
  <Stack key={`${user?.id||'signed-out'}:${workspace?.id||'provider'}:${workspace?.membershipRevision||0}`}
   screenOptions={{headerShown:false,contentStyle:{backgroundColor:'#fff'}}}
   screenLayout={({route,children})=>recovering&&route.name!=='account'
    ?<WorkspaceRecovery retry={account.reload}/>
    :children}
  />
 </NavigationShell>;
}
