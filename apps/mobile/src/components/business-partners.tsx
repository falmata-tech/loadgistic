import {useCallback,useState} from 'react';
import {BackHandler,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {AccountDirectoryNative} from './account-directory';
import {ActionLink} from './action-link';
import {WorkspaceTabs,WorkspaceTaskHeader} from './workspace-task';
import {AppIcon} from './app-icon';
import {Page,palette} from './ui';
import {PartnerInviteActions} from './partner-invite-actions';
import {useLanguage} from '../localization/provider';
import type {PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';

export function BusinessPartners({workspace,initialView,initialQuery=''}:{workspace:PartnerWorkspace;initialView?:'find'|'connections';initialQuery?:string}){
 const {t}=useLanguage(),[view,setView]=useState(initialView==='find'&&workspace.permissions.capacity&&initialQuery?'FIND':'CONNECTIONS');
 const canInvite=workspace.example===false&&workspace.permissions.capacity&&workspace.permissions.team;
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
 return <Page compact>
  <View style={styles.header}>
   <View style={styles.mark}><AppIcon name="network" size={23} color={palette.ink}/></View>
   <View style={styles.identity}><Text accessibilityRole="header" style={styles.title}>{t('Manage partners')}</Text><Text style={styles.subtitle}>{workspace.name}</Text></View>
  </View>
  {!workspace.permissions.capacity&&workspace.permissions.owner&&<ActionLink href={'/business-account?'+new URLSearchParams({workspace:workspace.id,view:'documents'})} message="Required business documents" icon="documents" push/>}
  {canInvite&&<WorkspaceTabs value={view} balanced compact items={[{id:'CONNECTIONS',message:'Connections'},{id:'INVITATIONS',message:'Invitations'}]} onChange={setView}/>}
  {view==='INVITATIONS'&&canInvite?<PartnerInviteActions workspace={workspace}/>:<>
   {workspace.permissions.capacity&&<View style={styles.row}>
    {!canInvite&&<Text style={styles.section}>{t('Connections')}</Text>}
    <ActionLink inline href="/?view=directory" message="Discover Transporters" icon="map" push/>
   </View>}
   <AccountDirectoryNative view="CONNECTIONS" workspace={workspace} fromPartnersSheet/>
  </>}
 </Page>;
}

const styles=StyleSheet.create({
 header:{paddingHorizontal:5,paddingTop:5,flexDirection:'row',alignItems:'center',gap:10},
 mark:{width:42,height:42,borderRadius:9,borderWidth:1,borderColor:palette.border,backgroundColor:palette.blueSoft,alignItems:'center',justifyContent:'center'},
 identity:{flex:1,minWidth:0,gap:1},
 title:{color:palette.ink,fontSize:20,lineHeight:25,fontWeight:'800'},
 subtitle:{color:palette.muted,fontSize:13,lineHeight:17},
 section:{flexShrink:1,fontWeight:'700',fontSize:15,lineHeight:18,color:palette.ink},
 row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12,paddingHorizontal:5,borderBottomWidth:1,borderColor:palette.border},
});
