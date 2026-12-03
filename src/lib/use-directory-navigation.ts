import React from 'react';
import {emptyDirectoryFilters,type DirectoryFilters,type Point} from './transporter-directory';

export type DirectoryCamera={center:Point;zoom:number};
type View={drilling?:boolean;clusterKeys?:string[];chosen:string;truckId:string;query:string;list:boolean;filters:DirectoryFilters;camera:DirectoryCamera|null;scroll:number};
type Entry={scope:string;view:View;parents:View[]};
const nativeProfileReturns=new Map<string,Entry>();
function browserHistory(){
 return typeof window!=='undefined'&&typeof window.history?.replaceState==='function'?window.history:null;
}
function saveEntry(entry:Entry,push=false){
 const history=browserHistory();
 if(history)history[push?'pushState':'replaceState']({...history.state,loadgisticDirectory:entry},'');
}

export function useDirectoryNavigation(handle:string,initialQuery:string,accountScope:string){
 const scope=['directory-v2',handle,initialQuery,accountScope].join('|');
 const [store]=React.useState(()=>{
  const saved:Entry|undefined=browserHistory()?.state?.loadgisticDirectory??nativeProfileReturns.get(scope);
  const root:View={chosen:handle,truckId:'',query:initialQuery,list:Boolean(initialQuery),filters:emptyDirectoryFilters,camera:null,scroll:0};
  return {entry:saved?.scope===scope?saved:{scope,view:root,parents:[]} as Entry};
 }) as [{entry:Entry},unknown];
 const [view,setView]=React.useState(store.entry.view) as [View,(v:View)=>void];
 const [restored,setRestored]=React.useState({camera:view.camera,scroll:view.scroll});
 const restore=React.useCallback((entry:Entry)=>{
  store.entry=entry;setView(entry.view);setRestored({camera:entry.view.camera,scroll:entry.view.scroll});
 },[store]);
 React.useEffect(()=>{
  nativeProfileReturns.delete(scope);
  if(!browserHistory())return;
  saveEntry(store.entry);
  const pop=(event:PopStateEvent)=>{const entry=event.state?.loadgisticDirectory as Entry|undefined;if(entry?.scope===scope)restore(entry);};
  window.addEventListener('popstate',pop);
  return()=>window.removeEventListener('popstate',pop);
 },[restore,scope,store]);
 function update(patch:Partial<View>){
  const next={...store.entry.view,...patch};
  store.entry={...store.entry,view:next};saveEntry(store.entry);setView(next);
 }
 function pushView(patch:Partial<View>,restoreCamera=true){
  const prev=store.entry,from=prev.view;
  saveEntry(prev);
  const next={...prev,parents:[...prev.parents,from],view:{...from,...patch}};
  saveEntry(next,true);
  if(restoreCamera)restore(next);
  else{store.entry=next;setView(next.view);}
 }
 function select(chosen:string,truckId=''){
  const view=store.entry.view;
  if(view.chosen===chosen&&view.truckId===truckId&&!view.clusterKeys?.length)return;
  pushView({chosen,truckId,list:false,drilling:false,camera:null,clusterKeys:[],scroll:0});
 }
 function beginClusterZoom(){
  if(!store.entry.view.drilling)pushView({drilling:true},false);
 }
 function openGroup(clusterKeys:string[]){
  if(clusterKeys.length)pushView({clusterKeys,list:false,scroll:0});
 }
 function back(all=false){
  const prev=store.entry,depth=prev.parents.length;
  if(!depth)return false;
  const count=all?depth:1;
  const browser=browserHistory();
  if(browser?.state?.loadgisticDirectory?.scope===scope)browser.go(-count);
  else restore({...prev,parents:prev.parents.slice(0,depth-count),view:prev.parents[depth-count]});
  return true;
 }
 const remember=React.useCallback((patch:Partial<Pick<View,'camera'|'scroll'>>)=>{
  store.entry={...store.entry,view:{...store.entry.view,...patch}};
 },[store]);
 const resume=React.useCallback(()=>{
  const saved=nativeProfileReturns.get(scope);
  if(saved){nativeProfileReturns.delete(scope);restore(saved);}
 },[restore,scope]);
 function checkpoint(){
  if(browserHistory())saveEntry(store.entry);
  else nativeProfileReturns.set(scope,store.entry);
 }
 return {view,restored,update,select,beginClusterZoom,openGroup,back,remember,checkpoint,resume};
}
