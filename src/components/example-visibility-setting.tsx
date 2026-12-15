'use client';

import React from 'react';
import {useRouter} from 'next/navigation';
import {useConfirmedVisibility} from '@/lib/use-discovery-example-visibility';
import {Text} from './localization';
import {businessRequest} from './business-workspace-choice';
import styles from './example-visibility-setting.module.css';

export function ExampleVisibilitySetting({initial}:{initial:boolean}){
 const router=useRouter();
 const {value:hidden,confirm}=useConfirmedVisibility(initial);
 const [saving,setSaving]=React.useState(false),[failed,setFailed]=React.useState(false);
 const flight=React.useRef(false);
 async function change(next:boolean){
  if(flight.current)return;
  flight.current=true;setSaving(true);setFailed(false);
  try{
   const response=await businessRequest('/api/account/example-visibility',{hideExamples:next});
   if(response?.hideExamples!==next)throw Error('Unconfirmed setting');
   confirm(next);
   router.refresh();
  }catch{setFailed(true);}
  finally{flight.current=false;setSaving(false);}
 }
 return <div className={styles.preference} aria-busy={saving}>
  <label className={styles.row}>
   <span><strong><Text message="Hide example accounts"/></strong><small><Text message="Show real accounts in Discover, Dispatch, Featured and partner lists."/></small></span>
   <input type="checkbox" role="switch" checked={hidden} disabled={saving} onChange={event=>void change(event.currentTarget.checked)}/>
  </label>
  {failed&&<p role="alert"><Text message="Could not save this preference. Try again."/></p>}
 </div>;
}
