import {useState} from 'react';
import {Modal,Pressable,ScrollView,Share,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {AccountDirectoryNative} from './account-directory';
import {WorkspaceTabs} from './workspace-task';
import {Button,Copy,Title,palette} from './ui';
import type {PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';

export function BusinessPartners({workspace,initialView,initialQuery=''}:{workspace:PartnerWorkspace;initialView?:'find'|'connections';initialQuery?:string}){
 const {t}=useLanguage(),[open,setOpen]=useState(Boolean(initialView));
 const [view,setView]=useState(initialView==='find'&&workspace.permissions.capacity?'FIND':'CONNECTIONS');
 const close=()=>{setOpen(false);if(initialView)router.setParams({partners:undefined,partnerQuery:undefined});};
 return <><Pressable style={styles.trigger} accessibilityRole="button" accessibilityLabel={t('Manage partners')} onPress={()=>setOpen(true)}><AppIcon name="users" color={palette.blue} size={17}/><Text style={styles.triggerLabel}>{t('Manage partners')}</Text></Pressable>
  {open&&<Modal visible transparent animationType="slide" onRequestClose={close}><SafeAreaView style={styles.shade}><View style={styles.sheet} accessibilityViewIsModal>
   <View style={styles.header}><View style={styles.identity}><Text style={styles.workspace}>{workspace.name}</Text><Title message="Manage partners"/></View>
    <Pressable style={styles.close} accessibilityRole="button" accessibilityLabel={t('Close')} onPress={close}><AppIcon name="close" size={22}/></Pressable></View>
   <WorkspaceTabs value={view} balanced items={[{id:'CONNECTIONS',message:'Connections'},...(workspace.permissions.capacity?[{id:'FIND',message:'Find transporters'}]:[])]} onChange={setView}/>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
    <AccountDirectoryNative key={view} initialQuery={initialQuery} view={view==='FIND'?'FIND':'CONNECTIONS'} workspace={workspace}/>
    {workspace.permissions.team&&workspace.permissions.capacity&&<View style={styles.invite}><Button secondary message="Share transporter signup link" onPress={()=>void Share.share({message:'https://loadgistic.com/signup?audience=PROVIDER'}).catch(()=>{})}/><Copy message="After signup, find the transporter here and send a connection request."/></View>}
   </ScrollView>
  </View></SafeAreaView></Modal>}</>;
}
const styles=StyleSheet.create({invite:{borderTopWidth:1,borderColor:palette.border,paddingTop:12,gap:4},trigger:{minHeight:44,paddingHorizontal:12,borderWidth:1,borderColor:palette.border,borderRadius:8,backgroundColor:'white',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},triggerLabel:{color:palette.blue,fontWeight:'700'},shade:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.32)'},sheet:{maxHeight:'90%',flexShrink:1,backgroundColor:'white',borderTopLeftRadius:16,borderTopRightRadius:16,borderWidth:1,borderColor:palette.border,paddingHorizontal:14},header:{flexDirection:'row',gap:12,alignItems:'center',paddingTop:16},identity:{flex:1,minWidth:0},workspace:{fontWeight:'600',color:palette.muted},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},body:{paddingTop:13,paddingBottom:18,gap:16}});
