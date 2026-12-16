'use client';

import React from 'react';
import Link from 'next/link';
import {Network} from 'lucide-react';
import {FeedbackText,Text} from './localization';

type Status='PENDING'|'ACCEPTED'|null;

export function PublicLogisticsConnect({handle,initialStatus}:{handle:string;initialStatus:Status}){
  const [status,setStatus]:[Status,(value:Status)=>void]=React.useState(initialStatus);
  const [saving,setSaving]=React.useState(false);
  const [error,setError]=React.useState('');
  const submitting=React.useRef(false);
  const fallback='Could not send the connection request. Try again.';

  async function connect(){
    if(submitting.current)return;
    submitting.current=true;
    setSaving(true);setError('');
    try{
      const response=await fetch('/api/public/logistics-directory/connection?'+new URLSearchParams({handle}),{
        method:'POST',headers:{'Content-Type':'application/json'},body:'{}',
        cache:'no-store',signal:AbortSignal.timeout(15000)
      });
      const result=await response.json();
      if(!response.ok)throw Error(typeof result?.error?.message==='string'?result.error.message:fallback);
      if(result.status!=='PENDING'&&result.status!=='ACCEPTED')throw Error(fallback);
      setStatus(result.status);
    }catch(problem){
      setError(problem instanceof Error?problem.message:fallback);
    }finally{
      submitting.current=false;setSaving(false);
    }
  }

  return <div>
    {status?<Link className="button secondary" href="/app/network"><Network aria-hidden="true"/>
      <Text message={status==='ACCEPTED'?'Connected':'Connection pending'}/>
    </Link>:<button type="button" className="button" aria-busy={saving} disabled={saving} onClick={()=>{void connect();}}>
      <Network aria-hidden="true"/><Text message={saving?'Sending…':'Add to Network'}/>
    </button>}
    {error?<p className="alert error" role="alert"><FeedbackText message={error} fallback={fallback}/></p>:null}
  </div>;
}
