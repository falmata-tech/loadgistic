import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {BackHandler,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {Map,Camera,GeoJSONSource,Layer,type CameraRef,type MapRef} from './map-platform';
import {mapStyle} from './map-style';
import {AppIcon} from './app-icon';
import {MarkerCallout,MapCalloutLeaders,MapCalloutViewport,useCalloutViewport} from './marker-callout';
import {directoryEntryArt,directoryMarkerNumber,type DirectoryArtSubject} from '../../../../src/lib/directory-marker-art';
import {DirectoryMarkerArt} from './directory-marker-art';
import {useDirectoryNavigation} from '../../../../src/lib/use-directory-navigation';
import {DirectoryCard} from './transporter-directory-card';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {useBlockedProviders} from '../hooks/content-blocks';
import {directoryFleet,directoryGroups,directoryMarkerLabel,directoryMarkers,directoryOptions,directorySelectedTruck,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,type DirectoryFilterKey,type DirectoryFilters,readDirectory,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';

export function TransporterDirectory({handle='',business=false,signedIn=false,initialQuery=''}:{handle?:string;business?:boolean;signedIn?:boolean;initialQuery?:string}){
 const {t}=useLanguage(),{blocked}=useBlockedProviders(),cam=useRef<CameraRef>(null);
 const map=useRef<MapRef>(null),callouts=useCalloutViewport(map);
 const [rows,setRows]=useState<DirectoryProvider[]>([]),[state,setState]=useState('loading'),[retry,setRetry]=useState(0);
 const nav=useDirectoryNavigation(handle,initialQuery,signedIn?'signed-in':'visitor');
 const {chosen,truckId,list,query,filters}=nav.view, resume=nav.resume;
 const setList=(list:boolean)=>nav.update({list}),setQuery=(query:string)=>nav.update({query}),setFilters=(filters:DirectoryFilters)=>nav.update({filters});
 const [cluster,setCluster]=useState<DirectoryMarker[]>([]),listScroll=useRef<ScrollView>(null);
 useEffect(()=>{listScroll.current?.scrollTo({y:nav.restored.scroll,animated:false});},[nav.restored,rows,list]);
 const [ready,setReady]=useState(false),[wide,setWide]=useState(false);
 useFocusEffect(useCallback(()=>{
  resume();
  const ctrl=new AbortController();
  if(retry)setState('loading');
  void readDirectory(handle,async path=>{const result=await fetch(apiOrigin+path,{signal:ctrl.signal,credentials:'omit',cache:'no-store'});if(!result.ok)throw Error();return result.json();})
   .then(items=>{if(!ctrl.signal.aborted){setRows(items);setState('ready');}})
   .catch(()=>{if(!ctrl.signal.aborted){setRows([]);setCluster([]);setState('error');}});
  return()=>ctrl.abort();
 },[handle,retry,resume]));
 const [filterOpen,setFilterOpen]=useState(false),[field,setField]=useState<DirectoryFilterKey|null>(null);
 const pool=useMemo(()=>(rows as DirectoryProvider[]).filter(p=>!blocked.includes(p.handle)),[rows,blocked]);
 const mapPool=useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?filterDirectory(mapPool,emptyDirectoryFilters,query):mapPool;
 const count=Object.values(filters).filter(Boolean).length;
 function updateFilter(key:DirectoryFilterKey,value:string){setFilters({...filters,[key]:value,...(key==='from'?{to:''}:{})});setField(null);setCluster([]);}
 const {provider,truck,markers,groups}=useMemo(()=>{
  const provider=mapPool.find(p=>p.handle===chosen);
  const truck=directorySelectedTruck(provider,truckId);
  const markers=directoryMarkers(mapPool,provider,truck);
  return {provider,truck,markers,groups:directoryGroups(markers)};
 },[mapPool,chosen,truckId]);
 const routes=truck?.routes||[],points=routes.length?routes.flatMap(route=>route.map(stop=>stop.point)):markers.length?markers.map(m=>m.point):provider?.base?[provider.base]:[];
 const frame=JSON.stringify(points.length?[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]:null);
 const restoredCamera=nav.restored.camera;
 const fit=useCallback(()=>{
  if(restoredCamera){cam.current?.jumpTo(restoredCamera);return;}
  const bounds=JSON.parse(frame) as [number,number,number,number]|null;
  if(!bounds||!cam.current)return;
  if(bounds[0]===bounds[2]&&bounds[1]===bounds[3])cam.current.easeTo({center:[bounds[0],bounds[1]],zoom:8,duration:0});
  else cam.current.fitBounds(bounds,{padding:{top:48,right:36,bottom:64,left:36},duration:0});
 },[frame,restoredCamera]);
 useEffect(()=>{if(ready)fit();},[ready,fit]);
 function select(p:DirectoryProvider,v?:DirectoryTruck){nav.select(p.handle,v&&directoryFleet(p)?v.id:'');setCluster([]);setFilterOpen(false);}
 function chooseTruck(id:string){if(!provider)return;if(id)nav.select(provider.handle,id);else nav.back();}
 const button=(label:string,action:()=>void,key=label,subject?:DirectoryArtSubject,subtitle?:string,accessibilityLabel=label)=><Pressable key={key} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={action} style={subject?s.choice:s.row}>{subject&&<DirectoryMarkerArt group={[subject]} compact/>}<View style={s.choiceText}><Text style={s.link}>{label}</Text>{!!subtitle&&<Text style={s.detail}>{subtitle}</Text>}</View></Pressable>;
 function returnToDirectory(){setCluster([]);setFilterOpen(false);nav.back(true);}
 function closeCard(){setCluster([]);nav.back();}
 function closeChooser(){setList(false);setCluster([]);}
 useFocusEffect(useCallback(()=>{
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(filterOpen){setFilterOpen(false);return true;}
   if(cluster.length){setCluster([]);return true;}
   if(nav.back())return true;
   if(list){nav.update({list:false});return true;}
   return false;
  });
  return ()=>subscription.remove();
 },[filterOpen,cluster.length,list,nav]));
 return <MapCalloutViewport value={callouts.value}><View style={[s.wrap,wide&&s.wide]} onLayout={e=>setWide(e.nativeEvent.layout.width>670)} testID="transporter-directory">
  <View style={s.canvas} onLayout={callouts.onLayout}>
  <Map ref={map} onRegionDidChange={event=>{callouts.onRegionDidChange(event);nav.remember({camera:{center:event.nativeEvent.center,zoom:event.nativeEvent.zoom}});}} style={s.map} androidView="texture" mapStyle={mapStyle} attribution onDidFinishLoadingMap={()=>setReady(true)}>
   <Camera ref={cam} initialViewState={{center:[39.5,9],zoom:5}}/>
   {routes.map((r,i)=><GeoJSONSource key={truck?.id+':'+i} id={'directory-route-'+i} data={{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.map(stop=>stop.point)}}}><Layer id={'directory-line-'+i} type="line" paint={{'line-color':'#155eef','line-width':4,'line-dasharray':[2,2]}}/></GeoJSONSource>)}
   <MapCalloutLeaders/>
   {groups.map(group=>{const m=group[0],number=provider&&group.length===1?directoryMarkerNumber(m.truck?.number):'';
    return <MarkerCallout key={m.key} id={'directory-'+m.key} lngLat={m.point} size={[60,60]} onPress={()=>{if(group.length===1)select(m.provider,m.truck);else{setList(false);setCluster(group);}}}>
     <View accessible accessibilityLabel={group.map(directoryMarkerLabel).join(' / ')} style={s.markerBody}><DirectoryMarkerArt group={group}/>{!!number&&<Text allowFontScaling={false} numberOfLines={1} style={s.pinNumber}>{number}</Text>}</View>
    </MarkerCallout>;})}
  </Map>
  {!handle&&<View style={s.find}>{provider?<Pressable accessibilityRole="button" accessibilityLabel={t('Show all transporters')} style={s.returnButton} onPress={returnToDirectory}><AppIcon name="back" size={17} color="#15549a"/><Text style={s.link}>{t('All Transporters')}</Text></Pressable>:<>{button(t('Find transporters'),()=>{setList(!list);setCluster([]);setFilterOpen(false);})}{button(t('Filter')+(count?' ('+count+')':''),()=>{setFilterOpen(!filterOpen);setField(null);setList(false);setCluster([]);})}</>}</View>}
  {state==='ready'&&pool.length>0&&!mapPool.length&&!filterOpen&&!list&&<View style={s.notice}><Text>{t('No accounts match this search.')}</Text>{button(t('Clear filters'),()=>{setFilters(emptyDirectoryFilters);setQuery('');})}</View>}
  {(state!=='ready'||!rows.length)&&<View style={s.notice}><Text>{t(state==='error'?'Could not load transporters.':state==='loading'?'Loading map':'No transporters are listed here yet.')}</Text>{state==='error'&&button(t('Retry'),()=>setRetry(v=>v+1))}</View>}
  </View>
  {filterOpen&&<View style={[s.panel,wide&&s.widePanel]}><View style={s.head}><Text style={s.title}>{t('Directory filters')}</Text>{button(t('Close'),()=>setFilterOpen(false))}</View><ScrollView keyboardShouldPersistTaps="handled">{(Object.keys(directoryFilterLabels) as DirectoryFilterKey[]).map(key=><View key={key}>{button(t(directoryFilterLabels[key])+' · '+(filters[key]?t(filters[key]):t('Any')),()=>setField(field===key?null:key))}{field===key&&['',...directoryOptions(pool,key,filters)].map(value=>button(value?t(value):t('Any'),()=>updateFilter(key,value),key+value))}</View>)}{button(t('Clear filters'),()=>{setFilters(emptyDirectoryFilters);setQuery('');})}{button(t('Show results')+' ('+mapPool.length+')',()=>setFilterOpen(false))}</ScrollView></View>}
  {!filterOpen&&(list||cluster.length>0)&&<View style={[s.panel,wide&&s.widePanel]}><View style={s.head}><Text style={s.title}>{list?t('Find transporters'):provider?t('Fleet vehicles')+' · '+provider.name:t('All Transporters')}</Text>{button(t('Close'),closeChooser)}</View>
   <ScrollView ref={listScroll} scrollEventThrottle={100} onScroll={e=>{if(list)nav.remember({scroll:e.nativeEvent.contentOffset.y});}} keyboardShouldPersistTaps="handled">{list?<><TextInput accessibilityLabel={t('Search transporters')} placeholder={t('Name, @handle, city or vehicle type')} value={query} onChangeText={setQuery} style={s.input}/>{visible.map(p=>button(p.name,()=>select(p),p.handle,directoryEntryArt(p),t(directoryFleet(p)?'Fleet operator':'Independent driver')))}{!visible.length&&<Text>{t('No accounts match this search.')}</Text>}</>:cluster.map(m=>button(provider&&m.truck?m.truck.name:m.provider.name,()=>select(m.provider,m.truck),m.key,m,provider&&m.truck?m.truck.number:[t(directoryFleet(m.provider)?'Fleet operator':'Independent driver'),m.truck?.number||'@'+m.provider.handle].join(' · '),directoryMarkerLabel(m)))}</ScrollView>
  </View>}
  {!filterOpen&&!list&&!cluster.length&&provider&&<DirectoryCard provider={provider} truck={truck} handle={handle} business={business} signedIn={signedIn} wide={wide} close={closeCard} choose={chooseTruck} onProfile={nav.checkpoint} initialScroll={nav.restored.scroll} onScroll={nav.remember}/>}
 </View></MapCalloutViewport>;
}
const s=StyleSheet.create({
 markerBody:{width:60,height:60,alignItems:'center'},
 choiceText:{flexShrink:1},detail:{fontSize:12,color:'#48647a'},
 choice:{minHeight:46,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:8,paddingVertical:4},
 returnButton:{flexDirection:'row',alignItems:'center',gap:3,minHeight:44,paddingHorizontal:10},
 pinNumber:{position:'absolute',top:0,maxWidth:60,height:14,lineHeight:12,paddingHorizontal:4,borderWidth:1,borderRadius:4,borderColor:'#a8bbcf',backgroundColor:'white',color:'#1d3e63',fontWeight:'700',fontSize:9,includeFontPadding:false,fontVariant:['tabular-nums']},
 wrap:{flex:1,minHeight:220,backgroundColor:'#eaf0f5',overflow:'hidden'},wide:{flexDirection:'row'},canvas:{flex:1,minHeight:110,position:'relative'},map:{flex:1},find:{flexDirection:'row',position:'absolute',top:10,left:10,backgroundColor:'white',borderRadius:8,borderWidth:1,borderColor:'#b9c8d7'},notice:{position:'absolute',top:64,left:10,padding:8,backgroundColor:'white'},panel:{maxHeight:'59%',minHeight:0,backgroundColor:'white',borderTopWidth:1,borderColor:'#a7bbce',padding:10,flexShrink:1},widePanel:{width:350,maxHeight:'100%',borderLeftWidth:1,borderTopWidth:0},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},title:{fontWeight:'700',color:'#10253b',flexShrink:1},row:{paddingHorizontal:10,minHeight:42,justifyContent:'center'},link:{color:'#15549a',fontWeight:'700',flexShrink:1},input:{minHeight:42,borderWidth:1,borderColor:'#a5b8ca',padding:8,borderRadius:5}});
