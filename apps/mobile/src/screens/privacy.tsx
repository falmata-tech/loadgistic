import {useCallback,useRef,useState} from 'react';
import {Modal,ScrollView,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {privacyContact,privacySections} from '../../../../src/lib/privacy-copy.js';
import {Page,Title,Copy,Card,Button,palette} from '../components/ui';
import {WorkspaceTaskHeader} from '../components/workspace-task';
import {ExternalButton} from '../components/public-details';
import {LocationDisclosure} from '../components/location-disclosure';
import {BlockedProviders} from '../components/blocked-providers';
import {useLanguage} from '../localization/provider';
import {AppLink} from '../components/app-link';
export default function Privacy(){
 const {t}=useLanguage(),[location,setLocation]=useState(false),[blocked,setBlocked]=useState(false),[busy,setBusy]=useState(false),lock=useRef(false);
 const changed=useCallback((value:boolean)=>{lock.current=value;setBusy(value);},[]),close=()=>{if(!lock.current)setBlocked(false);};
 return <Page><Title message="Privacy"/><View style={{gap:8}}><Button secondary message="Blocked transporters" onPress={()=>setBlocked(true)}/><Button secondary message="How location sharing works" onPress={()=>setLocation(true)}/><AppLink href="/delete-account" message="Delete account and data" style={{color:palette.blue,paddingVertical:12,minHeight:44}}/></View>
  <Copy message="Updated October 15, 2026"/>{privacySections.map(([title,body])=><Card key={title}><Title>{t(title)}</Title><Copy>{t(body)}</Copy></Card>)}<Title message="Privacy contact"/><ExternalButton label={privacyContact} url={`mailto:${privacyContact}`}/>
  <LocationDisclosure visible={location} informational decide={()=>setLocation(false)}/>
  {blocked&&<Modal visible animationType="slide" onRequestClose={close}><SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:palette.canvas}}><View style={{paddingHorizontal:16,paddingBottom:12}}><WorkspaceTaskHeader title={t('Blocked transporters')} backMessage="Privacy" disabled={busy} onBack={close}/></View><ScrollView contentContainerStyle={{padding:16,gap:14}}><BlockedProviders embedded onBusyChange={changed}/></ScrollView></SafeAreaView></Modal>}
 </Page>;
}
