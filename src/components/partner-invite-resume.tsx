'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import React from 'react';
import {partnerInvitePath,partnerInviteStorageKey,partnerInviteToken} from '@/lib/partner-invite.js';
import {Text} from './localization';

function subscribe(refresh:()=>void){
 window.addEventListener('pageshow',refresh);
 window.addEventListener('storage',refresh);
 return ()=>{window.removeEventListener('pageshow',refresh);window.removeEventListener('storage',refresh);};
}
function read(){try{return Boolean(partnerInviteToken(window.sessionStorage.getItem(partnerInviteStorageKey)));}catch{return false;}}
const noPending=()=>false;
export function PartnerInviteResume(){
 const path=usePathname(),pending=React.useSyncExternalStore(subscribe,read,noPending);
 if(!pending||path===partnerInvitePath)return null;
 return <div className="container" style={{paddingBlock:6,textAlign:'end'}}><Link className="button secondary small" href={partnerInvitePath}><Text message="Resume partner invitation"/></Link></div>;
}
