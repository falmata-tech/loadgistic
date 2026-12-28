'use client';

import {RefreshCw} from 'lucide-react';
import {useRouter} from 'next/navigation';
import React from 'react';
import {Text} from './localization';

export function CapacityWorkspaceRetry(){
 const router=useRouter();
 const [pending,startTransition]=React.useTransition();
 return <section className="page" aria-busy={pending}>
  <p role="alert" className="alert error"><Text message="Could not finish loading vehicles. Please try again."/></p>
  <div><button type="button" className="button secondary" disabled={pending} onClick={()=>startTransition(()=>router.refresh())}>
   <RefreshCw size={18} aria-hidden="true"/><Text message="Try again"/>
  </button></div>
 </section>;
}
