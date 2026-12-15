'use client';
import React from 'react';
import {useRouter} from 'next/navigation';
import {MapContainer,Polygon,Polyline,useMap,useMapEvents} from 'react-leaflet';
import L from 'leaflet';
import {ChevronDown,ChevronLeft,ChevronRight,Search,SlidersHorizontal,X} from 'lucide-react';
import {MapCalloutMarker} from './map-marker-callout-leaflet';
import {directoryClusterZoom,directoryGroupFocusZoom} from '@/lib/directory-cluster-zoom.js';
import {directoryCalloutLayout,directoryMarkerDimensions} from '@/lib/directory-callout-layout.js';
import {clusterExpansionOffsets} from '@/lib/map-cluster-expansion.js';
import {directoryMarkerHtml,DirectoryRowArt} from './directory-marker-art';
import {directoryClusterStyle,directoryEntryArt} from '@/lib/directory-marker-art';
import {useDirectoryNavigation,type DirectoryCamera} from '@/lib/use-directory-navigation';
import {browserDiscoveryExampleVisibility,useDiscoveryExampleVisibility} from '@/lib/use-discovery-example-visibility';
import {businessRequest} from './business-workspace-choice';
import {DirectoryCard} from './transporter-directory-card';
import {BaseMapTiles} from './base-map-tiles';
import {LoadingIndicator,SurfaceSkeleton} from './loading-state';
import {Text,useTranslation} from './localization';
import {useBlockedProviders} from './content-safety';
import {capacityLeafletPaint} from '@/lib/capacity-route-style.js';
import {directoryActiveFilterCount,directoryFleet,directoryGroups,directoryMarkerLabel,directoryPreferredCoverage,directoryResultDetail,directoryMarkers,directoryMatches,directoryMultiFilter,directoryOptions,directoryFilterGroups,directoryProviderKind,directorySelectedTruck,directorySelectedFilterValues,directoryGroupKind,directoryGroupLabel,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,toggleDirectoryFilterValue,type DirectoryFilterKey,type DirectoryFilters,type DirectoryPage,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck,type Point} from '@/lib/transporter-directory';
import {boundedDiscoveryRead,canKeepDiscoveryResults,DiscoveryReadError,discoveryWorkspaceKey,readTransporterDiscovery,type DiscoveryWorkspace} from '@/lib/transporter-discovery';
import {MapZoomControls} from './map-zoom-controls';
import {DisclosureSummary} from '@/components/disclosure-summary';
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
function DirectoryPins({groups,activeGroup,providerKey,selectedKey,onChoose,onDrill,onExpanded}:{onDrill:()=>void;groups:DirectoryMarker[][];activeGroup:DirectoryMarker[];providerKey?:string;selectedKey?:string;onChoose:(group:DirectoryMarker[],camera?:DirectoryCamera)=>void;onExpanded:(visible:boolean)=>void}){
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
  const next=[...container.parentElement!.querySelectorAll('[data-directory-tools] button,.leaflet-control-zoom,.leaflet-control-attribution')].map(el=>{
   const r=el.getBoundingClientRect();return {left:r.left-rect.left,right:r.right-rect.left,top:r.top-rect.top,bottom:r.bottom-rect.top};
  });
  setControls((previous:ControlRect[])=>previous.length===next.length&&previous.every((r,index)=>{
   const n=next[index];return r.left===n.left&&r.right===n.right&&r.top===n.top&&r.bottom===n.bottom;
  })?previous:next);
 });
 const {x:width,y:height}=map.getSize();
 const clusterIds=new Set(activeGroup.map(marker=>marker.key));
 const screenPoint=(marker:DirectoryMarker)=>map.latLngToContainerPoint([marker.point[1],marker.point[0]]);
 const indexed=new Map(groups.map(g=>[g[0].key,g]));
 const records=groups.map(group=>{
  const m=group[0];
  const point=map.latLngToContainerPoint([m.point[1],m.point[0]]);
  const single=group.length===1;
  return {key:m.key,kind:directoryGroupKind([m]),count:group.length,point:[point.x,point.y],priority:m.key===providerKey||group.some(member=>member.key===selectedKey),size:directoryMarkerDimensions(single&&Boolean(m.truck),single&&m.key===selectedKey).size};
 });
 const layout=directoryCalloutLayout(records,[width,height],controls);
 const groupKind=directoryGroupKind(activeGroup);
 const markerSize=Math.max(...activeGroup.map(marker=>directoryMarkerDimensions(Boolean(marker.truck)).size),52);
 const clusterOffsets=clusterExpansionOffsets(
  activeGroup.map(marker=>{const {x,y}=screenPoint(marker);return [x,y];}),[width,height],
  markerSize,[...controls,...layout.pins.filter(slot=>slot.kind!==groupKind||slot.keys.includes(providerKey||'')).map(slot=>slot.box)]
 );
 const expandedTargets=clusterOffsets?.map(([dx,dy],index)=>{
  const {x,y}=screenPoint(activeGroup[index]),radius=markerSize/2+4;
  return {left:x+dx-radius,right:x+dx+radius,top:y+dy-radius,bottom:y+dy+radius};
 })||[];
 const expanded=clusterOffsets!==null;
 React.useEffect(()=>onExpanded(expanded),[expanded,onExpanded]);
 function activate(members:DirectoryMarker[]){
  if(zooming.current)return;
  if(members.length===1){onChoose(members);return;}
  const zoom=map.getZoom();
  const bounds=L.latLngBounds(members.map(m=>L.latLng(m.point[1],m.point[0])));
  const points=members.map(m=>{const p=map.project([m.point[1],m.point[0]],zoom);return [p.x,p.y];});
  const next=directoryClusterZoom(zoom,map.getMaxZoom(),{points,viewport:[width,height]});
  const center=bounds.getCenter();
  if(next===null){onChoose(members,{center:[center.lng,center.lat],zoom:directoryGroupFocusZoom(zoom,map.getMaxZoom())});return;}
  zooming.current=true;onDrill();
  map.setView(center,next,{animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,duration:.25});
 }
 function renderPin(members:DirectoryMarker[],offset:Point,number=0){
  const m=members[0];
  const selected=members.length===1&&m.key===selectedKey;
  const category=directoryClusterStyle(m.company,Boolean(m.truck)),cluster=members.length>1?category:null;
  const {size,face}=directoryMarkerDimensions(members.length===1&&Boolean(m.truck),selected);
  const label=(selected?t('Close')+' · ':'')+(cluster?t(cluster.label)+' ('+members.length+') — ':'')+members.map(directoryMarkerLabel).join(' / ');
  const badge=number?'<span data-directory-member class="'+styles.pinIndex+'" aria-hidden="true">'+number+'</span>':'';
  return <MapCalloutMarker key={label} size={[size,size]} faceSize={[face,face]} offset={offset} position={[m.point[1],m.point[0]]} className={styles.marker} tipColor={cluster?.ring||category.fill} shape={category.round?'round':'rect'} cornerRadius={category.round?0:12} html={directoryMarkerHtml(members,Boolean(providerKey),t,selected)+badge} label={label} onClick={()=>activate(members)}/>;
 }
 return <>
  {layout.pins.map(slot=>{
   const members=slot.keys.flatMap((key:string)=>indexed.get(key)||[]).filter((marker:DirectoryMarker)=>!clusterOffsets||!clusterIds.has(marker.key));
   const {left,right,top,bottom}=slot.box;
   if(expandedTargets.some(target=>target.left<right&&target.right>left&&target.top<bottom&&target.bottom>top))return null;
   return members.length?renderPin(members,slot.offset as Point):null;
  })}
  {clusterOffsets&&activeGroup.map((marker,index)=>{
   const [dx,dy]=clusterOffsets[index],point=screenPoint(marker);
   const paint=directoryClusterStyle(marker.company,Boolean(marker.truck));
   return <React.Fragment key={marker.key}>
    <Polyline positions={[[marker.point[1],marker.point[0]],map.containerPointToLatLng(point.add([dx,dy]))]} pathOptions={{color:paint.ring,weight:1.5,opacity:.55}} interactive={false}/>
    {renderPin([marker],[dx,dy],index+1)}
   </React.Fragment>;
  })}
 </>;
}
type DirectoryMapProps={hideExamples?:boolean;handle?:string;viewerHandle?:string|null;business?:boolean;signedIn?:boolean;canRequestConnection?:boolean;canStartTracking?:boolean;initialQuery?:string;workspaceId?:string;discoveryWorkspace?:DiscoveryWorkspace};

