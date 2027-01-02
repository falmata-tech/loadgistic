'use client';

import React from 'react';
import {PartnerReservationPreview} from './partner-reservation-preview';
import {ArrowUpRight, CalendarClock, MapPinned, Search, UserPlus} from 'lucide-react';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {demoDispatchProviders,type DemoDispatchProvider} from '@/lib/demo-dispatch-providers.js';
import {networkLoginHref,networkPartnersIntent} from '@/lib/network-return-intent.js';
import {useBlockedProviders} from './content-safety';
import {ExampleBadge} from './example-badge';
import {SurfaceSkeleton} from './loading-state';
import {Localized,Text} from './localization';
import {ProfileOriginLink} from './profile-origin-navigation';
import styles from './business-directory.module.css';
import preview from './partner-preview.module.css';

const pageSize=8;

export function PartnerPreview(){
  const [items,setItems]:[DemoDispatchProvider[]|null,(rows:DemoDispatchProvider[])=>void]=React.useState(null);
  const [failed,setFailed]=React.useState(false);
  const [attempt,retry]=React.useReducer((value:number)=>value+1,0);
  const {blocked}=useBlockedProviders();
  const params=useSearchParams();
  const search=params.get('q')||'';
  const term=search.trim().toLowerCase();
  const results=items?.filter(row=>!blocked.includes(row.handle)&&
    (!term||row.name.toLowerCase().includes(term)||('@'+row.handle).includes(term)))??[];
  const pages=Math.max(1,Math.ceil(results.length/pageSize));
  const page=Math.min(pages,Math.max(1,Math.floor(Number(params.get('page'))||1)));
  const first=(page-1)*pageSize;
  const [partner,choosePartner]=React.useState('');
  const reserving=results.slice(first,first+pageSize).find(row=>row.handle===partner);
  const records=React.useRef(null as HTMLDivElement|null);

  React.useEffect(()=>{
    const controller=new AbortController();
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]);
    setFailed(false);
    void (async()=>{
      try {
        const response=await fetch('/api/public/capacity/providers',{cache:'no-store',signal});
        if(!response.ok)throw Error();
        const providers=demoDispatchProviders(await response.json());
        if(!controller.signal.aborted)setItems(providers);
      }catch{
        if(!controller.signal.aborted)setFailed(true);
      }
    })();
    return ()=>controller.abort();
  },[attempt]);

  function update(value:string,nextPage=1){
    const query=new URLSearchParams({view:'partners'});
    if(value)query.set('q',value);
    if(nextPage>1)query.set('page',String(nextPage));
    window.history.replaceState(null,'','?'+query);
    if(records.current)records.current.scrollTop=0;
  }

  return <Localized as="section" className={preview.panel} copy={['aria-label']} aria-label="Manage partners">
    <div className={preview.bar}>
      <label className={styles.lookup}>
        <Search aria-hidden="true"/>
        <span className="sr-only"><Text message="Search"/></span>
        <Localized as="input" copy={['placeholder']} type="search" value={search} maxLength={100}
          placeholder="Search" onChange={(event:React.ChangeEvent<HTMLInputElement>)=>update(event.target.value)}/>
      </label>
      <Link prefetch={false} className={styles.open} href={networkLoginHref(networkPartnersIntent('private','connections'))}>
        <UserPlus aria-hidden="true"/><Text message="Invite a transporter"/>
      </Link>
    </div>
    <div className={preview.records} ref={records}>
      {failed?<div role="alert" className={styles.feedback}>
        <Text message="Could not load connections. Try again."/> <button className="button secondary small" onClick={retry}><Text message="Retry"/></button>
      </div>:!items?<SurfaceSkeleton/>:results.length?<div className={styles.connectionsList}>
        {results.slice(first,first+pageSize).map(({name,handle,vehicleCount})=>
          <article className={styles.connection} key={handle}>
            <header>
              <div>
                <h2><ProfileOriginLink className={styles.profileLink} origin="partners" recordId={handle} href={'/@'+encodeURIComponent(handle)+'?from=partners'}>
                  <bdi>{name}</bdi><ArrowUpRight size={16} aria-hidden="true"/>
                </ProfileOriginLink></h2>
                <span className={styles.handle}>@{handle} <ExampleBadge/></span>
              </div>
            </header>
            <div className={styles.connectionActions}>
              <Link prefetch={false} className={styles.open} href={'/?'+new URLSearchParams({view:'private',provider:handle})}>
                <MapPinned aria-hidden="true"/><Text message={vehicleCount===1?'{count} shared vehicle':'{count} shared vehicles'} values={{count:vehicleCount}}/>
              </Link>
              <button type="button" className={styles.open} aria-haspopup="dialog" onClick={()=>choosePartner(handle)}>
                <CalendarClock aria-hidden="true"/><Text message="Dedicated vehicles"/>
              </button>
            </div>
          </article>)}
      </div>:<p role="status"><Text message={term?'No accounts match this search.':'No connections'}/></p>}
    </div>
    {reserving&&<PartnerReservationPreview key={partner} name={reserving.name} handle={partner} onClose={()=>choosePartner('')}/>}
    {pages>1&&<Localized as="nav" className={styles.pager} copy={['aria-label']} aria-label="Connections">
      <button className="button secondary small" disabled={page===1} onClick={()=>update(search,page-1)}><Text message="Previous"/></button>
      <span aria-live="polite">{page} / {pages}</span>
      <button className="button secondary small" disabled={page===pages} onClick={()=>update(search,page+1)}><Text message="Next"/></button>
    </Localized>}
  </Localized>;
}
