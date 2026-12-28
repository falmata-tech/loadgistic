'use client';

import React from 'react';
import {Eye,Phone} from 'lucide-react';
import {Text} from '@/components/localization';
import {DisclosureSummary} from './disclosure-summary';
import styles from './account-workspace.module.css';

/** Keep opted-in channels and drafts in the same form even while collapsed. */
export function ProviderContactOptions({selected,children}:{selected:number;children:React.ReactNode}){
 const [count,setCount]=React.useState(selected);
 return <details className={styles.contactOptions}
   onChange={event=>setCount(event.currentTarget.querySelectorAll('input[type="checkbox"]:checked').length)}
   onInvalidCapture={event=>{
    // Native validation needs the invalid email or URL visible before it
    // moves focus. Opening the disclosure never submits or clears the draft.
    event.currentTarget.open=true;
   }}>
  <DisclosureSummary>
   <Phone aria-hidden="true" size={17}/>
   <Text message="Contact details"/>
   <span className={styles.channelCount}>
    <Eye aria-hidden="true" size={15}/><Text message="Selected"/> {count}
   </span>
  </DisclosureSummary>
  {children}
 </details>;
}
