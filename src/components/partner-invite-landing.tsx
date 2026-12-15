'use client';

import {SurfaceSkeleton} from './loading-state';

import Link from 'next/link';
import React from 'react';
import type {InviteCompletion,InvitePreview,InviteResult,InviteSender} from '@/lib/partner-invite-contract';
import {canRetryPartnerInvitePreview,partnerInviteFeedback,partnerInviteFromFragment,partnerInviteNetworkDestination,partnerInviteStorageKey,partnerInviteToken} from '@/lib/partner-invite.js';
import type {PartnerWorkspace} from '@/lib/partner-workspace.js';
import {partnerInviteRequest} from './invite-transporter';
import {Text} from './localization';

export function PartnerInviteLanding({signedIn,providerAvailable,activeWorkspaceId,workspaces}:{signedIn:boolean;providerAvailable:boolean;activeWorkspaceId?:string;workspaces:PartnerWorkspace[]}){
 const [invite,setInvite]=React.useState(null as {token:string;preview:InvitePreview}|null),[error,setError]=React.useState(''),[workspaceId,setWorkspaceId]=React.useState(''),
  [sender,setSender]=React.useState(''),[result,setResult]=React.useState(null as InviteCompletion|null),[busy,setBusy]=React.useState(false),[loading,setLoading]=React.useState(true);
 const [previewAttempt,setPreviewAttempt]=React.useState(0),[previewRetry,setPreviewRetry]=React.useState(false);
 const workspace=workspaces.find(item=>item.id===workspaceId)||(workspaces.length===1?workspaces[0]:undefined);
 const lock=React.useRef(false),generation=React.useRef(0);
 React.useEffect(()=>{
  let controller:AbortController|undefined;
  function load(){
   controller?.abort();generation.current+=1;
   const current=new AbortController();controller=current;
   setInvite(null);setResult(null);setSender('');setWorkspaceId('');setError('');setPreviewRetry(false);setLoading(true);
   const fromLink=partnerInviteFromFragment(window.location.hash);
   let token=fromLink;
   if(fromLink){
    try{window.sessionStorage.setItem(partnerInviteStorageKey,fromLink);window.history.replaceState(window.history.state,'',window.location.pathname);}
    catch{/* The original link still works when storage is restricted. */}
   }else if(!window.location.hash){
    try{token=partnerInviteToken(window.sessionStorage.getItem(partnerInviteStorageKey));}catch{/* No saved link in this tab. */}
   }
   if(!token){setError('Open the full invitation link from the sender.');setLoading(false);return;}
   const signal=AbortSignal.any([current.signal,AbortSignal.timeout(15000)]);
   void partnerInviteRequest<InvitePreview>({action:'PREVIEW',token},undefined,signal).then(preview=>{if(!current.signal.aborted)setInvite({token,preview});})
    .catch(problem=>{if(!current.signal.aborted){setError(partnerInviteFeedback(problem,'Could not load invitations. Try again.'));setPreviewRetry(canRetryPartnerInvitePreview(problem));}})
    .finally(()=>{if(!current.signal.aborted)setLoading(false);});
  }
  load();window.addEventListener('hashchange',load);
  return()=>{controller?.abort();generation.current+=1;window.removeEventListener('hashchange',load);};
 },[previewAttempt]);
 function clear(){
  try{window.sessionStorage.removeItem(partnerInviteStorageKey);}catch{/* Storage already unavailable. */}
 }
 async function action(confirmed:boolean){
  if(!invite||lock.current)return;
  const attempt=generation.current;
  lock.current=true;setBusy(true);setError('');
  try{
   const body={action:confirmed?'CLAIM':'PREPARE',token:invite.token};
   const binding=invite.preview.audience==='BUSINESS'?workspace:undefined;
   if(confirmed){const outcome=await partnerInviteRequest<InviteResult>(body,binding);if(attempt===generation.current){setResult({outcome,workspace:binding});clear();}}
   else{const read=await partnerInviteRequest<InviteSender>(body,binding);if(attempt===generation.current)setSender(read.senderName);}
  }catch(problem){if(attempt===generation.current)setError(partnerInviteFeedback(problem,'Could not save the invitation. Try again.'));}
  finally{lock.current=false;setBusy(false);}
 }
 if(result){
  const destination=result.workspace?partnerInviteNetworkDestination(result.workspace.id,activeWorkspaceId):null;
  return <div className="stack"><p role="status"><Text message={result.outcome.status==='ACCEPTED'?'Connected':'Request sent'}/>{result.workspace&&<> · <strong>{result.workspace.name}</strong></>}</p>
   <Link className="button" href={destination?.href||'/app/network'}><Text message={destination?.switchWorkspace?'Switch workspace':'Manage partners'}/></Link></div>;
 }
 const audience=invite?.preview.audience;
 return <div className="stack">
  {loading&&<SurfaceSkeleton kind="form" compact label="Loading…"/>}
  {error&&<p role="alert"><Text message={error}/></p>}
  {!loading&&previewRetry&&<button type="button" className="button" onClick={()=>setPreviewAttempt((attempt:number)=>attempt+1)}><Text message="Retry"/></button>}
  {invite&&<>
   <p><Text message={audience==='BUSINESS'?'A transporter invited you to connect.':'A business invited you to connect.'}/></p>
   {!signedIn?<div className="actions"><Link className="button" href="/login?from=partner-invite"><Text message="Sign in"/></Link><Link className="button secondary" href={`/signup?audience=${audience}`}><Text message="Sign up"/></Link></div>:
    audience==='BUSINESS'&&!workspaces.length?<Link className="button" href="/workspaces?start=business"><Text message="Set up a business account"/></Link>:
    audience==='PROVIDER'&&!providerAvailable?<Link className="button" href="/workspaces"><Text message="Set up your transporter workspace"/></Link>:<>
     {audience==='BUSINESS'&&<label className="form-group"><Text message="Business workspace"/><select value={workspace?.id||''} disabled={busy} onChange={event=>{setWorkspaceId(event.target.value);setSender('');setError('');}}>
      {workspaces.length>1&&<option value="" disabled><Text message="Choose a workspace"/></option>}
      {workspaces.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
     {sender&&<p><Text message="Invitation from {name}" values={{name:sender}}/></p>}
     <button type="button" className="button" disabled={busy||audience==='BUSINESS'&&!workspace} onClick={()=>void action(Boolean(sender))}><Text message={!sender?'Review invitation':audience==='BUSINESS'?'Send connection request':'Accept connection'}/></button>
     {audience==='BUSINESS'&&<Link href="/workspaces"><Text message="Your workspaces"/></Link>}
    </>}
  </>}
  {!loading&&<Link className="button secondary" href="/" onClick={clear}><Text message="Dismiss invitation"/></Link>}
 </div>;
}
