import {useEffect,useState} from 'react';
import {apiOrigin} from '../api/http';
import {identityImagePath} from '../api/identity-image';
import {useAccount} from '../session/provider';

export function useMarketplaceImage(path:string){
 const {request,session,busy}=useAccount();
 const protectedImage=identityImagePath(path);
 const scope=protectedImage&&session&&!busy?JSON.stringify([session.user.id,session.user.hideExamples,path]):'';
 const [loaded,setLoaded]=useState({scope,uri:''});
 // Discard bytes before rendering a new session, including a return to guest mode.
 if(loaded.scope!==scope)setLoaded({scope,uri:''});
 useEffect(()=>{
  let current=true;
  if(scope)void request(path).then(uri=>{
   if(current&&typeof uri==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(uri))setLoaded({scope,uri});
  }).catch(()=>{/* The caller keeps the named account icon on a failed read. */});
  return ()=>{current=false;};
 },[request,scope,path]);
 if(!path||!path.startsWith('/')||busy)return '';
 if(protectedImage&&session)return loaded.scope===scope?loaded.uri:'';
 return apiOrigin+path;
}
