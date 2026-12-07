import {useEffect,useEffectEvent,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {AppIcon} from './app-icon';
import {MAX_UPCOMING_ROUTES,ROUTE_LIMIT_MESSAGE,tripPlanPath,tripLegInput,startTripCommand,validSpaceEstimate,plannedTripScheduleError,type TripPlan} from '../../../../src/lib/trip-plan';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {capacityJourneyInput} from '../../../../src/lib/capacity-journey.js';
import {useAccount} from '../session/provider';
import {ApiError} from '../api/response';
import {useLanguage} from '../localization/provider';
import {Cities} from './cities';
import {emptyPlace,type Place} from './place-picker';
import {JourneyTimeFields} from './journey-time-fields';
import {Switch} from './branded-switch';
import {Button,Copy,ErrorText,Field,LoadingSpinner,palette,Title} from './ui';

export function TripPlanEditor({vehicle,currentEndsAt,open,showHeading=true,showClose=true,onOpenChange,onCurrent,onBusy,onUpdate,onStart}:{vehicle:string;currentEndsAt?:string|null;open:boolean;showHeading?:boolean;showClose?:boolean;onOpenChange:(open:boolean)=>void;onCurrent?:()=>void;onBusy?:(busy:boolean)=>void;onUpdate?:()=>void;onStart:()=>void}){
 const {request}=useAccount(),{t,locale}=useLanguage();
 const [plan,setPlan]=useState<TripPlan|null>(null),[index,setIndex]=useState<number|null>(null);
 const [points,setPoints]=useState<Place[]>([]),[starts,setStarts]=useState(''),[ends,setEnds]=useState(''),[inquiries,setInquiries]=useState(false);
 const [reserved,setReserved]=useState(''),[starting,setStarting]=useState(''),[free,setFree]=useState(''),[loadType,setLoadType]=useState('');
 const [remove,setRemove]=useState(-1),[error,setError]=useState(''),[busy,setBusy]=useState(false),[checkRequired,setCheckRequired]=useState(false),pending=useRef(false);
 const activeEndsAt=plan?.current_ends_at===undefined?currentEndsAt:plan.current_ends_at;
 const scheduleError=plannedTripScheduleError(starts,ends,activeEndsAt);
 const currentEnded=useTripTimeReached(open?activeEndsAt:null);
 async function refresh(command?:object){
  if(pending.current||command&&checkRequired)return;
  pending.current=true;setBusy(true);if(command)onBusy?.(true);setError('');
  try{
   const value=await request(tripPlanPath(vehicle),command) as TripPlan;
   if(!Array.isArray(value?.legs)||!Array.isArray(value?.primary))throw Error('Could not load the trip plan.');
   setPlan(value);setIndex(null);setStarting('');setRemove(-1);setCheckRequired(false);
   if(command&&'action' in command&&command.action==='START')onStart();else if(command)onUpdate?.();
  }catch(e){
   const denied=e instanceof ApiError&&([401,403,404,410].includes(e.status)||!command&&e.status===409);
   if(denied){
    setPlan(null);setIndex(null);setStarting('');setRemove(-1);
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
 function edit(i:number){
  if(!plan)return;
  const saved=plan.legs[i];
  const route=saved?.route_points||[];
  setPoints(route.length?route.map(p=>({label:p.label,placeRef:p.place_ref,coordinate:[p.lng,p.lat]})):[emptyPlace(),emptyPlace()]);
  setReserved(saved?.reserved==null?'':String(saved.reserved));setStarts(capacityJourneyInput(saved?.starts));setEnds(capacityJourneyInput(saved?.ends));setInquiries(saved?.inquiries===true);setIndex(i);setRemove(-1);
 }
 function save(deleting?:number){
  if(!plan||deleting===undefined&&scheduleError)return;
  const legs=plan.legs.map(tripLegInput);
  if(deleting!==undefined)legs.splice(deleting,1);
  else if(index!==null)legs.splice(index,index<legs.length?1:0,{route_id:legs[index]?.route_id,reserved:reserved.trim()===''?null:Number(reserved),confirm_estimate:true,points:points.map(({placeRef})=>({placeRef})),starts,ends,inquiries});
  void refresh({revision:plan.revision,assignment:plan.assignment,legs});
 }
 const startingLeg=plan?.legs.find(leg=>leg.route_id===starting);
 if(!open)return <Button secondary message="Planned route" onPress={()=>onOpenChange(true)}/>;
 return <View style={styles.content}>{showHeading?<Title message={plan&&plan.legs.length>1?'Planned routes':'Planned route'}/>:null}<ErrorText message={error||(checkRequired?'Refresh to check your saved routes before trying again.':'')}/>
 {(!!error||checkRequired)&&<Button secondary message="Refresh" busy={busy} onPress={()=>void refresh()}/>}
 {!plan&&!error&&<LoadingSpinner/>}
 {plan&&index===null&&!starting&&<>
  {plan.primary.length>1&&<View style={[styles.route,styles.current]}>
   <View style={styles.labelRow}><AppIcon name="pin" color={palette.blue} size={16}/><Text style={styles.label}>{t('Current route')}</Text></View>
   <Text style={styles.routeName}>{plan.primary.map(p=>p.label).join(' → ')}</Text>
   {currentEnded?<Copy message="Expected arrival has passed. Update your arrival time if you are still on this route."/>:null}
   <Button secondary message={currentEnded?'Continue current route':'Edit current route'} onPress={onCurrent??(()=>onOpenChange(false))}/>
  </View>}
  {plan.legs.map((leg,i)=><View key={leg.route_id||i} style={styles.route}>
   <View style={styles.labelRow}><AppIcon name="route" size={16}/><Text style={styles.label}>{t('Planned route')}</Text></View>
   <Text style={styles.routeName}>{leg.route_points.map(p=>p.label).join(' → ')}</Text>
   <View style={styles.labelRow}><AppIcon name="calendar" size={15}/><Text style={styles.meta}>{capacityTripSummary({current:false,number:i+1,points:leg.route_points,starts:leg.starts,ends:leg.ends,space:leg.reserved,locale,t}).when}</Text></View>
   <View style={styles.estimate}>
    <Text style={styles.label}>{leg.reserved==null?t('Reservation estimate not reported'):t('About {reserved}% reserved · {free}% expected free',{reserved:leg.reserved,free:100-leg.reserved})}</Text>
    {leg.reserved!=null&&<View style={styles.track}><View style={[styles.available,{width:`${100-leg.reserved}%`}]}/></View>}
   </View>
   <Text style={styles.meta}>{t(leg.inquiries?'Open to freight inquiries':'Route information only')}</Text>
   <View style={styles.actions}>
    {!!leg.route_id&&<View style={styles.startAction}><Button compact secondary disabled={busy} message="Start planned route" onPress={()=>{setStarting(leg.route_id!);setFree('');setLoadType('');setError('');}}/></View>}
    <View style={styles.action}>{plan.needsPlanReview?<Button compact secondary disabled={busy||checkRequired} message={remove===i?'Confirm removal':'Remove'} onPress={()=>remove===i?save(i):setRemove(i)}/>
     :<Button compact secondary disabled={busy} message="Edit" onPress={()=>edit(i)}/>}</View>
   </View>
  </View>)}
  {plan.legs.length<MAX_UPCOMING_ROUTES?<Button secondary message="Add planned route" onPress={()=>edit(plan.legs.length)}/>:<Copy>{plan.needsPlanReview?t('Review saved routes and remove one to keep a single planned route.'):t(ROUTE_LIMIT_MESSAGE)}</Copy>}
 </>}
 {plan&&startingLeg&&<><Copy>{startingLeg.route_points.map(p=>p.label).join(' → ')}</Copy>
 {startingLeg.starts?<Copy>{t('Scheduled departure: {time} EAT',{time:routeReportTime(startingLeg.starts,locale)})}</Copy>:null}
 <Field message="Space available now (%)" keyboardType="number-pad" value={free} onChangeText={setFree} maxLength={3} placeholder="0–100"/>
 <Copy message="This estimate replaces the current capacity on your network map."/>
 {free==='100'&&<><Copy message="Accepted loads"/><Button secondary={loadType!=='FTL'} message="Full truckload" onPress={()=>setLoadType('FTL')}/><Button secondary={loadType!=='PTL'} message="Partial load" onPress={()=>setLoadType('PTL')}/><Button secondary={loadType!=='BOTH'} message="Both" onPress={()=>setLoadType('BOTH')}/></>}
 <Button message="Confirm and start route" disabled={busy||checkRequired||!validSpaceEstimate(free)||(free==='100'&&!loadType)} onPress={()=>void refresh(startTripCommand(plan,starting,free,loadType))}/>
 <Button secondary message="Cancel" disabled={busy} onPress={()=>setStarting('')}/></>}
 {index!==null&&<><Cities items={points} onChange={setPoints} minimum={2} label="Route city" busy={busy}/><JourneyTimeFields departure={starts} onDeparture={setStarts} arrival={ends} onArrival={setEnds} disabled={busy}/><ErrorText message={scheduleError?t(scheduleError):''}/>
 <Field message="Estimated space reserved (%)" keyboardType="number-pad" value={reserved} onChangeText={setReserved} maxLength={3} placeholder="0–100"/><Copy message="Leave blank if unknown. Update your estimate whenever plans change."/>
 <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Switch accessibilityLabel={t('Open to freight inquiries')} value={inquiries} onValueChange={setInquiries} disabled={busy}/><Copy message="Open to freight inquiries"/></View>
 <Button message="Save planned route" disabled={busy||checkRequired||(reserved!==''&&!validSpaceEstimate(reserved))||!!scheduleError||points.some(p=>!p.placeRef)} onPress={()=>save()}/><Button secondary disabled={busy} message="Cancel" onPress={()=>setIndex(null)}/>{plan&&index<plan.legs.length&&<Button secondary disabled={busy||checkRequired} message={remove===index?'Confirm removal':'Remove'} onPress={()=>remove===index?save(index):setRemove(index)}/>}</>}
 {showClose?<Button secondary message="Close" disabled={busy} onPress={()=>{onOpenChange(false);setIndex(null);}}/>:null}</View>;
}

const styles=StyleSheet.create({
 content:{gap:12},
 route:{gap:9,padding:12,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
 current:{backgroundColor:palette.blueSoft,borderColor:'#6c809d'},
 labelRow:{flexDirection:'row',alignItems:'flex-start',gap:6},
 routeName:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink},
 label:{fontSize:13,lineHeight:18,fontWeight:'700',color:palette.ink,flexShrink:1},
 meta:{fontSize:13,lineHeight:18,color:palette.muted,flexShrink:1},
 estimate:{gap:5},track:{height:5,backgroundColor:palette.borderSoft,borderRadius:3,overflow:'hidden'},
 available:{height:5,backgroundColor:'#174c92'},
 actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-start',gap:6},startAction:{flexGrow:2,flexBasis:140},action:{flexGrow:1,flexBasis:64}
});
