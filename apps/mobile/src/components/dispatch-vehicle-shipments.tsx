import {useEffect,useState,type ReactNode} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {router,useIsFocused} from 'expo-router';
import {z} from 'zod';
import {assignmentGroupCheck,assignmentWorkCheck,dispatchCheck,dispatchWorkPageSize,
 lastDispatchWorkPage,operationForSelection,scopedDispatchWork} from '../../../../src/lib/business-workspaces/dispatch-groups';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {assignmentShift,type FleetShift} from '../../../../src/lib/fleet-shifts';
import {readShiftBoard,shiftOperations,shiftPath,shiftStatuses} from '../api/fleet-shifts';
import type {CapacitySignal} from '../api/public-capacity';
import {TRACKING_REFRESH_INTERVAL_MS} from '../../../../src/lib/tracking-refresh-policy.js';
import {statusLabel} from '../api/tracking';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {AppIcon} from './app-icon';
import {MapFilterSheet} from './map-filter-sheet';
import {DispatchGlance} from './dispatch-updates';
import {RouteStops} from './route-stops';
import {Button,LoadingSkeleton,LoadingSpinner,palette} from './ui';

type Props={shortcut?:(operation:'LOCAL'|'TERMINAL')=>ReactNode;workspaceId:string;vehicleId:string;vehicle:string;groupId?:string;shiftId?:string;onMap?:boolean;disabled?:boolean;signal?:CapacitySignal;vehicleUse?:'EXCLUSIVE'|'SHARED'};
const response=z.object({ok:z.literal(true),data:scopedDispatchWork}).strict();

// Both callers already gate on dispatch access. Check the active team again
// so switching accounts or revoking a role discards the whole detail sheet.
export function DispatchVehicleShipments(props:Props){
 const {session}=useAccount();
 const team=session?.user.selectedBusinessWorkspace;
 if(session?.state!=='ACTIVE'||session.user.role!=='CUSTOMER'||!team||team.id!==props.workspaceId||
  !team.permissions.capacity||!team.permissions.tracking||!props.vehicleId)return null;
 // Callers key the sheet by their current filter. Its value never enters
 // the vehicle reader or limits which jobs are visible for this team.
 const scope=[session.user.id,team.id,team.membershipRevision,session.user.hideExamples,props.vehicleId,props.shiftId].join(':');
 return <TeamWork key={scope} {...props}/>;
}

function TeamWork(props:Props){
 // A job opens on another screen. Retain only its page on Back, never
 // the previous rows while the server rechecks membership and access.
 const [openPage,setOpenPage]=useState<number|null>(null);
 const focused=useIsFocused();
 if(!focused)return null;
 if(props.shiftId&&!props.onMap&&!props.signal)return <ShiftWork {...props} shiftId={props.shiftId} openPage={openPage} setPage={setOpenPage}/>;
 return <VehicleWork {...props} openPage={openPage} setPage={setOpenPage}/>;
}

type WorkProps=Props&{openPage:number|null;setPage:(page:number|null)=>void};
function ShiftWork(props:WorkProps&{shiftId:string}){
 const {t}=useLanguage();
 const scope={workspaceId:props.workspaceId};
 const query=useAccountQuery<unknown>(shiftPath(scope));
 useForegroundRefresh(query.refresh,!props.disabled,20000);
 const board=!query.error?readShiftBoard(query.data,scope):null;
 const shift=assignmentShift(board,props.workspaceId,props.vehicleId,props.shiftId);
 useTripTimeReached(shift?.endsAt);
 return <>
  {shift?<View style={s.context}>
   <Text style={s.title}>{t(shiftOperations[shift.operation])} · {shift.point}</Text>
   <Text style={s.counts}>{t(shiftStatuses[shift.status])}{shift.status==='ISSUE'&&' · '+shift.reply}</Text>
  </View>:query.loading?<LoadingSpinner size="small" accessibilityLabel="Fleet shifts"/>:
   <Pressable accessibilityRole="button" disabled={props.disabled||query.refreshing} onPress={()=>void query.refresh()} style={s.line}>
    <AppIcon name="refresh" size={17} color={palette.blue}/>
    <Text style={s.title}>{t(board?'This shift is no longer available. Check Fleet shifts before assigning.':'Could not load shifts.')}</Text>
    <Text style={s.more}>{t('Refresh')}</Text>
   </Pressable>}
  <VehicleWork {...props} groupId={undefined} shiftOperation={shift?.operation}/>
 </>;
}

