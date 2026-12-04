import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,BackHandler,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useIsFocused} from 'expo-router';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {Map,Camera,GeoJSONSource,Layer,type CameraRef,type MapRef} from './map-platform';
import {mapStyle} from './map-style';
import {nativeDirectoryPinLayout,directoryClusterTap} from '../map/directory-pins';
import {AppIcon} from './app-icon';
import {palette} from './ui';
import {MarkerCallout,MapCalloutViewport,useCalloutViewport} from './marker-callout';
import {directoryPinSize} from '../../../../src/lib/directory-callout-layout.js';
import {directoryClusterStyle,directoryEntryArt,directoryMarkerNumber,type DirectoryArtSubject} from '../../../../src/lib/directory-marker-art';
import {DirectoryMarkerArt} from './directory-marker-art';
import {useDirectoryNavigation} from '../../../../src/lib/use-directory-navigation';
import {DirectoryCard} from './transporter-directory-card';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {useBlockedProviders} from '../hooks/content-blocks';
import {useAccount} from '../session/provider';
import {discoveryWorkspaceKey,readMobileDiscoveryConnections,readTransporterDiscovery,type DiscoveryWorkspace} from '../../../../src/lib/transporter-discovery';
import {directoryGroupLabel,directoryFleet,directoryGroups,directoryMarkerLabel,directoryResultDetail,directoryMarkers,directoryOptions,directoryFilterGroups,directoryProviderKind,directorySelectedTruck,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,type DirectoryFilterKey,type DirectoryFilters,type Point,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';

const directoryMaxZoom=20;
export function TransporterDirectory({handle='',business=false,signedIn=false,initialQuery='',discoveryWorkspace}:{handle?:string;business?:boolean;signedIn?:boolean;initialQuery?:string;discoveryWorkspace?:DiscoveryWorkspace}){
 const focused=useIsFocused(),{request}=useAccount();
 const {t}=useLanguage(),{blocked}=useBlockedProviders(),cam=useRef<CameraRef>(null);
 const map=useRef<MapRef>(null),callouts=useCalloutViewport(map);
 const cameraState=useRef<{zoom:number;target:number|null;settleBy:number}>({zoom:5,target:null,settleBy:0});
 const [rows,setRows]=useState<DirectoryProvider[]>([]),[state,setState]=useState('loading'),[retry,setRetry]=useState(0);
 const nav=useDirectoryNavigation(handle,initialQuery,discoveryWorkspaceKey(discoveryWorkspace)||(signedIn?'signed-in':'visitor'));
 const {chosen,truckId,list,query,filters}=nav.view, resume=nav.resume;
 const setList=(list:boolean)=>nav.update({list}),setQuery=(query:string)=>nav.update({query}),setFilters=(filters:DirectoryFilters)=>nav.update({filters});
 const listScroll=useRef<ScrollView>(null);
 useEffect(()=>{listScroll.current?.scrollTo({y:nav.restored.scroll,animated:false});},[nav.restored,rows,list]);
 const [ready,setReady]=useState(false),[workspaceWidth,setWorkspaceWidth]=useState(0);
 const wide=workspaceWidth>=690;
 const paneWidth=wide?Math.min(450,Math.round(workspaceWidth*.43)):undefined;
 useFocusEffect(useCallback(()=>{
  resume();
  let inFlight:AbortController|undefined;
  const load=()=>{
   inFlight?.abort();
   const ctrl=new AbortController();inFlight=ctrl;
   if(retry)setState('loading');
   void readTransporterDiscovery(handle,async path=>{
    const result=await fetch(apiOrigin+path,{signal:ctrl.signal,credentials:'omit',cache:'no-store'});
    if(!result.ok)throw Error('Directory request failed');
    return result.json();
   },discoveryWorkspace,path=>readMobileDiscoveryConnections(path,request))
    .then(items=>{if(!ctrl.signal.aborted){setRows(items);setState('ready');}})
    .catch(()=>{if(!ctrl.signal.aborted){setRows([]);setState('error');}});
  };
  load();
  const subscription=AppState.addEventListener('change',state=>{if(state==='active'&&discoveryWorkspace)load();});
  return()=>{inFlight?.abort();subscription.remove();};
 },[handle,retry,resume,discoveryWorkspace,request]));
 const [filterOpen,setFilterOpen]=useState(false),[field,setField]=useState<DirectoryFilterKey|null>(null);
 const pool=useMemo(()=>(rows as DirectoryProvider[]).filter(p=>!blocked.includes(p.handle)),[rows,blocked]);
 const mapPool=useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?filterDirectory(mapPool,emptyDirectoryFilters,query):mapPool;
 const count=Object.values(filters).filter(Boolean).length;
 function filterControl(key:DirectoryFilterKey){
  const label=t(directoryFilterLabels[key]),open=field===key;
  const display=(value:string)=>!value?t('Any'):['base','from','to'].includes(key)?value:t(value);
  return <View key={key} style={s.filterField}>
   <Pressable accessibilityRole="button" accessibilityLabel={label+' · '+display(filters[key])} accessibilityState={{expanded:open}}
    onPress={()=>setField(open?null:key)} style={[s.filterTrigger,(open||Boolean(filters[key]))&&s.activeFilter]}>
    <View style={s.choiceText}><Text style={s.fieldLabel}>{label}</Text><Text style={s.filterValue}>{display(filters[key])}</Text></View>
    <AppIcon name={open?'chevronUp':'chevronDown'} size={16} color="#456da5"/>
   </Pressable>
   {open&&['',...directoryOptions(pool,key,filters)].map(value=><Pressable key={key+value} accessibilityRole="button" accessibilityLabel={display(value)} accessibilityState={{selected:value===filters[key]}}
    style={s.filterOption} onPress={()=>updateFilter(key,value)}><Text style={s.optionLabel}>{display(value)}</Text>{value===filters[key]&&<AppIcon name="check" size={16} color="#155eef"/>}</Pressable>)}
  </View>;
 }
 function updateFilter(key:DirectoryFilterKey,value:string){nav.update({filters:{...filters,[key]:value,...(key==='from'?{to:''}:{})},clusterKeys:[]});setField(null);}
 const {provider,truck,markers,groups}=useMemo(()=>{
  const provider=mapPool.find(p=>p.handle===chosen);
  const truck=directorySelectedTruck(provider,truckId);
  const markers=directoryMarkers(mapPool,provider,truck);
  return {provider,truck,markers,groups:directoryGroups(markers)};
 },[mapPool,chosen,truckId]);
 const keys=nav.view.clusterKeys;
 const cluster=useMemo(()=>{
  const byKey=new globalThis.Map(markers.map(marker=>[marker.key,marker]));
  return (keys||[]).flatMap(key=>{const marker=byKey.get(key);return marker?[marker]:[];});
 },[keys,markers]);
 const [toolbar,setToolbar]=useState({left:0,top:0,right:0,bottom:0});
 const [projected,setProjected]=useState<{source:DirectoryMarker[][];points:Point[]}|null>(null);
 const viewport=callouts.value;
 const hasMapToolbar=!handle&&(!wide||Boolean(provider));
 const insideFleet=Boolean(provider&&directoryFleet(provider));
 useEffect(()=>{
  const instance=map.current;
  if(!focused||!instance||!ready||!viewport.size)return;
  let active=true;
  void Promise.all(groups.map(group=>instance.project(group[0].point))).then(points=>{
   if(active)setProjected({source:groups,points});
  }).catch(()=>{if(active)setProjected(null);});
  return ()=>{active=false;};
 },[focused,groups,ready,viewport.camera,viewport.size]);
 const {slots,overflow,tray}=useMemo(()=>{
  if(!viewport.size||projected?.source!==groups)return {slots:[],overflow:[],tray:null};
  const [width,height]=viewport.size;
  const obstacles=[{left:0,top:height-17,right:width,bottom:height}];
  if(hasMapToolbar)obstacles.push(toolbar);
  return nativeDirectoryPinLayout(groups,projected.points,viewport.size,obstacles,insideFleet);
 },[viewport.size,projected,groups,hasMapToolbar,toolbar,insideFleet]);
 const routes=truck?.routes||[];
 const points=routes.length
  ?[...routes.flatMap(route=>route.map(stop=>stop.point)),...markers.filter(marker=>marker.company).map(marker=>marker.point)]
  :markers.length?markers.map(marker=>marker.point):provider?.base?[provider.base]:[];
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
 function select(p:DirectoryProvider,v?:DirectoryTruck){nav.select(p.handle,v&&directoryFleet(p)?v.id:'');setFilterOpen(false);}
 function selectMarker(marker:DirectoryMarker){
  if(marker.company&&marker.provider.handle===provider?.handle&&nav.backToFleet(provider.handle))return;
  select(marker.provider,marker.truck);
 }
 function openPin(members:DirectoryMarker[],points:Point[],now:number){
  const action=directoryClusterTap(members,cameraState.current,now,directoryMaxZoom,viewport.size?{points,viewport:viewport.size}:undefined);
  if(action.kind==='select'){selectMarker(action.member);return;}
  if(action.kind==='choose'){nav.openGroup(action.keys);return;}
  if(action.kind==='zoom'&&cam.current){
   nav.beginClusterZoom();
   cameraState.current.target=action.zoom;cameraState.current.settleBy=now+850;
   cam.current.easeTo({center:action.center,zoom:action.zoom,duration:280});
  }
 }
 function chooseTruck(id:string){if(!provider)return;if(id)nav.select(provider.handle,id);else if(!nav.backToFleet(provider.handle))nav.back();}
 const button=(label:string,action:()=>void,key=label,subject?:DirectoryArtSubject,subtitle?:string,accessibilityLabel=label)=><Pressable key={key} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={subtitle} onPress={action} style={({pressed})=>[subject?s.choice:s.row,pressed&&s.pressed]}>{subject&&<DirectoryMarkerArt group={[subject]} compact/>}<View style={s.choiceText}><Text style={subject?s.resultTitle:s.link}>{label}</Text>{!!subtitle&&<Text style={s.detail}>{subtitle}</Text>}</View>{subject&&<AppIcon name="next" size={16} color={palette.muted}/>}</Pressable>;
 function returnToDirectory(){setFilterOpen(false);nav.back(true);}
 function closeCard(){nav.back();}
 function closeChooser(){if(cluster.length){nav.back();return;}setList(false);}
 useFocusEffect(useCallback(()=>{
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(filterOpen){setFilterOpen(false);return true;}
   if(cluster.length)return nav.back();
   if(nav.back())return true;
   if(list){nav.update({list:false});return true;}
   return false;
  });
  return ()=>subscription.remove();
 },[filterOpen,setFilterOpen,cluster.length,list,nav]));
 const resultsOpen=list||wide&&!handle&&!provider&&!cluster.length;
 const paneStyle=[s.panel,wide&&s.widePanel,{width:paneWidth}];
 const filtersButton=<Pressable accessibilityRole="button" accessibilityState={{expanded:filterOpen}} accessibilityLabel={t('Directory filters')+(count?' ('+count+')':'')} onPress={()=>{setFilterOpen(!filterOpen);setField(null);nav.update({list:false,clusterKeys:[]});}} style={[s.toolbarButton,(filterOpen||count>0)&&s.activeFilter]}><AppIcon name="filters" size={16} color={palette.blue}/><Text style={s.link}>{t('Directory filters')}{count?' ('+count+')':''}</Text></Pressable>;
 return <MapCalloutViewport value={callouts.value}><View style={s.workspace}><View style={[s.wrap,wide&&s.wide]} onLayout={e=>setWorkspaceWidth(e.nativeEvent.layout.width)} testID="transporter-directory">
  <View style={s.canvas} onLayout={callouts.onLayout}>
  <Map ref={map} onRegionDidChange={event=>{const state=cameraState.current;state.zoom=event.nativeEvent.zoom;if(event.nativeEvent.userInteraction||state.target!==null&&Math.abs(state.zoom-state.target)<.05)state.target=null;callouts.onRegionDidChange(event);nav.remember({camera:{center:event.nativeEvent.center,zoom:event.nativeEvent.zoom}});}} style={s.map} androidView="texture" mapStyle={mapStyle} attribution onDidFinishLoadingMap={()=>setReady(true)}>
   <Camera ref={cam} maxZoom={directoryMaxZoom} initialViewState={{center:[39.5,9],zoom:5}}/>
   {routes.map((r,i)=><GeoJSONSource key={truck?.id+':'+i} id={'directory-route-'+i} data={{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.map(stop=>stop.point)}}}><Layer id={'directory-line-'+i} type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':capacityRouteStyle('regular').color,'line-width':capacityRouteStyle('regular').width,'line-dasharray':capacityRouteStyle('regular').dash}}/></GeoJSONSource>)}
   {slots.map(({members:group,points,offset})=>{const m=group[0],number=provider&&group.length===1?directoryMarkerNumber(m.truck?.number):'',categoryStyle=directoryClusterStyle(m.company,Boolean(provider)),square=!categoryStyle.round;
    return <MarkerCallout key={m.key} id={'directory-'+m.key} lngLat={m.point} size={[directoryPinSize,directoryPinSize]} faceSize={[50,50]} shape={square?'rect':'round'} cornerRadius={square?12:undefined} color={group.length>1?categoryStyle.ring:categoryStyle.fill} offset={offset} onPress={()=>openPin(group,points,Date.now())}>
     <View accessible accessibilityLabel={group.length===1?directoryMarkerLabel(m):t(directoryClusterStyle(m.company,Boolean(provider)).label)+' ('+group.length+') · '+group.map(directoryMarkerLabel).join(' / ')} style={s.markerBody}><DirectoryMarkerArt group={group} insideFleet={Boolean(provider)}/>{!!number&&<Text allowFontScaling={false} numberOfLines={1} style={s.pinNumber}>{number}</Text>}</View>
    </MarkerCallout>;})}
  </Map>
  {hasMapToolbar&&<View style={s.find} onLayout={e=>{const {x,y,width,height}=e.nativeEvent.layout;setToolbar({left:x,top:y,right:x+width,bottom:y+height});}}>{provider?<Pressable accessibilityRole="button" accessibilityLabel={t('Show all transporters')} style={s.toolbarButton} onPress={returnToDirectory}><AppIcon name="back" size={17} color={palette.blue}/><Text style={s.link}>{t('Find Transporters')}</Text></Pressable>:<><Pressable accessibilityRole="button" accessibilityLabel={t('Find transporters')} accessibilityState={{expanded:list}} onPress={()=>{nav.update({list:!list,clusterKeys:[]});setFilterOpen(false);}} style={s.toolbarButton}><AppIcon name="search" size={16} color={palette.blue}/><Text style={s.link}>{t('Find transporters')}</Text></Pressable>{filtersButton}</>}</View>}
  {state==='ready'&&pool.length>0&&!mapPool.length&&!filterOpen&&!resultsOpen&&<View style={s.notice}><Text>{t('No accounts match this search.')}</Text>{button(t('Clear filters'),()=>{setFilters(emptyDirectoryFilters);setQuery('');})}</View>}
  {(state!=='ready'||!rows.length)&&<View style={s.notice}><Text>{t(state==='error'?'Could not load transporters.':state==='loading'?'Loading map':'No transporters are listed here yet.')}</Text>{state==='error'&&button(t('Retry'),()=>setRetry(v=>v+1))}</View>}
  {tray&&overflow.length>0&&!list&&!cluster.length&&!filterOpen&&<View style={[s.overflow,{left:tray.left,top:tray.top,width:tray.right-tray.left}]}>{[true,false].map(company=>{
   const members=overflow.filter(m=>m.company===company);if(!members.length)return null;
   const full=t(directoryGroupLabel(members,Boolean(provider)))+' ('+members.length+')';
   const short=t(directoryClusterStyle(company,Boolean(provider)).label)+' ('+members.length+')';
   return <Pressable key={String(company)} accessibilityRole="button" accessibilityLabel={full} style={s.overflowButton} onPress={()=>nav.openGroup(members.map(m=>m.key))}><Text numberOfLines={2} style={s.overflowText}>{short}</Text></Pressable>;
  })}</View>}
  </View>
  {filterOpen&&<View testID="directory-filters" style={paneStyle}>
   <View style={s.head}><Text accessibilityRole="header" style={s.title}>{t('Directory filters')}</Text>{button(t('Close'),()=>setFilterOpen(false))}</View>
   <ScrollView style={s.paneBody} contentContainerStyle={s.paneContent} keyboardShouldPersistTaps="handled">
    {directoryFilterGroups.map(group=><View key={group.label} style={s.filterGroup}><Text accessibilityRole="header" style={s.title}>{t(group.label)}</Text>
     {group.label==='Service coverage'&&<Text style={s.detail}>{t('Either direction along the same preferred corridor.')}</Text>}
     {group.keys.map(filterControl)}</View>)}
    {filterControl('equipment')}
   </ScrollView>
   <View style={s.paneFooter}>{button(t('Clear filters'),()=>{setFilters(emptyDirectoryFilters);setQuery('');setField(null);})}<Pressable accessibilityRole="button" onPress={()=>setFilterOpen(false)} style={s.applyFilters}><Text style={s.applyLabel}>{t('Show results')} ({mapPool.length})</Text></Pressable></View>
  </View>}
  {!filterOpen&&(resultsOpen||cluster.length>0)&&<View style={paneStyle}>
   <View style={s.head}><Text accessibilityRole="header" style={s.title}>{resultsOpen?t('Find transporters'):t(directoryGroupLabel(cluster,Boolean(provider)))+(provider?' · '+provider.name:'')}</Text>{wide&&resultsOpen?filtersButton:button(t('Close'),closeChooser)}</View>
   {resultsOpen&&<View style={s.search}><AppIcon name="search" size={17} color={palette.muted}/><TextInput accessibilityLabel={t('Search transporters')} placeholder={t('Name, @handle, city or vehicle type')} placeholderTextColor={palette.muted} value={query} onChangeText={setQuery} style={s.input}/></View>}
   <ScrollView ref={listScroll} style={s.paneBody} contentContainerStyle={s.paneContent} scrollEventThrottle={100} onScroll={e=>{nav.remember({scroll:e.nativeEvent.contentOffset.y});}} keyboardShouldPersistTaps="handled">{resultsOpen?<>{visible.map(p=>button(p.name,()=>select(p),p.handle,directoryEntryArt(p),directoryResultDetail(p,t(directoryProviderKind(p)))))}{!visible.length&&<Text style={s.detail}>{t(state==='loading'?'Loading map':state==='error'?'Could not load transporters.':'No accounts match this search.')}</Text>}</>:cluster.map(m=>button(provider&&m.truck?m.truck.name:m.provider.name,()=>selectMarker(m),m.key,m,provider&&m.truck?m.truck.number:directoryResultDetail(m.provider,t(directoryProviderKind(m.provider)),m.truck),directoryMarkerLabel(m)))}</ScrollView>
  </View>}
  {!filterOpen&&!list&&!cluster.length&&provider&&<DirectoryCard provider={provider} truck={truck} handle={handle} business={business} signedIn={signedIn} paneWidth={paneWidth} close={closeCard} choose={chooseTruck} onProfile={nav.checkpoint} initialScroll={nav.restored.scroll} onScroll={nav.remember}/>}
 </View>{!handle&&mapPool.some(p=>p.example)&&<Text style={s.exampleNotice}>{t('This directory includes example profiles.')}</Text>}</View></MapCalloutViewport>;
}
const s=StyleSheet.create({
 filterField:{marginVertical:4},filterTrigger:{minHeight:46,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7,paddingHorizontal:10,paddingVertical:5,borderRadius:7,borderWidth:1,borderColor:'#d7dfeb',backgroundColor:'white'},activeFilter:{borderColor:'#456da5',backgroundColor:'#f4f7fc'},
 fieldLabel:{fontSize:12,lineHeight:16,color:'#526276'},filterValue:{fontSize:14,lineHeight:19,color:'#233658',fontWeight:'600'},filterOption:{minHeight:42,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomColor:'#e8edf5',borderBottomWidth:1},optionLabel:{color:'#233658',flexShrink:1},applyFilters:{minHeight:42,justifyContent:'center',alignItems:'center',borderRadius:7,backgroundColor:'#155eef',paddingHorizontal:12},applyLabel:{fontSize:14,fontWeight:'700',color:'white'},
 filterGroup:{paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#d7dfeb'},
 exampleNotice:{fontSize:12,lineHeight:16,color:'#526375',backgroundColor:'#f3f6fa',borderTopColor:'#d7dfeb',borderTopWidth:1,paddingHorizontal:10,paddingVertical:3},
 workspace:{flex:1,minHeight:0},overflow:{position:'absolute',height:44,flexDirection:'row',alignItems:'stretch',backgroundColor:'white',borderWidth:1,borderColor:'#d7dfeb',borderRadius:8},overflowButton:{flex:1,minWidth:0,paddingHorizontal:4,alignItems:'center',justifyContent:'center'},overflowText:{fontSize:13,lineHeight:16,color:'#233658',fontWeight:'600',textAlign:'center'},
 markerBody:{width:60,height:60,alignItems:'center'},
 choiceText:{flex:1,minWidth:0,gap:3},detail:{fontSize:12,lineHeight:17,color:palette.muted},
 choice:{minHeight:60,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:10,paddingVertical:8,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10},
 toolbarButton:{flexDirection:'row',alignItems:'center',gap:6,minHeight:44,paddingHorizontal:9,borderRadius:8},
 resultTitle:{fontSize:14,lineHeight:19,color:palette.ink,fontWeight:'700'},
 pressed:{backgroundColor:palette.blueSoft},
 pinNumber:{position:'absolute',top:0,maxWidth:60,height:14,lineHeight:12,paddingHorizontal:4,borderWidth:1,borderRadius:4,borderColor:'#d7dfeb',backgroundColor:'white',color:'#233658',fontWeight:'700',fontSize:9,includeFontPadding:false,fontVariant:['tabular-nums']},
 wrap:{flex:1,minHeight:220,backgroundColor:palette.canvas,overflow:'hidden'},wide:{flexDirection:'row'},canvas:{flex:1,minWidth:0,minHeight:105,position:'relative'},map:{flex:1},find:{flexDirection:'row',position:'absolute',top:10,left:10,gap:1,backgroundColor:palette.surface,borderRadius:10,overflow:'hidden',elevation:2},notice:{position:'absolute',top:64,left:10,padding:8,backgroundColor:palette.surface},panel:{maxHeight:'67%',minHeight:0,backgroundColor:palette.surface,borderTopWidth:1,borderColor:palette.borderSoft,flexShrink:1},widePanel:{maxHeight:'100%',borderLeftWidth:1,borderTopWidth:0},head:{minHeight:54,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,borderBottomWidth:1,borderBottomColor:palette.borderSoft},title:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink,flexShrink:1},row:{paddingHorizontal:8,minHeight:44,justifyContent:'center',borderRadius:8},link:{fontSize:12,lineHeight:16,color:palette.bluePressed,fontWeight:'700',flexShrink:1},search:{flexDirection:'row',alignItems:'center',gap:8,marginHorizontal:12,marginTop:10,paddingHorizontal:10,borderWidth:1,borderColor:palette.borderSoft,borderRadius:9},input:{flex:1,minWidth:0,minHeight:42,color:palette.ink,paddingVertical:5,paddingHorizontal:0},paneBody:{minHeight:0,flexShrink:1},paneContent:{padding:12,gap:8},paneFooter:{minHeight:56,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:1,borderTopColor:palette.borderSoft}});
