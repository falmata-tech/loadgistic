'use client';


import {FeedbackText,Localized,Text} from '@/components/localization';
import {browserRequest} from '@/lib/browser-request';
import {normalizePersonalName} from '@/lib/personal-identity.js';
import React from 'react';
import {useRouter} from 'next/navigation';
import {Save} from 'lucide-react';

type Fields={firstName:string;lastName:string;phone:string;publicCallbackPhone?:string};
type Phase='idle'|'saving'|'uncertain'|'checking'|'reviewed';
type Reply={ok?:boolean;error?:string;details?:{accountId:string}&Required<Fields>};
const failure='Account details could not be saved. Please try again.';

export function AccountDetailsForm({accountId,name,phone,firstName,lastName='',publicCallbackPhone='',canEditPublicContact=false,onBusyChange}:{accountId:string;name:string;phone:string|null;firstName?:string;lastName?:string;publicCallbackPhone?:string;canEditPublicContact?:boolean;onBusyChange?:(busy:boolean)=>void}){
  const router=useRouter();
  const busy=React.useRef(false);
  const callbackDirty=React.useRef(false);
  const attempt=React.useRef(null as Fields|null);
  const [phase,setPhase]=React.useState('idle' as Phase);
  const [result,setResult]=React.useState({} as {error?:string;success?:string});
  const pending=phase==='saving'||phase==='checking';
  const needsReadback=phase==='uncertain'||phase==='checking'||phase==='reviewed';

  function showSavedDetails(form:HTMLFormElement|null,message:string){
    callbackDirty.current=false;
    const marker=form?.elements.namedItem('publicCallbackChanged');if(marker instanceof HTMLInputElement)marker.value='0';
    setResult({success:message});
    setPhase('idle');
    router.refresh();
  }

  async function reconcile(form:HTMLFormElement|null){
    const savedAttempt=attempt.current;
    if(!savedAttempt||busy.current)return;
    busy.current=true;onBusyChange?.(true);setPhase('checking');setResult({});
    try{
      const {response,data}=await browserRequest<Reply>('/api/account/details',{cache:'no-store'});
      const details=data.details;
      if(!response.ok||data.ok!==true||!details||[details.accountId,details.firstName,details.lastName,details.phone,details.publicCallbackPhone].some(value=>typeof value!=='string'))throw Error();
      if(details.accountId!==accountId){setResult({error:'Your account changed. Open Account again before saving.'});setPhase('uncertain');return;}
      if(details.firstName===savedAttempt.firstName&&details.lastName===savedAttempt.lastName&&details.phone===savedAttempt.phone
        &&(savedAttempt.publicCallbackPhone===undefined||details.publicCallbackPhone===savedAttempt.publicCallbackPhone))showSavedDetails(form,'Your saved details match this draft.');
      else setPhase('reviewed');
    }catch{setResult({error:'Could not check your saved details. Try again.'});setPhase('uncertain');}
    finally{busy.current=false;onBusyChange?.(false);}
  }

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy.current||needsReadback)return;
    const form=event.currentTarget;const fields=new FormData(form);
    const details={firstName:normalizePersonalName(fields.get('firstName')),lastName:normalizePersonalName(fields.get('lastName')),phone:String(fields.get('phone')??'').trim(),
      ...(canEditPublicContact&&callbackDirty.current?{publicCallbackPhone:String(fields.get('publicCallbackPhone')??'').trim()}:{})};
    attempt.current=details;
    busy.current=true;onBusyChange?.(true);setPhase('saving');setResult({});
    try{
      const {response,data}=await browserRequest<Reply>('/api/account/details',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedAccountId:accountId,...details})});
      if(response.ok&&data.ok===true){showSavedDetails(form,'Account details saved.');return;}
      if(response.ok||response.status===408||response.status>=500)throw Error();
      setResult({error:typeof data.error==='string'?data.error:failure});setPhase('idle');
    }catch{setPhase('uncertain');}
    finally{busy.current=false;onBusyChange?.(false);}
  }
  return <Localized as="form" copy={["aria-label"]} action="/api/account/details" method="post" onSubmit={submit} className="stack" aria-label="Account details" aria-busy={pending}>
    <input type="hidden" name="expectedAccountId" value={accountId}/>
    <fieldset style={{display:'contents'}} disabled={pending||needsReadback}>
    <div className="form-group"><label htmlFor="account-first-name"><Text message="First name"/></label><input id="account-first-name" name="firstName" autoComplete="given-name" defaultValue={firstName??name.trim().split(/\s+/)[0]??''} minLength={1} maxLength={100} required aria-describedby={canEditPublicContact?'account-name-help':undefined}/>{canEditPublicContact?<p id="account-name-help" className="meta"><Text message="Your first name is shown publicly."/></p>:null}</div>
    <div className="form-group"><label htmlFor="account-last-name"><Text message="Last / father name"/></label><input id="account-last-name" name="lastName" autoComplete="family-name" defaultValue={lastName} maxLength={100} aria-describedby="account-last-name-help"/><p id="account-last-name-help" className="meta"><Text message="Private. Your last or father name is not shown publicly."/></p></div>
    {!lastName&&name!==firstName?<p className="meta"><Text message="Private full name"/>: {name}</p>:null}
    <div className="form-group"><label htmlFor="account-phone"><Text message="Account phone "/><span className="meta"><Text message="(optional)"/></span></label><input id="account-phone" name="phone" type="tel" autoComplete="tel" defaultValue={phone||''} maxLength={32} aria-describedby="account-phone-help"/><p id="account-phone-help" className="meta"><Text message="This phone number is private."/></p></div>
    {canEditPublicContact?<div className="form-group"><input type="hidden" name="publicCallbackChanged" defaultValue="0"/><label htmlFor="account-public-phone"><Text message="Public contact phone"/></label><input id="account-public-phone" name="publicCallbackPhone" type="tel" defaultValue={publicCallbackPhone} maxLength={32} aria-describedby="account-public-phone-help" onChange={(event:{currentTarget:HTMLInputElement})=>{callbackDirty.current=true;const marker=event.currentTarget.form?.elements.namedItem('publicCallbackChanged');if(marker instanceof HTMLInputElement)marker.value='1';}}/><p id="account-public-phone-help" className="meta"><Text message="Leave blank to hide your public phone."/></p></div>:null}
    </fieldset>
    {result.error?<p role="alert" className="alert error"><FeedbackText message={result.error} fallback={failure}/></p>:null}
    {result.success?<p role="status" className="alert success"><Text message={result.success}/></p>:null}
    {needsReadback?<div className="alert error stack" role="status">
      <p><Text message={phase==='reviewed'?'The saved details differ from your draft.':'We could not confirm whether your account details were saved.'}/></p>
      {phase==='reviewed'?<button type="button" className="button secondary small" onClick={()=>setPhase('idle')}><Text message="Resume draft"/></button>:<button type="button" className="button secondary small" disabled={pending} onClick={event=>void reconcile(event.currentTarget.form)}><Text message={pending?'Checking…':'Check saved details'}/></button>}
    </div>:<button type="submit" className="button icon-button-label" disabled={pending}><Save aria-hidden="true"/><Text message={pending?'Saving…':'Save account details'}/></button>}
  </Localized>;
}
