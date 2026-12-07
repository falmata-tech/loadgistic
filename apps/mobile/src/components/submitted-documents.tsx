import {useState,type PropsWithChildren} from 'react';
import {Modal,ScrollView,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLanguage} from '../localization/provider';
import {Button,palette} from './ui';
import {WorkspaceTaskHeader} from './workspace-task';

// History is a separate read-only task; the sibling upload keeps its draft.
export function SubmittedDocuments({subject,children}:PropsWithChildren<{subject:string}>){
 const {t}=useLanguage(),[open,setOpen]=useState(false);
 return <><Button compact secondary message="Submitted documents" onPress={()=>setOpen(true)}/>{open&&<Modal visible animationType="slide" onRequestClose={()=>setOpen(false)}><SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:palette.canvas}}>
  <View style={{paddingHorizontal:16,paddingBottom:12,borderBottomWidth:1,borderColor:palette.borderSoft}}><WorkspaceTaskHeader title={t('Submitted documents')} subtitle={subject} backMessage="Documents" onBack={()=>setOpen(false)}/></View>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingBottom:32,gap:14}}>{children}</ScrollView>
 </SafeAreaView></Modal>}</>;
}
