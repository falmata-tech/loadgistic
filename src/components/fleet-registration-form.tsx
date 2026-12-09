'use client';

import React from 'react';
import Link from 'next/link';
import {Save,UserPlus} from 'lucide-react';
import {FeedbackText,Text} from '@/components/localization';
import {browserRequest} from '@/lib/browser-request';
import {fleetReturnPath} from '@/lib/fleet-navigation.js';

export function FleetRegistrationForm({kind,returnTo,children}:{kind:'driver'|'vehicle';returnTo:string;children:React.ReactNode}){
  const submitLock=React.useRef(false);
  const [pending,setPending]=React.useState(false);
  const [checkRoster,setCheckRoster]=React.useState(false);
  const [error,setError]=React.useState('');
  const driver=kind==='driver';
  const endpoint=driver?'/api/fleet/drivers':'/api/fleet/vehicles';
  const Icon=driver?UserPlus:Save;

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(submitLock.current||checkRoster)return;
    const form=new FormData(event.currentTarget);
    submitLock.current=true;
    setPending(true);
    setError('');
    try{
      const {response,data}=await browserRequest<{ok?:boolean;destination?:string;message?:string;error?:string}>(endpoint,{
        method:'POST',headers:{accept:'application/json'},body:form,
      });
      if(response.ok&&data.ok===true&&data.destination&&data.message){
        const path=fleetReturnPath(data.destination,'');
        if(!path)throw Error('FLEET_REGISTRATION_DESTINATION_INVALID');
        const destination=new URL(path,window.location.origin);
        destination.searchParams.set('success',data.message);
        window.location.replace(destination.toString());
        return;
      }
      if(response.ok||response.status>=500)throw Error('FLEET_REGISTRATION_UNCONFIRMED');
      setError(data.error||'Could not complete this request. Please try again.');
    }catch{
      setCheckRoster(true);
    }
    submitLock.current=false;
    setPending(false);
  }

  return <form className="vehicle-registration-card" action={endpoint} method="post" onSubmit={submit} aria-busy={pending}>
    <input type="hidden" name="returnTo" value={returnTo}/>
    <fieldset className="fleet-registration-fields" disabled={pending}>{children}</fieldset>
    {error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="Could not complete this request. Please try again."/></p>:null}
    {checkRoster?<p className="alert error" role="alert"><Text message={driver?'We could not confirm whether the driver was added. Check your driver list before trying again.':'We could not confirm whether the vehicle was added. Check your vehicles before trying again.'}/></p>:null}
    <div className="vehicle-registration-actions">
      <Link className="button secondary" href={returnTo}><Text message={checkRoster?(driver?'Driver list':'Vehicles'):'Cancel'}/></Link>
      <button className="button success" disabled={pending||checkRoster}><Icon aria-hidden="true"/><Text message={pending?'Saving…':driver?'Add driver':'Add vehicle'}/></button>
    </div>
  </form>;
}