function VehicleWork({workspaceId,vehicleId,vehicle,groupId,onMap=false,disabled=false,signal,vehicleUse,openPage,setPage,shortcut,shiftOperation}:
 WorkProps&{shiftOperation?:FleetShift['operation']}){
 const {t}=useLanguage();
 const open=openPage!==null,page=openPage??1;
 const areaEnded=useTripTimeReached(open&&signal?.vehicleId===vehicleId?signal.localArea?.until:undefined);
 const path='/api/business-workspaces/'+encodeURIComponent(workspaceId)+'/dispatch-groups/vehicles/'+encodeURIComponent(vehicleId)
  +(page>1?'?page='+page:'');
 const query=useAccountQuery<unknown>(path);
 const result=response.safeParse(query.data);
 const row=result.success?result.data.data:null;
 const data=!query.error&&row&&row.workspaceId===workspaceId&&row.vehicleId===vehicleId&&
  row.page===(page===1?undefined:Math.min(page,lastDispatchWorkPage(row.activeCount)))?row:null;
 useForegroundRefresh(query.refresh,!!data&&!disabled,TRACKING_REFRESH_INTERVAL_MS);
 // A completed or reassigned job can remove the last page while it is open.
 const clamped=data?.page;
 useEffect(()=>{
  if(clamped&&clamped!==page)setPage(clamped);
 },[clamped,page,setPage]);
 const title=t('Your team’s shipments');
 function sheet(content:ReactNode){
  return <MapFilterSheet title="Your team’s shipments" closeLabel="Close" onMap={onMap}
    icon="route" testID="dispatch-vehicle-shipments" onClose={()=>setPage(null)}>
   {content}
  </MapFilterSheet>;
 }
 if(!data){
  const waiting=query.loading||query.refreshing;
  const feedback=waiting?<View style={s.line}>
   <LoadingSpinner size="small" accessibilityLabel="Loading shipments"/><Text style={s.title}>{title}</Text>
  </View>:<Pressable accessibilityRole="button" onPress={()=>void query.reload()} disabled={disabled} style={s.line}>
   <AppIcon name="refresh" size={17} color={palette.blue}/>
   <Text style={s.title}>{t('Could not load shipments.')}</Text><Text style={s.more}>{t('Retry')}</Text>
  </Pressable>;
  if(!open||!waiting&&page===1)return feedback;
  // Keep the same modal mounted while a page changes. React Native must
  // not replay the entrance animation or show rows from the previous page.
  return <>
   <View style={s.line}><Text style={s.title}>{title}</Text></View>
   {sheet(<View style={s.feedback}>{waiting?<LoadingSkeleton layout="list" accessibilityLabel="Loading shipments"/>:feedback}</View>)}
  </>;
 }
 const current=data.page??1,last=lastDispatchWorkPage(data.activeCount);
 const offset=(current-1)*dispatchWorkPageSize;
 const counts=[t('{count} active',{count:data.activeCount}),t('{count} pending',{count:data.pendingCount})].join(' · ');
 const operation=shiftOperation??operationForSelection(data,groupId);
 const groupCheck=!onMap&&!signal?assignmentGroupCheck(operation,vehicleUse):'';
 const advice=signal?.vehicleId===vehicleId?dispatchCheck(operation,{
  status:signal.status,configuration:signal.configuration,activeCount:data.activeCount,
  acceptsFull:signal.acceptedLoads?signal.acceptedLoads!=='PTL':undefined,
  acceptsPartial:signal.acceptedLoads?signal.acceptedLoads!=='FTL':undefined,
  multiDrop:signal.acceptsMultiDrop,multiPick:signal.acceptsMultiPick,
  hasRoute:signal.currentVisible&&signal.currentPoints.length>=2,
  currentVisible:signal.currentVisible,localArea:signal.localArea,
  stale:signal.capacityConfirmationNeeded||signal.locationIsLastReported||areaEnded,
 }):!onMap&&!signal?assignmentWorkCheck(data.activeCount,vehicleUse):'';
 const summary=<>
  <AppIcon name="tracking" size={18} color={palette.blue}/>
  <View style={s.content}><Text style={s.title}>{title}</Text><Text style={s.counts}>{counts}</Text></View>
 </>;
 function visit(id?:string){
  // Navigation hides the sheet on blur. Back restores its page and fetches
  // fresh scoped work without disturbing an unsaved assignment draft.
  if(id)router.push({pathname:'/business-tracking-task',params:{workspace:workspaceId,id}});
  else router.push('/business-tracking');
 }
 const actionable=Boolean(advice||data.activeCount||data.pendingCount);
 return <>
  {actionable?<Pressable accessibilityRole="button" accessibilityLabel={title+' · '+counts} disabled={disabled}
    style={({pressed})=>[s.line,pressed&&s.pressed]} onPress={()=>setPage(1)}>
   {summary}<AppIcon name="next" size={16} color={palette.blue}/>
  </Pressable>:<View style={s.line}>{summary}</View>}
  {!!groupCheck&&!open&&<Text style={s.hint}>{t(groupCheck)}</Text>}
  {!onMap&&!signal&&!open&&(operation==='LOCAL'||operation==='TERMINAL')&&<>
   <DispatchGlance work={{...data.signals,dispatch_operation:operation}}/>
   {shortcut?.(operation)}
  </>}
  {open&&sheet(<>
   <ScrollView key={current} style={{flexShrink:1}} contentContainerStyle={s.body}>
    <View style={s.context}>
     <Text style={s.heading}>{vehicle}</Text>
     <Text style={s.counts}>{counts}</Text>
    </View>
    {!!advice&&<View style={{gap:3}}>
     <Text style={s.title}>{t(advice)}</Text>
    </View>}
    {!data.activeCount&&<Text style={s.title}>{t('No active shipments.')}</Text>}
    {data.shipments.map(item=>{
     const status=t(statusLabel(item.status));
     return <Pressable key={item.id} accessibilityRole="link" disabled={disabled}
      accessibilityLabel={[t('Open shipment'),item.reference,status,item.origin,item.destination].filter(Boolean).join(' · ')}
      onPress={()=>visit(item.id)} style={({pressed})=>[s.row,pressed&&s.pressed]}>
      <View style={s.content}>
       <View style={s.reference}>
        <Text style={s.heading}>{item.reference}</Text><Text style={s.more}>{status}</Text>
       </View>
       <RouteStops compact kind="current" stops={[item.origin,item.destination]}/>
      </View>
      <AppIcon name="next" size={17} color={palette.muted}/>
     </Pressable>;
    })}
   </ScrollView>
   {last>1&&<View style={s.pages}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Previous page')} disabled={disabled||current<=1}
     onPress={()=>setPage(current-1)} style={s.page}><AppIcon name="back" color={current<=1?palette.border:palette.blue}/></Pressable>
    <Text accessibilityLiveRegion="polite" style={s.range}>{data.shipments.length===1?
     t('{shown} of {total} active shipments',{shown:offset+1,total:data.activeCount}):
     t('{first}–{last} of {total} active shipments',{first:offset+1,last:offset+data.shipments.length,total:data.activeCount})}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Next page')} disabled={disabled||current>=last}
     onPress={()=>setPage(current+1)} style={s.page}><AppIcon name="next" color={current>=last?palette.border:palette.blue}/></Pressable>
   </View>}
   <View style={s.footer}><Button compact secondary disabled={disabled} message="All team shipments" onPress={()=>visit()}/></View>
  </>)}
 </>;
}

