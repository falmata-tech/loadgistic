import {RouteStops} from './route-stops';
import {useEffect,useEffectEvent,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {AppIcon} from './app-icon';
import {MAX_UPCOMING_ROUTES,tripPlanPath,startTripCommand,validSpaceEstimate,plannedTripScheduleError,type TripPlan} from '../../../../src/lib/trip-plan';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {plannedSpaceSummary,routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {CAPACITY_LOAD_CHOICES} from '../../../../src/lib/capacity-load-preferences.js';
import {capacityJourneyInput} from '../../../../src/lib/capacity-journey.js';
import {useAccount} from '../session/provider';
import {ApiError} from '../api/response';
import {useLanguage} from '../localization/provider';
import {Cities} from './cities';
import {emptyPlace,type Place} from './place-picker';
import {JourneyTimeFields} from './journey-time-fields';
import {Switch} from './branded-switch';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette,Title} from './ui';

export function TripPlanEditor({vehicle,currentEndsAt,open,showHeading=true,showClose=true,onOpenChange,onCurrent,onBusy,onUpdate,onStart}:{vehicle:string;currentEndsAt?:string|null;open:boolean;showHeading?:boolean;showClose?:boolean;onOpenChange:(open:boolean)=>void;onCurrent?:()=>void;onBusy?:(busy:boolean)=>void;onUpdate?:()=>void;onStart:()=>void}){
 const {request}=useAccount(),{t,locale}=useLanguage();
 const [plan,setPlan]=useState<TripPlan|null>(null),[editing,setEditing]=useState(false);
 const [points,setPoints]=useState<Place[]>([]),[starts,setStarts]=useState(''),[ends,setEnds]=useState(''),[inquiries,setInquiries]=useState(false);
 const [reserved,setReserved]=useState(''),[starting,setStarting]=useState(''),[free,setFree]=useState(''),[loadType,setLoadType]=useState('');
 const [confirmRemoval,setConfirmRemoval]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[checkRequired,setCheckRequired]=useState(false),pending=useRef(false);
 const activeEndsAt=plan?.current_ends_at===undefined?currentEndsAt:plan.current_ends_at;
 const scheduleError=plannedTripScheduleError(starts,ends,activeEndsAt);
 const currentEnded=useTripTimeReached(open?activeEndsAt:null);
 async function refresh(command?:object){
  if(pending.current||command&&checkRequired)return;
  pending.current=true;setBusy(true);if(command)onBusy?.(true);setError('');
  try{
   const value=await request(tripPlanPath(vehicle),command) as TripPlan;
   if(!Array.isArray(value?.legs)||value.legs.length>MAX_UPCOMING_ROUTES||!Array.isArray(value?.primary))throw Error('Could not load the trip plan.');
   setPlan(value);setEditing(false);setStarting('');setConfirmRemoval(false);setCheckRequired(false);
   if(command&&'action' in command&&command.action==='START')onStart();else if(command)onUpdate?.();
  }catch(e){
   const denied=e instanceof ApiError&&([401,403,404,410].includes(e.status)||!command&&e.status===409);
   if(denied){
    setPlan(null);setEditing(false);setStarting('');setConfirmRemoval(false);
    setPoints([]);setStarts('');setEnds('');setReserved('');setFree('');setLoadType('');
    setCheckRequired(true);setError(e.message);
   }else if(command&&(!(e instanceof ApiError)||e.status===0||e.status===408||e.status>=500)){
    setCheckRequired(true);setError('Refresh to check your saved routes before trying again.');
   }else{
    const message=e instanceof Error?e.message:'Please try again.';
    if(command&&message==='The vehicle or trip plan changed. Refresh and try again.')setCheckRequired(true);
    setError(message);
   }
  }
  finally{pending.current=false;setBusy(false);if(command)onBusy?.(false);}
 }
 const load=useEffectEvent(()=>{void refresh();});
 useEffect(()=>{
  if(!open)return;
  const timer=setTimeout(()=>load(),0);
  return()=>clearTimeout(timer);
 },[vehicle,open]);
 function edit(){
  if(!plan)return;
  const saved=plan.legs[0];
  const route=saved?.route_points||[];
  setPoints(route.length?route.map(p=>({label:p.label,placeRef:p.place_ref,coordinate:[p.lng,p.lat]})):[emptyPlace(),emptyPlace()]);
  setReserved(saved?.reserved==null?'':String(saved.reserved));setStarts(capacityJourneyInput(saved?.starts));setEnds(capacityJourneyInput(saved?.ends));setInquiries(saved?.inquiries===true);setEditing(true);setConfirmRemoval(false);
 }
 function save(deleting=false){
  if(!plan||!editing||(!deleting&&scheduleError))return;
  const legs=deleting?[]:[{route_id:plan.legs[0]?.route_id,reserved:reserved.trim()===''?null:Number(reserved),confirm_estimate:true,points:points.map(({placeRef})=>({placeRef})),starts,ends,inquiries}];
  void refresh({revision:plan.revision,assignment:plan.assignment,legs});
 }
 const leg=plan?.legs[0];
 const startingLeg=starting&&leg?.route_id===starting?leg:null;
 if(!open)return <Button secondary message="Planned route" onPress={()=>onOpenChange(true)}/>;
 return <View style={styles.content}>{showHeading?<Title message="Planned route"/>:null}<ErrorText message={error||(checkRequired?'Refresh to check your saved routes before trying again.':'')}/>
 {(!!error||checkRequired)&&<Button secondary message="Refresh" busy={busy} onPress={()=>void refresh()}/>}
 {!plan&&!error&&<LoadingSkeleton/>}
 {plan&&!editing&&!starting&&<>
  {plan.primary.length>1&&<View style={[styles.route,styles.current]}>
   <View style={styles.labelRow}><AppIcon name="pin" color={palette.blue} size={16}/><Text style={styles.label}>{t('Current route')}</Text></View>
   <RouteStops compact kind="current" stops={plan.primary.map(place=>place.label)}/>
   {currentEnded?<Copy message="Expected arrival has passed. Update your arrival time if you are still on this route."/>:null}
   <Button secondary message={currentEnded?'Continue current route':'Edit current route'} onPress={onCurrent??(()=>onOpenChange(false))}/>
  </View>}
  {leg?<View style={styles.route}>
   <View style={styles.labelRow}><AppIcon name="route" size={16}/><Text style={styles.label}>{t('Planned route')}</Text></View>
   <RouteStops compact kind="leg" stops={leg.route_points.map(p=>p.label)}/>
   <View style={styles.labelRow}><AppIcon name="calendar" size={15}/><Text style={styles.meta}>{capacityTripSummary({current:false,points:leg.route_points,starts:leg.starts,ends:leg.ends,space:leg.reserved,locale,t}).when}</Text></View>
   <View style={styles.estimate}>
    <Text style={styles.label}>{plannedSpaceSummary(leg.reserved,t)}</Text>
    {leg.reserved!=null&&<View style={styles.track}><View style={[styles.available,{width:`${100-leg.reserved}%`}]}/></View>}
   </View>
   <Text style={styles.meta}>{t(leg.inquiries?'Open to freight inquiries':'Route information only')}</Text>
   <View style={styles.actions}>
    {!!leg.route_id&&<View style={styles.startAction}><Button compact secondary disabled={busy} message="Start planned route" onPress={()=>{setStarting(leg.route_id!);setFree('');setLoadType('');setError('');}}/></View>}
    <View style={styles.action}><Button compact secondary disabled={busy} message="Edit" onPress={edit}/></View>
   </View>
  </View>:<Button secondary disabled={busy} message="Add planned route" onPress={edit}/>}
 </>}
 {plan&&startingLeg&&<><RouteStops compact kind="leg" stops={startingLeg.route_points.map(place=>place.label)}/>
 {startingLeg.starts?<Copy>{t('Scheduled departure: {time} EAT',{time:routeReportTime(startingLeg.starts,locale)})}</Copy>:null}
 <Field message="Space available now (%)" keyboardType="number-pad" value={free} onChangeText={setFree} maxLength={3} placeholder="0–100"/>
 <Copy message="This estimate replaces the current capacity on your network map."/>
 {free==='100'&&<><Copy message="Shipments accepted"/>{CAPACITY_LOAD_CHOICES.map(([value,label])=><Button key={value} secondary={loadType!==value} label={t(label)} onPress={()=>setLoadType(value)}/>)}</>}
 <Button message="Confirm and start route" disabled={busy||checkRequired||!validSpaceEstimate(free)||(free==='100'&&!loadType)} onPress={()=>void refresh(startTripCommand(plan,starting,free,loadType))}/>
 <Button secondary message="Cancel" disabled={busy} onPress={()=>setStarting('')}/></>}
 {editing&&<><Cities items={points} onChange={setPoints} minimum={2} label="Route city" busy={busy}/><JourneyTimeFields departure={starts} onDeparture={setStarts} arrival={ends} onArrival={setEnds} disabled={busy}/><ErrorText message={scheduleError?t(scheduleError):''}/>
 <Field message="Estimated space taken (%)" keyboardType="number-pad" value={reserved} onChangeText={setReserved} maxLength={3} placeholder="0–100"/><Copy message="Estimate the space already agreed for this future route. Leave blank if unknown."/>
 <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Switch accessibilityLabel={t('Open to freight inquiries')} value={inquiries} onValueChange={setInquiries} disabled={busy}/><Copy message="Open to freight inquiries"/></View>
 <Button message="Save planned route" disabled={busy||checkRequired||(reserved!==''&&!validSpaceEstimate(reserved))||!!scheduleError||points.some(p=>!p.placeRef)} onPress={()=>save()}/><Button secondary disabled={busy} message="Cancel" onPress={()=>setEditing(false)}/>{leg&&<Button secondary disabled={busy||checkRequired} message={confirmRemoval?'Confirm removal':'Remove'} onPress={()=>confirmRemoval?save(true):setConfirmRemoval(true)}/>}</>}
 {showClose?<Button secondary message="Close" disabled={busy} onPress={()=>{onOpenChange(false);setEditing(false);}}/>:null}</View>;
}

const styles=StyleSheet.create({
 content:{gap:12},
 route:{gap:9,padding:12,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
 current:{backgroundColor:palette.blueSoft,borderColor:'#6c809d'},
 labelRow:{flexDirection:'row',alignItems:'flex-start',gap:6},
 label:{fontSize:13,lineHeight:18,fontWeight:'700',color:palette.ink,flexShrink:1},
 meta:{fontSize:13,lineHeight:18,color:palette.muted,flexShrink:1},
 estimate:{gap:5},track:{height:5,backgroundColor:palette.borderSoft,borderRadius:3,overflow:'hidden'},
 available:{height:5,backgroundColor:'#174c92'},
 actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-start',gap:6},startAction:{flexGrow:2,flexBasis:140},action:{flexGrow:1,flexBasis:64}
});
