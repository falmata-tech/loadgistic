'use client';

import React from 'react';
import {Send} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {FeedbackText,Text} from './localization';

export function SupportWriteForm({action,children,className,checkHref,attachment=false,sequence=0}:{
  action:string;children:React.ReactNode;className:string;checkHref:string;attachment?:boolean;sequence?:number|null;
}){
  const lock=React.useRef(false);
  const [pending,setPending]=React.useState(false);
  const [uncertain,setUncertain]=React.useState(false);
  const [error,setError]=React.useState('');
  const [checked,setChecked]=React.useState(false);
  const [checking,setChecking]=React.useState(false);
  const [closed,setClosed]=React.useState(false);
  const [existing,setExisting]=React.useState('');
  const attempt=React.useRef(null as {sequence:number|null;body:string;file:string|null;page:string|null;category:string|null}|null);
  const feedback=React.useRef(null as HTMLDivElement|null);
  React.useEffect(()=>{
    if(error||uncertain)feedback.current?.scrollIntoView({block:'center'});
  },[error,uncertain]);

  function open(destination:string){
    const target=new URL(destination,window.location.origin);
    if(target.origin!==window.location.origin||target.pathname!=='/app/support'&&!/^\/support\/[a-f0-9-]{36}$/i.test(target.pathname))throw Error('SUPPORT_DESTINATION_INVALID');
    window.location.replace(target.toString());
  }

  async function reconcile(){
    const sent=attempt.current;
    if(!sent||lock.current)return;
    lock.current=true;
    setChecking(true);
    setError('');
    setChecked(false);
    try{
      const url=new URL(action,window.location.origin);
      if(!attachment&&sent.page)url.searchParams.set('page',sent.page);
      const {response,data}=await browserRequest<{destination?:string|null;body?:string|null;category?:string|null;open?:boolean;messages?:Array<{sequence:number;body:string;file:string|null}>}>(url.pathname+url.search,{cache:'no-store'});
      if(!response.ok)throw Error('SUPPORT_READ_UNAVAILABLE');
      const baseline=sent.sequence;
      const matched=attachment?baseline!==null&&data.messages?.some(message=>message.sequence>baseline&&message.body===sent.body&&message.file===sent.file):data.body===sent.body&&data.category===sent.category;
      if(data.destination&&matched){
        open(data.destination);
        return;
      }
      if(attachment&&!Array.isArray(data.messages))throw Error('SUPPORT_READ_UNAVAILABLE');
      if(!attachment&&data.destination)setExisting(data.destination);
      setClosed(data.open===false);
      setChecked(true);
    }catch{setError('Could not check Support. Try again.');}
    lock.current=false;
    setChecking(false);
  }

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(lock.current||uncertain)return;
    const body=new FormData(event.currentTarget);
    const file=body.get('file');
    const filename=file instanceof File&&file.size?file.name.replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,160)||'attachment':null;
    attempt.current={sequence,body:String(body.get('body')||'').trim(),file:filename,page:body.get('page')?.toString()||null,category:body.get('category')?.toString()||null};
    lock.current=true;
    setPending(true);
    setError('');
    try{
      const {response,data}=await browserRequest<{ok?:boolean;destination?:string;error?:string}>(action,{
        method:'POST',headers:{accept:'application/json'},body,
      },attachment?45000:20000);
      if(response.ok&&data.ok===true&&data.destination){
        open(data.destination);
        return;
      }
      if(response.ok||response.status>=500)throw Error('SUPPORT_SEND_UNCONFIRMED');
      setError(data.error||'Could not complete this request. Please try again.');
    }catch{
      setUncertain(true);
    }
    lock.current=false;
    setPending(false);
  }

  return <form className={className} encType={attachment?'multipart/form-data':undefined} action={action} method="post" onSubmit={submit} aria-busy={pending}>
    <fieldset style={{display:'contents'}} disabled={pending}>{children}</fieldset>
    {error&&!uncertain?<div className="alert error" style={{gridColumn:'1 / -1'}} ref={feedback} role="alert"><FeedbackText message={error} fallback="Could not complete this request. Please try again."/></div>:null}
    {!uncertain?<button className="button icon-button-label" disabled={pending}><Send aria-hidden="true"/><Text message={pending?'Sending…':attachment?'Send':'Send to support'}/></button>:null}
    {uncertain?<div className="alert error stack" style={{gridColumn:'1 / -1'}} ref={feedback} role="alert">
      <p><Text message={closed?'This support conversation is closed.':existing?'Your current support conversation is already open.':checked?'No matching message was found. Your draft is still here.':'We could not confirm whether your message was sent. Check Support before sending it again.'}/></p>
      {error?<p><FeedbackText message={error} fallback="Could not complete this request. Please try again."/></p>:null}
      <div className="button-row">
        {!closed&&!checked?<button type="button" className="button secondary small" onClick={()=>void reconcile()} disabled={checking}><Text message={checking?'Checking…':'Check for saved message'}/></button>:null}
        {!closed&&!existing&&checked?<button type="button" className="button secondary small" onClick={()=>{setUncertain(false);setChecked(false);}}><Text message="Resume draft"/></button>:null}
        <a className="button secondary small" href={existing||checkHref} target="_blank" rel="noopener noreferrer"><Text message="Check Support in a new tab"/></a>
      </div>
    </div>:null}
  </form>;
}
