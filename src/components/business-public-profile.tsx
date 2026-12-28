'use client';

import React from 'react';
import Link from 'next/link';
import {ExternalLink,Globe,Pencil} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {OfferingSummary,OfferingEditor} from './logistics-choices';
import {logisticsDirectoryPath,offering,samePublication} from '@/lib/logistics-directory-links';
import {logisticsProfileSettings,saveStructuredLogisticsProfile,type LogisticsOffering} from '@/lib/logistics-public-profile/contract';
import {SurfaceSkeleton} from './loading-state';
import {Text} from './localization';
import {RecordTaskDialog} from './record-task-dialog';
import styles from './business-public-profile.module.css';

type Profile=ReturnType<typeof logisticsProfileSettings.parse>;
type Details=Pick<Profile,'bio'|'coverage'>&{phone:string}&LogisticsOffering;
type Task='overview'|'edit'|'unpublish';
const loadError='Could not load the profile. Try again.';
const saveError='The saved change could not be confirmed. Refresh before trying again.';
const publicationRequirement='Verify your business documents and set an office city to publish more details.';

class ProfileRequestError extends Error{
 constructor(readonly status:number,readonly code:string){super(code);}
}

async function requestProfile(path:string,init:RequestInit){
 const {response,data}=await browserRequest<{error?:{code?:string}}>(path,{cache:'no-store',...init},20000);
 if(!response.ok)throw new ProfileRequestError(response.status,data?.error?.code||'');
 return logisticsProfileSettings.parse(data);
}

