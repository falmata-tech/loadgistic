import { useCallback,useRef,useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {ApiError} from '../api/response';
import { apiRequest } from '../api/http';
export function usePublicQuery<T>(path:string,parse?:(value:unknown)=>T,enabled=true,viewer?:{id:string;request:(path:string)=>Promise<unknown>}){
 const key=viewer?viewer.id+':'+path:path;
 const request=viewer?.request;
 const sequence=useRef(0),active=useRef<AbortController|null>(null);
 const [state,setState]=useState<{path:string;data:T|null;loading:boolean;error:string;status?:number}>({path:'',data:null,loading:true,error:''});
 const reload=useCallback(async(quiet=false)=>{
  const generation=++sequence.current;active.current?.abort();const controller=new AbortController();active.current=controller;
  if(!quiet)setState(previous=>({path:key,data:previous.path===key?previous.data:null,loading:true,error:''}));
  try{const raw=request?await request(path):await apiRequest(path,{signal:controller.signal}),data=parse?parse(raw):raw as T;if(generation===sequence.current)setState({path:key,data,loading:false,error:''});}
  catch(error){
   const status=error instanceof ApiError?error.status:0;
   const denied=[401,403,404,410].includes(status);
   if(generation===sequence.current&&!controller.signal.aborted)setState(previous=>({path:key,status,
    data:!denied&&previous.path===key?previous.data:null,loading:false,error:error instanceof Error?error.message:'Please try again.'}));
  }
 },[path,parse,key,request]);
 const refresh=useCallback(()=>reload(true),[reload]);
 useFocusEffect(useCallback(()=>{if(!enabled)return;void reload();return()=>{sequence.current++;active.current?.abort();};},[enabled,reload]));
 const current=enabled&&state.path===key;
 return {data:current?state.data:null,error:current?state.error:'',status:current?state.status:undefined,loading:!current||state.loading,reload,refresh};
}
