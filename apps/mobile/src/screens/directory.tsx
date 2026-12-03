import {useState} from 'react';
import {Redirect,useLocalSearchParams} from 'expo-router';
import {useAccount} from '../session/provider';
import {AccountDirectoryNative} from '../components/account-directory';
import {ActionLink} from '../components/action-link';
import {WorkspaceTabs,WorkspaceTaskPane} from '../components/workspace-task';
import {Page,Title,LoadingSpinner,Copy} from '../components/ui';
export default function Directory(){
 const {q}=useLocalSearchParams<{q?:string}>();
 const account=useAccount(),[view,setView]=useState('FIND');
 if(account.busy)return <Page><LoadingSpinner/></Page>;
 if(!account.session)return <Redirect href="/account"/>;
 if(account.session.user.role!=='CUSTOMER')return <Redirect href="/network"/>;
 const canFind=Boolean(account.session.user.selectedBusinessWorkspace?.permissions.capacity);
 return <Page><Title message="Network"/>{account.session.user.selectedBusinessWorkspace?.permissions.capacity&&<ActionLink href="/?view=private" message="Private Network" icon="map"/>}
  {!canFind&&account.session.user.selectedBusinessWorkspace?.kind==='BROKER'?<><Copy message="Submit your freight broker licence to activate your network."/><ActionLink href="/business-account" message="Open documents" icon="documents"/></>:null}
  <WorkspaceTabs value={canFind?view:'CONNECTIONS'} items={[...(canFind?[{id:'FIND',message:'Find transporters'}]:[]),{id:'CONNECTIONS',message:'Connections'}]} onChange={setView}/>
  <WorkspaceTaskPane active={canFind&&view==='FIND'}><AccountDirectoryNative key={q} initialQuery={typeof q==='string'?q.slice(0,120):''} view="FIND"/></WorkspaceTaskPane>
  <WorkspaceTaskPane active={!canFind||view==='CONNECTIONS'}><AccountDirectoryNative view="CONNECTIONS"/></WorkspaceTaskPane>
 </Page>;
}
