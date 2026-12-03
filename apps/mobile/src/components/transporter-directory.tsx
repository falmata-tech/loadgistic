import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {Map,Camera,Marker,GeoJSONSource,Layer,type CameraRef} from './map-platform';
import {mapStyle} from './map-style';
import {AppIcon} from './app-icon';
import {DirectoryCard} from './transporter-directory-card';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {useBlockedProviders} from '../hooks/content-blocks';
import {directoryGroups,directoryMarkers,directoryOptions,filterDirectory,directoryFilterLabels,emptyDirectoryFilters,type DirectoryFilterKey,readDirectory,type DirectoryMarker,type DirectoryProvider,type DirectoryTruck} from '../../../../src/lib/transporter-directory';

export function TransporterDirectory({handle='',business=false,signedIn=false,initialQuery=''}:{handle?:string;business?:boolean;signedIn?:boolean;initialQuery?:string}){
 const {t}=useLanguage(),{blocked}=useBlockedProviders(),cam=useRef<CameraRef>(null);
 const [rows,setRows]=useState<DirectoryProvider[]>([]),[state,setState]=useState('loading'),[retry,setRetry]=useState(0);
 const [chosen,setChosen]=useState(handle),[truckId,setTruck]=useState(''),[list,setList]=useState(Boolean(initialQuery)),[query,setQuery]=useState(initialQuery),[cluster,setCluster]=useState<DirectoryMarker[]>([]);
 const [ready,setReady]=useState(false),[wide,setWide]=useState(false);
 useFocusEffect(useCallback(()=>{
  const ctrl=new AbortController();
  if(retry)setState('loading');
  void readDirectory(handle,async path=>{const result=await fetch(apiOrigin+path,{signal:ctrl.signal,credentials:'omit',cache:'no-store'});if(!result.ok)throw Error();return result.json();})
   .then(items=>{if(!ctrl.signal.aborted){setRows(items);setState('ready');}})
   .catch(()=>{if(!ctrl.signal.aborted){setRows([]);setCluster([]);setState('error');}});
  return()=>ctrl.abort();
 },[handle,retry]));
 const [filters,setFilters]=useState(emptyDirectoryFilters),[filterOpen,setFilterOpen]=useState(false),[field,setField]=useState<DirectoryFilterKey|null>(null);
 const pool=useMemo(()=>(rows as DirectoryProvider[]).filter(p=>!blocked.includes(p.handle)),[rows,blocked]);
 const mapPool=useMemo(()=>filterDirectory(pool,filters,''),[pool,filters]);
 const visible=query?filterDirectory(mapPool,emptyDirectoryFilters,query):mapPool;
 const count=Object.values(filters).filter(Boolean).length;
 function updateFilter(key:DirectoryFilterKey,value:string){setFilters({...filters,[key]:value,...(key==='from'?{to:''}:{})});setField(null);setChosen(handle);setTruck('');setCluster([]);}
 const {provider,truck,markers,groups}=useMemo(()=>{
  const provider=mapPool.find(p=>p.handle===chosen);
  const truck=provider?.trucks.find(v=>v.id===truckId)||(provider&&(provider.totalTrucks??provider.trucks.length)===1?provider.trucks[0]:undefined);
  const markers=directoryMarkers(mapPool,provider,truck);
  return {provider,truck,markers,groups:directoryGroups(markers)};
 },[mapPool,chosen,truckId]);
 const routes=truck?.routes||[],points=routes.length?routes.flatMap(route=>route.map(stop=>stop.point)):markers.length?markers.map(m=>m.point):provider?.base?[provider.base]:[];
 const frame=JSON.stringify(points.length?[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]:null);
 const fit=useCallback(()=>{
  const bounds=JSON.parse(frame) as [number,number,number,number]|null;
  if(!bounds||!cam.current)return;
  if(bounds[0]===bounds[2]&&bounds[1]===bounds[3])cam.current.easeTo({center:[bounds[0],bounds[1]],zoom:8,duration:0});
  else cam.current.fitBounds(bounds,{padding:{top:48,right:36,bottom:64,left:36},duration:0});
 },[frame]);
 useEffect(()=>{if(ready)fit();},[ready,fit]);
 function select(p:DirectoryProvider,v?:DirectoryTruck){setChosen(p.handle);setTruck(v?.id||'');setList(false);setCluster([]);setFilterOpen(false);}
 const button=(label:string,action:()=>void,key=label)=><Pressable key={key} accessibilityRole="button" onPress={action} style={s.row}><Text style={s.link}>{label}</Text></Pressable>;
 const close=()=>{setChosen(handle);setTruck('');setQuery('');setList(false);setCluster([]);setFilterOpen(false);};
 return <View style={[s.wrap,wide&&s.wide]} onLayout={e=>setWide(e.nativeEvent.layout.width>670)} testID="transporter-directory">
  <View style={s.canvas}>
  <Map style={s.map} androidView="texture" mapStyle={mapStyle} attribution onDidFinishLoadingMap={()=>setReady(true)}>
   <Camera ref={cam} initialViewState={{center:[39.5,9],zoom:5}}/>
   {routes.map((r,i)=><GeoJSONSource key={truck?.id+':'+i} id={'directory-route-'+i} data={{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.map(stop=>stop.point)}}}><Layer id={'directory-line-'+i} type="line" paint={{'line-color':'#155eef','line-width':4,'line-dasharray':[2,2]}}/></GeoJSONSource>)}
   {groups.map(g=>{const m=g[0];return <Marker key={m.key} id={'directory-'+m.key} lngLat={m.point} onPress={()=>{if(g.length===1)select(m.provider,m.truck);else{setList(false);setCluster(g);}}}><View accessible accessibilityLabel={m.name} style={s.pin}><AppIcon name={m.company?'profile':'truck'} size={22} color="#155eef"/>{g.length>1&&<Text style={s.badge}>{g.length}</Text>}</View></Marker>;})}
  </Map>
  {!handle&&<View style={s.find}>{button(t('Find transporters'),()=>{setList(!list);setCluster([]);setFilterOpen(false);})}{button(t('Filter')+(count?' ('+count+')':''),()=>{setFilterOpen(!filterOpen);setField(null);setList(false);setCluster([]);})}</View>}
  {state==='ready'&&pool.length>0&&!mapPool.length&&!filterOpen&&!list&&<View style={s.notice}><Text>{t('No accounts match this search.')}</Text>{button(t('Clear filters'),()=>{setFilters(emptyDirectoryFilters);setQuery('');})}</View>}
  {(state!=='ready'||!rows.length)&&<View style={s.notice}><Text>{t(state==='error'?'Could not load transporters.':state==='loading'?'Loading map':'No transporters are listed here yet.')}</Text>{state==='error'&&button(t('Retry'),()=>setRetry(v=>v+1))}</View>}
  </View>
  {filterOpen&&<View style={[s.panel,wide&&s.widePanel]}><View style={s.head}><Text style={s.title}>{t('Directory filters')}</Text>{button(t('Close'),()=>setFilterOpen(false))}</View><ScrollView keyboardShouldPersistTaps="handled">{(Object.keys(directoryFilterLabels) as DirectoryFilterKey[]).map(key=><View key={key}>{button(t(directoryFilterLabels[key])+' · '+(filters[key]?t(filters[key]):t('Any')),()=>setField(field===key?null:key))}{field===key&&['',...directoryOptions(pool,key,filters)].map(value=>button(value?t(value):t('Any'),()=>updateFilter(key,value),key+value))}</View>)}{button(t('Clear filters'),()=>{setFilters(emptyDirectoryFilters);setQuery('');})}{button(t('Show results')+' ('+mapPool.length+')',()=>setFilterOpen(false))}</ScrollView></View>}
  {!filterOpen&&(list||cluster.length>0)&&<View style={[s.panel,wide&&s.widePanel]}><View style={s.head}><Text style={s.title}>{t(list?'Find transporters':'Choose a marker')}</Text>{button(t('Close'),close)}</View>
   <ScrollView keyboardShouldPersistTaps="handled">{list?<><TextInput accessibilityLabel={t('Search transporters')} placeholder={t('Name, @handle, city or vehicle type')} value={query} onChangeText={setQuery} style={s.input}/>{visible.map(p=>button(p.name,()=>select(p),p.handle))}{!visible.length&&<Text>{t('No accounts match this search.')}</Text>}</>:cluster.map(m=>button(m.name+' · '+(m.truck?.number||m.provider.handle),()=>select(m.provider,m.truck),m.key))}</ScrollView>
  </View>}
  {!filterOpen&&!list&&!cluster.length&&provider&&<DirectoryCard provider={provider} truck={truck} handle={handle} business={business} signedIn={signedIn} wide={wide} close={close} choose={setTruck}/>}
 </View>;
}
const s=StyleSheet.create({wrap:{flex:1,minHeight:220,backgroundColor:'#eaf0f5',overflow:'hidden'},wide:{flexDirection:'row'},canvas:{flex:1,minHeight:110,position:'relative'},map:{flex:1},find:{flexDirection:'row',position:'absolute',top:10,left:10,backgroundColor:'white',borderRadius:8,borderWidth:1,borderColor:'#b9c8d7'},notice:{position:'absolute',top:64,left:10,padding:8,backgroundColor:'white'},panel:{maxHeight:'59%',minHeight:0,backgroundColor:'white',borderTopWidth:1,borderColor:'#a7bbce',padding:10,flexShrink:1},widePanel:{width:350,maxHeight:'100%',borderLeftWidth:1,borderTopWidth:0},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},title:{fontWeight:'700',color:'#10253b',flexShrink:1},row:{paddingHorizontal:10,minHeight:42,justifyContent:'center'},link:{color:'#15549a',fontWeight:'700'},pin:{backgroundColor:'white',height:38,width:38,borderColor:'#155eef',borderWidth:2,borderRadius:10,alignItems:'center',justifyContent:'center'},badge:{position:'absolute',right:-5,top:-5,color:'white',backgroundColor:'#173e67',borderRadius:8,fontSize:10,paddingHorizontal:3},input:{minHeight:42,borderWidth:1,borderColor:'#a5b8ca',padding:8,borderRadius:5}});
