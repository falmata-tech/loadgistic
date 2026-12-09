import React from 'react';

export const discoveryExampleVisibilityKey='loadgistic.discover.hide-examples.v1';

type GuestPreferenceStorage={
 read:()=>boolean|Promise<boolean>;
 write:(hidden:boolean)=>void|Promise<void>;
};

export const browserDiscoveryExampleVisibility:GuestPreferenceStorage={
 read(){return window.localStorage.getItem(discoveryExampleVisibilityKey)==='1';},
 write(hidden){
  if(hidden)window.localStorage.setItem(discoveryExampleVisibilityKey,'1');
  else window.localStorage.removeItem(discoveryExampleVisibilityKey);
 }
};

export function useDiscoveryExampleVisibility(accountHidden:boolean|undefined,guestStore:GuestPreferenceStorage,saveAccount:(hidden:boolean)=>Promise<void>){
 const [guestHidden,setGuestHidden]=React.useState(null as boolean|null);
 const [confirmedAccountHidden,setConfirmedAccountHidden]=React.useState(accountHidden===true);
 const [busy,setBusy]=React.useState(false),[failed,setFailed]=React.useState(false);
 const saving=React.useRef(false),signedIn=accountHidden!==undefined;
 const loadingGuest=!signedIn&&guestHidden===null;

 React.useEffect(()=>{if(accountHidden!==undefined)setConfirmedAccountHidden(accountHidden);},[accountHidden]);
 React.useEffect(()=>{
  if(signedIn)return;
  let current=true;
  void Promise.resolve().then(guestStore.read).then(hidden=>{if(current)setGuestHidden(hidden);},()=>{if(current)setGuestHidden(false);});
  return()=>{current=false;};
 },[signedIn,guestStore]);

 async function change(hidden:boolean){
  if(saving.current||loadingGuest)return;
  saving.current=true;setBusy(true);setFailed(false);
  try{
   if(signedIn){await saveAccount(hidden);setConfirmedAccountHidden(hidden);}
   else{
    setGuestHidden(hidden);
    try{await guestStore.write(hidden);}catch{/* Storage restrictions still allow a preference for this visit. */}
   }
  }catch{setFailed(true);}
  finally{saving.current=false;setBusy(false);}
 }

 return {hidden:signedIn?confirmedAccountHidden:guestHidden??true,busy:busy||loadingGuest,failed,change};
}
