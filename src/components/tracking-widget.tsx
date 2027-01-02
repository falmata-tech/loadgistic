'use client';

import React from 'react';
import Image from 'next/image';
import {ArrowUpRight,KeyRound,LoaderCircle} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {trackingSessionId} from '@/lib/tracking-sessions/contracts';
import {trackingAccessCode,trackingBrowserGrantHeader,trackingLinkToken} from '@/lib/tracking-sessions/client';
import {LanguagePicker,Text,useTranslation} from './localization';
import {TrackingSessionGuest} from './tracking-session-guest';
import styles from './tracking-widget.module.css';

type Start={token:string;framed:boolean;revision:number};
type Access={sessionId:string;expiresAt:string;browserGrant:string};
type UnlockReply={ok?:boolean;data?:{id?:string;expiresAt?:string}};
const unavailable='This tracking ID or code is unavailable. Check both and try again.';

export function TrackingWidget(){
 const [start,setStart]:[Start|null,(update:(previous:Start|null)=>Start)=>void]=React.useState(null as Start|null);
 React.useEffect(()=>{
  function readFragment(){
   const raw=window.location.hash.slice(1);
   // Keep the private ID out of navigation, history and subsequent requests.
   if(raw)window.history.replaceState(window.history.state,'',window.location.pathname);
   const token=/^[A-Za-z0-9_-]{43}$/.test(raw)?raw:'';
   setStart(previous=>({token,framed:window.self!==window.top,revision:(previous?.revision||0)+1}));
  }
  // Strict Mode remounts effects. Retain a fragment already consumed above.
  if(window.location.hash)readFragment();
  else setStart(previous=>previous||{token:'',framed:window.self!==window.top,revision:0});
  window.addEventListener('hashchange',readFragment);
  return ()=>window.removeEventListener('hashchange',readFragment);
 },[]);
 return <main className={styles.widget}>
  <header className={styles.header}>
   <Image src="/brand/loadgistic-wordmark-on-white.png" alt="Loadgistic" width={135} height={35} loading="eager"/><LanguagePicker/>
  </header>
  {start?<WidgetAccess key={start.revision} {...start}/>:<p role="status"><Text message="Loading…"/></p>}
 </main>;
}

function WidgetAccess({token:initial,framed}:{token:string;framed:boolean}){
 const {t}=useTranslation();
 const [input,setInput]=React.useState(initial),[code,setCode]=React.useState('');
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const [access,setAccess]:[Access|null,(next:Access|null)=>void]=React.useState(null as Access|null);
 const pending=React.useRef(null as AbortController|null);
 React.useEffect(()=>()=>pending.current?.abort(),[]);
 const token=trackingLinkToken(input,process.env.NODE_ENV==='development');
 async function open(event:React.FormEvent){
  event.preventDefault();
  if(pending.current)return;
  const secret=trackingAccessCode(code);
  if(!token){setError(unavailable);return;}
  if(!secret){setError('Enter the 8-character tracking code.');return;}
  const controller=new AbortController();pending.current=controller;
  setBusy(true);setError('');
  try{
   const {response,data}=await browserRequest<UnlockReply>('/api/tracking/access',{
    method:'POST',headers:{'Content-Type':'application/json','x-loadgistic-tracking-widget':'1'},
    body:JSON.stringify({linkToken:token,code:secret}),signal:controller.signal,cache:'no-store',redirect:'error',
   });
   if(response.status===429){setError('Please wait before trying again.');return;}
   if(response.status>=400&&response.status<500){setError(unavailable);return;}
   const browserGrant=response.headers.get(trackingBrowserGrantHeader);
   const sessionId=trackingSessionId.safeParse(data?.data?.id),expiresAt=data?.data?.expiresAt;
   if(!response.ok||data?.ok!==true||!sessionId.success||!expiresAt||!(Date.parse(expiresAt)>Date.now())
    ||!browserGrant||!/^[0-9a-f]{64}$/.test(browserGrant))throw Error();
   setCode('');setAccess({sessionId:sessionId.data,expiresAt,browserGrant});
  }catch{if(!controller.signal.aborted)setError('Network is temporarily unavailable. Try again.');}
  finally{pending.current=null;setBusy(false);}
 }
 return <>
  {access?<TrackingSessionGuest {...access} embedded onClosed={()=>setAccess(null)}/>:
   <form method="post" action="/api/tracking/access" className={styles.form} onSubmit={open} aria-busy={busy}>
    <div><h1><Text message="Follow your shipment"/></h1>
     {initial?<p><Text message="Enter the code you received with this link."/></p>:null}
    </div>
    {!initial?<label className="form-group"><Text message="Tracking ID"/>
     <input value={input} onChange={event=>setInput(event.target.value)} maxLength={2048} autoComplete="off" autoCapitalize="none" spellCheck={false} required readOnly={busy}/>
    </label>:null}
    <label className="form-group"><Text message="Tracking code"/>
     <input value={code} onChange={event=>setCode(event.target.value.toUpperCase())} placeholder="XXXX-XXXX" maxLength={9} autoComplete="off" autoCapitalize="characters" spellCheck={false} required readOnly={busy}/>
    </label>
    {error?<p role="alert" className="form-error">{t(error)}</p>:null}
    <button className="button icon-button-label" disabled={busy}>
     {busy?<LoaderCircle size={18} aria-hidden="true" className="tracking-submit-spinner"/>:<KeyRound size={18} aria-hidden="true"/>}
     <Text message={busy?'Opening tracking…':'Open tracking'}/>
    </button>
   </form>}
  {framed?<a className={styles.external} href={token?'/embed/tracking#'+token:'/embed/tracking'} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
   <Text message="Open in Loadgistic"/><ArrowUpRight size={16} aria-hidden="true"/>
  </a>:null}
 </>;
}
