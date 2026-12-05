import {useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {AppIcon} from './app-icon';
import {MAX_UPCOMING_ROUTES,tripPlanPath,tripLegInput,startTripCommand,validSpaceEstimate,type TripPlan} from '../../../../src/lib/trip-plan';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {capacityJourneyInput} from '../../../../src/lib/capacity-journey.js';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import {Cities} from './cities';
import {emptyPlace,type Place} from './place-picker';
import {JourneyTimeFields} from './journey-time-fields';
import {Switch} from './branded-switch';
import {Button,Card,Copy,ErrorText,Field,LoadingSpinner,palette,Title} from './ui';

export function TripPlanEditor({vehicle,open,showHeading=true,onOpenChange,onBusy,onUpdate,onStart}:{vehicle:string;open:boolean;showHeading?:boolean;onOpenChange:(open:boolean)=>void;onBusy?:(busy:boolean)=>void;onUpdate?:()=>void;onStart:()=>void}){
 const {request}=useAccount(),{t,locale}=useLanguage();
 const [plan,setPlan]=useState<TripPlan|null>(null),[index,setIndex]=useState<number|null>(null);
 const [points,setPoints]=useState<Place[]>([]),[starts,setStarts]=useState(''),[ends,setEnds]=useState(''),[inquiries,setInquiries]=useState(false);
 const [reserved,setReserved]=useState(''),[starting,setStarting]=useState(''),[free,setFree]=useState(''),[loadType,setLoadType]=useState('');
 const [remove,setRemove]=useState(-1),[error,setError]=useState(''),[busy,setBusy]=useState(false),pending=useRef(false);
 async function refresh(command?:object){
  if(pending.current)return;
  pending.current=true;setBusy(true);if(command)onBusy?.(true);setError('');
  try{setPlan(await request(tripPlanPath(vehicle),command) as TripPlan);setIndex(null);setStarting('');setRemove(-1);if(command&&'action' in command&&command.action==='START')onStart();else if(command)onUpdate?.();}
  catch(e){setError(e instanceof Error?e.message:'Please try again.');}
  finally{pending.current=false;setBusy(false);if(command)onBusy?.(false);}
 }
 function edit(i:number){
  if(!plan)return;
  const saved=plan.legs[i];
  const route=saved?.route_points||[];
  setPoints(route.length?route.map(p=>({label:p.label,placeRef:p.place_ref,coordinate:[p.lng,p.lat]})):[emptyPlace(),emptyPlace()]);
  setReserved(saved?.reserved==null?'':String(saved.reserved));setStarts(capacityJourneyInput(saved?.starts));setEnds(capacityJourneyInput(saved?.ends));setInquiries(saved?.inquiries===true);setIndex(i);setRemove(-1);
 }
 function save(deleting?:number){
  if(!plan)return;
  const legs=plan.legs.map(tripLegInput);
  if(deleting!==undefined)legs.splice(deleting,1);
  else if(index!==null)legs.splice(index,index<legs.length?1:0,{route_id:legs[index]?.route_id,reserved:reserved.trim()===''?null:Number(reserved),confirm_estimate:true,points:points.map(({placeRef})=>({placeRef})),starts,ends,inquiries});
  void refresh({revision:plan.revision,assignment:plan.assignment,legs});
 }
 if(!open)return <Button secondary message="Manage planned routes" onPress={()=>{onOpenChange(true);void refresh();}}/>;
 return <Card>{showHeading?<Title message="Planned routes"/>:null}<ErrorText message={error}/>
 {!!error&&<Button secondary message="Refresh" onPress={()=>void refresh()}/>}
 {busy&&!plan&&<LoadingSpinner/>}
 {plan&&index===null&&!starting&&<>
  {plan.primary.length>1&&<View style={[styles.route,styles.current]}>
   <View style={styles.labelRow}><AppIcon name="pin" color={palette.blue} size={16}/><Text style={styles.label}>{t('Current route')}</Text></View>
   <Text style={styles.routeName}>{plan.primary.map(p=>p.label).join(' → ')}</Text>
   <Button secondary message="Edit current route" onPress={()=>onOpenChange(false)}/>
  </View>}
  {plan.legs.map((leg,i)=><View key={leg.route_id||i} style={styles.route}>
   <View style={styles.labelRow}><AppIcon name="route" size={16}/><Text style={styles.label}>{t('Planned route')}</Text></View>
   <Text style={styles.routeName}>{leg.route_points.map(p=>p.label).join(' → ')}</Text>
   <View style={styles.labelRow}><AppIcon name="calendar" size={15}/><Text style={styles.meta}>{capacityTripSummary({current:false,number:i+1,points:leg.route_points,starts:leg.starts,ends:leg.ends,space:leg.reserved,locale,t}).when}</Text></View>
   <View style={styles.estimate}>
    <Text style={styles.label}>{leg.reserved==null?t('Reservation estimate not reported'):t('About {reserved}% reserved · {free}% available',{reserved:leg.reserved,free:100-leg.reserved})}</Text>
    {leg.reserved!=null&&<View style={styles.track}><View style={[styles.available,{width:`${100-leg.reserved}%`}]}/></View>}
   </View>
   <Text style={styles.meta}>{t(leg.inquiries?'Open to freight inquiries':'Route information only')}</Text>
   <View style={styles.actions}>
    {!!leg.route_id&&<View style={styles.action}><Button secondary disabled={busy} message="Start route" onPress={()=>{setStarting(leg.route_id!);setFree('');setLoadType('');setError('');}}/></View>}
    <View style={styles.action}><Button secondary disabled={busy} message="Edit" onPress={()=>edit(i)}/></View>
   </View>
  </View>)}
  {plan.legs.length<MAX_UPCOMING_ROUTES?<Button secondary message="Add planned route" onPress={()=>edit(plan.legs.length)}/>:<Copy message="You can plan two routes ahead. Start or remove saved routes to make room."/>}
 </>}
 {plan&&!!starting&&<><Copy>{plan.legs.find(l=>l.route_id===starting)?.route_points.map(p=>p.label).join(' → ')}</Copy>
 <Field message="Space available now (%)" keyboardType="number-pad" value={free} onChangeText={setFree} maxLength={3} placeholder="0–100"/>
 <Copy message="This estimate replaces the current capacity on your network map."/>
 {free==='100'&&<><Copy message="Accepted loads"/><Button secondary={loadType!=='FTL'} message="Full truckload" onPress={()=>setLoadType('FTL')}/><Button secondary={loadType!=='PTL'} message="Partial load" onPress={()=>setLoadType('PTL')}/><Button secondary={loadType!=='BOTH'} message="Both" onPress={()=>setLoadType('BOTH')}/></>}
 <Button message="Confirm and start route" disabled={busy||!validSpaceEstimate(free)||(free==='100'&&!loadType)} onPress={()=>void refresh(startTripCommand(plan,starting,free,loadType))}/>
 <Button secondary message="Cancel" disabled={busy} onPress={()=>setStarting('')}/></>}
 {index!==null&&<><Cities items={points} onChange={setPoints} minimum={2} label="Route city" busy={busy}/><JourneyTimeFields departure={starts} onDeparture={setStarts} arrival={ends} onArrival={setEnds} disabled={busy}/>
 <Field message="Estimated space reserved (%)" keyboardType="number-pad" value={reserved} onChangeText={setReserved} maxLength={3} placeholder="0–100"/><Copy message="Leave blank if unknown. Update your estimate whenever plans change."/>
 <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Switch accessibilityLabel={t('Open to freight inquiries')} value={inquiries} onValueChange={setInquiries} disabled={busy}/><Copy message="Open to freight inquiries"/></View>
 <Button message="Save planned route" disabled={busy||(reserved!==''&&!/^(100|[1-9]?[0-9])$/.test(reserved))||Boolean(starts)!==Boolean(ends)||points.some(p=>!p.placeRef)} onPress={()=>save()}/><Button secondary disabled={busy} message="Cancel" onPress={()=>setIndex(null)}/>{plan&&index<plan.legs.length&&<Button secondary disabled={busy} message={remove===index?'Confirm removal':'Remove'} onPress={()=>remove===index?save(index):setRemove(index)}/>}</>}
 <Button secondary message="Close" disabled={busy} onPress={()=>{onOpenChange(false);setIndex(null);}}/></Card>;
}

const styles=StyleSheet.create({
 route:{gap:9,padding:12,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
 current:{backgroundColor:palette.blueSoft,borderColor:'#6c809d'},
 labelRow:{flexDirection:'row',alignItems:'flex-start',gap:6},
 routeName:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink},
 label:{fontSize:13,lineHeight:18,fontWeight:'700',color:palette.ink,flexShrink:1},
 meta:{fontSize:13,lineHeight:18,color:palette.muted,flexShrink:1},
 estimate:{gap:5},track:{height:5,backgroundColor:palette.borderSoft,borderRadius:3,overflow:'hidden'},
 available:{height:5,backgroundColor:'#174c92'},
 actions:{flexDirection:'row',flexWrap:'wrap',gap:6},action:{flexGrow:1,flexBasis:92}
});
