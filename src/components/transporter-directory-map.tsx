'use client';
import React from 'react';
import {MapContainer,Polyline,useMap,useMapEvents} from 'react-leaflet';
import L from 'leaflet';
import {ChevronLeft,Search,SlidersHorizontal,X} from 'lucide-react';
import {MapCalloutMarker} from './map-marker-callout-leaflet';
import {directoryMarkerHtml,DirectoryRowArt} from './directory-marker-art';
import {directoryEntryArt} from '@/lib/directory-marker-art';
import {useDirectoryNavigation,type DirectoryCamera} from '@/lib/use-directory-navigation';
import {DirectoryCard} from './transporter-directory-card';
import {BaseMapTiles} from './base-map-tiles';
import {Text,useTranslation} from './localization';
import {useBlockedProviders} from './content-safety';
import {directoryFleet,directoryGroups,directoryMarkerLabel,directoryMarkers,directoryOptions,directorySelectedTruck,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,type DirectoryFilterKey,type DirectoryFilters,readDirectory,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck,type Point} from '@/lib/transporter-directory';
import styles from './transporter-directory.module.css';

function Camera({points,restore,remember}:{points:Point[];restore:DirectoryCamera|null;remember:(position:{camera:DirectoryCamera})=>void}){
 const map=useMap(),frame=JSON.stringify(points);
 React.useEffect(()=>{
  if(restore){map.setView([restore.center[1],restore.center[0]],restore.zoom,{animate:false});return;}
  const positions=(JSON.parse(frame) as Point[]).map(([x,y])=>L.latLng(y,x));
  if(positions.length)map.fitBounds(L.latLngBounds(positions),{padding:[38,45],maxZoom:10,animate:false});
 },[frame,map,restore]);
 useMapEvents({moveend:()=>{const {lat,lng}=map.getCenter();remember({camera:{center:[lng,lat],zoom:map.getZoom()}});}});
 React.useEffect(()=>{const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(map.getContainer());return()=>observer.disconnect();},[map]);
 return null;
}
export default function TransporterDirectoryMap({handle='',business=false,signedIn=false,initialQuery=''}:{handle?:string;business?:boolean;signedIn?:boolean;initialQuery?:string}){
 const {t}=useTranslation(),{blocked}=useBlockedProviders();
 const [providers,setProviders]=React.useState([] as DirectoryProvider[]),[error,setError]=React.useState(false),[busy,setBusy]=React.useState(true),[retry,setRetry]=React.useState(0);
 const nav=useDirectoryNavigation(handle,initialQuery,signedIn?'signed-in':'visitor');
 const {chosen,truckId,list,query,filters}=nav.view;
 const setList=(list:boolean)=>nav.update({list}),setQuery=(query:string)=>nav.update({query}),setFilters=(filters:DirectoryFilters)=>nav.update({filters});
 const [cluster,setCluster]=React.useState([] as DirectoryMarker[]),listScroll=React.useRef(null as HTMLDivElement|null);
 React.useLayoutEffect(()=>{if(listScroll.current)listScroll.current.scrollTop=nav.restored.scroll;},[nav.restored,providers,list]);
 React.useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   try{const rows=await readDirectory(handle,async path=>{const response=await fetch(path,{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error();return response.json();});
    if(!controller.signal.aborted){setProviders(rows);setError(false);}
   }catch{if(!controller.signal.aborted){setProviders([]);setCluster([]);setError(true);}}
   finally{if(!controller.signal.aborted)setBusy(false);}
  }
  void load();const focus=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',focus);
  return()=>{controller.abort();document.removeEventListener('visibilitychange',focus);};
 },[handle,retry]);
 const [filterOpen,setFilterOpen]=React.useState(false);
 const pool:DirectoryProvider[]=React.useMemo(()=>(providers as DirectoryProvider[]).filter(p=>!blocked.includes(p.handle)),[providers,blocked]);
 const mapPool:DirectoryProvider[]=React.useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?filterDirectory(mapPool,emptyDirectoryFilters,query):mapPool;
 const count=Object.values(filters).filter(Boolean).length;
 function updateFilter(key:DirectoryFilterKey,value:string){setFilters({...filters,[key]:value,...(key==='from'?{to:''}:{})});setCluster([]);}
 const provider=mapPool.find(p=>p.handle===chosen);
 const truck=directorySelectedTruck(provider,truckId);
 const markers:DirectoryMarker[]=React.useMemo(()=>directoryMarkers(mapPool,provider,truck),[mapPool,provider,truck]),groups:DirectoryMarker[][]=React.useMemo(()=>directoryGroups(markers),[markers]);
 const points=truck?.routes.flatMap(route=>route.map(stop=>stop.point))||[];
 const frame=points.length?points:markers.length?markers.map(m=>m.point):provider?.base?[provider.base]:[];
 function select(p:DirectoryProvider,v?:DirectoryTruck){nav.select(p.handle,v&&directoryFleet(p)?v.id:'');setCluster([]);setFilterOpen(false);}
 function chooseTruck(id:string){if(!provider)return;if(id)nav.select(provider.handle,id);else nav.back();}
 function returnToDirectory(){setCluster([]);setFilterOpen(false);nav.back(true);}
 function closeCard(){setCluster([]);nav.back();}
 function closeChooser(){setList(false);setCluster([]);}
 return <div className={handle?`${styles.workspace} ${styles.embedded}`:styles.workspace} data-testid="transporter-directory"><div className={styles.stage}><div className={styles.canvas}>
  <MapContainer center={[9,39.5]} zoom={5} zoomControl={false} className={styles.map}><BaseMapTiles/><Camera points={frame} restore={nav.restored.camera} remember={nav.remember}/>
   {groups.map(group=>{const m=group[0],label=group.map(directoryMarkerLabel).join(' / ');
    return <MapCalloutMarker key={m.key} size={[60,60]} position={[m.point[1],m.point[0]]} className={styles.marker} html={directoryMarkerHtml(group,Boolean(provider))} label={label} onClick={()=>{if(group.length===1)select(m.provider,m.truck);else{setCluster(group);setList(false);}}}/>;})}
   {truck?.routes.map((route,i)=><Polyline key={truck.id+i} positions={route.map(s=>[s.point[1],s.point[0]])} pathOptions={{color:'#155eef',weight:4,dashArray:'7 6'}}/>)}
  </MapContainer>
  {!handle&&<div className={styles.tools}>{provider?<button type="button" className={styles.find} aria-label={t('Show all transporters')} onClick={returnToDirectory}><ChevronLeft size={17}/><Text message="All Transporters"/></button>:<><button type="button" className={styles.find} onClick={()=>{setList(!list);setFilterOpen(false);setCluster([]);}} aria-expanded={list}><Search size={18}/><Text message="Find transporters"/></button><button className={styles.find} aria-expanded={filterOpen} onClick={()=>{setFilterOpen(!filterOpen);setList(false);setCluster([]);}}><SlidersHorizontal size={17}/><Text message="Filter"/>{count?' ('+count+')':''}</button></>}</div>}
  {!busy&&!error&&pool.length>0&&!mapPool.length&&!filterOpen&&!list&&<div className={styles.status}><Text message="No accounts match this search."/> <button onClick={()=>{setFilters(emptyDirectoryFilters);setQuery('');}}><Text message="Clear filters"/></button></div>}
  {(busy||error||(!providers.length&&!busy))&&<div className={styles.status} role="status"><Text message={busy?'Loading map':error?'Could not load transporters.':'No transporters are listed here yet.'}/>{error&&<button onClick={()=>{setBusy(true);setRetry((n:number)=>n+1);}}><Text message="Retry"/></button>}</div>}
  </div>
  {filterOpen&&<section className={styles.panel}><div className={styles.head}><strong><Text message="Directory filters"/></strong><button className={styles.dismiss} aria-label={t('Close')} onClick={()=>setFilterOpen(false)}><X size={18}/></button></div><div className={styles.scroll}>{(Object.keys(directoryFilterLabels) as DirectoryFilterKey[]).map(key=><label key={key}>{t(directoryFilterLabels[key])}<select value={(filters as DirectoryFilters)[key]} onChange={e=>updateFilter(key,e.target.value)}><option value="">{t('Any')}</option>{directoryOptions(pool,key,filters).map(value=><option key={value} value={value}>{key==='base'||key==='from'||key==='to'?value:t(value)}</option>)}</select></label>)}</div><div className={styles.head}><button onClick={()=>{setFilters(emptyDirectoryFilters);setQuery('');}}><Text message="Clear filters"/></button><button className="button small" onClick={()=>setFilterOpen(false)}>{t('Show results')} ({mapPool.length})</button></div></section>}
  {!filterOpen&&(list||cluster.length>0)&&<section className={styles.panel} aria-label={t('Transporter details')}>
   <div className={styles.head}><strong>{list?t('Find transporters'):provider?t('Fleet vehicles')+' · '+provider.name:t('All Transporters')}</strong><button className={styles.dismiss} aria-label={t('Close')} onClick={closeChooser}><X size={18}/></button></div>
   {list&&<input className={styles.searchInput} aria-label={t('Search transporters')} placeholder={t('Name, @handle, city or vehicle type')} value={query} onChange={e=>setQuery(e.target.value)}/>}
   <div className={styles.scroll} ref={listScroll} onScroll={e=>{if(list)nav.remember({scroll:e.currentTarget.scrollTop});}}>{list?visible.map(p=>
    <button className={styles.row} key={p.handle} aria-label={p.name} onClick={()=>select(p)}><DirectoryRowArt marker={directoryEntryArt(p)}/><span className={styles.vehicleText}><strong>{p.name}</strong><small>{t(directoryFleet(p)?'Fleet operator':'Independent driver')}</small></span></button>
   ):(cluster as DirectoryMarker[]).map(m=><button className={styles.row} key={m.key} aria-label={directoryMarkerLabel(m)} onClick={()=>select(m.provider,m.truck)}><DirectoryRowArt marker={m}/><span className={styles.vehicleText}><strong>{provider&&m.truck?m.truck.name:m.provider.name}</strong><small>{provider&&m.truck?m.truck.number:[t(directoryFleet(m.provider)?'Fleet operator':'Independent driver'),m.truck?.number||'@'+m.provider.handle].join(' · ')}</small></span></button>)}{list&&!visible.length&&<Text message="No accounts match this search."/>}</div>
  </section>}
  {!filterOpen&&!list&&!cluster.length&&provider&&<DirectoryCard provider={provider} truck={truck} handle={handle} business={business} signedIn={signedIn} close={closeCard} choose={chooseTruck} onProfile={nav.checkpoint} initialScroll={nav.restored.scroll} onScroll={nav.remember}/>}
 </div></div>;
}
