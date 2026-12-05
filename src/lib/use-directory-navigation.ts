import React from 'react';
import {emptyDirectoryFilters,type DirectoryFilters,type Point} from './transporter-directory';

export type DirectoryCamera={center:Point;zoom:number};
type View={drilling?:boolean;clusterKeys?:string[];chosen:string;truckId:string;query:string;list:boolean;filters:DirectoryFilters;camera:DirectoryCamera|null;scroll:number};
type Entry={scope:string;view:View;parents:View[]};
const nativeProfileReturns=new Map<string,Entry>();
export function useDirectoryPreviewNotice(scope:string){
 const [active,setActive]=React.useState('');
 const timer=React.useRef(undefined as ReturnType<typeof setTimeout>|undefined);
 React.useEffect(()=>{
  setActive('');
  return ()=>clearTimeout(timer.current);
 },[scope]);
 function show(){
  clearTimeout(timer.current);
  setActive(scope);
  timer.current=setTimeout(()=>setActive(''),5000);
 }
 return {show,visible:active===scope};
}
function browserHistory(){
 return typeof window!=='undefined'&&typeof window.history?.replaceState==='function'?window.history:null;
}
function saveEntry(entry:Entry,push=false){
 const history=browserHistory();
 if(history)history[push?'pushState':'replaceState']({...history.state,loadgisticDirectory:entry},'');
}

export function useDirectoryNavigation(handle:string,initialQuery:string,accountScope:string,keepCheckpointInMemory=false){
 const scope=['directory-v2',handle,initialQuery,accountScope].join('|');
 const [store]=React.useState(()=>{
  const history:Entry|undefined=browserHistory()?.state?.loadgisticDirectory;
  const checkpoint=nativeProfileReturns.get(scope);
  const saved=keepCheckpointInMemory?checkpoint??history:history??checkpoint;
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
 function restoreParent(index:number){
  const prev=store.entry,depth=prev.parents.length;
  if(index<0||index>=depth)return false;
  const browser=browserHistory();
  if(browser?.state?.loadgisticDirectory?.scope===scope)browser.go(index-depth);
  else restore({...prev,parents:prev.parents.slice(0,index),view:prev.parents[index]});
  return true;
 }
 function back(all=false){
  return restoreParent(all?0:store.entry.parents.length-1);
 }
 function backToProvider(chosen:string){
  const {view,parents}=store.entry;
  if(view.chosen!==chosen)return false;
  const isProviderOverview=(view:View)=>view.chosen===chosen&&!view.truckId&&!view.clusterKeys?.length&&!view.drilling;
  return isProviderOverview(view)||restoreParent(parents.map(isProviderOverview).lastIndexOf(true));
 }
 const remember=React.useCallback((patch:Partial<Pick<View,'camera'|'scroll'>>)=>{
  store.entry={...store.entry,view:{...store.entry.view,...patch}};
 },[store]);
 const resume=React.useCallback(()=>{
  const saved=nativeProfileReturns.get(scope);
  if(saved){nativeProfileReturns.delete(scope);restore(saved);}
 },[restore,scope]);
 function checkpoint(){
  // Expo Router can replace the browser history payload as it opens a screen.
  if(keepCheckpointInMemory||!browserHistory())nativeProfileReturns.set(scope,store.entry);
  if(browserHistory())saveEntry(store.entry);
 }
 return {view,restored,update,select,beginClusterZoom,openGroup,back,backToProvider,remember,checkpoint,resume};
}
