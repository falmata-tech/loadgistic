import {useCallback,useEffect,useRef,useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import {Button,ErrorText,LoadingSpinner,palette} from './ui';
import {ExternalButton} from './public-details';
import {contentConsentForActor} from '../../../../src/lib/privacy/content-policy-intent.js';

const policyVersion='2026-10-09';
type PolicyState={actorId:string;status:'LOADING'|'FAILED'|'REQUIRED'|'ACCEPTED';error:string};
type Flight={actorId:string;version:number;kind:'LOAD'|'SAVE'};
function validPolicy(value:unknown,actorId:string):value is {actorId:string;version:string;accepted:boolean}{
 return Boolean(value&&typeof value==='object'&&'actorId' in value&&value.actorId===actorId&&'version' in value&&value.version===policyVersion&&'accepted' in value&&typeof value.accepted==='boolean');
}
export function ContentPolicyConsent(){
 const account=useAccount(),{t}=useLanguage(),actor=account.session?.user.id;
 const [policy,setPolicy]=useState<PolicyState|null>(null),[intent,setIntent]=useState<{actorId?:string;checked:boolean}|null>(null),[pending,setPending]=useState<Flight|null>(null);
 const epoch=useRef(0),flight=useRef<Flight|null>(null),currentActor=useRef(actor);
 const currentPolicy=policy&&policy.actorId===actor?policy:null;
 const status=currentPolicy?.status||'LOADING',error=currentPolicy?.error||'',checked=contentConsentForActor(intent,actor),saving=Boolean(actor&&pending?.actorId===actor&&pending.kind==='SAVE');
 const current=useCallback((operation:Flight)=>currentActor.current===operation.actorId&&epoch.current===operation.version,[]);
 const request=account.request;
 const load=useCallback(async()=>{
  if(!actor||flight.current?.actorId===actor)return;
  const operation:Flight={actorId:actor,version:++epoch.current,kind:'LOAD'};flight.current=operation;setPending(operation);setPolicy({actorId:actor,status:'LOADING',error:''});
  try{
   const data=await request('/api/mobile/account/policy');
   if(!validPolicy(data,actor))throw Error('INVALID_POLICY_RESPONSE');
   if(current(operation)){setIntent(null);setPolicy({actorId:actor,status:data.accepted?'ACCEPTED':'REQUIRED',error:''});}
  }catch{if(current(operation))setPolicy({actorId:actor,status:'FAILED',error:'The terms could not be loaded. Try again.'});}
  finally{if(current(operation)){flight.current=null;setPending(null);}}
 },[actor,request,current]);
 useEffect(()=>{
  currentActor.current=actor;const operationEpoch=epoch,operationFlight=flight;let active=true;
  void Promise.resolve().then(()=>{if(active)void load();});
  return()=>{active=false;operationEpoch.current++;operationFlight.current=null;};
 },[actor,load]);
 async function accept(){
  if(!actor||status!=='REQUIRED'||!checked||flight.current?.actorId===actor)return;
  const operation:Flight={actorId:actor,version:++epoch.current,kind:'SAVE'};flight.current=operation;setPending(operation);setPolicy({actorId:actor,status:'REQUIRED',error:''});
  try{
   const data=await account.request('/api/mobile/account/policy',{version:policyVersion,accepted:true,actorId:actor});
   if(!validPolicy(data,actor)||!data.accepted)throw Error('INVALID_POLICY_RESPONSE');
   if(current(operation))setPolicy({actorId:actor,status:'ACCEPTED',error:''});
  }catch{if(current(operation))setPolicy({actorId:actor,status:'REQUIRED',error:'The terms could not be accepted. Try again.'});}
  finally{if(current(operation)){flight.current=null;setPending(null);}}
 }
 // Keep workspace actions blocked during an account check without showing
 // a consent form to someone who has already accepted the current version.
 const [slowRead,setSlowRead]=useState<Flight|null>(null);
 useEffect(()=>{
  if(!pending||pending.kind!=='LOAD'||pending.actorId!==actor)return;
  const timer=setTimeout(()=>setSlowRead(pending),4000);
  return()=>clearTimeout(timer);
 },[actor,pending]);
 const signOut=<Button secondary compact message="Sign out" disabled={saving} onPress={()=>{
  const id=actor,version=epoch.current;
  void account.signOut().catch(()=>{
   if(id&&currentActor.current===id&&version===epoch.current)
    setPolicy({actorId:id,status:status==='REQUIRED'?'REQUIRED':'FAILED',error:'Could not confirm sign out. Please try again.'});
  });
 }}/>;
 return <Modal visible={Boolean(actor&&status!=='ACCEPTED')} transparent animationType="none" onRequestClose={()=>undefined}>
  {status==='LOADING'?(
   <View accessibilityViewIsModal style={styles.checking}>
    <View style={styles.progress}><LoadingSpinner accessibilityLabel="Loading…"/></View>
    {pending?.actorId===actor&&slowRead===pending?signOut:null}
   </View>
  ):status!=='ACCEPTED'?(
   <View style={styles.backdrop}>
    <ScrollView accessibilityViewIsModal style={styles.panel} contentContainerStyle={styles.content}>
     <Text accessibilityRole="header" style={styles.title}>{t('Before you share')}</Text>
     <Text style={styles.copy}>{t("Share accurate information you have permission to use. Do not post fraud, threats, harassment, hate, sexual content or anyone's private information without permission.")}</Text>
     <Text style={styles.copy}>{t('People can report content or block a transporter. Our team reviews reports and can remove content or restrict accounts.')}</Text>
     <View style={styles.links}><View style={styles.link}><ExternalButton label={t('Terms')} url="https://loadgistic.com/terms" failureMessage="Could not open Terms. Please try again."/></View><View style={styles.link}><ExternalButton label={t('Privacy')} url="https://loadgistic.com/legal/privacy"/></View></View>
     <ErrorText message={error}/>
     {status==='FAILED'&&<Button secondary compact message="Try again" onPress={()=>void load()}/>}
     <Pressable accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{checked,disabled:status!=='REQUIRED'||saving}} disabled={status!=='REQUIRED'||saving} onPress={()=>{if(status==='REQUIRED'&&!saving)setIntent({actorId:actor,checked:!checked});}} style={styles.consent}>
      <Text style={styles.check}>{checked?'☑':'☐'}</Text><Text style={styles.consentText}>{t('I agree to the Terms and content rules.')}</Text>
     </Pressable>
     <Button compact message="Accept and continue" disabled={status!=='REQUIRED'||!checked} busy={saving} onPress={()=>void accept()}/>
     {signOut}
     <ExternalButton label={t('Delete account and data')} url="https://loadgistic.com/legal/delete-account"/>
    </ScrollView>
   </View>
  ):null}
 </Modal>;
}
const styles=StyleSheet.create({
 checking:{flex:1,justifyContent:'center',alignItems:'center',gap:12,backgroundColor:'rgba(23,44,70,.08)'},
 progress:{backgroundColor:palette.surface,borderRadius:24,padding:12},
 backdrop:{flex:1,backgroundColor:'rgba(23,44,70,.3)',padding:16,justifyContent:'center'},
 panel:{maxWidth:480,width:'100%',maxHeight:'94%',flexGrow:0,alignSelf:'center',backgroundColor:palette.surface,borderRadius:14},
 content:{padding:16,gap:12},title:{fontSize:22,lineHeight:28,fontWeight:'800',color:palette.ink},copy:{fontSize:14,lineHeight:21,color:palette.muted},
 links:{flexDirection:'row',gap:10},link:{flex:1,minWidth:0},consent:{minHeight:48,flexDirection:'row',gap:10,alignItems:'center'},check:{fontSize:22,color:palette.blue},consentText:{color:palette.ink,flex:1,fontSize:14,lineHeight:21},
});
