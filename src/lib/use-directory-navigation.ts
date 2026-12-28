import React from 'react';
import {emptyDirectoryFilters,type DirectoryFilters,type Point} from './transporter-directory';

export type DirectoryCamera={center:Point;zoom:number};
type View={drilling?:boolean;clusterKeys?:string[];groupExpanded?:boolean;chosen:string;truckId:string;query:string;list:boolean;filters:DirectoryFilters;camera:DirectoryCamera|null;scroll:number};
type Entry={scope:string;view:View;parents:View[]};
const nativeProfileReturns=new Map<string,Entry>();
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
  pushView({chosen,truckId,list:false,drilling:false,camera:null,clusterKeys:[],groupExpanded:false,scroll:0});
 }
 function beginClusterZoom(){
  const view=store.entry.view;
  if(view.clusterKeys?.length)update({clusterKeys:[],groupExpanded:false,drilling:true});
  else if(!view.drilling)pushView({drilling:true},false);
 }
 function openGroup(clusterKeys:string[],camera?:DirectoryCamera){
  const {view}=store.entry;
  const opened=view.clusterKeys;
  if(!clusterKeys.length||opened?.length===clusterKeys.length&&clusterKeys.every(key=>opened.includes(key)))return;
  const patch={clusterKeys,groupExpanded:false,list:false,scroll:0,...(camera?{camera}:{})};
  if(opened?.length&&!view.groupExpanded){
   const next={...store.entry,view:{...view,...patch}};
   restore(next);saveEntry(next);
  }else pushView(patch);
 }
 function expandGroup(){
  const {clusterKeys,groupExpanded}=store.entry.view;
  if(clusterKeys?.length&&!groupExpanded)pushView({groupExpanded:true,scroll:0},false);
 }
 function restoreParent(index:number,inPlace=false){
  const prev=store.entry,depth=prev.parents.length;
  if(index<0||index>=depth)return false;
  const next={...prev,parents:prev.parents.slice(0,index),view:prev.parents[index]};
  const browser=browserHistory();
  if(browser?.state?.loadgisticDirectory?.scope===scope&&!inPlace)browser.go(index-depth);
  else{
   restore(next);
   if(inPlace)saveEntry(next);
  }
  return true;
 }
 function back(all=false,inPlace=false){
  return restoreParent(all?0:store.entry.parents.length-1,inPlace);
 }
 function closeGroup(inPlace=false){
  return restoreParent(store.entry.parents.length-(store.entry.view.groupExpanded?2:1),inPlace);
 }
 function backToProvider(chosen:string,inPlace=false){
  const {view,parents}=store.entry;
  if(view.chosen!==chosen)return false;
  const isProviderOverview=(view:View)=>view.chosen===chosen&&!view.truckId&&!view.clusterKeys?.length&&!view.drilling;
  return isProviderOverview(view)||restoreParent(parents.map(isProviderOverview).lastIndexOf(true),inPlace);
 }
 function backTrail(fleet:boolean){
  const {view,parents}=store.entry;
  const parent=parents.at(-1);
  if(!parent)return null;
  const sameProvider=parent.chosen===view.chosen;
  const destination=parent.groupExpanded?'Back to results':sameProvider?(fleet?'Fleet vehicles':'Transporter details'):parent.clusterKeys?.length?'Back to map':'Find transporters';
  return {destination,search:!handle&&sameProvider&&parents.length>1};
 }
 const remember=React.useCallback((patch:Partial<Pick<View,'camera'|'scroll'>>)=>{
  const prior=store.entry.view.camera;
  store.entry={...store.entry,view:{...store.entry.view,...patch}};
  // The camera reports completed moves. Persist those to the current browser
  // entry so returning from another tab restores the map even without bfcache.
  const camera=patch.camera;
  if(camera&&(!prior||prior.zoom!==camera.zoom||prior.center.some((point,index)=>point!==camera.center[index]))&&
   browserHistory()?.state?.loadgisticDirectory?.scope===scope)saveEntry(store.entry);
 },[store,scope]);
 const resume=React.useCallback(()=>{
  const saved=nativeProfileReturns.get(scope);
  if(saved){nativeProfileReturns.delete(scope);restore(saved);}
 },[restore,scope]);
 function checkpoint(){
  // Expo Router can replace the browser history payload as it opens a screen.
  if(keepCheckpointInMemory||!browserHistory())nativeProfileReturns.set(scope,store.entry);
  if(browserHistory())saveEntry(store.entry);
 }
 return {view,restored,update,select,beginClusterZoom,openGroup,expandGroup,closeGroup,back,backToProvider,backTrail,remember,checkpoint,resume};
}
