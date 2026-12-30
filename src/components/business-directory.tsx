'use client';
import {ExampleBadge} from './example-badge';
import React from 'react';
import Link from 'next/link';
import {DisclosureSummary} from './disclosure-summary';
import {knownAccountPage,knownAccountResults,knownProfileHref} from '@/lib/known-account-links.js';
import {Building2,CheckCircle2,Minus,Search,X,ChevronRight,ShieldCheck} from 'lucide-react';
import type {BusinessDirectoryPage,BusinessDocumentBadge,DirectoryBusiness} from '@/lib/business-directory/contracts';
import {businessDocumentLabel,businessDocumentState,parseBusinessDirectoryPage} from '@/lib/business-directory/client-contract.js';
import {Localized,Text,FeedbackText} from './localization';
import styles from './business-directory.module.css';

export function BusinessDocumentBadges({documents}:{documents:BusinessDocumentBadge[]}){
 return <ul className={styles.badges}>{documents.map(badge=><li key={badge.type}><span><Text message={businessDocumentLabel(badge.type)}/></span><strong data-reviewed={badge.verified}>{badge.verified?<CheckCircle2 aria-hidden="true"/>:<Minus aria-hidden="true"/>}<Text message={businessDocumentState(badge)}/></strong></li>)}</ul>;
}
export function BusinessDirectory({active=true,initialQuery=''}:{active?:boolean;initialQuery?:string}){
 // A controlled field can lose text entered before the first client render.
 const [ready,setReady]=React.useState(false);
 const [query,setQuery]=React.useState(initialQuery),[page,setPage]=React.useState(1),[result,setResult]=React.useState(null as BusinessDirectoryPage|null),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(false),[retry,setRetry]=React.useState(0);
 React.useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  if(params.get('partners')==='find')setPage(knownAccountPage(params.get('knownPage'))??1);
  setReady(true);
 },[]);
 React.useEffect(()=>{
  if(!active||!ready)return;
  const controller=new AbortController();let current=true;
  setResult(null);setError('');setBusy(true);
  const timer=setTimeout(()=>{void (async()=>{const timeout=setTimeout(()=>controller.abort(),20000);try{
   const response=await fetch(`/api/business-directory?${new URLSearchParams({q:query.trim(),page:String(page),includeExample:'1',includeBasic:'1'})}`,{cache:'no-store',signal:controller.signal});
   const data:unknown=await response.json();if(!response.ok)throw new Error('Could not load workspace details. Please try again.');
   const parsed=parseBusinessDirectoryPage(data);if(parsed.page!==page&&!(page>1&&parsed.page===1))throw new Error('Could not load workspace details. Please try again.');
   if(current)setResult(parsed);
  }catch(problem){if(current)setError(problem instanceof Error&&!controller.signal.aborted?problem.message:'Could not load workspace details. Please try again.');}finally{clearTimeout(timeout);if(current)setBusy(false);}})();},300);
  return()=>{current=false;clearTimeout(timer);controller.abort();};
 },[ready,active,query,page,retry]);
 return <section className={styles.lookupPanel} aria-busy={busy||!ready}>
  <div className={styles.lookup}>
   <label>
    <span className="sr-only"><Text message="Find businesses"/></span>
    <Localized as="input" disabled={!ready||!active} copy={['placeholder']} value={query}
     onChange={(event:React.ChangeEvent<HTMLInputElement>)=>{setQuery(event.target.value);setPage(1);setResult(null);}}
     placeholder="Name or @username" autoComplete="off" maxLength={120}/>
   </label>
   {query?<Localized as="button" copy={['aria-label']} className="button secondary icon-button"
    aria-label="Clear search" onClick={()=>{setQuery('');setPage(1);setResult(null);}}>
    <X aria-hidden="true"/>
   </Localized>:<Search aria-hidden="true"/>}
  </div>
  {error?<div role="alert"><p><FeedbackText message={error} fallback="Could not load workspace details. Please try again."/></p><button className="button secondary small" onClick={()=>setRetry(retry+1)}><Text message="Retry"/></button></div>:null}
  <div role="status" aria-live="polite">{busy?<span className="meta"><Text message="Searching…"/></span>:result&&!result.items.length?<p className="meta"><Text message="No businesses match this search."/></p>:null}</div>
  {result?<><div className={styles.knownList}>{result.items.map((business:DirectoryBusiness)=>{
   const reviewed='documents' in business?business.documents.filter(document=>document.verified):[];
   const profile=business.kind==='BROKER'?knownProfileHref(business.handle,result.page,query):null;
   const identity=<>
    <Building2 aria-hidden="true"/>
    <div>
     <h2>{business.name}</h2>
     <div className={styles.knownMeta}>
      <bdi>@{business.handle}</bdi>
      {business.example&&<ExampleBadge/>}
      {'city' in business&&business.city&&<span>{business.city}</span>}
     </div>
    </div>
    {profile&&<ChevronRight aria-hidden="true"/>}
   </>;
   return <article key={business.id} className={styles.knownRow}>
    {profile?<Link href={profile} prefetch={false} className={styles.knownLink} onNavigate={()=>{
      // Record the originating search on navigation, never on each keystroke.
      const url=knownAccountResults({knownPage:String(result.page),knownQuery:query});
      if(url)window.history.replaceState(null,'',url);
    }}>{identity}</Link>:<header className={styles.knownLink}>{identity}</header>}
    {reviewed.length>0?<details className={styles.knownChecks}>
     <DisclosureSummary><ShieldCheck aria-hidden="true"/><Text message="Reviewed documents"/> · {reviewed.length}</DisclosureSummary>
     {'managerName' in business&&business.managerName&&<p><Text message="Account manager"/> · {business.managerName}</p>}
     <BusinessDocumentBadges documents={reviewed}/>
    </details>:null}
   </article>;
  })}</div>{result.pageCount>1?<Localized as="nav" copy={['aria-label']} className={styles.pager} aria-label="Business result pages"><button className="button secondary small" disabled={result.page===1||busy} onClick={()=>setPage(result.page-1)}><Text message="Previous"/></button><span>{result.page} / {result.pageCount}</span><button className="button secondary small" disabled={result.page>=result.pageCount||busy} onClick={()=>setPage(result.page+1)}><Text message="Next"/></button></Localized>:null}</>:null}
 </section>;
}
// These tabs update in place. Keep reload and links on the active tab
// without keeping an earlier partner search or vehicle selection.
export function rememberTransporterTab(view:'FIND'|'CONNECTIONS'|'VEHICLES') {
 const url=new URL(window.location.href);
 for(const key of ['partners','partnerQuery','q','start','page','knownPage','view','vehicle','returnTo'])url.searchParams.delete(key);
 if(view==='FIND')url.searchParams.set('partners','find');
 if(view==='VEHICLES')url.searchParams.set('view','vehicles');
 window.history.replaceState(null,'',url);
}

