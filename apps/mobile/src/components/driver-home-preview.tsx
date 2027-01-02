import {dispatchUpdateInput,type DispatchDraft} from '../api/dispatch-updates';
import {DispatchUpdateFields} from './dispatch-updates';
import {useMemo,useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {previewCoverage,previewReservedPercent,previewSchedule,previewSpaceStatus,transporterPreviewVehicles,type PreviewRole} from '../../../../src/lib/transporter-preview';
import {capacityTripSummary} from '../../../../src/lib/capacity-trip-summary.js';
import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {DriverSignalRail,type DriverSignal} from './driver-signal-rail';
import {TrackingMap} from './tracking-map';
import {TransporterPreviewSheet,VehicleSharingPreview} from './transporter-preview-sheet';
import {Button,Copy,Field,palette} from './ui';
import {RouteStops} from './route-stops';

type SoloRole=Exclude<PreviewRole,'fleet'>;
type PreviewProps={role:SoloRole;rolePicker:React.ReactNode;onSignIn:(destination:string)=>void};
const statuses=[
 {id:'EMPTY',label:'Empty'},
 {id:'PARTIAL',label:'Partial'},
 {id:'FULL',label:'Full'},
 {id:'OFF_DUTY',label:'Off Duty'},
] as const;

// Only this form holds the draft. Closing it or continuing to sign in discards
// the estimate. No vehicle identifier or value crosses into a real workspace.
export function CapacityDraft({space,publish}:{space:number;publish:()=>void}){
 const {t}=useLanguage();
 const [state,setState]=useState<typeof statuses[number]['id']>(previewSpaceStatus(space));
 const [percent,setPercent]=useState(state==='PARTIAL'?String(space):'');
 const [updates,setUpdates]=useState<DispatchDraft>({});
 const invalidUpdate=dispatchUpdateInput(state,updates)===null;
 const invalid=state==='PARTIAL'&&!/^[1-9][0-9]?$/.test(percent);
 return <>
  <ScrollView keyboardShouldPersistTaps="handled" style={styles.draftScroll} contentContainerStyle={styles.draftBody}>
  <View accessibilityRole="radiogroup" style={styles.states}>
   {statuses.map(({id,label})=><Pressable key={id} accessibilityRole="radio" accessibilityLabel={t(label)}
    aria-checked={state===id} accessibilityState={{checked:state===id}}
    style={[styles.option,state===id&&styles.selected]} onPress={()=>{if(id==='FULL'||id==='OFF_DUTY')setUpdates({});setState(id);}}>
    <Text style={[styles.optionLabel,state===id&&styles.activeLabel]}>{t(label)}</Text>
   </Pressable>)}
  </View>
  {state==='PARTIAL'?<>
   <View style={styles.percent}>
    <Field message="Available space" value={percent} onChangeText={setPercent} keyboardType="number-pad"
     selectTextOnFocus style={styles.input}/>
    <Text style={[styles.strong,styles.unit]}>%</Text>
   </View>
   {invalid&&<Text accessibilityLiveRegion="polite" style={styles.caption}>{t('Enter 1% to 99% of space still free.')}</Text>}
  </>:state==='OFF_DUTY'?<Copy message="Off Duty hides this vehicle from capacity maps."/>
   :<Text style={styles.strong}>{t('Available space: {percent}%',{percent:state==='FULL'?0:100})}</Text>}
  {(state==='EMPTY'||state==='PARTIAL')&&<DispatchUpdateFields draft={updates} change={setUpdates} invalid={invalidUpdate}/>}
  </ScrollView>
  <View style={styles.draftAction}><Button message="Sign in to publish" disabled={invalid||invalidUpdate} onPress={publish}/></View>
 </>;
}

function driverTrip(role:SoloRole){
 const vehicle=transporterPreviewVehicles[role][0];
 const {route,planned,preferred,radius,location}=previewCoverage(role,0);
 const schedule=previewSchedule(Date.now(),0);
 const toPlace=(point:typeof location)=>({placeRef:point.place_ref,label:point.label,coordinate:[point.lng,point.lat]});
 return {
  vehicle,schedule,
  location:{source:vehicle.source,area:location.label,latitude:location.lat,longitude:location.lng,radius,updatedAt:schedule.updated},
  coverage:{kind:'ROUTE',places:route.map(toPlace),partial:previewSpaceStatus(vehicle.space)==='PARTIAL'},
  planned:[{kind:'leg',places:planned.map(toPlace),starts:schedule.plannedStarts,ends:schedule.plannedEnds,reserved:previewReservedPercent}],
  regular:[{kind:role==='driver'?'RADIUS':'ROUTE',places:preferred.map(toPlace),partial:false}],
 };
}

export function DriverHomePreview({role,rolePicker,onSignIn}:PreviewProps){
 const {t,locale}=useLanguage();
 const [signal,setSignal]=useState<DriverSignal|null>(null);
 const [editing,setEditing]=useState(false);
 const {vehicle,schedule,location,coverage,planned,regular}=useMemo(()=>driverTrip(role),[role]);
 const area=regular[0].kind==='RADIUS';
 const labels={
  CAPACITY:'Current capacity',PLANNED:'Planned route',LOCATION:'Vehicle location',
  REGULAR:area?'Preferred area':'Preferred route',PHOTO:'Current trip photo',SHARING:'Who can see it?',
 };
 const [footer,setFooter]=useState(97);
 const updated=localizedSavedUpdate(schedule.updated,t);
 const route=signal==='PLANNED'?planned[0]:coverage;
 const summary=signal==='PLANNED'||signal==='CAPACITY'?capacityTripSummary({
  current:signal==='CAPACITY',points:route.places,locale,t,
  starts:signal==='PLANNED'?schedule.plannedStarts:schedule.starts,
  ends:signal==='PLANNED'?schedule.plannedEnds:schedule.ends,
  space:signal==='PLANNED'?previewReservedPercent:vehicle.space,
 }):null;
 function close(){setEditing(false);setSignal(null);}
 function signIn(destination='/account'){close();onSignIn(destination);}
 return <View style={styles.workspace} testID="driver-home-preview">
  <View style={[styles.map,{minHeight:Math.max(250,footer+144)}]}>
   <TrackingMap fill driverHome driverSpace={{percent:vehicle.space,updated}} driverFooter={footer} focus={signal} vehicleConfiguration={vehicle.configuration}
    coverage={coverage} regular={regular} additionalRoutes={planned} location={location}
    truckPressLabel="Vehicle location" onTruckPress={()=>setSignal('LOCATION')} onLocationPress={()=>setSignal('LOCATION')}
    onCapacityPress={()=>setSignal('CAPACITY')} onPlannedPress={()=>setSignal('PLANNED')} onPreferredPress={()=>setSignal('REGULAR')}/>
   <DriverSignalRail open={setSignal} capacityLabel={labels.CAPACITY} plannedLabel={labels.PLANNED}
    preferredLabel={labels.REGULAR} photoLabel={labels.PHOTO} showLocation showSharing/>
   <View style={styles.role} onLayout={event=>setFooter(Math.ceil(event.nativeEvent.layout.height)+48)}>
    {rolePicker}
   </View>
  </View>
  {signal&&<TransporterPreviewSheet title={t(labels[signal])} subtitle={[vehicle.model,vehicle.number,vehicle.driver].join(' · ')}
    editing={editing} back={editing?()=>setEditing(false):undefined} close={close}>
   {summary&&!editing&&<>
    <View style={styles.readout}>
     <Text style={styles.strong}>{summary.space}</Text>
     <Text style={styles.caption}>{summary.when}</Text>
     {signal==='CAPACITY'&&<Text style={styles.caption}>{updated}</Text>}
    </View>
    {signal==='CAPACITY'&&<Text style={styles.strong}>{t('Current route')}</Text>}
    <RouteStops compact kind={signal==='PLANNED'?'leg':'current'} stops={route.places.map(place=>place.label)}/>
    {signal==='PLANNED'?<Button message="Edit planned route" onPress={()=>signIn()}/>:<Button message="Edit current capacity" onPress={()=>setEditing(true)}/>}
   </>}
   {signal==='CAPACITY'&&editing&&<CapacityDraft space={vehicle.space} publish={()=>signIn()}/>}
   {signal==='REGULAR'&&<>
    {area?<Copy>{regular[0].places.map(point=>point.label).join(' · ')}</Copy>
     :<RouteStops compact kind="regular" stops={regular[0].places.map(point=>point.label)}/>}
    <Button message={area?'Edit preferred area':'Edit preferred route'} onPress={()=>signIn()}/>
   </>}
   {signal==='LOCATION'&&<>
    <View style={styles.readout}>
     <Text style={styles.strong}>{location.area} · {t(location.source==='GPS'?'GPS device':'Driver’s phone')}</Text>
     <Copy>{t('Within {distance} km',{distance:location.radius})}</Copy>
     <Text style={styles.caption}>{localizedSavedUpdate(location.updatedAt,t,'location')}</Text>
    </View>
    <Button message="Edit location source" onPress={()=>signIn()}/>
   </>}
   {signal==='PHOTO'&&<>
    <RouteStops compact kind="current" stops={coverage.places.map(point=>point.label)}/>
    {role==='owner'?<Image accessibilityLabel={t('Cargo space')} source={{uri:apiOrigin+'/marketing/example-cargo-space.jpg'}} resizeMode="contain" style={styles.photo}/>:<Copy message="No photo yet"/>}
    <Button message="Take photo" onPress={()=>signIn()}/>
   </>}
   {signal==='SHARING'&&<VehicleSharingPreview vehicle={vehicle} onManage={()=>signIn('/network?view=vehicles')}/>}
  </TransporterPreviewSheet>}
 </View>;
}

const styles=StyleSheet.create({
 draftScroll:{flexShrink:1,flexGrow:0,minHeight:0},
 draftBody:{gap:10,padding:12},
 draftAction:{padding:12,paddingTop:8,borderTopWidth:1,borderTopColor:palette.borderSoft},
 workspace:{flexGrow:1,borderRadius:12,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface,overflow:'hidden'},
 role:{position:'absolute',bottom:40,left:8,maxWidth:'92%'},
 strong:{fontSize:14,lineHeight:20,fontWeight:'700',color:palette.ink},
 caption:{fontSize:12,lineHeight:17,color:palette.muted},
 map:{flexGrow:1,position:'relative'},
 photo:{width:'100%',aspectRatio:1.5,borderRadius:10},
 readout:{gap:4,padding:12,borderRadius:10,borderWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.canvas},
 states:{flexDirection:'row',flexWrap:'wrap',gap:6},
 option:{minHeight:46,minWidth:58,flexGrow:1,justifyContent:'center',alignItems:'center',paddingHorizontal:6,paddingVertical:5,backgroundColor:palette.canvas,borderRadius:10,borderWidth:1,borderColor:palette.border},
 selected:{borderColor:palette.blue,backgroundColor:palette.blueSoft},
 optionLabel:{fontSize:14,fontWeight:'600',color:palette.ink},
 activeLabel:{fontWeight:'700',color:palette.bluePressed},
 percent:{flexDirection:'row',gap:8,alignItems:'flex-end'},
 unit:{lineHeight:50},
 input:{minWidth:118,textAlign:'center',fontWeight:'700'},
});
