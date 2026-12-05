'use client';
import React from 'react';
import {MapContainer,Polygon,Polyline,useMap,useMapEvents} from 'react-leaflet';
import L from 'leaflet';
import {ChevronLeft,ChevronRight,Search,SlidersHorizontal,X} from 'lucide-react';
import {MapCalloutMarker} from './map-marker-callout-leaflet';
import {directoryClusterZoom} from '@/lib/directory-cluster-zoom.js';
import {directoryCalloutLayout,directoryMarkerDimensions} from '@/lib/directory-callout-layout.js';
import {directoryMarkerHtml,DirectoryRowArt} from './directory-marker-art';
import {directoryClusterStyle,directoryEntryArt} from '@/lib/directory-marker-art';
import {useDirectoryNavigation,type DirectoryCamera} from '@/lib/use-directory-navigation';
import {DirectoryCard} from './transporter-directory-card';
import {BaseMapTiles} from './base-map-tiles';
import {Text,useTranslation} from './localization';
import {useBlockedProviders} from './content-safety';
import {capacityLeafletPaint} from '@/lib/capacity-route-style.js';
import {directoryGroups,directoryMarkerLabel,directoryResultDetail,directoryMarkers,directoryOptions,directoryFilterGroups,directoryProviderKind,directorySelectedTruck,directoryGroupKind,directoryGroupLabel,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,type DirectoryFilterKey,type DirectoryFilters,type DirectoryPage,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck,type Point} from '@/lib/transporter-directory';
import {discoveryWorkspaceKey,readTransporterDiscovery,type DiscoveryWorkspace} from '@/lib/transporter-discovery';
import styles from './transporter-directory.module.css';

type ControlRect={left:number;right:number;top:number;bottom:number};

