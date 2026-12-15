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

// Follow refreshed account data in the same render and ignore older save responses.
export function useConfirmedVisibility<T extends boolean|null>(source:T){
 const [state,setState]=React.useState({source,value:source,generation:0});
 const current=source===state.source?state:{source,value:source,generation:state.generation+1};
 if(current!==state)setState(current);

 function confirm(value:T){
  setState((latest:typeof state)=>latest.generation===current.generation?{...latest,value}:latest);
 }
 return {value:current.value,confirm};
}

export function useDiscoveryExampleVisibility(accountHidden:boolean|undefined,guestStore:GuestPreferenceStorage,saveAccount:(hidden:boolean)=>Promise<void>){
 const [guestHidden,setGuestHidden]=React.useState(null as boolean|null);
 const accountPreference=useConfirmedVisibility(accountHidden??null);
 const [busy,setBusy]=React.useState(false),[failed,setFailed]=React.useState(false);
 const saving=React.useRef(false),signedIn=accountHidden!==undefined;
 const loadingGuest=!signedIn&&guestHidden===null;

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
   if(signedIn){await saveAccount(hidden);accountPreference.confirm(hidden);}
   else{
    setGuestHidden(hidden);
    try{await guestStore.write(hidden);}catch{/* Storage restrictions still allow a preference for this visit. */}
   }
  }catch{setFailed(true);}
  finally{saving.current=false;setBusy(false);}
 }

 return {hidden:signedIn?accountPreference.value===true:guestHidden??true,busy:busy||loadingGuest,failed,change};
}