const s=StyleSheet.create({
 line:{minHeight:44,flexDirection:'row',alignItems:'center',gap:8,paddingVertical:4,paddingHorizontal:9,
  backgroundColor:palette.canvas,borderRadius:9},
 content:{flex:1,minWidth:0,gap:2},
 title:{fontSize:13,lineHeight:17,fontWeight:'600',color:palette.ink,flexShrink:1},
 counts:{fontSize:13,lineHeight:17,color:palette.muted},
  hint:{fontSize:13,lineHeight:18,color:palette.ink,marginHorizontal:9},
 more:{fontSize:13,fontWeight:'700',color:palette.bluePressed,flexShrink:1},
 pressed:{backgroundColor:palette.blueSoft},
 body:{paddingHorizontal:12,paddingVertical:8,gap:5},
 feedback:{minHeight:180,padding:12,justifyContent:'center'},
 footer:{paddingHorizontal:12,paddingBottom:10},
 pages:{flexDirection:'row',alignItems:'center',borderTopWidth:1,borderTopColor:palette.borderSoft,paddingHorizontal:8},
 page:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
 range:{flex:1,textAlign:'center',fontSize:13,lineHeight:18,fontWeight:'600',color:palette.ink,paddingVertical:6},
 context:{paddingHorizontal:10,paddingVertical:6,gap:1,backgroundColor:palette.blueSoft,borderRadius:10},
 heading:{fontSize:15,lineHeight:20,fontWeight:'700',color:palette.ink,flexShrink:1},
 row:{minHeight:50,flexDirection:'row',alignItems:'center',gap:9,paddingVertical:5,
  borderBottomWidth:1,borderBottomColor:palette.borderSoft},
 reference:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:6},
});
