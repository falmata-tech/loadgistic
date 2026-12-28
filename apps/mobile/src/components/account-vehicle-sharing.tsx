import {useCallback,useRef,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import type {AccountConnection} from '../../../../src/lib/account-directory';
import {loadAcceptedConnections} from '../api/connections';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import {ConfirmationButton} from './confirmation-button';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';
import {ApiError} from '../api/response';

export type AccountVehicleGrant={id:string;name:string;connectionId:string;revision:number;exclusive?:boolean;effective?:boolean};
export function AccountVehicleSharing({vehicleId,targetConnectionId,legacyEmailSharing,externallyShareable,grants,reload,onLock,blocked=false}:{vehicleId:string;targetConnectionId?:string;legacyEmailSharing:boolean;externallyShareable?:boolean;grants:AccountVehicleGrant[];reload:()=>Promise<boolean>;onLock?:(value:boolean)=>void;blocked?:boolean}){
 const account=useAccount(),{t}=useLanguage(),[open,setOpen]=useState(Boolean(targetConnectionId)),[selected,setSelected]=useState(targetConnectionId||''),[exclusive,setExclusive]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [connections,setConnections]=useState<AccountConnection[]|null>(null),[connectionError,setConnectionError]=useState(''),[revision,setRevision]=useState(0);
 const [search,setSearch]=useState(''),[page,setPage]=useState(1),request=account.request;
 const requestRevision=useRef(0);
 const lock=useRef(false),[readback,setReadback]=useState<''|'SAVED'|'UNKNOWN'>('');
 const inactive=busy||blocked||Boolean(readback);
 const exclusiveGrant=grants.find(grant=>grant.exclusive===true);
 const canGrant=externallyShareable!==false;
 const visibleGrants=targetConnectionId?grants.filter(grant=>grant.connectionId===targetConnectionId):grants;
 const restrictedByOther=!!targetConnectionId&&exclusiveGrant&&exclusiveGrant.connectionId!==targetConnectionId;
 const existing=Boolean(targetConnectionId&&visibleGrants.some(grant=>grant.effective!==false));
 const choose=open&&canGrant&&!legacyEmailSharing&&!exclusiveGrant&&!existing;
 useFocusEffect(useCallback(()=>{
  if(!choose)return;
  let current=true;
  const active=()=>current&&requestRevision.current===revision;
  setConnections(null);setConnectionError('');
  void loadAcceptedConnections(request,active).then(result=>{if(active())setConnections(result);}).catch(problem=>{
   if(active())setConnectionError(problem instanceof Error?problem.message:'Could not load connections. Try again.');
  });
  return()=>{current=false;};
 },[choose,request,revision]));
 // A row is only a hint. Approval, eligibility and the selected connection
 // must still be confirmed after the vehicle and sharing list are loaded.
 const connectedBusinesses=connections?.filter(item=>item.status==='ACCEPTED'&&item.account.kind==='BUSINESS'&&item.account.id&&(!targetConnectionId||targetConnectionId===item.id))||[];
 const available=connectedBusinesses.filter(item=>!grants.some(grant=>grant.connectionId===item.id&&grant.effective!==false));
 const filter=search.trim().toLowerCase(),matches=available.filter(item=>`${item.account.name} @${item.account.handle||''}`.toLowerCase().includes(filter));
 const pageCount=Math.max(1,Math.ceil(matches.length/8)),shownPage=Math.min(page,pageCount),recipients=matches.slice((shownPage-1)*8,shownPage*8);
 const selectedRecipient=available.find(item=>item.id===selected);
 async function save(body:Record<string,string|number|boolean>){
  const clearsExistingRestriction=body.exclusive===false&&grants.some(grant=>grant.exclusive===true&&grant.connectionId===body.connectionId&&grant.revision===body.revision);
  if(lock.current||blocked||readback||body.action==='GRANT'&&!canGrant&&!clearsExistingRestriction)return;lock.current=true;onLock?.(true);setBusy(true);setError('');setNotice('');let pending=false;
  try{await account.request('/api/account-vehicle-shares',body);setReadback('SAVED');pending=true;const confirmed=await reload();
   setNotice(t(confirmed?'Sharing updated.':'Your change was saved. Reload to see the latest details.'));
   if(confirmed){pending=false;setReadback('');setOpen(Boolean(targetConnectionId));setSelected(targetConnectionId||'');setConnections(null);setRevision(++requestRevision.current);setExclusive(false);}
  }catch(problem){
   if(pending){setReadback('SAVED');setError(t('Your change was saved. Reload to see the latest details.'));}
   else if(!(problem instanceof ApiError)||[0,401,403,404,408,409,410].includes(problem.status)||problem.status>=500){pending=true;setReadback('UNKNOWN');setError(t('Could not confirm this change. Refresh before retrying.'));}
   else setError(problem.message);
  }
  finally{lock.current=false;onLock?.(pending);setBusy(false);}
 }
 async function refresh(){
  if(lock.current)return;lock.current=true;onLock?.(true);setBusy(true);let pending=true;
  try{if(await reload()){pending=false;setReadback('');setError('');setNotice('');setConnections(null);setConnectionError('');setRevision(++requestRevision.current);}}
  catch(problem){setError(problem instanceof Error?problem.message:t('Could not confirm this change. Refresh before retrying.'));}
  finally{lock.current=false;onLock?.(pending);setBusy(false);}
 }
 return <View style={{gap:9,marginTop:12}}>
    {!targetConnectionId&&(canGrant||grants.length>0||Boolean(readback))&&<Button secondary message={open?'Close connection sharing':exclusiveGrant||!canGrant?'Manage vehicle sharing':'Share with connection'} onPress={()=>{if(!open){setConnections(null);setConnectionError('');}setOpen(!open);}} disabled={inactive}/>}
  {!open&&visibleGrants.map(grant=><Copy key={grant.id}>{grant.name}{grant.exclusive===true?' · '+t(grant.effective===false?'Exclusive share paused':'Exclusive share'):null}</Copy>)}
  {open&&<View style={{gap:9}}>
   {restrictedByOther&&<Copy>{t('Exclusive share')} · {exclusiveGrant.name}</Copy>}
   {!!targetConnectionId&&choose&&connections&&!connectedBusinesses.length&&<Copy message="This partner is no longer available."/>}

   {!canGrant?null:legacyEmailSharing?<Copy message="Save the current capacity first, then return to choose a partner."/>:exclusiveGrant||existing?null:connectionError?<><ErrorText message={connectionError}/><Button secondary message="Retry" onPress={()=>{setConnectionError('');setRevision(++requestRevision.current);}}/></>:!connections?<LoadingSkeleton layout="list"/>:available.length?<>
    {available.length>8&&<Field message="Find businesses" value={search} onChangeText={value=>{setSearch(value);setPage(1);}} autoCapitalize="none" editable={!inactive}/>}
    {!targetConnectionId&&recipients.map(item=><Pressable key={item.id} accessibilityRole="radio" accessibilityState={{selected:selected===item.id,disabled:inactive}} accessibilityLabel={item.account.name} onPress={()=>{setSelected(item.id);setExclusive(false);}} disabled={inactive} style={{minHeight:44,borderRadius:10,borderWidth:1,borderColor:selected===item.id?palette.blue:palette.border,paddingHorizontal:12,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:9}}><Text style={{flex:1,color:palette.ink,fontWeight:selected===item.id?'700':'500'}}>{item.account.name}</Text>{selected===item.id?<Text style={{color:palette.blue,fontWeight:'700'}}>✓</Text>:null}</Pressable>)}
    {!recipients.length&&<Copy message="No businesses match this search."/>}
    {pageCount>1&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><Button secondary compact message="Previous" disabled={inactive||shownPage===1} onPress={()=>setPage(shownPage-1)}/><Text>{shownPage} / {pageCount}</Text><Button secondary compact message="Next" disabled={inactive||shownPage===pageCount} onPress={()=>setPage(shownPage+1)}/></View>}
    {selectedRecipient&&!recipients.some(item=>item.id===selected)&&<Copy>{t('Selected')} · {selectedRecipient.account.name}</Copy>}
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:exclusive,disabled:!selectedRecipient||inactive}} disabled={!selectedRecipient||inactive} onPress={()=>setExclusive(!exclusive)} style={{minHeight:44,flexDirection:'row',gap:9,alignItems:'flex-start',padding:10,borderRadius:10,borderWidth:1,borderColor:exclusive?palette.blue:palette.border}}>
      <Text aria-hidden style={{color:palette.blue,fontWeight:'800'}}>{exclusive?'☑':'☐'}</Text>
      <View style={{flex:1,gap:4}}><Text style={{color:palette.ink,fontWeight:'700'}}>{t('Share only with this workspace')}</Text><Copy message="They’ll see an exclusive badge. Turn this off before sharing with another workspace."/></View>
    </Pressable>
    <Button message="Share vehicle" disabled={!selectedRecipient||inactive} busy={busy} onPress={()=>{if(selectedRecipient)void save({action:'GRANT',connectionId:selectedRecipient.id,vehicleId,exclusive});}}/>
   </>:targetConnectionId?null:<Copy message={connectedBusinesses.length?'All current connections already have this vehicle.':'Connect with a business in Manage partners before sharing this vehicle.'}/>}
   {visibleGrants.map(grant=><View key={grant.id} style={{gap:6}}>
    {targetConnectionId?null:<Text style={{color:palette.ink,fontWeight:'700'}}>{grant.name}</Text>}
    {grant.exclusive===true?<Copy message={grant.effective===false?'Exclusive share paused':'Exclusive share'}/>:null}
    <View style={{flexDirection:'row',justifyContent:'space-between',gap:12,alignItems:'center'}}>
    {grant.exclusive===true||canGrant&&grant.effective!==false?<ConfirmationButton inline
      message={grant.exclusive===true?'Allow other shares':'Make exclusive'} disabled={inactive}
      title={grant.exclusive===true?'Allow sharing with other workspaces?':'Limit sharing to this workspace?'}
      detail={!canGrant?'Sharing is paused until this vehicle is live and its required documents are verified.':grant.exclusive===true?(grant.effective===false?'You can choose who else to share the vehicle with.':'This workspace keeps access. You can choose who else to share the vehicle with.'):'They’ll see an exclusive badge. Turn this off before sharing with another workspace.'}
      cancel="Cancel" confirm={grant.exclusive===true?'Allow other shares':'Make exclusive'}
      onConfirm={()=>{void save({action:'GRANT',connectionId:grant.connectionId,vehicleId,revision:grant.revision,exclusive:grant.exclusive!==true});}}/>:null}
    <ConfirmationButton inline message="Remove" disabled={inactive} title="Remove capacity access?" detail="This account will no longer see this vehicle on its private map." cancel="Keep access" confirm="Remove access" onConfirm={()=>{void save({action:'REVOKE',grantId:grant.id,revision:grant.revision});}}/>
    </View></View>)}
   <ErrorText message={error}/>{!!notice&&<Copy>{notice}</Copy>}{!!readback&&<Button secondary message="Refresh" busy={busy} onPress={()=>void refresh()}/>}
  </View>}
 </View>;
}
