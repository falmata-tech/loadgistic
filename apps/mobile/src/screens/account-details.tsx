import {ExampleBadge} from '../components/example-badge';
import { useCallback, useRef, useState } from 'react';

import { Redirect, useFocusEffect } from 'expo-router';
import { useAccount } from '../session/provider';
import { Page, Title, Copy, Field, Button, ErrorText, LoadingSkeleton } from '../components/ui';
import {WorkspaceFact} from '../components/workspace-task';
import {ApiError} from '../api/http';
import {normalizePersonalName} from '../../../../src/lib/personal-identity.js';
type DetailsDraft={firstName:string;lastName:string;phone:string;publicCallbackPhone?:string};
type Readback={draft:DetailsDraft;outcome:'SAVED'|'UNKNOWN'|'DIFFERENT'};
type AccountData={name:string;firstName:string;lastName:string;phone:string;email:string;publicCallbackPhone?:string;exampleAccount?:boolean};
export default function AccountDetails({embedded=false}:{embedded?:boolean}={}) {
  const account=useAccount();
  if (account.busy) return <Page embedded={embedded}><LoadingSkeleton layout="detail" /></Page>;
  if (!account.session) return <Redirect href="/account" />;
  return <Details key={account.session.user.id} embedded={embedded}/>;
}
function Details({embedded}:{embedded:boolean}){
  const account=useAccount(),canEditPublicContact=account.session?.user.role==='DRIVER'||account.session?.user.drivesTruck===true,request=account.request,dirty=useRef(false),publicPhoneDirty=useRef(false),lock=useRef(false),generation=useRef(0),savedData=useRef<AccountData|null>(null);
  const [name, setName] = useState(''), [firstName,setFirstName]=useState(''),[lastName,setLastName]=useState(''),[publicCallbackPhone,setPublicCallbackPhone]=useState(''),[phone, setPhone] = useState(''), [email, setEmail] = useState(''), [error, setError] = useState(''), [saved, setSaved] = useState<''|'Account details saved.'|'Your saved details match this draft.'>(''), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false),[ready,setReady]=useState(false);
  const [readback,setReadback]=useState<Readback|null>(null);
  const [editing,setEditing]=useState(false),[exampleAccount,setExampleAccount]=useState(false);
  const applyData=useCallback((data:AccountData|null)=>{savedData.current=data;setExampleAccount(data?.exampleAccount===true);setName(data?.name||'');setFirstName(data?.firstName||'');setLastName(data?.lastName||'');setPublicCallbackPhone(data?.publicCallbackPhone||'');publicPhoneDirty.current=false;setPhone(data?.phone||'');setEmail(data?.email||'');},[]);
  const clearDenied=useCallback((error:unknown)=>{
    if(!(error instanceof ApiError)||![401,403,404].includes(error.status))return false;
    setReady(false);setEditing(false);setReadback(null);setSaved('');
    dirty.current=false;applyData(null);
    return true;
  },[applyData]);
  const load=useCallback(async()=>{
    if(lock.current)return;
    const version=++generation.current;
    setLoading(true);
    if(!dirty.current)setError('');
    try {
      const data=await request('/api/mobile/account') as AccountData;
      if(version!==generation.current)return;
      if(!dirty.current)applyData(data);
      else savedData.current=data;
      setReady(true);
    } catch(error) {
      if(version===generation.current){clearDenied(error);setError(error instanceof Error?error.message:'Could not load your account.');}
    } finally {
      if(version===generation.current)setLoading(false);
    }
  },[request,applyData,clearDenied]);
  useFocusEffect(useCallback(()=>{void load();return()=>{generation.current++;};},[load]));

  async function checkSaved(attempt:Readback){
    try {
      const data=await request('/api/mobile/account') as AccountData;
      if(!data||[data.name,data.firstName,data.lastName,data.phone,data.email].some(value=>typeof value!=='string'))throw TypeError();
      const {draft}=attempt;
      if(data.firstName!==normalizePersonalName(draft.firstName)||data.lastName!==normalizePersonalName(draft.lastName)
        ||data.phone!==draft.phone.trim()||draft.publicCallbackPhone!==undefined&&(data.publicCallbackPhone||'')!==draft.publicCallbackPhone.trim()){
        savedData.current=data;
        setReadback({...attempt,outcome:'DIFFERENT'});
        setError('The saved details differ from your draft.');
        return;
      }
      applyData(data);dirty.current=false;setReadback(null);setEditing(false);
      setSaved(attempt.outcome==='SAVED'?'Account details saved.':'Your saved details match this draft.');
    } catch(error) {
      if(!clearDenied(error))setError(attempt.outcome==='SAVED'?'Your change was saved. Reload to see the latest details.':'Could not check your saved details. Try again.');
      else setError(error instanceof Error?error.message:'Could not load your account.');
      return;
    }
    void account.reload();
  }

  async function save(){
    if(lock.current||!ready||loading||readback)return;
    const draft={firstName,lastName,phone,...(canEditPublicContact&&publicPhoneDirty.current?{publicCallbackPhone}:{})};
    lock.current=true;dirty.current=true;setSaving(true);setError('');setSaved('');
    try {
      const reply=await request('/api/mobile/account',draft) as {ok?:boolean};
      if(reply?.ok!==true)throw TypeError();
      const attempt:Readback={draft,outcome:'SAVED'};
      setReadback(attempt);
      await checkSaved(attempt);
    } catch(error) {
      const denied=clearDenied(error);
      if(!denied&&(!(error instanceof ApiError)||[0,408,409].includes(error.status)||error.status>=500)){
        setReadback({draft,outcome:'UNKNOWN'});
        setError('We could not confirm whether your account details were saved.');
      }else setError(error instanceof Error?error.message:'Could not save.');
    } finally {
      lock.current=false;setSaving(false);
    }
  }

  async function refreshDetails(){
    if(lock.current)return;
    if(!readback){setError('');await load();return;}
    lock.current=true;setSaving(true);setError('');
    try{await checkSaved(readback);}finally{lock.current=false;setSaving(false);}
  }

  return <Page embedded={embedded}>{!embedded&&<Title message="Account details"/>}<Copy>{email}</Copy>{ready&&exampleAccount&&<ExampleBadge kind="account"/>}<ErrorText message={error}/>{loading&&!ready&&<LoadingSkeleton/>}{!!error&&readback?.outcome!=='DIFFERENT'&&<Button secondary message={readback?'Check saved details':'Try again'} busy={loading||saving} onPress={()=>{void refreshDetails();}}/>}{ready&&<>{!editing?<>{account.session?.user.usernameChosen&&['TRANSPORTER','DRIVER'].includes(account.session.user.role)&&<WorkspaceFact message="Username" value={'@'+account.session.user.username}/>}<WorkspaceFact message="Private full name" value={name}/><WorkspaceFact message="Phone number" value={phone}/>{canEditPublicContact&&<WorkspaceFact message="Contact phone" value={publicCallbackPhone}/>}<Button secondary message="Edit account details" disabled={loading} onPress={()=>{setSaved('');setEditing(true);}}/></>:<><Copy message="Private full name"/><Copy>{name}</Copy><Field message="First name" value={firstName} onChangeText={value=>{dirty.current=true;setSaved('');setFirstName(value);}} maxLength={100} autoComplete="given-name" editable={!saving&&!loading&&!readback}/>{account.session!.user.role==='DRIVER'&&<Copy message="Your first name appears on your profile."/>}<Field message="Last / father name" value={lastName} onChangeText={value=>{dirty.current=true;setSaved('');setLastName(value);}} maxLength={100} autoComplete="family-name" editable={!saving&&!loading&&!readback}/><Copy message="Your last or father’s name stays private."/><Field message="Phone number" value={phone} onChangeText={value=>{dirty.current=true;setSaved('');setPhone(value);}} keyboardType="phone-pad" maxLength={32} editable={!saving&&!loading&&!readback}/>{canEditPublicContact&&<><Field message="Contact phone" value={publicCallbackPhone} onChangeText={value=>{dirty.current=true;publicPhoneDirty.current=true;setSaved('');setPublicCallbackPhone(value);}} keyboardType="phone-pad" maxLength={32} editable={!saving&&!loading&&!readback}/><Copy message="Leave blank to hide this number."/></>}{readback?.outcome==='DIFFERENT'?<Button secondary message="Resume draft" onPress={()=>{setReadback(null);setError('');}}/>:!readback&&<Button message="Save changes" onPress={()=>{void save();}} busy={saving} disabled={loading}/>}<Button secondary message="Cancel" busy={saving} disabled={!!readback&&readback.outcome!=='DIFFERENT'} onPress={()=>{if(savedData.current)applyData(savedData.current);dirty.current=false;setEditing(false);setReadback(null);setError('');}}/></>}{!!saved&&<Copy message={saved==='Account details saved.'?'Account details saved.':'Your saved details match this draft.'}/>}</>}</Page>;
}
