import {useCallback,useState} from 'react';
import {BackHandler} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {AccountDirectoryNative} from './account-directory';
import {ActionLink} from './action-link';
import {WorkspaceTabs,WorkspaceTaskHeader} from './workspace-task';
import {Copy,Page,Title} from './ui';
import {PartnerInviteActions} from './partner-invite-actions';
import {useLanguage} from '../localization/provider';
import type {PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';

export function BusinessPartners({workspace,initialView,initialQuery=''}:{workspace:PartnerWorkspace;initialView?:'find'|'connections';initialQuery?:string}){
 const {t}=useLanguage(),[view,setView]=useState(initialView==='find'&&workspace.permissions.capacity&&initialQuery?'FIND':'CONNECTIONS');
 const canInvite=workspace.permissions.capacity&&workspace.permissions.team;
 const finishConnection=useCallback(()=>setView('CONNECTIONS'),[]);
 useFocusEffect(useCallback(()=>{
  if(view!=='FIND')return;
  const listener=BackHandler.addEventListener('hardwareBackPress',()=>{finishConnection();return true;});
  return ()=>listener.remove();
 },[view,finishConnection]));
 if(view==='FIND')return <Page key="find-partner">
  <WorkspaceTaskHeader title={t('Add to Network')} subtitle={workspace.name} backMessage="Manage partners" onBack={finishConnection}/>
  <AccountDirectoryNative initialQuery={initialQuery} view="FIND" workspace={workspace} fromPartnersSheet/>
 </Page>;
 return <Page><Title message="Manage partners"/><Copy>{workspace.name}</Copy>
  {!workspace.permissions.capacity&&workspace.permissions.owner&&<ActionLink href={'/business-account?'+new URLSearchParams({workspace:workspace.id,view:'documents'})} message="Required business documents" icon="documents" push/>}
  {canInvite&&<WorkspaceTabs value={view} balanced items={[{id:'CONNECTIONS',message:'Connections'},{id:'INVITATIONS',message:'Invitations'}]} onChange={setView}/>}
  {view==='INVITATIONS'&&canInvite?<PartnerInviteActions workspace={workspace}/>:<>
   {workspace.permissions.capacity&&<ActionLink href="/?view=directory" message="Discover Transporters" icon="map" push/>}
   <AccountDirectoryNative view="CONNECTIONS" workspace={workspace} fromPartnersSheet/>
  </>}
 </Page>;
}
