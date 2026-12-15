'use client';
import React from 'react';
import {AtSign} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {PublicHandleInput} from './public-handle-input';
import {Text,FeedbackText} from './localization';
import {usernameDestination} from '@/lib/account-username.js';

export function ChooseUsername({next}:{next:string}){
 const router=useRouter();
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;
  const form=new FormData(event.currentTarget);setBusy(true);setError('');
  try{
   const response=await fetch('/api/account/username',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:form.get('username')}),signal:AbortSignal.timeout(15000)});
   const result=await response.json();
   if(!response.ok||!result.username){
    if(result.error?.code==='USERNAME_ALREADY_CHOSEN'){router.refresh();return;}
    throw Error(result.error?.message||'Please try again.');
   }
   router.replace(usernameDestination(next));router.refresh();
  }catch(failure){setError(failure instanceof Error?failure.message:'Please try again.');}
  finally{setBusy(false);}
 }
 return <form onSubmit={submit} className="stack auth-primary-form">
  <div className="form-group"><label htmlFor="account-username"><AtSign aria-hidden="true"/><Text message="Username"/></label>
   <PublicHandleInput id="account-username" name="username" required aria-describedby="username-help"/>
   <small id="username-help"><Text message="Use 2–64 English letters, numbers, underscores or hyphens. Start with a letter or number."/></small></div>
  {error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="Please try again."/></p>:null}
  <button className="button auth-primary-action" disabled={busy} type="submit"><Text message={busy?'Saving…':'Save username'}/></button>
 </form>;
}
