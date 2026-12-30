import {ExampleBadge} from './example-badge';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,BackHandler,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useIsFocused} from 'expo-router';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {Map,Camera,GeoJSONSource,Layer,type CameraRef,type MapRef} from './map-platform';
import {mapStyle} from './map-style';
import {nativeDirectoryPinLayout,directoryClusterTap} from '../map/directory-pins';
import {directoryGroupFocusZoom} from '../../../../src/lib/directory-cluster-zoom.js';
import {AppIcon} from './app-icon';
import {MapLoadingBar} from './loading-bar';
import {LoadingSkeleton,palette} from './ui';
import {MarkerCallout,MapCalloutViewport,useCalloutViewport} from './marker-callout';
import {directoryClusterStyle,directoryEntryArt,directoryMarkerNumber,type DirectoryArtSubject} from '../../../../src/lib/directory-marker-art';
import {directoryMarkerDimensions} from '../../../../src/lib/directory-callout-layout.js';
import {DirectoryMarkerArt} from './directory-marker-art';
import {useDirectoryNavigation} from '../../../../src/lib/use-directory-navigation';
import {DirectoryCard,type DirectoryPartnerAction} from './transporter-directory-card';
import {ClusterListButton,MapClusterLegs} from './map-cluster-legs';
import {MapClusterPeek} from './map-cluster-peek';
import {MapFilterSheet} from './map-filter-sheet';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {useBlockedProviders} from '../hooks/content-blocks';
import {useAccount} from '../session/provider';
import {boundedDiscoveryRead,canKeepDiscoveryResults,DiscoveryReadError,discoveryWorkspaceKey,readMobileDiscoveryConnections,readTransporterDiscovery,type DiscoveryWorkspace} from '../../../../src/lib/transporter-discovery';
import {directoryActiveFilterCount,directoryFleet,directoryGroupLabel,directoryGroups,directoryMarkerLabel,directoryMultiFilter,directoryPreferredCoverage,directoryResultDetail,directoryMarkers,directoryOptions,directoryFilterGroups,directoryProviderKind,directorySelectedFilterValues,directorySelectedTruck,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,toggleDirectoryFilterValue,type DirectoryFilterKey,type DirectoryFilters,type Point,type DirectoryMarker,type DirectoryPage,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';

const directoryMaxZoom=20;
const zoomButtonSize=44,zoomBottomInset=30,zoomRightInset=8,toolbarGap=6;
type TransporterDirectoryProps={canConnect?:boolean;partnerAction?:DirectoryPartnerAction;onInspect?:(active:boolean)=>void;handle?:string;signedIn?:boolean;initialQuery?:string;discoveryWorkspace?:DiscoveryWorkspace};

export function TransporterDirectory(props:TransporterDirectoryProps){
 const actor=useAccount().session?.user.id;
 return <DirectoryWorkspace key={JSON.stringify([props.handle,props.initialQuery,actor,discoveryWorkspaceKey(props.discoveryWorkspace)])} {...props}/>;
}

function DirectoryWorkspace({canConnect,partnerAction,onInspect,handle='',signedIn=false,initialQuery='',discoveryWorkspace}:TransporterDirectoryProps){
 const focused=useIsFocused(),{request,session}=useAccount();
 const connectionWorkspaceId=discoveryWorkspace?.id,connectionRevision=discoveryWorkspace?.membershipRevision;
 const hideExamples=session?.user.hideExamples===true;
 const member=Boolean(session);
 const {t,locale}=useLanguage(),{blocked}=useBlockedProviders(),cam=useRef<CameraRef>(null);
 const map=useRef<MapRef>(null),canvasRef=useRef<View>(null),callouts=useCalloutViewport(map);
 const cameraState=useRef<{center:Point;zoom:number;target:number|null;settleBy:number}>({center:[39.5,9],zoom:5,target:null,settleBy:0});
 const [rows,setRows]=useState<DirectoryProvider[]>([]),[state,setState]=useState('loading');
 const retryLoad=useRef<(()=>void)|null>(null);
 const nav=useDirectoryNavigation(handle,initialQuery,discoveryWorkspaceKey(discoveryWorkspace)||(signedIn?'signed-in':'visitor'),!signedIn);
 const {chosen,truckId,list,query,filters,groupExpanded}=nav.view, resume=nav.resume;
 const setList=(list:boolean)=>nav.update({list}),setQuery=(query:string)=>{listScroll.current?.scrollTo({y:0,animated:false});nav.update({query,scroll:0});},setFilters=(filters:DirectoryFilters)=>nav.update({filters});
 const listScroll=useRef<ScrollView>(null);
 useEffect(()=>{listScroll.current?.scrollTo({y:nav.restored.scroll,animated:false});},[nav.restored,rows,list]);
 const [ready,setReady]=useState(false),[workspaceWidth,setWorkspaceWidth]=useState(0),[zoom,setZoom]=useState(5);
 const wide=workspaceWidth>=690;
 const paneWidth=wide?Math.min(450,Math.round(workspaceWidth*.43)):undefined;
 useFocusEffect(useCallback(()=>{
  const connectionScope=connectionWorkspaceId&&connectionRevision!==undefined
   ?{id:connectionWorkspaceId,membershipRevision:connectionRevision}:undefined;
  resume();
  let inFlight:AbortController|undefined;
  const load=async()=>{
   inFlight?.abort();
   const ctrl=new AbortController();inFlight=ctrl;
   setState('loading');
   try{
    const items=await boundedDiscoveryRead(ctrl,()=>readTransporterDiscovery(handle,async path=>{
     if(member)return await request(path) as DirectoryPage;
     const result=await fetch(apiOrigin+path,{signal:ctrl.signal,credentials:'omit',cache:'no-store'});
     if(!result.ok)throw new DiscoveryReadError(result.status);
     return result.json();
    },connectionScope,path=>readMobileDiscoveryConnections(path,request),ctrl.signal));
    if(inFlight===ctrl){
     // Discard hidden examples from the refreshed list. The view also masks
     // old rows immediately while this request is still in flight.
     setRows(items.filter(item=>member?!(hideExamples&&item.example):item.example===true));
     setState('ready');
    }
   }catch(failure){
    if(inFlight===ctrl){
     if(!canKeepDiscoveryResults(failure))setRows([]);
     setState('error');
    }
   }
  };
  retryLoad.current=()=>void load();
  void load();
  const subscription=AppState.addEventListener('change',state=>{if(state==='active'&&connectionScope)void load();});
  return()=>{retryLoad.current=null;const previous=inFlight;inFlight=undefined;previous?.abort();subscription.remove();};
 },[handle,resume,connectionWorkspaceId,connectionRevision,request,member,hideExamples]));
 const [draft,setDraft]=useState<DirectoryFilters|null>(null),[field,setField]=useState<DirectoryFilterKey|null>(null);
 const filterOpen=draft!==null;
 const filterTrigger=useRef<View>(null),resultsTrigger=useRef<View>(null),search=useRef<TextInput>(null),filterWasOpen=useRef(false);
 const closeFilters=useCallback(()=>{
  setDraft(null);setField(null);
 },[]);
 useEffect(()=>{
  if(filterOpen){filterWasOpen.current=true;return;}
  if(!filterWasOpen.current)return;
  filterWasOpen.current=false;
  const frame=requestAnimationFrame(()=>filterTrigger.current?.focus());
  return()=>cancelAnimationFrame(frame);
 },[filterOpen]);
 const pool=useMemo(()=>rows.filter(p=>!blocked.includes(p.handle)&&(!hideExamples||!p.example)),[rows,blocked,hideExamples]);
 const mapPool=useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?filterDirectory(mapPool,emptyDirectoryFilters,query):mapPool;
 const count=directoryActiveFilterCount(filters);
 const draftCount=draft?filterDirectory(pool,draft,'').length:0;
 function filterControl(key:DirectoryFilterKey){
  if(!draft)return null;
  const label=t(directoryFilterLabels[key]),open=field===key,multiple=directoryMultiFilter(key);
  const selected=directorySelectedFilterValues(draft[key]);
  const display=(value:string)=>!value?t('Any'):['base','from','to'].includes(key)?value:t(value);
  const choices=open?directoryOptions(pool,key,draft):[];
  const options=multiple?[...new Set([...choices,...selected])]:choices;
  const selectedNames=selected.length?selected.map(display).join(' · '):t('Any');
  const summary=key==='equipment'&&selected.length>2?t('{count} vehicle types',{count:selected.length}):selectedNames;
  return <View key={key} style={s.filterField}>
   <Pressable accessibilityRole="button" accessibilityLabel={label+' · '+selectedNames} accessibilityState={{expanded:open}}
    onPress={()=>setField(open?null:key)} style={[s.filterTrigger,(open||selected.length>0)&&s.activeFilter]}>
    <View style={s.choiceText}><Text style={s.fieldLabel}>{label}</Text><Text style={s.filterValue}>{summary}</Text></View>
    <AppIcon name={open?'chevronUp':'chevronDown'} size={16} color={palette.bluePressed}/>
   </Pressable>
   {open&&key==='accountProof'&&<Text style={s.filterHelp}>{t('Only current, approved documents. Every selected document must match.')}</Text>}
   {open&&['',...options].map(value=>{
    const checkable=multiple&&Boolean(value),checked=value?selected.includes(value):selected.length===0;
    return <Pressable key={key+value} accessibilityRole={checkable?'checkbox':'button'} accessibilityLabel={display(value)}
     accessibilityState={checkable?{checked}:{selected:checked}} aria-checked={checkable?checked:undefined}
     style={[s.filterOption,checkable&&checked&&s.checkedFilterOption]} onPress={()=>updateFilter(key,value)}>
     <Text style={s.optionLabel}>{display(value)}</Text>
     {checkable?<View aria-hidden style={[s.filterCheckbox,checked&&s.checkedFilterBox]}>{checked&&<AppIcon name="check" size={13} color={palette.surface}/>}</View>:
      checked&&<AppIcon name="check" size={16} color={palette.blue}/>}
    </Pressable>;
   })}
  </View>;
 }
 function updateFilter(key:DirectoryFilterKey,value:string){
  if(directoryMultiFilter(key)){
   setDraft(current=>current&&({...current,[key]:toggleDirectoryFilterValue(current[key],value)}));
   return;
  }
  setDraft(current=>current&&({...current,[key]:value,...(key==='from'?{to:''}:{})}));
  setField(null);
 }
 const {provider,truck,markers,groups}=useMemo(()=>{
  const provider=mapPool.find(p=>p.handle===chosen);
  const truck=truckId?directorySelectedTruck(provider,truckId):undefined;
  const markers=directoryMarkers(mapPool,provider,truck);
  return {provider,truck,markers,groups:directoryGroups(markers)};
 },[mapPool,chosen,truckId]);
 const keys=nav.view.clusterKeys;
 const cluster=useMemo(()=>{
  const byKey=new globalThis.Map(markers.map(marker=>[marker.key,marker]));
  return (keys||[]).flatMap(key=>{const marker=byKey.get(key);return marker?[marker]:[];});
 },[keys,markers]);
 const [toolbar,setToolbar]=useState({left:0,top:0,right:0,bottom:0});
 const [zoomToolbar,setZoomToolbar]=useState({left:0,top:0,right:0,bottom:0});
 const [projected,setProjected]=useState<{source:DirectoryMarker[][];points:Point[]}|null>(null);
 const viewport=callouts.value;
 const hasMapToolbar=!handle&&!wide&&!provider;
 const [mapWidth,mapHeight]=viewport.size||[0,0];
 const clearsToolbar=(zoomWidth:number,zoomHeight:number)=>!hasMapToolbar||
  (toolbar.bottom>0&&(mapWidth-zoomRightInset-zoomWidth>=toolbar.right+toolbarGap||mapHeight-zoomBottomInset-zoomHeight>=toolbar.bottom+toolbarGap));
 const compactZoom=!clearsToolbar(zoomButtonSize+2,zoomButtonSize*2+2);
 const showZoom=ready&&mapHeight>=zoomBottomInset+(compactZoom?zoomButtonSize+2:zoomButtonSize*2+2)+toolbarGap&&
  (!compactZoom||clearsToolbar(zoomButtonSize*2+2,zoomButtonSize+2));
 const selectedKey=truck?.id||(!handle?provider?.handle:undefined);
 useEffect(()=>{
  const instance=map.current;
  if(!focused||!instance||!ready||!viewport.size)return;
  let active=true;
  void Promise.all(groups.map(group=>instance.project(group[0].point))).then(points=>{
   if(active)setProjected({source:groups,points});
  }).catch(()=>{if(active)setProjected(null);});
  return ()=>{active=false;};
 },[focused,groups,ready,viewport.camera,viewport.size]);
 const {slots}=useMemo(()=>{
  if(!viewport.size||projected?.source!==groups)return {slots:[]};
  const [width,height]=viewport.size;
  const obstacles=[{left:0,top:height-17,right:width,bottom:height}];
  if(showZoom)obstacles.push(zoomToolbar);
  if(!wide&&keys?.length)obstacles.push({left:10,right:54,top:10,bottom:54});
  else if(hasMapToolbar)obstacles.push(toolbar);
  return nativeDirectoryPinLayout(groups,projected.points,viewport.size,obstacles,provider?.handle,selectedKey,keys);
 },[viewport.size,projected,groups,hasMapToolbar,toolbar,showZoom,zoomToolbar,provider?.handle,selectedKey,keys,wide]);
 const legs=slots.flatMap(slot=>slot.separated?[{
  anchor:slot.points[0],offset:slot.offset,radius:directoryMarkerDimensions(!!slot.members[0].truck).face/2,
 }]:[]);
 const {routes,areas}=provider&&truck?directoryPreferredCoverage(provider,truck):{routes:[],areas:[]};
 const points=[...markers.map(m=>m.point),...[...routes,...areas].flatMap(shape=>shape.map(stop=>stop.point))];
 const frame=JSON.stringify(points.length?[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]:null);
 const restoredCamera=nav.restored.camera;
 const selectionHeight=provider?viewport.size?.[1]:undefined;
 const fit=useCallback(()=>{
  if(restoredCamera){cam.current?.jumpTo(restoredCamera);return;}
  const bounds=JSON.parse(frame) as [number,number,number,number]|null;
  if(!bounds||!cam.current)return;
  if(bounds[0]===bounds[2]&&bounds[1]===bounds[3])cam.current.easeTo({center:[bounds[0],bounds[1]],zoom:8,duration:0});
  else {
   const top=selectionHeight===undefined?48:Math.min(hasMapToolbar?58:36,Math.floor(selectionHeight*.34));
   const bottom=selectionHeight===undefined?64:Math.min(48,Math.floor(selectionHeight*.24));
   cam.current.fitBounds(bounds,{padding:{top,right:36,bottom,left:36},duration:0});
  }
 },[frame,restoredCamera,selectionHeight,hasMapToolbar]);
 useEffect(()=>{if(focused&&ready)fit();},[focused,ready,fit]);
 function select(p:DirectoryProvider,v?:DirectoryTruck){nav.select(p.handle,v?.id||'');setDraft(null);}
 function selectMarker(marker:DirectoryMarker){
  if(marker.provider.handle===provider?.handle&&(!marker.truck||marker.truck.id===truckId)){
   if(truckId&&nav.backToProvider(provider.handle))return;
   if(!marker.truck){if(!handle)nav.back(true);return;}
  }
  select(marker.provider,marker.truck);
 }
 function openPin(members:DirectoryMarker[],points:Point[],now:number){
  const action=directoryClusterTap(members,cameraState.current,now,directoryMaxZoom,viewport.size?{points,viewport:viewport.size}:undefined);
  if(action.kind==='select'){selectMarker(action.member);return;}
  if(action.kind==='choose'){nav.openGroup(action.keys,{center:action.center,zoom:directoryGroupFocusZoom(cameraState.current.zoom,directoryMaxZoom)});return;}
  if(action.kind==='zoom'&&cam.current){
   nav.beginClusterZoom();
   cameraState.current.target=action.zoom;cameraState.current.settleBy=now+850;
   cam.current.easeTo({center:action.center,zoom:action.zoom,duration:280});
  }
 }
 function chooseTruck(id:string){if(!provider)return;if(id||!nav.backToProvider(provider.handle,Platform.OS==='web'))nav.select(provider.handle,id);}
 const button=(label:string,action:()=>void,key=label,subject?:DirectoryArtSubject,subtitle?:string,accessibilityLabel=label,example=false)=>{
  return <Pressable key={key} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={example?[subtitle,t(subject?.truck?'Example vehicle':'Example profile')].filter(Boolean).join(', '):subtitle} onPress={action} style={({pressed})=>[subject?s.choice:s.row,pressed&&s.pressed]}>{subject&&<View><DirectoryMarkerArt group={[subject]} compact/></View>}<View style={s.choiceText}><Text style={subject?s.resultTitle:s.link}>{label}</Text>{!!subtitle&&<Text style={s.detail}>{subtitle}</Text>}{example&&<ExampleBadge kind={subject?.truck?"vehicle":"profile"}/>}</View>{subject&&<AppIcon name="next" size={16} color={palette.muted}/>}</Pressable>;
 };
 // Expo Web can read an in-place map entry as a page transition and remount
 // the directory. The visible breadcrumbs restore map state directly.
 function returnToDirectory(){setDraft(null);nav.back(true,Platform.OS==='web');}
 function closeCard(){nav.back(false,Platform.OS==='web');}
 function closeChooser(){
  if(!list&&cluster.length){
   if(wide)nav.closeGroup(Platform.OS==='web');else nav.back(false,Platform.OS==='web');
   return;
  }
  setEditingSearch(false);setList(false);
  requestAnimationFrame(()=>resultsTrigger.current?.focus());
 }
 useFocusEffect(useCallback(()=>{
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(filterOpen){closeFilters();return true;}
   if(cluster.length)return nav.back();
   if(nav.back())return true;
   if(list){nav.update({list:false});return true;}
   return false;
  });
  return ()=>subscription.remove();
 },[filterOpen,closeFilters,cluster.length,list,nav]));
 const resultsOpen=list||wide&&!handle&&!provider&&!cluster.length;
 const groupTitle=cluster.length?t(directoryGroupLabel(cluster,Boolean(provider)))+(provider?' · '+provider.name:''):'';
 const groupListOpen=Boolean(cluster.length&&(wide||groupExpanded));
 const groupAtRest=Boolean(cluster.length&&!groupListOpen&&!resultsOpen);
 const groupPeekOpen=groupAtRest&&!legs.length&&projected?.source===groups;
 const collapseGroup=()=>{if(cluster.length&&!groupExpanded)nav.closeGroup(true);};
 const focusedResults=!wide&&(resultsOpen||groupListOpen);
 const inspecting=!wide&&Boolean(provider||focusedResults||groupAtRest);
 useEffect(()=>{onInspect?.(inspecting);},[onInspect,inspecting]);
 useEffect(()=>{
  if(Platform.OS!=='web')return;
  const element=canvasRef.current as unknown as HTMLElement|null;
  if(!element)return;
  element.inert=focusedResults;
  return()=>{element.inert=false;};
 },[focusedResults]);
 // Keep a keyboard-expanded panel steady until it closes. Collapsing on
 // input blur moves the tapped row or clear button before its release.
 const [editingSearch,setEditingSearch]=useState(false);
 useEffect(()=>{if(!resultsOpen)setEditingSearch(false);},[resultsOpen]);
 const compactList=focusedResults&&mapHeight>=445&&!editingSearch;
 const paneStyle=[s.panel,wide?s.widePanel:s.focusedPanel,compactList&&s.partialPanel,{width:paneWidth}];
 const filtersButton=<Pressable ref={filterTrigger} accessibilityRole="button" accessibilityState={{expanded:filterOpen}} accessibilityLabel={t('Filters')+(count?' ('+count+')':'')} onPress={()=>filterOpen?closeFilters():setDraft(filters)} style={[s.toolbarButton,(filterOpen||count>0)&&s.activeFilter]}><AppIcon name="filters" size={16} color={palette.blue}/><Text style={s.link}>{t('Filters')}{count?' ('+count+')':''}</Text></Pressable>;
 const moveZoom=(steps:number)=>{
  collapseGroup();
  const {center,zoom}=cameraState.current;
  cam.current?.easeTo({center,zoom:Math.min(directoryMaxZoom,Math.max(0,zoom+steps)),duration:0});
 };
 return <MapCalloutViewport value={callouts.value}><View style={s.workspace}><View style={[s.wrap,wide&&s.wide]} onLayout={e=>setWorkspaceWidth(e.nativeEvent.layout.width)} testID="transporter-directory">
  <View ref={canvasRef} testID="directory-map-surface" style={s.canvas} aria-hidden={focusedResults||undefined} pointerEvents={focusedResults?'none':'auto'} accessibilityElementsHidden={focusedResults} importantForAccessibility={focusedResults?'no-hide-descendants':'auto'} onLayout={callouts.onLayout}>
  <Map ref={map} onPress={collapseGroup} onRegionIsChanging={e=>{if(e.nativeEvent.userInteraction)collapseGroup();}} onRegionDidChange={event=>{const state=cameraState.current;state.center=event.nativeEvent.center;state.zoom=event.nativeEvent.zoom;setZoom(state.zoom);if(event.nativeEvent.userInteraction||state.target!==null&&Math.abs(state.zoom-state.target)<.05)state.target=null;callouts.onRegionDidChange(event);nav.remember({camera:{center:event.nativeEvent.center,zoom:event.nativeEvent.zoom}});}} style={s.map} androidView="texture" mapStyle={mapStyle} attribution onDidFinishLoadingMap={()=>setReady(true)}>
   <Camera ref={cam} maxZoom={directoryMaxZoom} initialViewState={{center:[39.5,9],zoom:5}}/>
   {areas.map((area,i)=><GeoJSONSource key={truck?.id+':area:'+i} id={'directory-area-'+i} data={{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[...area.map(stop=>stop.point),area[0].point]]}}}><Layer id={'directory-area-fill-'+i} type="fill" paint={{'fill-color':capacityRouteStyle('regular').color,'fill-opacity':.12}}/><Layer id={'directory-area-outline-'+i} type="line" paint={{'line-color':capacityRouteStyle('regular').color,'line-width':capacityRouteStyle('regular').width,'line-dasharray':capacityRouteStyle('regular').dash}}/></GeoJSONSource>)}
   {routes.map((r,i)=><GeoJSONSource key={truck?.id+':'+i} id={'directory-route-'+i} data={{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.map(stop=>stop.point)}}}><Layer id={'directory-line-'+i} type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':capacityRouteStyle('regular').color,'line-width':capacityRouteStyle('regular').width,'line-dasharray':capacityRouteStyle('regular').dash}}/></GeoJSONSource>)}
   {slots.map(({members:group,points,offset,separated})=>{const m=group[0],selected=group.length===1&&m.key===selectedKey,number=provider&&group.length===1?directoryMarkerNumber(m.truck?.number):'',categoryStyle=directoryClusterStyle(m.company,Boolean(m.truck)),square=!categoryStyle.round;
    const {size,face}=directoryMarkerDimensions(group.length===1&&Boolean(m.truck),selected);
    const name=(selected?t('Close')+' · ':'')+(group.length===1?directoryMarkerLabel(m):t(categoryStyle.label)+' ('+group.length+') · '+group.map(directoryMarkerLabel).join(' / '));
    return <MarkerCallout key={m.key} id={'directory-'+m.key} lngLat={m.point} size={[size,size]} faceSize={[face,face]} shape={square?'rect':'round'} cornerRadius={square?12:undefined} color={group.length>1?categoryStyle.ring:categoryStyle.fill} offset={offset} separated={separated} onPress={()=>openPin(group,points,Date.now())}>
     <View accessible accessibilityLabel={name} style={[s.markerBody,{width:size,height:size}]}><DirectoryMarkerArt group={group} insideFleet={Boolean(m.truck)} selected={selected}/>{!!number&&<Text allowFontScaling={false} numberOfLines={1} style={s.pinNumber}>{number}</Text>}</View>
    </MarkerCallout>;})}
  </Map>
  {legs.length>0&&<MapClusterLegs legs={legs}/>}
  {groupAtRest&&legs.length>0&&<ClusterListButton top={10} label={groupTitle+' · '+t('View list')} onOpen={nav.expandGroup}/>}
  {hasMapToolbar&&legs.length===0&&<View testID="directory-map-toolbar" style={[s.find,focusedResults&&s.hiddenControls]} onLayout={e=>{const {x,y,width,height}=e.nativeEvent.layout;setToolbar({left:x,top:y,right:x+width,bottom:y+height});}}><Pressable ref={resultsTrigger} accessibilityRole="button" accessibilityLabel={t(wide?'Find transporters':'Results')} accessibilityState={{expanded:list}} onPress={()=>{nav.update({list:!list,clusterKeys:[]});setDraft(null);}} style={s.toolbarButton}><AppIcon name="search" size={16} color={palette.blue}/><Text style={s.link}>{t(wide?'Find transporters':'Results')}</Text></Pressable>{filtersButton}</View>}
  {showZoom&&<View testID="directory-map-zoom" style={[s.zoomControls,compactZoom&&s.compactZoom]} onLayout={e=>{const {x,y,width,height}=e.nativeEvent.layout;setZoomToolbar({left:x,top:y,right:x+width,bottom:y+height});}}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Zoom in')} disabled={zoom>=directoryMaxZoom} accessibilityState={{disabled:zoom>=directoryMaxZoom}} onPress={()=>moveZoom(1)} style={[s.zoomButton,zoom>=directoryMaxZoom&&s.disabledZoom]}><Text style={s.zoomLabel}>+</Text></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Zoom out')} disabled={zoom<=0} accessibilityState={{disabled:zoom<=0}} onPress={()=>moveZoom(-1)} style={[s.zoomButton,zoom<=0&&s.disabledZoom]}><Text style={s.zoomLabel}>−</Text></Pressable>
  </View>}
  {state==='ready'&&pool.length>0&&!mapPool.length&&!resultsOpen&&<View style={s.notice}><Text>{t('No accounts match this search.')}</Text>{button(t('Clear filters'),()=>setFilters(emptyDirectoryFilters))}</View>}
  {state==='loading'?<MapLoadingBar label="Loading map"/>:
   (state==='error'||!pool.length)&&<View style={s.notice}><Text accessibilityLiveRegion="polite">{t(state==='error'?'Could not load transporters.':'No transporters are listed here yet.')}</Text>{state==='error'&&<>{rows.length>0&&<Text style={s.detail}>{t('Showing previous results.')}</Text>}<Pressable accessibilityRole="button" style={s.row} onPress={()=>retryLoad.current?.()}><Text style={s.link}>{t('Retry')}</Text></Pressable></>}</View>}
  {groupPeekOpen&&<MapClusterPeek title={groupTitle} count={cluster.length}
   bottom={showZoom?zoomBottomInset+(compactZoom?zoomButtonSize+2:zoomButtonSize*2+2)+toolbarGap:20}
   onOpen={nav.expandGroup} onClose={()=>nav.closeGroup(Platform.OS==='web')}/>}
  </View>
  {draft&&<MapFilterSheet mapSurface={canvasRef} title="Filters" closeLabel="Close" onClose={closeFilters} testID="directory-filters" backdropTestID="directory-filter-backdrop">
   <ScrollView style={s.filterBody} contentContainerStyle={s.paneContent} keyboardShouldPersistTaps="handled">
    {directoryFilterGroups.map(group=><View key={group.label} style={s.filterGroup}><Text accessibilityRole="header" style={s.filterGroupTitle}>{t(group.label)}</Text>
     {group.label==='Preferred coverage'&&<Text style={s.detail}>{t('Both places must be on the same preferred route or in the same preferred area.')}</Text>}
     {group.keys.map(filterControl)}</View>)}
    {filterControl('equipment')}
   </ScrollView>
   <View style={s.paneFooter}><Pressable accessibilityRole="button" onPress={()=>{setDraft(emptyDirectoryFilters);setField(null);}} style={s.clearFilters}><Text style={s.clearLabel}>{t('Clear filters')}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>{nav.update({filters:draft,clusterKeys:[]});closeFilters();}} style={s.applyFilters}><Text style={s.applyLabel}>{t('Show results')}{state==='ready'?' ('+draftCount.toLocaleString(locale)+')':''}</Text></Pressable></View>
  </MapFilterSheet>}
  {compactList&&<Pressable accessible={false} onPress={closeChooser} style={s.scrim}/>}
  {(resultsOpen||groupListOpen)&&<View style={paneStyle}>
   <View style={s.head}><Text accessibilityRole="header" style={s.title}>{resultsOpen?t('Find transporters'):groupTitle}</Text>{wide&&resultsOpen?filtersButton:<Pressable accessibilityRole="button" accessibilityLabel={t(wide?'Close':'Back to map')} onPress={closeChooser} style={({pressed})=>[s.row,s.backAction,pressed&&s.pressed]}><Text style={s.link}>{t(wide?'Close':'Back to map')}</Text></Pressable>}</View>
   {resultsOpen&&<View style={s.search}><AppIcon name="search" size={17} color={palette.muted}/><TextInput ref={search} accessibilityLabel={t('Search transporters')} placeholder={t('Name, @username, city or vehicle type')} placeholderTextColor={palette.muted} value={query} onFocus={()=>setEditingSearch(true)} onChangeText={setQuery} style={s.input}/>
    {!!query&&<Pressable accessibilityRole="button" accessibilityLabel={t('Clear search')} onPress={()=>{setQuery('');search.current?.focus();}} style={s.clearSearch}><AppIcon name="close" color={palette.blue} size={18}/></Pressable>}
   </View>}
   <ScrollView ref={listScroll} style={s.paneBody} contentContainerStyle={s.paneContent} scrollEventThrottle={100} onScroll={e=>{nav.remember({scroll:e.nativeEvent.contentOffset.y});}} keyboardShouldPersistTaps="handled">{resultsOpen?<>{visible.map(p=>button(p.name,()=>select(p),p.handle,directoryEntryArt(p),directoryResultDetail(p,t(directoryProviderKind(p))),p.name,p.example))}{!visible.length&&state==='loading'?<LoadingSkeleton layout="list" accessibilityLabel="Loading map"/>:!visible.length&&<View><Text style={s.detail}>{t(state==='error'&&!rows.length?'Could not load transporters.':!pool.length?'No transporters are listed here yet.':'No accounts match this search.')}</Text>
    {state!=='loading'&&pool.length>0&&!query&&count>0&&button(t('Clear filters'),()=>setFilters(emptyDirectoryFilters))}
   </View>}</>:cluster.map(m=>button(provider&&m.truck?m.truck.name:m.provider.name,()=>selectMarker(m),m.key,m,provider&&m.truck?m.truck.number:directoryResultDetail(m.provider,t(directoryProviderKind(m.provider)),m.truck),directoryMarkerLabel(m),m.provider.example))}</ScrollView>
  </View>}
  {!list&&!cluster.length&&provider&&<DirectoryCard key={JSON.stringify([provider.handle,truck?.id])} provider={provider} partnerAction={partnerAction} truck={truck} handle={handle} canConnect={canConnect} paneWidth={paneWidth} backTrail={nav.backTrail(directoryFleet(provider))} close={closeCard} returnToSearch={returnToDirectory} choose={chooseTruck} onProfile={nav.checkpoint} initialScroll={nav.restored.scroll} onScroll={nav.remember}/>}
 </View></View></MapCalloutViewport>;
}
const s=StyleSheet.create({
 backAction:{maxWidth:'48%',minWidth:44},
 filterField:{marginVertical:4},filterTrigger:{minHeight:46,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7,paddingHorizontal:10,paddingVertical:5,borderRadius:7,borderWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.surface},activeFilter:{borderColor:palette.controlBorder,backgroundColor:palette.blueSoft},
 fieldLabel:{fontSize:12,lineHeight:16,color:palette.muted},filterValue:{fontSize:14,lineHeight:19,color:palette.ink,fontWeight:'600'},filterHelp:{marginHorizontal:12,marginTop:8,fontSize:12,lineHeight:17,color:palette.muted},
 filterOption:{minHeight:44,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,borderBottomColor:palette.borderSoft,borderBottomWidth:1},optionLabel:{color:palette.ink,flexShrink:1},
 filterCheckbox:{width:18,height:18,borderWidth:1,borderColor:palette.controlBorder,borderRadius:4,alignItems:'center',justifyContent:'center'},checkedFilterBox:{borderColor:palette.blue,backgroundColor:palette.blue},checkedFilterOption:{backgroundColor:palette.blueSoft},
 applyFilters:{flex:1,minHeight:46,justifyContent:'center',alignItems:'center',borderRadius:8,backgroundColor:palette.blue,paddingHorizontal:12,paddingVertical:5},applyLabel:{fontSize:14,fontWeight:'800',color:palette.surface,textAlign:'center'},
 clearFilters:{minHeight:46,paddingHorizontal:11,paddingVertical:5,borderRadius:8,borderWidth:1,borderColor:palette.border,alignItems:'center',justifyContent:'center',flexShrink:1},clearLabel:{fontSize:14,fontWeight:'700',color:palette.bluePressed,textAlign:'center'},
 zoomControls:{position:'absolute',bottom:zoomBottomInset,right:zoomRightInset,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.borderSoft,borderRadius:8},compactZoom:{flexDirection:'row'},
 zoomButton:{width:zoomButtonSize,height:zoomButtonSize,alignItems:'center',justifyContent:'center'},zoomLabel:{fontSize:22,color:palette.ink,fontWeight:'700'},disabledZoom:{opacity:.45},
 filterBody:{flexShrink:1,flexGrow:0,minHeight:0,backgroundColor:palette.canvas},
 filterGroup:{paddingHorizontal:9,paddingVertical:7,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface},filterGroupTitle:{fontSize:14,lineHeight:19,fontWeight:'700',color:palette.ink},
 workspace:{flex:1,minHeight:0},
 markerBody:{alignItems:'center',justifyContent:'center'},
 choiceText:{flex:1,minWidth:0,gap:3},detail:{fontSize:12,lineHeight:17,color:palette.muted},
 choice:{minHeight:60,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:10,paddingVertical:8,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10},
 toolbarButton:{flexDirection:'row',flexShrink:1,alignItems:'center',gap:6,minHeight:44,paddingHorizontal:9,borderRadius:8},
 resultTitle:{fontSize:14,lineHeight:19,color:palette.ink,fontWeight:'700'},
 pressed:{backgroundColor:palette.blueSoft},
 pinNumber:{position:'absolute',top:0,maxWidth:60,height:14,lineHeight:12,paddingHorizontal:4,borderWidth:1,borderRadius:4,borderColor:'#d7dfeb',backgroundColor:'white',color:'#233658',fontWeight:'700',fontSize:9,includeFontPadding:false,fontVariant:['tabular-nums']},
 focusedPanel:{position:'absolute',top:0,right:0,bottom:0,left:0,maxHeight:'100%',zIndex:5,flexShrink:0},hiddenControls:{opacity:0},
 partialPanel:{top:'28%',borderTopLeftRadius:14,borderTopRightRadius:14,borderTopWidth:1,borderColor:palette.border,overflow:'hidden'},
 scrim:{position:'absolute',left:0,top:0,right:0,bottom:0,backgroundColor:'rgba(11,29,58,.16)'},
 clearSearch:{width:44,height:44,alignItems:'center',justifyContent:'center',marginRight:-9},
 wrap:{flex:1,minHeight:220,backgroundColor:palette.canvas,overflow:'hidden'},wide:{flexDirection:'row'},canvas:{flex:1,minWidth:0,minHeight:105,position:'relative'},map:{flex:1},find:{flexDirection:'row',position:'absolute',top:10,left:10,maxWidth:'94%',gap:1,backgroundColor:palette.surface,borderRadius:10,overflow:'hidden',elevation:2},notice:{position:'absolute',top:64,left:10,padding:8,backgroundColor:palette.surface},panel:{maxHeight:'67%',minHeight:0,backgroundColor:palette.surface,borderTopWidth:1,borderColor:palette.borderSoft,flexShrink:1},widePanel:{maxHeight:'100%',borderLeftWidth:1,borderTopWidth:0},head:{minHeight:54,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,borderBottomWidth:1,borderBottomColor:palette.borderSoft},title:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink,flexShrink:1},row:{paddingHorizontal:8,minHeight:44,justifyContent:'center',borderRadius:8},link:{fontSize:12,lineHeight:16,color:palette.bluePressed,fontWeight:'700',flexShrink:1},search:{flexDirection:'row',alignItems:'center',gap:8,marginHorizontal:12,marginTop:10,paddingHorizontal:10,borderWidth:1,borderColor:palette.borderSoft,borderRadius:9},input:{flex:1,minWidth:0,minHeight:42,color:palette.ink,paddingVertical:5,paddingHorizontal:0},paneBody:{minHeight:0,flexShrink:1},paneContent:{padding:12,gap:8},paneFooter:{minHeight:56,paddingHorizontal:10,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:8,borderTopWidth:1,borderTopColor:palette.borderSoft}});
