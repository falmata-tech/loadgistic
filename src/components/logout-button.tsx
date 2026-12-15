"use client";


import {Text} from '@/components/localization';
import React from 'react';
import { LogOut } from 'lucide-react';

export function LogoutButton({compact=false}:{compact?:boolean}){
  const [working,setWorking]=React.useState(false);
  const form=React.useRef(null as HTMLFormElement|null);
  React.useEffect(()=>{
    function restore(event:PageTransitionEvent){
      if(!event.persisted)return;
      form.current?.removeAttribute('data-signing-out');
      setWorking(false);
    }
    window.addEventListener('pageshow',restore);
    return()=>window.removeEventListener('pageshow',restore);
  },[]);
  return <form action="/api/auth/logout" method="post" ref={form} onSubmit={event=>{
    if(event.currentTarget.hasAttribute('data-signing-out')){event.preventDefault();return;}
    // Mark the native form submission before any remaining read can refresh the route.
    event.currentTarget.setAttribute('data-signing-out','');
    setWorking(true);
  }}>
    <button type="submit" className={`button secondary icon-button-label ${compact?'small':''}`} style={{width:compact?undefined:'100%'}} disabled={working}><LogOut aria-hidden="true"/>{working?<Text message="Signing out…"/>:<Text message="Sign out"/>}</button>
  </form>;
}
