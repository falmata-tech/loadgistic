'use client';
import React from 'react';
import {UserRound} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {LogoutButton} from './logout-button';
import Link from 'next/link';
import styles from './staff-account.module.css';

export function StaffAccount({name,username,href,ariaLabel='Staff account',documentNavigation=false,exampleAccount=false}:{name:string;username?:string;href?:string;ariaLabel?:string;documentNavigation?:boolean;exampleAccount?:boolean}){
  const {t}=useTranslation();
  const AccountLink=documentNavigation?'a':Link;
  const account=React.useRef(null as HTMLDetailsElement|null);
  React.useEffect(()=>{
    const element=account.current;
    if(!element)return;
    function outside(event:Event){
      if(element?.open&&event.target instanceof Node&&!element.contains(event.target))element.open=false;
    }
    function escape(event:KeyboardEvent){
      if(element?.open&&event.key==='Escape'&&!event.defaultPrevented){
        element.open=false;
        element.querySelector('summary')?.focus({preventScroll:true});
      }
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
    };
  },[]);
  return <details ref={account} className={styles.account}>
    <summary aria-label={t(ariaLabel)}><UserRound aria-hidden="true"/><span className={styles.label}><Text message="Account"/></span></summary>
    <div className={styles.panel}><strong>{name}</strong>{username?<small>@{username}</small>:null}{exampleAccount?<small><Text message="Example account"/></small>:null}{href?<AccountLink href={href} onClick={()=>{if(account.current)account.current.open=false;}}><Text message="Account"/></AccountLink>:null}<LogoutButton compact/></div>
  </details>;
}
