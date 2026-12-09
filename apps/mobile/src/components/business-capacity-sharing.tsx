import {useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import {Button,ErrorText,palette} from './ui';
import {AppIcon} from './app-icon';
import {ConfirmationButton} from './confirmation-button';
import {ApiError} from '../api/response';

export type BusinessCapacityGrant={id:string;name:string;handle:string;revision:number;city:string|null};

export function BusinessCapacitySharing({grants,reload,onLock,blocked=false}:{grants:BusinessCapacityGrant[];reload:()=>Promise<boolean>;onLock?:(value:boolean)=>void;blocked?:boolean}){
 const {t}=useLanguage(),account=useAccount();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[readback,setReadback]=useState<''|'SAVED'|'UNKNOWN'>(''),lock=useRef(false);

 async function refresh(){
  if(lock.current)return;lock.current=true;onLock?.(true);setBusy(true);let pending=true;
  try{if(await reload()){pending=false;setReadback('');setError('');}}
  catch(problem){setError(problem instanceof Error?problem.message:'Could not confirm this change. Refresh before retrying.');}
  finally{lock.current=false;onLock?.(pending);setBusy(false);}
 }

 async function remove(grant:BusinessCapacityGrant){
  if(lock.current||blocked||readback)return;lock.current=true;onLock?.(true);
  setBusy(true);setError('');let pending=false;
  try{
   await account.request('/api/business-capacity-shares',{action:'REVOKE',grantId:grant.id,revision:grant.revision});
   pending=true;setReadback('SAVED');
   if(await reload()){pending=false;setReadback('');}
   else setError('Your change was saved. Reload to see the latest details.');
  }catch(problem){
   if(pending){setReadback('SAVED');setError('Your change was saved. Reload to see the latest details.');}
   else if(!(problem instanceof ApiError)||[0,401,403,404,408,409,410].includes(problem.status)||problem.status>=500){pending=true;setReadback('UNKNOWN');setError('Could not confirm this change. Refresh before retrying.');}
   else setError(problem.message);
  }
  finally{lock.current=false;onLock?.(pending);setBusy(false);}
 }

 if(!grants.length)return null;
 return <View style={styles.section}>
  <Text style={styles.heading}>{t('Shipper / broker access')}</Text>
  {grants.map(grant=><View key={grant.id} style={styles.business}>
   <AppIcon name="profile" color={palette.blue}/>
   <View style={styles.identity}>
    <Text style={styles.name}>{grant.name}</Text>
    <Text style={styles.meta}>@{grant.handle}{grant.city?` · ${grant.city}`:''}</Text>
   </View>
   <ConfirmationButton message="Remove" busy={busy} disabled={blocked||!!readback}
    title="Remove capacity access?" detail="Their permitted team members will no longer see this vehicle."
    cancel="Keep access" confirm="Remove access" onConfirm={()=>void remove(grant)}/>
  </View>)}
  <ErrorText message={error}/>
  {readback?<Button secondary message={readback==='SAVED'?'Reload saved change':'Refresh'} busy={busy} onPress={()=>void refresh()}/>:null}
 </View>;
}

const styles=StyleSheet.create({
 section:{gap:12,borderTopWidth:1,borderColor:palette.borderSoft,paddingTop:14,marginTop:8},
 heading:{fontSize:18,fontWeight:'700',color:palette.ink},
 business:{flexDirection:'row',gap:10,alignItems:'flex-start'},
 identity:{flex:1,gap:3},
 name:{fontSize:16,fontWeight:'700',color:palette.ink},
 meta:{fontSize:13,lineHeight:19,color:palette.muted},
});
