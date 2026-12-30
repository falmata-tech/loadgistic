import React from 'react';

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

export function useDiscoveryExampleVisibility(accountHidden:boolean,saveAccount:(hidden:boolean)=>Promise<void>){
 const accountPreference=useConfirmedVisibility(accountHidden);
 const [busy,setBusy]=React.useState(false),[failed,setFailed]=React.useState(false);
 const saving=React.useRef(false);
 async function change(hidden:boolean){
  if(saving.current)return;
  saving.current=true;setBusy(true);setFailed(false);
  try{await saveAccount(hidden);accountPreference.confirm(hidden);}
  catch{setFailed(true);}
  finally{saving.current=false;setBusy(false);}
 }
 return {hidden:accountPreference.value,busy,failed,change};
}
