'use client';

import React from 'react';
import {useRouter} from 'next/navigation';
import {LoadingIndicator} from './loading-state';
import {useTranslation} from './localization';
import styles from './workspace-filter-form.module.css';

/** Read-only GET filters. Keep the current results mounted until their replacement arrives. */
export function WorkspaceFilterForm({action,label,className,children,results}:{
  action:string;label?:string;className:string;children:React.ReactNode;results?:React.ReactNode;
}){
  const {t}=useTranslation();
  const router=useRouter();
  const [pending,startTransition]=React.useTransition();
  const form=<form className={className+' '+styles.filters} action={action} method="get"
    aria-label={label?t(label):undefined} data-navigation-tabs={results?'':undefined} aria-busy={pending} onSubmit={event=>{
      event.preventDefault();
      const url=new URL(event.currentTarget.action);
      if(url.origin!==window.location.origin)return;
      if(pending)return;
      url.search='';
      for(const [name,value] of new FormData(event.currentTarget)){
        if(typeof value==='string')url.searchParams.append(name,value);
      }
      startTransition(()=>router.push(url.pathname+url.search+url.hash));
    }}>
    {children}
    {pending?<LoadingIndicator className={styles.progress}/>:null}
  </form>;
  if(!results)return form;
  // A stale profile link would carry the previous search back to the directory.
  return <>{form}<div className={styles.results} data-navigation-results="" inert={pending} aria-busy={pending}>{results}</div></>;

}
