import {useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {phoneConsentChange,readPhoneConsent} from '../api/phone-consent';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {Switch} from './branded-switch';
import {Button,ErrorText,palette} from './ui';

type Props={
 vehicleId:string;phoneSelected:boolean;disabled:boolean;onBusy:(value:boolean)=>void;
};

// This permission never turns on location sharing. A driver may withdraw
// consent even if the phone has stopped reporting or is no longer selected.
export function PhoneCheckPermission({vehicleId,phoneSelected,disabled,onBusy}:Props){
 const {t}=useLanguage(),{request}=useAccount();
 const path='/api/tracking/phone-consent?vehicleId='+encodeURIComponent(vehicleId);
 const query=useAccountQuery<unknown>(path);
 const [failed,setFailed]=useState(false),[revoked,setRevoked]=useState(false),lock=useRef(false);
 useForegroundRefresh(query.refresh,!disabled,null);
 const saved=readPhoneConsent(query.data);
 async function change(enable:boolean){
  const body=phoneConsentChange(saved,enable);
  if(!body||disabled||lock.current||failed||query.error||query.refreshing||enable&&!phoneSelected)return;
  lock.current=true;onBusy(true);
  try{
   const next=readPhoneConsent(await request(path,body));
   if(next?.enabled!==enable)throw Error();
   query.replaceConfirmed(next);setRevoked(!enable);
  }catch{
   // A lost response can mean the change already committed. Refresh before retrying.
   setFailed(true);
  }finally{lock.current=false;onBusy(false);}
 }
 if(query.loading)return null;
 if(failed||query.error||!saved)return <View style={{gap:4}}>
  <ErrorText message="Work-hour checks unavailable"/>
  <Button compact secondary message="Refresh" disabled={disabled||query.refreshing}
   onPress={()=>{setFailed(false);void query.reload();}}/>
 </View>;
 if(!saved.enabled&&(!saved.available||!phoneSelected))return revoked?
  <Text accessibilityLiveRegion="polite" style={{fontSize:14,color:palette.ink}}>{t('Work-hour checks stopped')}</Text>:null;
 return <View style={{gap:4,borderTopWidth:1,borderTopColor:palette.borderSoft,paddingTop:6}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <Text style={{flex:1,color:palette.ink,fontWeight:'700',fontSize:15}}>{t('Allow work-hour checks')}</Text>
   <Switch accessibilityLabel="Allow work-hour checks" disabled={disabled||query.refreshing}
    value={saved.enabled} onValueChange={value=>void change(value)}/>
  </View>
  <Text style={{color:palette.muted,fontSize:14,lineHeight:19}}>
   {t('Partners can check for missed reports during agreed hours. This shares no extra locations.')}
  </Text>
 </View>;
}
