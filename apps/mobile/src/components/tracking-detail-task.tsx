import {useRef,type PropsWithChildren} from 'react';
import {ScrollView,StyleSheet,View} from 'react-native';
import {useLanguage} from '../localization/provider';
import {WorkspaceTaskHeader,WorkspaceTaskPane} from './workspace-task';
import {palette} from './ui';

// Related tasks keep their drafts mounted. Closing a task returns to this
// record's overview without recreating its form or an uncertain-write checkpoint.
export function TrackingDetailTask({active,title,reference,onBack,backMessage='Overview',disabled=false,children}:PropsWithChildren<{
 active:boolean;title:string;reference:string;onBack:()=>void;backMessage?:string;disabled?:boolean;
}>){
 const {t}=useLanguage(),scroll=useRef<ScrollView>(null);
 return <WorkspaceTaskPane active={active} fill><View style={styles.screen}>
  <View style={styles.heading}><WorkspaceTaskHeader title={t(title)} subtitle={reference} backMessage={backMessage} hardwareBack={active} disabled={disabled} onBack={onBack}/></View>
  <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>{children}</ScrollView>
 </View></WorkspaceTaskPane>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:palette.canvas},heading:{paddingHorizontal:16,paddingBottom:12,borderBottomWidth:1,borderColor:palette.borderSoft},content:{padding:16,paddingBottom:32,gap:14}});
