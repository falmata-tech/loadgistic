'use client';

import React from 'react';
import {useRouter} from 'next/navigation';
import {PageRecovery} from '@/components/page-recovery';

export default function PageError({reset}:{error:Error&{digest?:string};reset:()=>void}){
 const router=useRouter();
 return <PageRecovery onRetry={()=>React.startTransition(()=>{router.refresh();reset();})}/>;
}