export function BusinessPublicProfile({workspaceId,workspaceVersion,name,handle,city,onSaved}:{workspaceId:string;workspaceVersion:number;name:string;handle:string;city:string|null;onSaved:(expectedVersion:number,savedVersion:number)=>void}){
 const path=`/api/business-workspaces/${workspaceId}/public-profile?structured=1`;
 const headingId=React.useId(),phoneId=React.useId(),taskHeading=React.useRef(null as HTMLHeadingElement|null),lock=React.useRef(false);
 const [loading,setLoading]=React.useState(true),[busy,setBusy]=React.useState(false),[unavailable,setUnavailable]=React.useState(false);
 const [profile,setProfile]:[Profile|null,(value:Profile|null)=>void]=React.useState(null);
 const [task,setTask]:[Task,(value:Task)=>void]=React.useState('overview');
 const [details,setDetails]:[Details,(value:Details)=>void]=React.useState({bio:'',phone:'',coverage:'',...offering()});
 const [error,setError]=React.useState(''),[notice,setNotice]=React.useState(''),[needsReadback,setNeedsReadback]=React.useState(false);
 const live=profile?.published&&profile.eligible;
 const status=live?'Published':profile?.published?'Publication paused':'Basic listing';

 React.useEffect(()=>{
  if(profile?.version===workspaceVersion)return;
  const controller=new AbortController();
  void requestProfile(path,{signal:controller.signal}).then(value=>{
   if(controller.signal.aborted)return;
   if(profile&&profile.version!==value.version&&task!=='overview'){setTask('overview');setNotice('Review the latest profile details before editing again.');}
   setProfile(value);
  }).catch(problem=>{
   if(controller.signal.aborted)return;
   if(problem instanceof ProfileRequestError&&problem.status===403)setUnavailable(true);
   else setError(loadError);
  }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[path,workspaceVersion]);
 React.useEffect(()=>{if(taskHeading.current?.getClientRects().length)taskHeading.current.focus();},[task]);

 async function refresh(){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const current=await requestProfile(path,{});
   if(profile&&current.version!==profile.version){setTask('overview');setNotice('Review the latest profile details before editing again.');}
   setProfile(current);setNeedsReadback(false);
  }
  catch(problem){
   if(problem instanceof ProfileRequestError&&[401,403,404,410].includes(problem.status)){setProfile(null);setError('You do not have access to this workspace.');}
   else setError(loadError);
  }finally{lock.current=false;setBusy(false);}
 }

 function openTask(next:Task){
  if(busy||needsReadback||!profile)return;
  if(next==='edit')setDetails({bio:profile.bio,phone:profile.phone||'',coverage:profile.coverage,...offering(profile)});
  setNotice('');setError('');setTask(next);
 }

 async function save(published:boolean,fields:Details){
  if(lock.current||needsReadback||!profile||published&&!profile.eligible)return;
  const command=saveStructuredLogisticsProfile.safeParse({...offering(fields),published,bio:fields.bio.replace(/\s*[\r\n]+\s*/g,' '),coverage:fields.coverage,phone:fields.phone.trim()||null,expectedRevision:profile.version});
  if(!command.success){setError('Check the phone number and profile details.');return;}
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const saved=await requestProfile(path,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(command.data)});
   const readback=await requestProfile(path,{});
   if(!samePublication(saved,command.data)||saved.version<profile.version||saved.version!==readback.version||!samePublication(saved,readback))throw Error('PUBLIC_PROFILE_READBACK_MISMATCH');
   setProfile(readback);setTask('overview');
   onSaved(profile.version,readback.version);
   setNotice(published?(profile.published?'Changes saved.':'Details published.'):profile.published?'Details hidden.':'Draft saved.');
  }catch(problem){
   if(problem instanceof ProfileRequestError&&[401,403,404,410].includes(problem.status)){setProfile(null);setError('You do not have access to this workspace.');return;}
   if(problem instanceof ProfileRequestError&&problem.code==='LOGISTICS_PROFILE_INVALID_INPUT'){setError('Check the phone number and profile details.');return;}
   if(problem instanceof ProfileRequestError&&problem.code==='LOGISTICS_PROFILE_INELIGIBLE')setError(publicationRequirement);
   else if(problem instanceof ProfileRequestError&&problem.code==='LOGISTICS_PROFILE_REVISION_CONFLICT')setError('This business changed. Refresh before saving.');
   else setError(saveError);
   setNeedsReadback(true);
  }finally{lock.current=false;setBusy(false);}
 }

 function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  const submitter=(event.nativeEvent as SubmitEvent).submitter;
  const publish=Boolean(profile?.published)||submitter?.getAttribute('value')==='publish';
  void save(publish,details);
 }

 if(unavailable)return null;
 const feedback=error?<div className="alert error" role="alert"><Text message={error}/>{(needsReadback||!profile)?<button className="button secondary small" type="button" disabled={busy} onClick={()=>void refresh()}><Text message="Refresh"/></button>:null}</div>:null;
 return <section className={styles.card} aria-labelledby={headingId}>
  <div className={styles.header}>
   <div className={styles.identity}><Globe aria-hidden="true"/><div><h3 id={headingId}><Text message="Directory profile"/></h3>{profile?<span className={styles.status} data-live={live}><Text message={status}/></span>:null}</div></div>
   {profile?<RecordTaskDialog title="Directory profile" returnLabel="Account" triggerLabel="Manage profile" reference={'@'+handle}>
    <div className={styles.body} aria-busy={busy}>
     {error?feedback:null}
     {notice?<p className="alert" role="status"><Text message={notice}/></p>:null}
     {task==='overview'?<>
      <header className={styles.preview}><div><h3 ref={taskHeading} tabIndex={-1}>{name}</h3><p>@{handle}{city?` · ${city}`:''}</p></div><span className={styles.status} data-live={live}><Text message={status}/></span></header>
      {!live?<p className="meta"><Text message="Signed-in members can find your business by name or @username."/></p>:null}
      {!profile.eligible?<p className="permission-note"><Text message={publicationRequirement}/></p>:null}
      <div className={styles.profileLinks}>
       <button type="button" className="button secondary small" disabled={busy||needsReadback||profile.published&&!profile.eligible} onClick={()=>openTask('edit')}><Pencil aria-hidden="true"/><Text message="Edit profile"/></button>
       {live?<Link className="button secondary small" href={`${logisticsDirectoryPath}/${encodeURIComponent(handle)}`}><ExternalLink aria-hidden="true"/><Text message="View profile"/></Link>:null}
       {profile.published?<button type="button" className="button secondary small" disabled={busy||needsReadback} onClick={()=>openTask('unpublish')}><Text message="Hide details"/></button>:null}
       {!profile.eligible&&!needsReadback?<button type="button" className="button secondary small" disabled={busy} onClick={()=>void refresh()}><Text message="Refresh"/></button>:null}
      </div>
      {profile.bio?<p className={styles.bio}>{profile.bio}</p>:null}
      <OfferingSummary value={profile}/>
      {profile.coverage||profile.phone?<dl className={styles.facts}>{profile.coverage?<div><dt><Text message="Coverage notes"/></dt><dd>{profile.coverage}</dd></div>:null}{profile.phone?<div><dt><Text message="Business phone"/></dt><dd>{profile.phone}</dd></div>:null}</dl>:null}
     </>:task==='edit'?<form className={styles.form} onSubmit={submit}>
      <h3 ref={taskHeading} tabIndex={-1}><Text message="Edit profile"/></h3>
      <fieldset disabled={busy}>
       <label><Text message="Business bio"/><textarea value={details.bio} maxLength={280} rows={3} onChange={event=>setDetails({...details,bio:event.target.value})}/></label>
       <OfferingEditor value={offering(details)} onChange={next=>setDetails({...details,...next})}/>
       <label><Text message="Coverage notes"/><input value={details.coverage} maxLength={120} onChange={event=>setDetails({...details,coverage:event.target.value})}/></label>
       <div className={styles.phoneField}><label htmlFor={phoneId}><Text message="Business phone"/></label><input id={phoneId} value={details.phone} type="tel" inputMode="tel" autoComplete="off" maxLength={30} aria-describedby={phoneId+'-hint'} onChange={event=>setDetails({...details,phone:event.target.value})}/><small className="meta" id={phoneId+'-hint'}><Text message="Include the country code, starting with +."/></small></div>
      </fieldset>
      <p className="meta"><Text message={profile.published?'Only signed-in members can see the details you publish.':profile.eligible?'Publish your profile to share your city, services and any phone number you add.':publicationRequirement}/></p>
      <div className={styles.actions}>
       <button type="button" className="button secondary" disabled={busy||needsReadback} onClick={()=>openTask('overview')}><Text message="Cancel"/></button>
       <button type="submit" className={profile.published||!profile.eligible?'button':'button secondary'} disabled={busy||needsReadback||profile.published&&!profile.eligible}><Text message={profile.published?'Save changes':'Save draft'}/></button>
       {!profile.published&&profile.eligible?<button type="submit" value="publish" className="button" disabled={busy||needsReadback}><Text message="Publish details"/></button>:null}
      </div>
     </form>:<div className={styles.form}>
      <h3 ref={taskHeading} tabIndex={-1}><Text message="Hide details"/></h3>
      <p><Text message="Your business name and @username will stay visible. Your other details and phone number will be hidden."/></p>
      <div className={styles.actions}>
       <button type="button" className="button secondary" disabled={busy||needsReadback} onClick={()=>openTask('overview')}><Text message="Cancel"/></button>
       <button type="button" className="button" disabled={busy||needsReadback} onClick={()=>void save(false,{bio:profile.bio,phone:profile.phone||'',coverage:profile.coverage,...offering(profile)})}><Text message="Hide details"/></button>
      </div>
     </div>}
    </div>
   </RecordTaskDialog>:null}
  </div>
  {profile?.services?.length?<p className={styles.services}>{profile.services.map((service:string,index:number)=><span key={service}>{index>0?' · ':''}<Text message={service}/></span>)}</p>:null}
  {loading?<SurfaceSkeleton compact label="Loading profile"/>:!profile?feedback:null}
 </section>;
}