export function NetworkViews({children,discoveryLink,initialDirectory=false,initialQuery='',sharingLabel='Shared with'}:{children:React.ReactNode;discoveryLink?:React.ReactNode;initialDirectory?:boolean;initialQuery?:string;sharingLabel?:string}){
 const [view,setView]=React.useState(initialDirectory?'DIRECTORY':'SHARED');
 function show(next:'DIRECTORY'|'SHARED'){
  if(next===view)return;
  rememberTransporterTab(next==='DIRECTORY'?'FIND':'VEHICLES');
  setView(next);
 }
 return <>
  <div className={styles.networkBar}>
   <Localized as="nav" copy={['aria-label']} className={styles.tabs} role="tablist" aria-label="Network">
    <button type="button" role="tab" aria-selected={view==='SHARED'} onClick={()=>show('SHARED')}>
     <Text message={sharingLabel}/>
    </button>
    {(!discoveryLink||view==='DIRECTORY')&&<button type="button" role="tab" aria-selected={view==='DIRECTORY'} onClick={()=>show('DIRECTORY')}>
     <Text message="Find a known account"/>
    </button>}
   </Localized>
   {view!=='DIRECTORY'&&discoveryLink}
  </div>
  <div hidden={view!=='SHARED'}>{children}</div>
  {view==='DIRECTORY'?<BusinessDirectory initialQuery={initialQuery}/>:null}
 </>;
}
