import {useRef,useState} from 'react';
import {normalizeUsername} from '../../../../src/lib/account-username.js';
import {ApiError} from '../api/response';
import {useAccount} from '../session/provider';
import {Button,Copy,ErrorText,Field,Page,Title} from './ui';

export function ChooseUsername({actorId}:{actorId:string}){
 const account=useAccount(),lock=useRef(false);
 const [draft,setDraft]=useState(''),[confirmed,setConfirmed]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 let username='';
 try{username=normalizeUsername(draft);}catch{/* Incomplete input remains editable. */}
 async function submit(){
  if(lock.current||(!username&&!confirmed))return;
  lock.current=true;setBusy(true);setError('');
  try{
   const expected=confirmed||username;
   if(!confirmed){
    let response:unknown;
    try{response=await account.request('/api/mobile/account/username',{username:expected});}
    catch(reason){
     if(reason instanceof ApiError&&reason.code==='USERNAME_ALREADY_CHOSEN'){
      const latest=await account.reload();
      if(latest?.user.id===actorId&&latest.user.usernameChosen)return;
     }
     throw reason;
    }
    if(!response||typeof response!=='object'||!('username' in response)||response.username!==expected)throw Error('Could not confirm this change. Refresh before retrying.');
    setConfirmed(expected);
   }
   const session=await account.reload();
   if(session?.user.id!==actorId||!session.user.usernameChosen||session.user.username!==expected)throw Error('Could not confirm this change. Refresh before retrying.');
  }catch(reason){setError(reason instanceof Error?reason.message:'Could not save changes.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <Page><Title message="Choose your username"/><Copy message="Your @username identifies you on Loadgistic. Your workspace has its own visibility settings."/>
  <Field message="Username" value={'@'+draft} onChangeText={value=>{setDraft(value.replace(/^@/,''));setError('');}} editable={!busy&&!confirmed}
   autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={65} onSubmitEditing={()=>void submit()}/>
  <Copy message="Use 2–64 English letters, numbers, underscores or hyphens. Start with a letter or number."/>
  <ErrorText message={error}/>
  <Button message={confirmed?'Try again':'Save username'} disabled={!confirmed&&!username} busy={busy} onPress={()=>void submit()}/>
  <Button secondary message="Sign out" disabled={busy} onPress={()=>{void account.signOut().catch(()=>setError('Sign-out could not finish. Please try again.'));}}/>
 </Page>;
}
