import {useCallback,useMemo,useState} from 'react';
import {AppState,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {parseDriverTrackingSummary,type DriverTrackingItem,type DriverTrackingSummary} from '../../../../src/lib/driver-tracking-summary';
import {TRACKING_REFRESH_INTERVAL_MS} from '../../../../src/lib/tracking-refresh-policy.js';
import {isDemoTrackingShipment} from '../../../../src/lib/demo-tracking-identity.js';
import {statusLabel} from '../api/tracking';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {MapFilterSheet} from './map-filter-sheet';
import {RouteStops} from './route-stops';
import {TrackingDemoLabel} from './tracking-demo-label';
import {LoadingSkeleton,palette} from './ui';

type Scope={actorId:string;vehicleId:string};

// Discard the page when the app or Home loses focus. A return after reassignment,
// permission changes or shipment completion must start with a fresh, scoped read.
export function DriverActiveTracking(scope:Scope){
 const [visible,setVisible]=useState(false);
 useFocusEffect(useCallback(()=>{
  setVisible(AppState.currentState==='active');
  const subscription=AppState.addEventListener('change',state=>setVisible(state==='active'));
  return ()=>{subscription.remove();setVisible(false);};
 },[]));
 return visible?<ActiveLoads key={scope.actorId+':'+scope.vehicleId} {...scope}/>:null;
}

function ActiveLoads({actorId,vehicleId}:Scope){
 const [page,setPage]=useState(1);
 const query=useAccountQuery<unknown>('/api/mobile/shipments/active?page='+page);
 const summary=useMemo(()=>{
  if(query.loading||query.error)return null;
  try{return parseDriverTrackingSummary(query.data,{actorId,vehicleId});}
  catch{return null;}
 },[query.loading,query.error,query.data,actorId,vehicleId]);
 useForegroundRefresh(query.refresh,!!summary?.vehicleId,TRACKING_REFRESH_INTERVAL_MS);
 // The server decides eligibility and shipment activity, including overdue
 // deliveries. Remove the chooser entirely as soon as the last load ends.
 if(summary?.activeCount===0)return null;
 return <ActiveControls summary={summary} loading={query.loading} refreshing={query.refreshing}
  setPage={setPage} refresh={query.refresh}/>;
}

function ActiveControls({summary,loading,refreshing,setPage,refresh}:{
 summary:DriverTrackingSummary|null;loading:boolean;refreshing:boolean;setPage:(page:number)=>void;refresh:()=>Promise<void>;
}){
 const {t}=useLanguage();
 const [open,setOpen]=useState(false);
 function close(){setOpen(false);setPage(1);}
 function visit(item:DriverTrackingItem){
  setOpen(false);
  router.push({pathname:'/shipment-detail',params:{id:item.id,from:'driver-home'}});
 }
 const single=summary?.activeCount===1?summary.items[0]:null;
 const status=single?t(statusLabel(single.status)):'';
 const retry=t('Refresh shipments');
 const sheet=open&&<MapFilterSheet icon="route" title="Active shipments" closeLabel="Close" testID="driver-active-loads" onClose={close}>
  <ScrollView key={summary?.page} style={{flexShrink:1}} contentContainerStyle={s.body}>
   {loading?<LoadingSkeleton layout="list" accessibilityLabel="Loading shipments"/>:!summary?
    <Pressable accessibilityRole="button" disabled={refreshing} onPress={()=>void refresh()} style={s.retry}>
     <AppIcon name="refresh" size={18} color={palette.blue}/><Text style={s.code}>{retry}</Text>
    </Pressable>:summary.items.map(item=>{
     const label=t(statusLabel(item.status));
     return <Pressable key={item.id} accessibilityRole="link" onPress={()=>visit(item)} style={({pressed})=>[s.row,pressed&&s.pressed]}
      accessibilityLabel={[t('Open shipment'),item.code,label,item.origin,item.destination].join(' · ')}>
      <View style={s.item}>
       <View style={s.title}><Text style={s.code}>{item.code}</Text><Text style={s.status}>{label}</Text></View>
       <RouteStops compact kind="current" stops={[item.origin,item.destination]}/>
       {isDemoTrackingShipment(item.id)&&<TrackingDemoLabel/>}
      </View>
      <AppIcon name="next" color={palette.muted} size={17}/>
     </Pressable>;
    })}
  </ScrollView>
  {summary&&summary.pageCount>1&&<View style={s.pages}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Previous page')} disabled={summary.page<=1}
    onPress={()=>setPage(summary.page-1)} style={s.page}><AppIcon name="back" color={summary.page<=1?palette.border:palette.blue}/></Pressable>
   <Text style={s.status}>{t('Page {page} of {pages}',{page:summary.page,pages:summary.pageCount})}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Next page')} disabled={summary.page>=summary.pageCount}
    onPress={()=>setPage(summary.page+1)} style={s.page}><AppIcon name="next" color={summary.page>=summary.pageCount?palette.border:palette.blue}/></Pressable>
  </View>}
 </MapFilterSheet>;
 if(loading)return sheet||null;
 const label=single?[t('Open shipment'),single.code,status].join(' · '):summary?t('Active shipments')+' · '+summary.activeCount:retry;
 return <>{sheet}<Pressable testID="driver-active-tracking" disabled={!summary&&refreshing} accessibilityRole={single?'link':'button'} accessibilityLabel={label}
  onPress={()=>{if(single)visit(single);else if(summary)setOpen(true);else void refresh();}} style={({pressed})=>[s.chip,pressed&&s.pressed]}>
  <AppIcon name={summary?'tracking':'refresh'} size={19} color={palette.blue}/>
  {single?<View style={s.single}>
   <Text style={s.code} numberOfLines={1}>{single.code}</Text>
   <Text style={s.status} numberOfLines={1}>{status}</Text>
  </View>:<Text style={s.code} numberOfLines={2}>{label}</Text>}
  {!!summary&&<AppIcon name="next" size={16} color={palette.blue}/>}
 </Pressable></>;
}

const s=StyleSheet.create({
 chip:{alignSelf:'flex-start',maxWidth:'85%',minHeight:46,flexDirection:'row',alignItems:'center',gap:7,
  paddingVertical:5,paddingHorizontal:10,borderRadius:12,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface,elevation:3},
 single:{flexShrink:1,maxWidth:214},
 code:{fontSize:14,lineHeight:18,fontWeight:'700',color:palette.ink,flexShrink:1},
 status:{fontSize:13,lineHeight:17,fontWeight:'600',color:palette.muted,flexShrink:1},
 pressed:{backgroundColor:palette.blueSoft},
 body:{paddingHorizontal:14,paddingBottom:6},
 row:{minHeight:54,paddingVertical:12,borderBottomWidth:1,borderBottomColor:palette.borderSoft,flexDirection:'row',alignItems:'center',gap:6},
 item:{minWidth:0,flex:1,gap:3},
 title:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',flexWrap:'wrap',gap:4},
 pages:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:12},
 page:{alignItems:'center',justifyContent:'center',minWidth:46,minHeight:46},
 retry:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:14},
});
