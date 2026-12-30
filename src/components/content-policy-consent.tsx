'use client';
import React from 'react';
import Link from 'next/link';
import {SurfaceSkeleton} from './loading-state';
import {Localized,Text} from './localization';
import {contentConsentForActor} from '@/lib/privacy/content-policy-intent.js';
import styles from './content-policy-consent.module.css';
export function ContentPolicyConsent({actorId,children,initialAccepted=null}:{actorId:string;children?:React.ReactNode;initialAccepted?:boolean|null}){
 const [policy,setPolicy]=React.useState(initialAccepted===null?null:{actorId,accepted:initialAccepted}),[intent,setIntent]=React.useState(null as {actorId:string;checked:boolean}|null),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');const dialog=React.useRef(null as HTMLDialogElement|null),checked=contentConsentForActor(intent,actorId),currentActor=React.useRef(actorId);currentActor.current=actorId;
 const accepted=policy?.actorId===actorId?policy.accepted:null;
 const required=accepted===false;
 const pending=React.useRef(null as AbortController|null);
 async function load(){
  pending.current?.abort();
  const request=new AbortController();
  pending.current=request;
  const current=()=>pending.current===request&&currentActor.current===actorId;
  setError('');
  try{
   const response=await fetch('/api/account/policy',{
    cache:'no-store',signal:AbortSignal.any([request.signal,AbortSignal.timeout(20000)])
   });
   const data=await response.json();
   if(!response.ok||typeof data.accepted!=='boolean'||data.actorId!==actorId)throw Error();
   if(current())setPolicy({actorId,accepted:data.accepted});
  }catch{
   if(current())setError('The terms could not be loaded. Try again.');
  }finally{
   if(pending.current===request)pending.current=null;
  }
 }
 React.useEffect(()=>{
  if(initialAccepted===null)void load();
  else setPolicy({actorId,accepted:initialAccepted});
  return ()=>{
   pending.current?.abort();
   pending.current=null;
  };
 },[actorId,initialAccepted]);
 React.useEffect(()=>{const element=dialog.current;if(required&&element&&!element.open)element.showModal();return()=>{if(element?.open)element.close();};},[required]);
 async function accept(){if(busy||!checked)return;setBusy(true);setError('');try{const response=await fetch('/api/account/policy',{method:'POST',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json'},body:JSON.stringify({version:'2026-10-09',accepted:true,actorId})});const data=await response.json();if(!response.ok||data.accepted!==true||data.actorId!==actorId)throw Error();if(currentActor.current===actorId)setPolicy({actorId,accepted:true});}catch{if(currentActor.current===actorId)setError('The terms could not be accepted. Try again.');}finally{setBusy(false);}}
 const awaitingPolicy=Boolean(children)&&accepted===null&&!error;
 return <>{accepted===true?children:null}{awaitingPolicy?<SurfaceSkeleton kind="form" compact label="Loading page"/>:null}{error&&!required?<p className={styles.retry} role="alert"><Text message={error}/> <button className="button secondary small" onClick={()=>void load()}><Text message="Try again"/></button></p>:null}{required?<dialog ref={dialog} onCancel={event=>event.preventDefault()} className={styles.dialog} aria-labelledby={`content-policy-title-${actorId}`}><div className="stack"><h2 id={`content-policy-title-${actorId}`}><Text message="Before you share"/></h2><p><Text message="Share accurate information you have permission to use. Do not post fraud, threats, harassment, hate, sexual content or anyone's private information without permission."/></p><p><Text message="People can report content or block a transporter. Our team reviews reports and can remove content or restrict accounts."/></p><div className="support-terms-links"><Localized as="link" copy={["aria-label"]} href="/terms" target="_blank" rel="noreferrer" aria-label="Terms (opens in a new tab)"><Text message="Terms"/></Localized><Localized as="link" copy={["aria-label"]} href="/privacy" target="_blank" rel="noreferrer" aria-label="Privacy (opens in a new tab)"><Text message="Privacy"/></Localized></div><label className="support-terms-consent"><input type="checkbox" checked={checked} onChange={event=>setIntent({actorId,checked:event.target.checked})} disabled={busy}/><Text message="I agree to the Terms and content rules."/></label><button className="button" disabled={busy||!checked} onClick={()=>void accept()}><Text message="Accept and continue"/></button><Link href="/" className="button secondary"><Text message="Back to Transport Network"/></Link><Link href="/delete-account"><Text message="Delete account and data"/></Link>{error?<p role="alert"><Text message={error}/></p>:null}</div></dialog>:null}</>;
}
