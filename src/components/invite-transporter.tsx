'use client';

import React from 'react';
import {UserRoundPlus} from 'lucide-react';
import {partnerApiPath,type PartnerWorkspace} from '@/lib/partner-workspace.js';
import {partnerInvitesEndpoint,type PartnerInvite} from '@/lib/partner-invite-contract';
import {partnerInviteFeedback,partnerInviteShareUntil} from '@/lib/partner-invite.js';
import {DisplayDate} from './display-date';
import {Text} from './localization';
import {TrackingDetailDialog} from './tracking-detail-dialog';

export async function partnerInviteRequest<T>(body?:Record<string,string>,workspace?:PartnerWorkspace,signal?:AbortSignal):Promise<T>{
 const response=await fetch(partnerApiPath(partnerInvitesEndpoint,workspace),{cache:'no-store',signal:signal??AbortSignal.timeout(15000),
  ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const result=await response.json();
 if(!response.ok)throw Object.assign(new Error(result.error?.message||'Partner invitations are temporarily unavailable. Try again.'),{status:response.status,code:result.error?.code});
 return result as T;
}

const statuses={PENDING:'Pending',USED:'Used',REVOKED:'Revoked',EXPIRED:'Expired'} as const;
export function InviteTransporter({workspace}:{workspace?:PartnerWorkspace}){
 const title=workspace?'Invite a transporter':'Invite a logistics team';
 const [open,setOpen]=React.useState(false),[email,setEmail]=React.useState(''),[created,setCreated]=React.useState(null as {id:string;href:string}|null),
  [items,setItems]=React.useState([] as PartnerInvite[]),[error,setError]=React.useState(''),[notice,setNotice]=React.useState(''),[busy,setBusy]=React.useState(false);
 const lock=React.useRef(false);
 const until=partnerInviteShareUntil(items,created?.id);
 React.useEffect(()=>{
  if(!until)return;
  const timer=setTimeout(()=>setCreated(null),Math.max(0,until-Date.now()));
  return()=>clearTimeout(timer);
 },[until]);
 async function load(){
  if(lock.current)return;
  setOpen(true);setError('');lock.current=true;setBusy(true);
  try{setItems((await partnerInviteRequest<{items:PartnerInvite[]}>(undefined,workspace)).items);}
  catch(problem){setError(partnerInviteFeedback(problem,'Could not load invitations. Try again.'));}
  finally{setBusy(false);lock.current=false;}
 }
 async function command(body:Record<string,string>){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const result=await partnerInviteRequest<{invite:PartnerInvite;href?:string}>(body,workspace);
   if(result.href){setCreated({id:result.invite.id,href:new URL(result.href,window.location.origin).href});setEmail('');}
   else{setCreated((current:{id:string;href:string}|null)=>current?.id===result.invite.id?null:current);setNotice('Invitation revoked');}
   setItems((await partnerInviteRequest<{items:PartnerInvite[]}>(undefined,workspace)).items);
  }catch(problem){setError(partnerInviteFeedback(problem,'Could not save the invitation. Try again.'));}
  finally{setBusy(false);lock.current=false;}
 }
 async function share(copy:boolean){
  if(!created||lock.current)return;
  if(!partnerInviteShareUntil(items,created.id)){setCreated(null);return;}
  setNotice('');setError('');
  try{
   if(!copy&&navigator.share){await navigator.share({url:created.href});return;}
   await navigator.clipboard.writeText(created.href);setNotice('Invitation link copied');
  }catch(problem){if(!(problem instanceof Error&&problem.name==='AbortError'))setNotice('Select and copy the link below.');}
 }

 return <>
  <button className="button secondary small" type="button" aria-haspopup="dialog" onClick={()=>void load()}><UserRoundPlus aria-hidden="true"/><Text message={title}/></button>
  {open&&<TrackingDetailDialog title={title} closeLabel="Close" closeOnBackground={false} onClose={()=>{if(!lock.current)setOpen(false);}}><div className="stack" aria-busy={busy}>
   <form className="stack" onSubmit={event=>{event.preventDefault();void command({action:'CREATE',email});}}>
    <label className="form-group"><Text message="Partner’s email"/><input type="email" autoComplete="off" value={email} onChange={event=>setEmail(event.target.value)} required maxLength={254}/></label>
    <button className="button" type="submit" disabled={busy}><Text message="Create invite link"/></button>
   </form>
   {created&&until>0&&!busy&&!error&&<div className="stack"><p className="meta"><Text message="Only the invited email can use this link. Creating a new link for that email replaces the old one."/></p>
    <div className="actions"><button type="button" className="button secondary" onClick={()=>void share(false)}><Text message="Share link"/></button><button type="button" className="button secondary" onClick={()=>void share(true)}><Text message="Copy link"/></button></div>
    <label className="form-group"><Text message="Invitation link"/><input readOnly value={created.href} onFocus={event=>event.target.select()}/></label>
   </div>}
   {notice&&<p role="status"><Text message={notice}/></p>}
   {error&&<p role="alert"><Text message={error}/></p>}
   {items.length>0&&<ul className="stack">{items.map((item:PartnerInvite)=><li key={item.id}><strong>{item.recipientHint}</strong> · <Text message={statuses[item.status]}/> · <DisplayDate value={item.expiresAt}/>{item.status==='PENDING'&&<button type="button" className="button secondary small" disabled={busy} onClick={()=>void command({action:'REVOKE',id:item.id})}><Text message="Revoke invitation"/></button>}</li>)}</ul>}
  </div></TrackingDetailDialog>}
 </>;
}