function Camera({points,restore,remember}:{points:Point[];restore:DirectoryCamera|null;remember:(position:{camera:DirectoryCamera})=>void}){
 const map=useMap(),frame=JSON.stringify(points);
 const rememberCamera=React.useCallback(()=>{
  const {lat,lng}=map.getCenter();
  remember({camera:{center:[lng,lat],zoom:map.getZoom()}});
 },[map,remember]);
 React.useEffect(()=>{
  map.invalidateSize({animate:false,pan:false});
  if(restore)map.setView([restore.center[1],restore.center[0]],restore.zoom,{animate:false});
  else {
   const positions=(JSON.parse(frame) as Point[]).map(([x,y])=>L.latLng(y,x));
   if(positions.length)map.fitBounds(L.latLngBounds(positions),{padding:[38,45],maxZoom:10,animate:false});
  }
  rememberCamera();
 },[frame,map,restore,rememberCamera]);
 useMapEvents({moveend:rememberCamera});
 React.useEffect(()=>{const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(map.getContainer());return()=>observer.disconnect();},[map]);
 return null;
}
function DirectoryPins({groups,providerKey,selectedKey,onChoose,onDrill}:{onDrill:()=>void;groups:DirectoryMarker[][];providerKey?:string;selectedKey?:string;onChoose:(group:DirectoryMarker[])=>void}){
 const {t}=useTranslation();
 const map=useMap(),[,revise]=React.useState(0);
 const zooming=React.useRef(false);
 const redraw=React.useCallback(()=>revise((n:number)=>n+1),[]);
 const events=React.useMemo(()=>({
  moveend:()=>{zooming.current=false;redraw();},
  zoomend:redraw,
  resize:redraw
 }),[redraw]);
 useMapEvents(events);
 const [controls,setControls]=React.useState([] as ControlRect[]);
 React.useEffect(()=>{
  const container=map.getContainer(),rect=container.getBoundingClientRect();
  const next=[...container.parentElement!.querySelectorAll('[data-directory-tools] button,.leaflet-control-attribution')].map(el=>{
   const r=el.getBoundingClientRect();return {left:r.left-rect.left,right:r.right-rect.left,top:r.top-rect.top,bottom:r.bottom-rect.top};
  });
  setControls((previous:ControlRect[])=>previous.length===next.length&&previous.every((r,index)=>{
   const n=next[index];return r.left===n.left&&r.right===n.right&&r.top===n.top&&r.bottom===n.bottom;
  })?previous:next);
 });
 const {x:width,y:height}=map.getSize();
 const indexed=new Map(groups.map(g=>[g[0].key,g]));
 const records=groups.map(group=>{
  const m=group[0];
  const point=map.latLngToContainerPoint([m.point[1],m.point[0]]);
  const single=group.length===1;
  return {key:m.key,kind:directoryGroupKind([m]),count:group.length,point:[point.x,point.y],priority:m.key===providerKey||group.some(member=>member.key===selectedKey),size:directoryMarkerDimensions(single&&Boolean(m.truck),single&&m.key===selectedKey).size};
 });
 const layout=directoryCalloutLayout(records,[width,height],controls);
 function activate(members:DirectoryMarker[]){
  if(zooming.current)return;
  const points=members.map(m=>{const p=map.latLngToContainerPoint([m.point[1],m.point[0]]);return [p.x,p.y];});
  const next=members.length>1?directoryClusterZoom(map.getZoom(),map.getMaxZoom(),{points,viewport:[width,height]}):null;
  if(next===null){onChoose(members);return;}
  const bounds=L.latLngBounds(members.map(m=>L.latLng(m.point[1],m.point[0])));
  zooming.current=true;onDrill();
  map.setView(bounds.getCenter(),next,{animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,duration:.25});
 }
 return layout.pins.map(slot=>{
  const members:DirectoryMarker[]=slot.keys.flatMap((key:string)=>indexed.get(key)||[]),m=members[0];
  const selected=members.length===1&&m.key===selectedKey;
  const category=directoryClusterStyle(m.company,Boolean(m.truck)),cluster=members.length>1?category:null;
  const {size,face}=directoryMarkerDimensions(members.length===1&&Boolean(m.truck),selected);
  const label=(selected?t('Close')+' · ':'')+(cluster?t(cluster.label)+' ('+members.length+') — ':'')+members.map(directoryMarkerLabel).join(' / ');
  return <MapCalloutMarker key={label} size={[size,size]} faceSize={[face,face]} offset={slot.offset as Point} position={[m.point[1],m.point[0]]} className={styles.marker} tipColor={cluster?.ring||category.fill} shape={category.round?'round':'rect'} cornerRadius={category.round?0:12} html={directoryMarkerHtml(members,Boolean(providerKey),t,selected)} label={label} onClick={()=>activate(members)}/>;
 });
}
export default function TransporterDirectoryMap({handle='',business=false,signedIn=false,canRequestConnection=false,hideExamples=false,initialQuery='',workspaceId,discoveryWorkspace}:{hideExamples?:boolean;handle?:string;business?:boolean;signedIn?:boolean;canRequestConnection?:boolean;initialQuery?:string;workspaceId?:string;discoveryWorkspace?:DiscoveryWorkspace}){
 const {t}=useTranslation(),{blocked}=useBlockedProviders();
 const [providers,setProviders]=React.useState([] as DirectoryProvider[]),[error,setError]=React.useState(false),[busy,setBusy]=React.useState(true),[retry,setRetry]=React.useState(0);
 const nav=useDirectoryNavigation(handle,initialQuery,discoveryWorkspaceKey(discoveryWorkspace)||(signedIn?'signed-in':'visitor'));
 const {chosen,truckId,list,query,filters}=nav.view;
 const setList=(list:boolean)=>nav.update({list}),setQuery=(query:string)=>nav.update({query}),setFilters=(filters:DirectoryFilters)=>nav.update({filters});
 const listScroll=React.useRef(null as HTMLDivElement|null);
 React.useLayoutEffect(()=>{if(listScroll.current)listScroll.current.scrollTop=nav.restored.scroll;},[nav.restored,providers,list]);
 React.useEffect(()=>{
  let inFlight:AbortController|undefined;
  async function load(){
   inFlight?.abort();
   const controller=new AbortController();inFlight=controller;
   async function read(path:string,credentials:RequestCredentials){
    const response=await fetch(path,{cache:'no-store',credentials,signal:controller.signal});
    if(!response.ok)throw Error('Directory request failed');
    return response.json();
   }
   try{
    const rows=await readTransporterDiscovery(handle,path=>read(path,'omit') as Promise<DirectoryPage>,
     discoveryWorkspace,path=>read(path,'same-origin'));
    if(!controller.signal.aborted){setProviders(rows);setError(false);}
   }catch{if(!controller.signal.aborted){setProviders([]);setError(true);}}
   finally{if(!controller.signal.aborted)setBusy(false);}
  }
  const refresh=()=>{if(!document.hidden)void load();};
  void load();document.addEventListener('visibilitychange',refresh);
  return()=>{inFlight?.abort();document.removeEventListener('visibilitychange',refresh);};
 },[handle,retry,discoveryWorkspace]);
 const [filterOpen,setFilterOpen]=React.useState(false);
 const pool:DirectoryProvider[]=React.useMemo(()=>(providers as DirectoryProvider[]).filter(p=>!blocked.includes(p.handle)&&(handle||!hideExamples||!p.example)),[providers,blocked,handle,hideExamples]);
 const mapPool:DirectoryProvider[]=React.useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?filterDirectory(mapPool,emptyDirectoryFilters,query):mapPool;
 const count=Object.values(filters).filter(Boolean).length;
 function updateFilter(key:DirectoryFilterKey,value:string){setFilters({...filters,[key]:value,...(key==='from'?{to:''}:{})});}
 const provider=mapPool.find(p=>p.handle===chosen);
 const truck=truckId?directorySelectedTruck(provider,truckId):undefined;
 const markers:DirectoryMarker[]=React.useMemo(()=>directoryMarkers(mapPool,provider,truck),[mapPool,provider,truck]),groups:DirectoryMarker[][]=React.useMemo(()=>directoryGroups(markers),[markers]);
 const clusterKeys=nav.view.clusterKeys||[];
 const cluster=markers.filter(m=>clusterKeys.includes(m.key));
 const points=[...markers.map(m=>m.point),...[...(truck?.routes||[]),...(truck?.areas||[])].flatMap(shape=>shape.map(stop=>stop.point))];
 const frame=points.length?points:provider?.base?[provider.base]:[];
 function filterControl(key:DirectoryFilterKey){
  return <label key={key}>{key!=='equipment'&&t(directoryFilterLabels[key])}<select aria-label={t(directoryFilterLabels[key])} value={filters[key]||''} onChange={e=>updateFilter(key,e.target.value)}>
   <option value="">{t('Any')}</option>{directoryOptions(pool,key,filters).map(value=><option key={value} value={value}>{key==='base'||key==='from'||key==='to'?value:t(value)}</option>)}
  </select></label>;
 }
 function select(p:DirectoryProvider,v?:DirectoryTruck){
  setFilterOpen(false);
  if(provider?.handle===p.handle&&(!v||v.id===truckId)){
   if(truckId&&nav.backToProvider(p.handle))return;
   if(!v){if(!handle)nav.back(true);return;}
  }
  nav.select(p.handle,v?.id||'');
 }
 function chooseTruck(id:string){if(!provider)return;if(id)nav.select(provider.handle,id);else if(!nav.backToProvider(provider.handle))nav.back();}
 function returnToDirectory(){setFilterOpen(false);nav.back(true);}
 function closeCard(){nav.back();}
 function closeChooser(){if(clusterKeys.length)nav.back();else setList(false);}
 const chooserOpen=list||cluster.length>0;
 const inspecting=filterOpen||chooserOpen||Boolean(provider);
 const overview=!handle&&!inspecting;
 const showingResults=list||overview;
 return <div className={handle?`${styles.workspace} ${styles.embedded}`:styles.workspace} data-testid="transporter-directory"><div className={[styles.stage,inspecting?styles.inspecting:''].join(' ')}><div className={styles.canvas}>
  <MapContainer center={[9,39.5]} zoom={5} zoomControl={false} className={styles.map}><BaseMapTiles/><Camera points={frame} restore={nav.restored.camera} remember={nav.remember}/>
   <DirectoryPins key={provider?.handle||''} onDrill={nav.beginClusterZoom} groups={groups} providerKey={provider?.handle} selectedKey={truck?.id||(!handle?provider?.handle:undefined)} onChoose={group=>{if(group.length===1)select(group[0].provider,group[0].truck);else nav.openGroup(group.map(m=>m.key));}}/>
   {truck?.areas?.map((area,i)=><Polygon key={truck.id+'area'+i} positions={area.map(s=>[s.point[1],s.point[0]])} pathOptions={{...capacityLeafletPaint('regular'),fillOpacity:.12}}/>)}
   {truck?.routes.map((route,i)=><Polyline key={truck.id+i} positions={route.map(s=>[s.point[1],s.point[0]])} pathOptions={{...capacityLeafletPaint('regular')}}/>)}
  </MapContainer>
  {!handle&&<div className={styles.tools} data-directory-tools>{provider?<button type="button" className={`${styles.find} ${styles.directoryBack}`} aria-label={t('Show all transporters')} onClick={returnToDirectory}><ChevronLeft size={17}/><span><Text message="Discover Transporters"/></span></button>:<><button type="button" className={styles.find} onClick={()=>{setList(!list);setFilterOpen(false);}} aria-expanded={list}><Search size={18}/><Text message="Find transporters"/></button><button className={styles.find} aria-expanded={filterOpen} onClick={()=>{setFilterOpen(!filterOpen);setList(false);}}><SlidersHorizontal size={17}/><Text message="Directory filters"/>{count?' ('+count+')':''}</button></>}</div>}
  {!busy&&!error&&pool.length>0&&!mapPool.length&&!filterOpen&&!list&&<div className={styles.status}><Text message="No accounts match this search."/> <button onClick={()=>{setFilters(emptyDirectoryFilters);setQuery('');}}><Text message="Clear filters"/></button></div>}
  {(busy||error||(!pool.length&&!busy))&&<div className={styles.status} role="status"><Text message={busy?'Loading map':error?'Could not load transporters.':'No transporters are listed here yet.'}/>{error&&<button onClick={()=>{setBusy(true);setRetry((n:number)=>n+1);}}><Text message="Retry"/></button>}</div>}
  </div>
  {filterOpen&&<section className={styles.panel} aria-label={t('Directory filters')} data-testid="directory-filters">
   <div className={styles.head}><strong><Text message="Directory filters"/></strong><button className={styles.dismiss} aria-label={t('Close')} onClick={()=>setFilterOpen(false)}><X size={18}/></button></div>
   <div className={styles.scroll}>{directoryFilterGroups.map(group=><fieldset className={styles.filterGroup} key={group.label}>
    <legend>{t(group.label)}</legend>
    {group.label==='Service coverage'&&<p className={styles.muted}>{t('Both places must share a preferred corridor or area.')}</p>}
    {group.keys.map(filterControl)}
   </fieldset>)}
    <details className={styles.secondaryFilters} open={filters.equipment?true:undefined}><summary>{t('Vehicle types offered')}</summary>{filterControl('equipment')}</details>
   </div>
   <div className={styles.filterActions}><button onClick={()=>{setFilters(emptyDirectoryFilters);setQuery('');}}><Text message="Clear filters"/></button><button className="button small" onClick={()=>setFilterOpen(false)}>{t('Show results')} ({mapPool.length})</button></div>
  </section>}
  {!filterOpen&&(chooserOpen||overview)&&<section className={[styles.panel,overview?styles.overviewPanel:''].join(' ')} aria-label={t(overview?'Find transporters':'Transporter details')}>
   <div className={styles.head}>
    <strong>{showingResults?t('Find transporters'):t(directoryGroupLabel(cluster,Boolean(provider)))+(provider?' · '+provider.name:'')}</strong>
    {!overview&&<button className={styles.dismiss} aria-label={t('Close')} onClick={closeChooser}><X size={18}/></button>}
   </div>
   {showingResults&&<div className={styles.searchField}>
    <Search size={17} aria-hidden="true"/>
    <input className={styles.searchInput} aria-label={t('Search transporters')} placeholder={t('Name, @handle, city or vehicle type')} value={query} onChange={e=>setQuery(e.target.value)}/>
   </div>}
   <div className={styles.results} ref={listScroll} onScroll={e=>nav.remember({scroll:e.currentTarget.scrollTop})}>
    {showingResults?visible.map(p=>
     <button className={styles.row} key={p.handle} aria-label={p.name} aria-description={['@'+p.handle,t(directoryProviderKind(p)),p.city].filter(Boolean).join(' · ')} onClick={()=>select(p)}>
      <DirectoryRowArt marker={directoryEntryArt(p)}/>
      <span className={styles.vehicleText}><strong>{p.name}</strong><small>{[t(directoryProviderKind(p)),p.city].filter(Boolean).join(' · ')}</small></span>
      <ChevronRight size={16} aria-hidden="true"/>
     </button>
    ):cluster.map(m=>
     <button className={styles.row} key={m.key} aria-label={directoryMarkerLabel(m)} onClick={()=>select(m.provider,m.truck)}>
      <DirectoryRowArt marker={m}/><span className={styles.vehicleText}><strong>{provider&&m.truck?m.truck.name:m.provider.name}</strong><small>{provider&&m.truck?m.truck.number:directoryResultDetail(m.provider,t(directoryProviderKind(m.provider)),m.truck)}</small></span><ChevronRight size={16} aria-hidden="true"/>
     </button>
    )}
    {showingResults&&!visible.length&&<p className={styles.emptyResults}><Text message={busy?'Loading map':error?'Could not load transporters.':'No accounts match this search.'}/></p>}
   </div>
  </section>}
  {!filterOpen&&!list&&!cluster.length&&provider&&<DirectoryCard workspaceId={workspaceId} provider={provider} truck={truck} handle={handle} business={business} signedIn={signedIn} canRequestConnection={canRequestConnection} close={closeCard} choose={chooseTruck} onProfile={nav.checkpoint} initialScroll={nav.restored.scroll} onScroll={nav.remember}/>}
 </div>{!handle&&mapPool.some(p=>p.example)&&<small className={styles.exampleNotice}><Text message="This directory includes example profiles."/></small>}</div>;
}
