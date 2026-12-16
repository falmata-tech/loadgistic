'use client';

import {FileQuestion,Home,RefreshCw,Headphones,Route,TriangleAlert} from 'lucide-react';
import Link from 'next/link';
import {Logo} from './logo';
import {LanguagePicker,Text} from './localization';
import styles from './page-recovery.module.css';

export function PageRecovery({missing,onRetry}:{missing?:true|'tracking-link';onRetry?:()=>void}){
 const Icon=missing?FileQuestion:TriangleAlert;
 const trackingLink=missing==='tracking-link';
 return <div className={styles.page}>
  <header className={styles.header}><Logo documentNavigation/><LanguagePicker/></header>
  <main className={styles.main}>
   <section className={styles.card} aria-labelledby="page-recovery-title">
    <span className={styles.icon}><Icon aria-hidden="true"/></span>
    <h1 id="page-recovery-title"><Text message={trackingLink?'This tracking link is incomplete':missing?'Page not found':'We could not open this page.'}/></h1>
    <p><Text message={trackingLink?'Ask the sender for a new link, or open the shipment with its Tracking ID and code.':missing?'Check the link or return to your workspace.':'Try again, or return to your workspace.'}/></p>
    <div className={styles.actions}>
     {trackingLink?<Link className="button" href="/track"><Route aria-hidden="true"/><Text message="Track a shipment"/></Link>:<>
     {onRetry?<button type="button" className="button" onClick={onRetry}><RefreshCw aria-hidden="true"/><Text message="Try again"/></button>:null}
     <Link className={`button${onRetry?' secondary':''}`} href="/login"><Home aria-hidden="true"/><Text message="Open workspace"/></Link>
     <Link className="button secondary" href="/help"><Headphones aria-hidden="true"/><Text message="Support"/></Link>
     </>}
    </div>
   </section>
  </main>
 </div>;
}
