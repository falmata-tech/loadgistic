'use client';

import {SurfaceSkeleton} from './loading-state';
import {BusinessDirectory} from './business-directory';
import {DisclosureSummary} from '@/components/disclosure-summary';
import React from 'react';
import {accountConnectionPageSchema,type AccountConnectionPage} from '@/lib/account-connection-contract';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {Building2,Check,MapPinned,Search,Truck,UserRound,X} from 'lucide-react';
import {FeedbackText,Localized,Text,useTranslation} from './localization';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import type {AccountConnection,AccountDirectoryPage,DirectoryAccount} from '@/lib/account-directory';
import {networkTrackingHref} from '@/lib/tracking-sessions/network-origin.js';
import {partnerApiPath,type PartnerWorkspace} from '@/lib/partner-workspace.js';
import styles from './business-directory.module.css';

type View='FIND'|'CONNECTIONS'|'VEHICLES';
const kinds:Record<DirectoryAccount['kind'],string>={ORGANIZATION:'Transport Provider',PROVIDER_PROFILE:'Transport Provider',BUSINESS:'Business account',DRIVER:'Fleet driver'};
const statusLabels:Record<NonNullable<DirectoryAccount['statusBadge']>,string>={TRANSPORT_PROVIDER:'Transport Provider',FLEET_PROVIDER:'Fleet provider',OWNER_OPERATED:'Owner-operated',LICENSED_OPERATOR:'Licence holder',SELF_MANAGED:'Self-managed',ACCOUNT_MANAGED:'Account-managed',FLEET_DRIVER:'Fleet driver'};
const accessLost=(status:number)=>[401,403,404,409,410].includes(status);
function accountLabel(account:DirectoryAccount){return kinds[account.kind];}
function responseError(value:unknown){
 if(value&&typeof value==='object'&&'error' in value){const error=(value as {error?:{message?:unknown}}).error;if(typeof error?.message==='string')return error.message;}
 return 'Could not load connections. Try again.';
}
export function AccountNetwork({children,canShareVehicles,canViewPrivateCapacity,workspace,initialView='FIND',initialQuery='',canBrowseBusinesses=false}:{children?:React.ReactNode;workspace?:PartnerWorkspace;canShareVehicles:boolean;canViewPrivateCapacity:boolean;initialView?:View;initialQuery?:string;canBrowseBusinesses?:boolean}){
 const router=useRouter(),params=useSearchParams(),{t}=useTranslation();
 const requestedPage=params.get('page')||'1';
 const connectionRequestedPage=/^[1-9]\d{0,3}$/.test(requestedPage)?Number(requestedPage):1;
 const connectionsStart=React.useRef(null as HTMLElement|null);
 const [connectionPage,setConnectionPage]:[AccountConnectionPage|null,(value:AccountConnectionPage|null)=>void]=React.useState(null);
 const accountLookup=canViewPrivateCapacity&&initialView==='FIND'&&Boolean(initialQuery);
 const [view,setView]=React.useState(initialView==='FIND'&&!accountLookup&&!canBrowseBusinesses?'CONNECTIONS':initialView),[query,setQuery]=React.useState(initialQuery),[page,setPage]=React.useState(1),
  [results,setResults]=React.useState(null as AccountDirectoryPage|null),[connections,setConnections]=React.useState(null as AccountConnection[]|null),
  [busy,setBusy]=React.useState(false),[saving,setSaving]=React.useState(false),[error,setError]=React.useState(''),[notice,setNotice]=React.useState(''),[version,setVersion]=React.useState(0),[confirmId,setConfirmId]=React.useState('');
 const [verified,setVerified]=React.useState(false),[writeError,setWriteError]=React.useState('');
 const lock=React.useRef(false);
 const paused=!verified||busy||saving;
 function reload(){setVerified(false);setVersion((value:number)=>value+1);}
 function clearRecords(){setResults(null);setConnections(null);setConnectionPage(null);setConfirmId('');}
 function refreshWorkspace(){
  // Let the already submitted sign-out form finish its navigation.
  if(!document.querySelector('form[data-signing-out]'))router.refresh();
 }
 React.useEffect(()=>{
  if(view==='VEHICLES'||saving||view==='FIND'&&canBrowseBusinesses)return;
  if(view==='FIND'&&!query.trim()){setResults(null);setBusy(false);return;}
  const controller=new AbortController();let current=true;
  const timer=setTimeout(()=>{void(async()=>{
   if(current){setVerified(false);setBusy(true);setError('');}
   try{
    const url=view==='FIND'?`/api/account-directory?${new URLSearchParams({q:query.trim(),page:String(page)})}`:`/api/account-connections?page=${connectionRequestedPage}`;
    const response=await fetch(partnerApiPath(url,workspace),{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
    if(!current||lock.current)return;
    if(accessLost(response.status)){clearRecords();refreshWorkspace();}
    const value=await response.json().catch(()=>null);
    if(!current||lock.current)return;
    if(!response.ok)throw Error(responseError(value));
    if(!Array.isArray(value?.items))throw Error('Could not load connections. Try again.');
    if(view==='FIND')setResults(value as AccountDirectoryPage);else {const parsed=accountConnectionPageSchema.parse(value);if(parsed.pageSize!==8)throw Error();setConnections(parsed.items);setConnectionPage(parsed);}
    setVerified(true);
   }catch(problem){if(current&&!controller.signal.aborted&&!lock.current)setError(problem instanceof Error&&problem.name==='Error'?problem.message:'Could not load connections. Try again.');}
   finally{if(current)setBusy(false);}
  })();},view==='FIND'?250:0);
  return()=>{current=false;clearTimeout(timer);controller.abort();};
 },[view,query,page,version,workspace?.id,workspace?.membershipRevision,saving,canBrowseBusinesses,connectionRequestedPage]);
 React.useEffect(()=>{
  if(view==='VEHICLES')return;
  const onFocus=()=>{if(!lock.current&&document.visibilityState==='visible')reload();};
  window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);
  return()=>{window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);};
 },[view]);
 function show(next:View){setView(next);setPage(1);setError('');setWriteError('');setNotice('');setConfirmId('');if(next!=='VEHICLES')reload();}
 function connectionsPage(next:number){
  if(paused)return;clearRecords();setVerified(false);setError('');
  const url=new URL(window.location.href);if(next===1)url.searchParams.delete('page');else url.searchParams.set('page',String(next));
  // Let Next copy its internal history and synchronize useSearchParams.
  window.history.replaceState(null,'',url);
  connectionsStart.current?.scrollIntoView({block:'start'});connectionsStart.current?.focus({preventScroll:true});
 }
 function search(value:string,nextPage=1){setResults(null);setQuery(value);setPage(nextPage);setVerified(false);}
 async function act(method:'POST'|'PATCH',body:Record<string,string>){
  if(lock.current||paused)return;
  lock.current=true;setSaving(true);setVerified(false);setError('');setWriteError('');setNotice('');
  try{
   const response=await fetch(partnerApiPath('/api/account-connections',workspace),{method,cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
   if(accessLost(response.status)){clearRecords();refreshWorkspace();}
   const value=await response.json().catch(()=>null);
   if(!response.ok){
    setWriteError(response.status<500?responseError(value):'The saved change could not be confirmed. Refresh before trying again.');
   }else if(value&&typeof value.id==='string'&&typeof value.status==='string'){
    setNotice(method==='POST'?'Request sent':body.decision==='ACCEPT'?'Connected':body.decision==='REVOKE'?'Disconnected':'Request updated.');
   }else setWriteError('The saved change could not be confirmed. Refresh before trying again.');
  }catch{setWriteError('The saved change could not be confirmed. Refresh before trying again.');}
  finally{
   setConfirmId('');setSaving(false);lock.current=false;reload();
   // A lost response may follow a committed accept/revoke. Re-read the
   // server-owned sharing recipients as well as this connection page.
   if(canShareVehicles&&method==='PATCH')refreshWorkspace();
  }
 }
 const active=connections?.filter((item:AccountConnection)=>['PENDING','ACCEPTED'].includes(item.status))??[];
 const disconnecting=active.find((item:AccountConnection)=>item.id===confirmId&&item.status==='ACCEPTED'&&item.canManage);
 const history=connections?.filter((item:AccountConnection)=>!['PENDING','ACCEPTED'].includes(item.status))??[];
 return <div className={styles.directory}>
  {accountLookup||canShareVehicles||canBrowseBusinesses?<Localized as="nav" copy={['aria-label']} className={styles.tabs} role="tablist" aria-label="Network views">
   {([...(accountLookup||canBrowseBusinesses?[['FIND',canBrowseBusinesses?'Business partners':'Find transporters',Search] as const]:[]),['CONNECTIONS','Connections',Check],...(canShareVehicles?[['VEHICLES','Vehicle sharing',Truck] as const]:[])] as const).map(([key,label,Icon])=><button key={key} type="button" role="tab" aria-selected={view===key} disabled={saving} onClick={()=>show(key)}><Icon aria-hidden="true"/><Text message={label}/></button>)}
  </Localized>:<div className={styles.connectionHeading}><h2><Text message="Connections"/></h2>{workspace&&canViewPrivateCapacity?<Link className="button secondary small" href="/?view=directory"><Search aria-hidden="true"/><Text message="Discover Transporters"/></Link>:null}</div>}
  {notice?<p role="status" className={styles.feedback}><Text message={notice}/></p>:null}
  {error||writeError?<div role="alert" className={styles.feedback}><p><FeedbackText message={error||writeError} fallback={error?'Could not load connections. Try again.':'The saved change could not be confirmed. Refresh before trying again.'}/></p><button className="button secondary small" disabled={busy||saving} onClick={()=>{setWriteError('');reload();}}><Text message="Retry"/></button></div>:null}
  {view==='FIND'?(canBrowseBusinesses?<BusinessDirectory initialQuery={initialQuery}/>:<section className={styles.directory} aria-busy={busy}>
   <div className={styles.search}><label><Text message="Find transport accounts"/><Localized as="input" copy={['placeholder']} value={query} disabled={saving} onChange={(event:React.ChangeEvent<HTMLInputElement>)=>search(event.target.value)} placeholder="Account name, first name or @handle" autoComplete="off" maxLength={120}/></label>{query?<Localized as="button" copy={['aria-label']} className="button secondary icon-button" aria-label="Clear search" disabled={saving} onClick={()=>search('')}><X aria-hidden="true"/></Localized>:<Search aria-hidden="true"/>}</div>
   {!query.trim()?<div><Link className="button secondary small" href="/?view=directory"><Search aria-hidden="true"/><Text message="Discover Transporters"/></Link></div>:null}
   <div role="status" aria-live="polite">{busy?<span className="meta"><Text message="Searching…"/></span>:results&&!results.items.length?<p className="meta"><Text message="No accounts match this search."/></p>:null}</div>
   {results?<><div className={styles.grid}>{results.items.map((account:DirectoryAccount)=><article className={styles.business} key={`${account.kind}:${account.id}`}><header>{account.kind==='BUSINESS'?<Building2 aria-hidden="true"/>:account.kind==='DRIVER'?<UserRound aria-hidden="true"/>:<Truck aria-hidden="true"/>}<div><span className={styles.handle}><Text message={accountLabel(account)}/></span><h2>{account.name}</h2>{account.handle?<span className={styles.handle}>@{account.handle}</span>:null}</div></header>{account.statusBadge&&account.statusBadge!=='TRANSPORT_PROVIDER'&&account.statusBadge!=='FLEET_DRIVER'?<span className={styles.statusBadge}><Text message={statusLabels[account.statusBadge]}/></span>:null}{account.managerName?<p><Text message="Account manager"/> · {account.managerName}</p>:null}{account.city?<p>{account.city}</p>:null}{account.networkSize!==null?<p><Text message="Vehicles in network"/> · {account.networkSize}</p>:null}<div className={styles.actions}>{account.handle&&account.kind!=='BUSINESS'?<a className="button secondary small" href={`/@${encodeURIComponent(account.handle)}`}><Text message="View profile"/></a>:null}{account.connectionStatus?<button type="button" className="button secondary small" onClick={()=>show('CONNECTIONS')}><Text message={account.connectionStatus==='ACCEPTED'?'Connected':'View request'}/></button>:workspace?.permissions.team===false?null:<button type="button" className="button small" disabled={paused} onClick={()=>{void act('POST',{kind:account.kind,targetId:account.id});}}><Text message="Request connection"/></button>}</div></article>)}</div>{results.pageCount>1?<nav className={styles.pager}><button className="button secondary small" disabled={paused||results.page===1} onClick={()=>search(query,results.page-1)}><Text message="Previous"/></button><span>{results.page} / {results.pageCount}</span><button className="button secondary small" disabled={paused||results.page>=results.pageCount} onClick={()=>search(query,results.page+1)}><Text message="Next"/></button></nav>:null}</>:null}
  </section>):view==='CONNECTIONS'?<section ref={connectionsStart} tabIndex={-1} aria-label={t('Connections')} className={styles.directory} aria-busy={busy} style={{scrollMarginTop:110}}>
   {!error&&connections===null?<SurfaceSkeleton compact label="Loading…"/>:null}
   {!busy&&!error&&connections!==null&&connectionPage?.total===0?<p className="meta"><Text message="No connections"/></p>:null}
   <div className={styles.grid}>{active.map((item:AccountConnection)=><article className={styles.business} key={item.id}><header>{item.account.kind==='BUSINESS'?<Building2 aria-hidden="true"/>:<Truck aria-hidden="true"/>}<div><span className={styles.handle}><Text message={item.status==='ACCEPTED'?'Connected':item.direction==='INCOMING'?'Incoming request':'Request sent'}/></span><h2>{item.account.name}</h2>{item.account.handle?<span className={styles.handle}>@{item.account.handle}</span>:null}</div></header><div className={styles.actions}>{item.canManage&&item.status==='PENDING'&&item.direction==='INCOMING'?<><button className="button small" disabled={paused} onClick={()=>{void act('PATCH',{id:item.id,decision:'ACCEPT'});}}><Text message="Accept"/></button><button className="button secondary small" disabled={paused} onClick={()=>{void act('PATCH',{id:item.id,decision:'DECLINE'});}}><Text message="Decline"/></button></>:null}{item.canManage&&item.status==='PENDING'&&item.direction==='OUTGOING'?<button className="button secondary small" disabled={paused} onClick={()=>{void act('PATCH',{id:item.id,decision:'CANCEL'});}}><Text message="Cancel request"/></button>:null}{item.status==='ACCEPTED'&&canViewPrivateCapacity&&item.account.handle&&['ORGANIZATION','PROVIDER_PROFILE'].includes(item.account.kind)?<Link className="button secondary small" href={`/?${new URLSearchParams({view:'private',provider:item.account.handle,...(workspace?{workspace:workspace.id}:{})})}`}><MapPinned aria-hidden="true"/><Text message="Shared vehicles"/></Link>:null}{workspace?.permissions.tracking&&item.status==='ACCEPTED'&&['ORGANIZATION','PROVIDER_PROFILE'].includes(item.account.kind)?<Link className="button secondary small" href={networkTrackingHref(false,{workspace:workspace.id,connection:item.id})}><Text message="Open Tracking"/></Link>:null}{item.status==='ACCEPTED'&&canShareVehicles?<button className="button secondary small" disabled={paused} onClick={()=>show('VEHICLES')}><Text message="Share vehicles"/></button>:null}{item.status==='ACCEPTED'&&item.canManage?<button className="button secondary small" type="button" aria-haspopup="dialog" disabled={paused} onClick={()=>setConfirmId(item.id)}><Text message="Disconnect"/></button>:null}</div></article>)}</div>
   {history.length?<details open={active.length===0}><DisclosureSummary><Text message="Past requests"/> ({history.length})</DisclosureSummary><div className={styles.grid}>{history.map((item:AccountConnection)=><article className={styles.business} key={item.id}><header>{item.account.kind==='BUSINESS'?<Building2 aria-hidden="true"/>:<Truck aria-hidden="true"/>}<div><span className={styles.handle}><Text message={item.status==='REVOKED'?'Disconnected':item.status==='DECLINED'?'Declined':'Cancelled'}/></span><h2>{item.account.name}</h2>{item.account.handle?<span className={styles.handle}>@{item.account.handle}</span>:null}</div></header></article>)}</div></details>:null}
   {connectionPage&&connectionPage.pageCount>1?<Localized as="nav" copy={['aria-label']} className={styles.pager} aria-label="Connections"><button className="button secondary small" disabled={paused||connectionPage.page===1} onClick={()=>connectionsPage(connectionPage.page-1)}><Text message="Previous"/></button><span>{connectionPage.page} / {connectionPage.pageCount}</span><button className="button secondary small" disabled={paused||connectionPage.page>=connectionPage.pageCount} onClick={()=>connectionsPage(connectionPage.page+1)}><Text message="Next"/></button></Localized>:null}
  </section>:<section className={styles.directory}>{children}</section>}
  {disconnecting?<TrackingDetailDialog title="Disconnect" closeLabel="Close" onClose={()=>{if(!lock.current){setConfirmId('');setError('');}}}>
   <div className="stack" aria-busy={saving}>
    <strong>{disconnecting.account.name}</strong>
    <p><Text message="Disconnecting stops vehicle access shared through this connection."/></p>
    {error?<p role="alert"><FeedbackText message={error} fallback="Could not load connections. Try again."/></p>:null}
    <div className={styles.actions}><button type="button" className="button secondary" disabled={saving} onClick={()=>{setConfirmId('');setError('');}}><Text message="Cancel"/></button><button type="button" className="button danger" disabled={paused} onClick={()=>void act('PATCH',{id:disconnecting.id,decision:'REVOKE'})}><Text message="Disconnect"/></button></div>
   </div>
  </TrackingDetailDialog>:null}
 </div>;
}