export default function TransporterDirectoryMap(props:DirectoryMapProps){
 return <DirectoryWorkspace key={JSON.stringify([props.handle,props.initialQuery,props.signedIn,discoveryWorkspaceKey(props.discoveryWorkspace)])} {...props}/>;
}

function DirectoryWorkspace({handle='',viewerHandle,business=false,signedIn=false,canRequestConnection=false,canStartTracking=false,hideExamples=false,initialQuery='',workspaceId,discoveryWorkspace}:DirectoryMapProps){
 const {t,locale}=useTranslation(),{blocked}=useBlockedProviders();
 const connectionWorkspaceId=discoveryWorkspace?.id,connectionRevision=discoveryWorkspace?.membershipRevision;
 const router=useRouter(),[refreshing,startRefresh]=React.useTransition();
 const examples=useDiscoveryExampleVisibility(signedIn?hideExamples:undefined,browserDiscoveryExampleVisibility,async hidden=>{
  const response=await businessRequest('/api/account/example-visibility',{hideExamples:hidden});
  if(response?.hideExamples!==hidden)throw Error('Unconfirmed preference');
  startRefresh(()=>router.refresh());
 });
 const [providers,setProviders]=React.useState([] as DirectoryProvider[]),[error,setError]=React.useState(false),[busy,setBusy]=React.useState(true),[retry,setRetry]=React.useState(0);
 const nav=useDirectoryNavigation(handle,initialQuery,discoveryWorkspaceKey(discoveryWorkspace)||(signedIn?'signed-in':'visitor'));
 const {chosen,truckId,list,query,filters,groupExpanded}=nav.view;
 const setList=(list:boolean)=>nav.update({list}),setQuery=(query:string)=>nav.update({query}),setFilters=(filters:DirectoryFilters)=>nav.update({filters});
 const listScroll=React.useRef(null as HTMLDivElement|null);
 React.useLayoutEffect(()=>{if(listScroll.current)listScroll.current.scrollTop=nav.restored.scroll;},[nav.restored,providers,list]);
 React.useEffect(()=>{
  const connectionScope=connectionWorkspaceId&&connectionRevision!==undefined
   ?{id:connectionWorkspaceId,membershipRevision:connectionRevision}:undefined;
  let inFlight:AbortController|undefined;
  async function load(){
   inFlight?.abort();
   const controller=new AbortController();inFlight=controller;
   setBusy(true);
   async function read(path:string,credentials:RequestCredentials){
    const response=await fetch(path,{cache:'no-store',credentials,signal:controller.signal});
    if(!response.ok)throw new DiscoveryReadError(response.status);
    return response.json();
   }
   try{
    const rows=await boundedDiscoveryRead(controller,()=>readTransporterDiscovery(handle,path=>read(path,'omit') as Promise<DirectoryPage>,
     connectionScope,path=>read(path,'same-origin')));
    if(inFlight===controller){setProviders(rows);setError(false);}
   }catch(failure){
    if(inFlight===controller){
     if(!canKeepDiscoveryResults(failure))setProviders([]);
     setError(true);
    }
   }finally{if(inFlight===controller)setBusy(false);}
  }
  const refresh=()=>{if(!document.hidden)void load();};
  void load();document.addEventListener('visibilitychange',refresh);
  return()=>{const previous=inFlight;inFlight=undefined;previous?.abort();document.removeEventListener('visibilitychange',refresh);};
 },[handle,retry,connectionWorkspaceId,connectionRevision]);
 const [draft,setDraft]=React.useState(null as DirectoryFilters|null);
 const filterOpen=draft!==null;
 const filterTrigger=React.useRef(null as HTMLButtonElement|null),filterClose=React.useRef(null as HTMLButtonElement|null);
 const filterDialog=React.useRef(null as HTMLDialogElement|null);
 const searchInput=React.useRef(null as HTMLInputElement|null),resultsTrigger=React.useRef(null as HTMLButtonElement|null);
 const groupListButton=React.useRef(null as HTMLButtonElement|null),groupTitle=React.useRef(null as HTMLElement|null);
 const filterPanel=React.useId(),filterTitle=React.useId();
 const closeFilters=()=>setDraft(null);
 React.useEffect(()=>{
  const dialog=filterDialog.current;
  if(!filterOpen||!dialog)return;
  const previousOverflow=document.body.style.overflow;
  dialog.showModal();
  document.body.style.overflow='hidden';
  filterClose.current?.focus({preventScroll:true});
  return()=>{
   if(dialog.open)dialog.close();
   document.body.style.overflow=previousOverflow;
   filterTrigger.current?.focus({preventScroll:true});
  };
 },[filterOpen]);
 const [hasSeparatePins,setHasSeparatePins]=React.useState(false);
 const pool:DirectoryProvider[]=React.useMemo(()=>(providers as DirectoryProvider[]).filter(p=>!blocked.includes(p.handle)&&(handle||!examples.hidden||!p.example)),[providers,blocked,handle,examples.hidden]);
 const mapPool:DirectoryProvider[]=React.useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?mapPool.filter(provider=>directoryMatches(provider,query)):mapPool;
 const count=directoryActiveFilterCount(filters);
 const draftCount=draft?filterDirectory(pool,draft,'').filter(provider=>!query||directoryMatches(provider,query)).length:0;
 function updateFilter(key:DirectoryFilterKey,value:string){setDraft((current:DirectoryFilters|null)=>current&&({...current,[key]:value,...(key==='from'?{to:''}:{})}));}
 const provider=mapPool.find(p=>p.handle===chosen);
 const truck=truckId?directorySelectedTruck(provider,truckId):undefined;
 const markers:DirectoryMarker[]=React.useMemo(()=>directoryMarkers(mapPool,provider,truck),[mapPool,provider,truck]),groups:DirectoryMarker[][]=React.useMemo(()=>directoryGroups(markers),[markers]);
 const clusterKeys=nav.view.clusterKeys||[];
 const cluster=markers.filter(m=>clusterKeys.includes(m.key)).sort((a,b)=>a.key.localeCompare(b.key));
 const groupLabel=t(directoryGroupLabel(cluster,Boolean(provider)));
 React.useEffect(()=>{
  if(groupExpanded&&cluster.length)groupTitle.current?.focus({preventScroll:true});
 },[groupExpanded,cluster.length]);
 const {routes,areas}=provider&&truck?directoryPreferredCoverage(provider,truck):{routes:[],areas:[]};
 const points=[...markers.map(m=>m.point),...[...routes,...areas].flatMap(shape=>shape.map(stop=>stop.point))];
 const frame=points.length?points:provider?.base?[provider.base]:[];
 function filterControl(key:DirectoryFilterKey){
  if(!draft)return null;
  const label=t(directoryFilterLabels[key]);
  if(directoryMultiFilter(key)){
   const selected=directorySelectedFilterValues(draft[key]);
   const options=[...new Set([...directoryOptions(pool,key,draft),...selected])];
   return <details className={styles.multiFacet} key={key}>
    <DisclosureSummary><span>{label}</span>{selected.length>0&&<span className={styles.facetCount}>{selected.length.toLocaleString(locale)}</span>}</DisclosureSummary>
    {key==='accountProof'&&<p className={styles.muted}><Text message="Only current, approved documents. Every selected document must match."/></p>}
    <div className={`${styles.multiChoices}${key==='accountProof'?' '+styles.documentChoices:''}`} role="group" aria-label={label}>
     {options.map(option=><label key={option} className={styles.multiOption}>
      <input type="checkbox" checked={selected.includes(option)} onChange={()=>setDraft((current:DirectoryFilters|null)=>current&&({...current,[key]:toggleDirectoryFilterValue(current[key],option)}))}/>
      <span>{t(option)}</span>
     </label>)}
     {!options.length&&<p className={styles.muted}><Text message={busy?'Loading map':error?'Could not load transporters.':'No public vehicles yet.'}/></p>}
    </div>
   </details>;
  }
  return <label key={key} className={styles.filterField} data-facet={key}>
   <span>{label}</span><span className={styles.selectControl}>
    <select value={draft[key]||''} onChange={e=>updateFilter(key,e.target.value)}>
     <option value="">{t('Any')}</option>{directoryOptions(pool,key,draft).map(value=><option key={value} value={value}>{key==='base'||key==='from'||key==='to'?value:t(value)}</option>)}
    </select><ChevronDown size={16} aria-hidden="true"/>
   </span>
  </label>;
 }
 function select(p:DirectoryProvider,v?:DirectoryTruck){
  setDraft(null);
  if(provider?.handle===p.handle&&(!v||v.id===truckId)){
   if(truckId&&nav.backToProvider(p.handle))return;
   if(!v){if(!handle)nav.back(true);return;}
  }
  nav.select(p.handle,v?.id||'');
 }
 function chooseTruck(id:string){if(!provider)return;if(id||!nav.backToProvider(provider.handle))nav.select(provider.handle,id);}
 function returnToDirectory(){setDraft(null);nav.back(true);}
 function closeCard(){nav.back();}
 function closeChooser(){if(list)setList(false);else if(clusterKeys.length)nav.closeGroup();requestAnimationFrame(()=>resultsTrigger.current?.focus({preventScroll:true}));}
 const chooserOpen=list||cluster.length>0;
 const inspecting=chooserOpen||Boolean(provider);
 const overview=!handle&&!inspecting;
 const showingResults=list||overview;
 const groupPreview=cluster.length>0&&!groupExpanded&&!list;
 return <div className={handle?`${styles.workspace} ${styles.embedded}`:styles.workspace} data-testid="transporter-directory"><div className={[styles.stage,inspecting?styles.inspecting:'',cluster.length?styles.groupOpen:'',list||groupExpanded&&cluster.length?styles.resultsMode:'',groupPreview?styles.previewingGroup:''].join(' ')}><div className={styles.canvas}>
  <MapContainer center={[9,39.5]} zoom={5} zoomControl={false} className={styles.map}><BaseMapTiles/><MapZoomControls position="bottomright"/><Camera points={frame} restore={nav.restored.camera} remember={nav.remember}/>
   <DirectoryPins key={provider?.handle||''} onDrill={nav.beginClusterZoom} onExpanded={setHasSeparatePins} groups={groups} activeGroup={cluster} providerKey={provider?.handle} selectedKey={truck?.id||(!handle?provider?.handle:undefined)} onChoose={(group,camera)=>{if(group.length===1)select(group[0].provider,group[0].truck);else nav.openGroup(group.map(m=>m.key),camera);}}/>
   {areas.map((area,i)=><Polygon key={truck?.id+'area'+i} positions={area.map(s=>[s.point[1],s.point[0]])} pathOptions={{...capacityLeafletPaint('regular'),fillOpacity:.12}}/>)}
   {routes.map((route,i)=><Polyline key={truck?.id+'route'+i} positions={route.map(s=>[s.point[1],s.point[0]])} pathOptions={{...capacityLeafletPaint('regular')}}/>)}
  </MapContainer>
  {!handle&&!provider&&<div className={styles.tools} data-directory-tools><button ref={resultsTrigger} type="button" className={styles.find} onClick={()=>{setList(!list);setDraft(null);}} aria-expanded={list}><Search size={18}/><span className={styles.wideOnly}><Text message="Find transporters"/></span><span className={styles.phoneOnly}><Text message="Results"/></span></button><button ref={filterTrigger} type="button" className={styles.find} aria-haspopup="dialog" aria-controls={filterOpen?filterPanel:undefined} aria-expanded={filterOpen} onClick={()=>filterOpen?closeFilters():setDraft(filters)}><SlidersHorizontal size={17}/><Text message="Filters"/>{count?' ('+count+')':''}</button></div>}
  {!busy&&!error&&pool.length>0&&!mapPool.length&&!list&&<div className={`${styles.status} ${styles.mapEmptyStatus}`}><Text message="No accounts match this search."/> <button className="button secondary small" type="button" onClick={()=>setFilters(emptyDirectoryFilters)}><Text message="Clear filters"/></button></div>}
  {busy?<LoadingIndicator className="map-loading-indicator" label="Loading map"/>:
   (error||!pool.length)&&<div className={styles.status} role="status"><Text message={error?'Could not load transporters.':'No transporters are listed here yet.'}/>{error&&<>{providers.length>0&&<small><Text message="Showing previous results."/></small>}<button className="button secondary small" type="button" onClick={()=>{setBusy(true);setRetry((n:number)=>n+1);}}><Text message="Retry"/></button></>}</div>}
  </div>
  {draft&&<dialog ref={filterDialog} id={filterPanel} className={styles.filterDialog} aria-labelledby={filterTitle} data-testid="directory-filters"
   onCancel={event=>{event.preventDefault();closeFilters();}} onClick={event=>{
    if(event.target!==event.currentTarget)return;
    const bounds=event.currentTarget.getBoundingClientRect();
    if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)closeFilters();
   }}>
   <header className={styles.filterHead}>
    <span className={styles.filterIcon} aria-hidden="true"><SlidersHorizontal size={19}/></span>
    <h2 id={filterTitle}><Text message="Filters"/></h2>
    <button ref={filterClose} type="button" className={styles.dismiss} aria-label={t('Close')} onClick={closeFilters}><X size={18} aria-hidden="true"/></button>
   </header>
   <div className={styles.filterBody}>{directoryFilterGroups.map(group=><fieldset className={styles.filterGroup} key={group.label}>
    <legend>{t(group.label)}</legend>
    {group.label==='Preferred coverage'&&<p className={styles.filterHint}>{t('Both places must be on the same preferred route or in the same preferred area.')}</p>}
    <div className={group.label==='Preferred coverage'?styles.coverageFields:styles.filterFields}>{group.keys.map(filterControl)}</div>
    {group.label==='Preferred coverage'&&filterControl('equipment')}
   </fieldset>)}
   </div>
   <footer className={styles.filterActions}><button className="button secondary" type="button" onClick={()=>setDraft(emptyDirectoryFilters)}><Text message="Clear filters"/></button><button type="button" className="button" onClick={()=>{setFilters(draft);closeFilters();}}>{t('Show results')}{!busy&&!error?' ('+draftCount.toLocaleString(locale)+')':''}</button></footer>
  </dialog>}
  {groupPreview&&<div className={styles.clusterPeek} data-testid="directory-cluster-preview">
   <span className={styles.clusterCount}>{cluster.length.toLocaleString(locale)}</span>
   <strong>{groupLabel}</strong>
   <button ref={groupListButton} type="button" className="button secondary small" onClick={nav.expandGroup}><Text message="View list"/></button>
   <button type="button" className={styles.dismiss} aria-label={t('Close')} onClick={closeChooser}><X size={18} aria-hidden="true"/></button>
  </div>}
  {(chooserOpen||overview)&&<section className={[styles.panel,overview?styles.overviewPanel:''].join(' ')} aria-label={t(showingResults?'Find transporters':'Transporter details')}>
   <div className={styles.head}>
    <strong ref={groupTitle} tabIndex={-1}>{showingResults?t('Find transporters'):groupLabel+(provider?' · '+provider.name:'')}</strong>
    {!overview&&<><button className={`${styles.dismiss} ${styles.wideOnly}`} onClick={closeChooser} aria-label={t('Close')}><X size={18} aria-hidden="true"/></button><button className={`${styles.dismiss} ${styles.phoneOnly}`} onClick={()=>{
     if(groupExpanded&&!list){nav.back();requestAnimationFrame(()=>groupListButton.current?.focus({preventScroll:true}));}
     else closeChooser();
    }}><ChevronLeft size={18} aria-hidden="true"/><Text message="Back to map"/></button></>}
   </div>
   {showingResults&&<div className={styles.searchField}>
    <Search size={17} aria-hidden="true"/>
    <input ref={searchInput} className={styles.searchInput} aria-label={t('Search transporters')} placeholder={t('Name, @username, city or vehicle type')} value={query} onChange={e=>setQuery(e.target.value)}/>
   </div>}
   <div className={styles.results} ref={listScroll} onScroll={e=>nav.remember({scroll:e.currentTarget.scrollTop})}>
    {showingResults?visible.map(p=>
     <button className={styles.row} key={p.handle} aria-label={p.name} aria-description={['@'+p.handle,t(directoryProviderKind(p)),p.city].filter(Boolean).join(' · ')} onClick={()=>select(p)}>
      <DirectoryRowArt marker={directoryEntryArt(p)}/>
      <span className={styles.vehicleText}><strong>{p.name}</strong><small>{[t(directoryProviderKind(p)),p.city].filter(Boolean).join(' · ')}</small></span>
      <ChevronRight size={16} aria-hidden="true"/>
     </button>
    ):cluster.map((m,index)=>
     <button className={styles.row} key={m.key} aria-label={directoryMarkerLabel(m)} onClick={()=>select(m.provider,m.truck)}>
      <span className={styles.rowMarker}><DirectoryRowArt marker={m}/>{hasSeparatePins&&<span className={styles.pinIndex} aria-hidden="true">{index+1}</span>}</span><span className={styles.vehicleText}><strong>{provider&&m.truck?m.truck.name:m.provider.name}</strong><small>{provider&&m.truck?m.truck.number:directoryResultDetail(m.provider,t(directoryProviderKind(m.provider)),m.truck)}</small></span><ChevronRight size={16} aria-hidden="true"/>
     </button>
    )}
    {showingResults&&!visible.length&&(busy?<SurfaceSkeleton compact label="Loading transport providers…"/>:<div className={styles.emptyResults}><Text message={error&&!providers.length?'Could not load transporters.':!pool.length?'No transporters are listed here yet.':'No accounts match this search.'}/>
     {!busy&&pool.length>0&&(query?<button type="button" className="button secondary small" onClick={()=>{setQuery('');searchInput.current?.focus();}}><Text message="Clear search"/></button>:count>0?<button type="button" className="button secondary small" onClick={()=>setFilters(emptyDirectoryFilters)}><Text message="Clear filters"/></button>:null)}
    </div>)}
   </div>
  </section>}
  {!list&&!cluster.length&&provider&&<DirectoryCard workspaceId={workspaceId} provider={provider} truck={truck} handle={handle} viewerHandle={viewerHandle} business={business} signedIn={signedIn} canRequestConnection={canRequestConnection} canStartTracking={canStartTracking} backTrail={nav.backTrail(directoryFleet(provider))} close={closeCard} returnToSearch={returnToDirectory} choose={chooseTruck} onProfile={nav.checkpoint} initialScroll={nav.restored.scroll} onScroll={nav.remember}/>}
 </div>{!handle&&!provider&&!cluster.length&&<div className={styles.exampleVisibility}>
  <label><span><Text message={signedIn?'Show example profiles across Loadgistic':'Show example profiles'}/></span>
   <input type="checkbox" role="switch" checked={!examples.hidden} disabled={examples.busy||refreshing} onChange={event=>void examples.change(!event.currentTarget.checked)}/>
  </label>
  {examples.failed&&<span role="alert"><Text message="Could not save this preference. Try again."/></span>}
 </div>}</div>;
}
