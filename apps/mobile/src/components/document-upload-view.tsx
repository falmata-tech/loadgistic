import type {PropsWithChildren} from 'react';
import {Modal,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLanguage} from '../localization/provider';
import {Button,Copy,Page,Title,palette} from './ui';

export function DocumentUploadView({title,subject,cancel,busy=false,onClose,children}:PropsWithChildren<{
 title:'Renew document'|'Submit document'|'Submit business licence';subject?:string;cancel:'Cancel'|'Cancel submission';busy?:boolean;onClose:()=>void;
}>){
 const {t}=useLanguage();
 return <Modal visible animationType="none" onRequestClose={onClose}>
  <SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:palette.surface}}>
   <Page>
    <View style={{alignSelf:'flex-start'}}>
     <Button secondary label={t(cancel)} disabled={busy} onPress={onClose}/>
    </View>
    <Title>{t(title)}</Title>
    {!!subject&&<Copy>{subject}</Copy>}
    {children}
   </Page>
  </SafeAreaView>
 </Modal>;
}
