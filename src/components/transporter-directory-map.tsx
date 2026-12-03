'use client';
import React from 'react';
import {MapContainer,Marker,Polyline,useMap} from 'react-leaflet';
import L from 'leaflet';
import {Building2,Truck,Search,SlidersHorizontal,X} from 'lucide-react';
import {DirectoryCard} from './transporter-directory-card';
import {BaseMapTiles} from './base-map-tiles';
import {Text,useTranslation} from './localization';
import {useBlockedProviders} from './content-safety';
import {directoryGroups,directoryMarkers,directoryOptions,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,type DirectoryFilterKey,type DirectoryFilters,readDirectory,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck,type Point} from '@/lib/transporter-directory';
import styles from './transporter-directory.module.css';

function Camera({points}:{points:Point[]}){
 const map=useMap(),frame=JSON.stringify(points);
 React.useEffect(()=>{
  const positions=(JSON.parse(frame) as Point[]).map(([x,y])=>L.latLng(y,x));
  if(positions.length)map.fitBounds(L.latLngBounds(positions),{padding:[38,45],maxZoom:10,animate:false});
 },[frame,map]);
 React.useEffect(()=>{const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(map.getContainer());return()=>observer.disconnect();},[map]);
 return null;
}
function markerIcon(company:boolean,count:number){
 // Fixed icons and integer counts only. Transporter-supplied text stays outside the HTML icon.
 const shape=company?'<path d="M3 21h18M5 21V4h10v17M15 10h4v11M8 8h1m2 0h1M8 12h1m2 0h1M8 16h1m2 0h1"/>':'<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>';
 return L.divIcon({className:styles.marker,iconSize:[38,38],iconAnchor:[19,19],html:'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">'+shape+'</svg>'+(count>1?'<b>'+count+'</b>':'')});
}
export default function TransporterDirectoryMap({handle='',business=false,signedIn=false,initialQuery=''}:{handle?:string;business?:boolean;signedIn?:boolean;initialQuery?:string}){
 const {t}=useTranslation(),{blocked}=useBlockedProviders();
 const [providers,setProviders]=React.useState([] as DirectoryProvider[]),[error,setError]=React.useState(false),[busy,setBusy]=React.useState(true),[retry,setRetry]=React.useState(0);
 const [query,setQuery]=React.useState(initialQuery),[list,setList]=React.useState(Boolean(initialQuery)),[chosen,setChosen]=React.useState(handle),[truckId,setTruck]=React.useState(''),[cluster,setCluster]=React.useState([] as DirectoryMarker[]);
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
 const [filters,setFilters]=React.useState(emptyDirectoryFilters),[filterOpen,setFilterOpen]=React.useState(false);
 const pool:DirectoryProvider[]=React.useMemo(()=>(providers as DirectoryProvider[]).filter(p=>!blocked.includes(p.handle)),[providers,blocked]);
 const mapPool:DirectoryProvider[]=React.useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?filterDirectory(mapPool,emptyDirectoryFilters,query):mapPool;
 const count=Object.values(filters).filter(Boolean).length;
 function updateFilter(key:DirectoryFilterKey,value:string){setFilters({...filters,[key]:value,...(key==='from'?{to:''}:{})});setChosen(handle);setTruck('');setCluster([]);}
 const provider=mapPool.find(p=>p.handle===chosen);
 const truck=provider?.trucks.find(v=>v.id===truckId)||(provider&&(provider.totalTrucks??provider.trucks.length)===1?provider.trucks[0]:undefined);
 const markers:DirectoryMarker[]=React.useMemo(()=>directoryMarkers(mapPool,provider,truck),[mapPool,provider,truck]),groups:DirectoryMarker[][]=React.useMemo(()=>directoryGroups(markers),[markers]);
 const points=truck?.routes.flatMap(route=>route.map(stop=>stop.point))||[];
 const frame=points.length?points:markers.length?markers.map(m=>m.point):provider?.base?[provider.base]:[];
 function select(p:DirectoryProvider,v?:DirectoryTruck){setChosen(p.handle);setTruck(v?.id||'');setCluster([]);setList(false);setFilterOpen(false);}
 function reset(){setChosen(handle);setTruck('');setList(false);setCluster([]);setQuery('');}
 const icons=React.useMemo(()=>new Map<string,L.DivIcon>(),[]);
 return <div className={handle?`${styles.workspace} ${styles.embedded}`:styles.workspace} data-testid="transporter-directory"><div className={styles.stage}><div className={styles.canvas}>
  <MapContainer center={[9,39.5]} zoom={5} zoomControl={false} className={styles.map}><BaseMapTiles/><Camera points={frame}/>
   {groups.map(group=>{const m=group[0],key=m.point.join(','),styleKey=String(m.company)+':'+group.length;if(!icons.has(styleKey))icons.set(styleKey,markerIcon(m.company,group.length));
    return <Marker key={key} position={[m.point[1],m.point[0]]} icon={icons.get(styleKey)} title={group.map(item=>item.name).join(' · ')} alt={m.name} eventHandlers={{click:()=>{if(group.length===1)select(m.provider,m.truck);else{setCluster(group);setList(false);}}}}/>;})}
   {truck?.routes.map((route,i)=><Polyline key={truck.id+i} positions={route.map(s=>[s.point[1],s.point[0]])} pathOptions={{color:'#155eef',weight:4,dashArray:'7 6'}}/>)}
  </MapContainer>
  {!handle&&<div className={styles.tools}><button type="button" className={styles.find} onClick={()=>{setList(!list);setFilterOpen(false);setCluster([]);}} aria-expanded={list}><Search size={18}/><Text message="Find transporters"/></button><button className={styles.find} aria-expanded={filterOpen} onClick={()=>{setFilterOpen(!filterOpen);setList(false);setCluster([]);}}><SlidersHorizontal size={17}/><Text message="Filter"/>{count?' ('+count+')':''}</button></div>}
  {!busy&&!error&&pool.length>0&&!mapPool.length&&!filterOpen&&!list&&<div className={styles.status}><Text message="No accounts match this search."/> <button onClick={()=>{setFilters(emptyDirectoryFilters);setQuery('');}}><Text message="Clear filters"/></button></div>}
  {(busy||error||(!providers.length&&!busy))&&<div className={styles.status} role="status"><Text message={busy?'Loading map':error?'Could not load transporters.':'No transporters are listed here yet.'}/>{error&&<button onClick={()=>{setBusy(true);setRetry((n:number)=>n+1);}}><Text message="Retry"/></button>}</div>}
  </div>
  {filterOpen&&<section className={styles.panel}><div className={styles.head}><strong><Text message="Directory filters"/></strong><button className={styles.dismiss} aria-label={t('Close')} onClick={()=>setFilterOpen(false)}><X size={18}/></button></div><div className={styles.scroll}>{(Object.keys(directoryFilterLabels) as DirectoryFilterKey[]).map(key=><label key={key}>{t(directoryFilterLabels[key])}<select value={(filters as DirectoryFilters)[key]} onChange={e=>updateFilter(key,e.target.value)}><option value="">{t('Any')}</option>{directoryOptions(pool,key,filters).map(value=><option key={value} value={value}>{key==='base'||key==='from'||key==='to'?value:t(value)}</option>)}</select></label>)}</div><div className={styles.head}><button onClick={()=>{setFilters(emptyDirectoryFilters);setQuery('');}}><Text message="Clear filters"/></button><button className="button small" onClick={()=>setFilterOpen(false)}>{t('Show results')} ({mapPool.length})</button></div></section>}
  {!filterOpen&&(list||cluster.length>0)&&<section className={styles.panel} aria-label={t('Transporter details')}>
   <div className={styles.head}><strong>{t(list?'Find transporters':'Choose a marker')}</strong><button className={styles.dismiss} aria-label={t('Close')} onClick={reset}><X size={18}/></button></div>
   {list&&<input className={styles.searchInput} aria-label={t('Search transporters')} placeholder={t('Name, @handle, city or vehicle type')} value={query} onChange={e=>setQuery(e.target.value)}/>}
   <div className={styles.scroll}>{list?visible.map(p=><button className={styles.row} key={p.handle} onClick={()=>select(p)}>{(p.totalTrucks??p.trucks.length)===1?<Truck size={17}/>:<Building2 size={17}/>} {p.name}</button>):(cluster as DirectoryMarker[]).map(m=><button className={styles.row} key={m.key} onClick={()=>select(m.provider,m.truck)}>{m.name} · {m.truck?.number||m.provider.handle}</button>)}{list&&!visible.length&&<Text message="No accounts match this search."/>}</div>
  </section>}
  {!filterOpen&&!list&&!cluster.length&&provider&&<DirectoryCard provider={provider} truck={truck} handle={handle} business={business} signedIn={signedIn} close={reset} choose={setTruck}/>}
 </div></div>;
}
