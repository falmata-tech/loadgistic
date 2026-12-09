'use client';

import {FileQuestion,Home,RefreshCw,Headphones,TriangleAlert} from 'lucide-react';
import Link from 'next/link';
import {Logo} from './logo';
import {LanguagePicker,Text} from './localization';
import styles from './page-recovery.module.css';

export function PageRecovery({missing=false,onRetry}:{missing?:boolean;onRetry?:()=>void}){
 const Icon=missing?FileQuestion:TriangleAlert;
 return <div className={styles.page}>
  <header className={styles.header}><Logo documentNavigation/><LanguagePicker/></header>
  <main className={styles.main}>
   <section className={styles.card} aria-labelledby="page-recovery-title">
    <span className={styles.icon}><Icon aria-hidden="true"/></span>
    <h1 id="page-recovery-title"><Text message={missing?'Page not found':'We could not open this page.'}/></h1>
    <p><Text message={missing?'Check the link or return to your workspace.':'Try again, or return to your workspace.'}/></p>
    <div className={styles.actions}>
     {onRetry?<button type="button" className="button" onClick={onRetry}><RefreshCw aria-hidden="true"/><Text message="Try again"/></button>:null}
     <Link className={`button${onRetry?' secondary':''}`} href="/login"><Home aria-hidden="true"/><Text message="Open workspace"/></Link>
     <Link className="button secondary" href="/help"><Headphones aria-hidden="true"/><Text message="Support"/></Link>
    </div>
   </section>
  </main>
 </div>;
}
