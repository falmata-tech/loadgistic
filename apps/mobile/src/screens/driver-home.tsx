import {PracticeEntry} from '../components/practice-entry';
import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import {capacityCoverageLabel} from '../../../../src/lib/capacity-coverage-label.js';
import {capacitySharingLabel,capacitySharingMode} from '../../../../src/lib/capacity-sharing';
import {availableSpacePercent,plannedSpaceSummary,routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {locationSourceKind,locationSourceLabel} from '../../../../src/lib/location-source.js';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {useEffect,useMemo,useRef,useState} from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {currentCapacityLocation,type CapacityTruck,type CapacityWorkspace} from '../api/capacity';
import {useAccountQuery} from '../hooks/account-query';
import {useCapacityLocation} from '../hooks/capacity-location';
import {useLanguage} from '../localization/provider';
import {locationAreaLabel} from '../localization/location-copy';
import {useAccount} from '../session/provider';
import {workspaceCapabilities} from '../navigation/destinations';
import {currentDrivingTruck} from '../navigation/current-driving-pair';
import {AppIcon,type IconName} from '../components/app-icon';
import {AppLink} from '../components/app-link';
import { Button, Copy, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import {capacityStatusPresentation} from '../theme/capacity-status-presentation';
import {TrackingMap} from '../components/tracking-map';
import type {TrackingArea} from '../location/tracking-area';
import {Map,Camera} from '../components/map-platform';
import {mapStyle} from '../components/map-style';
import {CapacityEditor} from './manage-capacity';
import {TripPlanEditor} from '../components/trip-plan';
import {CargoSpacePhoto} from '../components/cargo-space-photo';
import {cargoPhotoCollectionPath} from '../api/cargo-space-photo-path';
import {DriverLocationEditor} from '../components/driver-location-editor';
import RegularService from './regular-service';
import type {MapCoverage} from '../components/tracking-map';
import {coverageGeometry} from '../map/coverage-preview';

export function DriverHome({active=true}:{active?:boolean}){
 const {t}=useLanguage(),account=useAccount();
 const {data,error,reload,reloadConfirmed,refresh}=useAccountQuery<CapacityWorkspace>('/api/mobile/capacity');
 const [wasActive,setWasActive]=useState(active);
 const [checkingAssignment,setCheckingAssignment]=useState(false);
 // Manage vehicles can change the driving pair while this map stays mounted.
 if(wasActive!==active){
  setWasActive(active);
  setCheckingAssignment(active);
 }
 const assignmentPending=active&&(!wasActive||checkingAssignment);
 useEffect(()=>{
  if(!active||!checkingAssignment)return;
  let available=true;
  void refresh().finally(()=>{if(available)setCheckingAssignment(false);});
  return()=>{available=false;};
 },[active,checkingAssignment,refresh]);
 const capabilities=workspaceCapabilities(account.session);
 const truck=currentDrivingTruck(data?.vehicles,account.session?.user.id);
 return <View style={styles.home}>
  {truck?<HomeTruck reviewEvent={data?.reviews?.find(task=>task.vehicleId===truck.id)?.eventId} key={`${truck.id}:${truck.driverId}`} truck={truck} canPublish={!!data?.canPublish} canRegular={capabilities.ownsProviderAccount} refresh={reload} confirmRefresh={reloadConfirmed} loadError={error} assignmentPending={assignmentPending}/>:<>
   <View testID="driver-home-map" style={styles.map}><EmptyMap/></View>
   <View style={styles.empty}>
    {!!error?<><ErrorText message={t(error)}/><Button message="Refresh" onPress={()=>{void reload();}}/></>:!data?<LoadingSkeleton layout="map" accessibilityLabel={t('Loading vehicle capacity')}/>:<>{!capabilities.canManageFleet?<Copy message="Ask your fleet owner to assign your vehicle."/>:<><Copy message="Choose the vehicle you drive under Manage vehicles."/><AppLink href="/account?tab=vehicles" message="Manage vehicles" style={styles.link}/></>}<PracticeEntry/></>}
   </View>
  </>}
 </View>;
}

type DriverSignal='CAPACITY'|'PLANNED'|'REGULAR'|'LOCATION'|'PHOTO'|'SHARING';

type HomeTruckProps={reviewEvent?:string;truck:CapacityTruck;canPublish:boolean;canRegular:boolean;refresh:()=>Promise<void>;confirmRefresh:()=>Promise<boolean>;loadError:string;assignmentPending:boolean};
function HomeTruck(props:HomeTruckProps){return <DriverTruck {...props}/>;}

function preferredCoverageKey({kind,places}:MapCoverage){
 const refs=places.map(place=>place.placeRef);
 const directions=[refs,[...refs].reverse()];
 const ordered=kind==='RADIUS'?directions.flatMap(direction=>direction.map((_,index)=>[...direction.slice(index),...direction.slice(0,index)])):directions;
 return kind+':'+ordered.map(order=>JSON.stringify(order)).sort()[0];
}

function DriverTruck({reviewEvent,truck,canPublish,canRegular,refresh,confirmRefresh,loadError,assignmentPending}:HomeTruckProps){
 const {t,locale}=useLanguage();
 const [signal,setSignal]=useState<{section:DriverSignal;preferredIndex:number}|null>(null),[isEditor,setIsEditor]=useState(false);
 const [saving,setSaving]=useState(false),[planning,setPlanning]=useState(false);
 const section=signal?.section,preferredIndex=signal?.preferredIndex??0;
 const savingRef=useRef(false),editorScroll=useRef<ScrollView|null>(null);
 const vehicleNumber=truck.platformNumber||truck.plate;
 const current=truck.current;
 const {regular,pairCount,itinerary}=useMemo(()=>{
  const regular:MapCoverage[]=(truck.regularServices||[]).filter(item=>item.vehicleId===truck.id&&item.driverId===truck.driverId)
   .map(item=>({id:item.id,kind:item.geometry,places:item.geometry==='ROUTE'?item.route:item.boundary,partial:false}));
  const pairCount=regular.length;
  const seen=new Set(regular.map(preferredCoverageKey));
  for(const inherited of current?.mapRoutes||[]){
   const kind=inherited.geometry||'ROUTE';
   if(inherited.kind!=='preferred'||inherited.places.length<(kind==='RADIUS'?3:2))continue;
   const item={id:inherited.id,kind,places:inherited.places,partial:false};
   const signature=preferredCoverageKey(item);
   if(seen.has(signature))continue;
   seen.add(signature);regular.push(item);
  }
  const itinerary=current?.mapRoutes?.filter(route=>route.kind==='leg');
  return {regular,pairCount,itinerary};
 },[truck.id,truck.driverId,truck.regularServices,current?.mapRoutes]);
 const photoSummary=useAccountQuery<{currentRoute?:{id:string}|null;requests:{id:string}[];routes?:{current:boolean;pending:boolean}[]}>(cargoPhotoCollectionPath(truck.id));
 const pendingPhoto=Boolean(photoSummary.data?.currentRoute&&photoSummary.data.requests.length||photoSummary.data?.routes?.some(route=>route.current&&route.pending));
 const controlsDisabled=assignmentPending||Boolean(loadError);
 const location=useCapacityLocation(truck,controlsDisabled||isEditor||section==='PHOTO',refresh);
 const availableSpace=availableSpacePercent(current?.status,current?.availablePercent,current?.availablePercentReportedAt);
 const status=!current?t('No capacity published yet'):current.status==='OFF_DUTY'?t('Off Duty'):availableSpace===null?t('Available space not reported'):t('Available space: {percent}%',{percent:availableSpace});
 const preferred=regular[preferredIndex]??regular[0];
 const preferredLabel=capacityCoverageLabel('preferred',preferred?.kind,preferred?.places)||'Preferred route';
 const regularLabel=capacityCoverageLabel('preferred',regular[0]?.kind,regular[0]?.places)||'Preferred route';
 const sourceKind=locationSourceKind(truck.publishedLocationSource),reportedSource=sourceKind==='GPS'||sourceKind==='MOBILE'||sourceKind==='EXAMPLE'?sourceKind:null;
 const currentLocation=currentCapacityLocation(truck);
 const reportedLocation:TrackingArea|null=reportedSource&&currentLocation?.coordinate?{latitude:currentLocation.coordinate[1],longitude:currentLocation.coordinate[0],radius:currentLocation.radius,area:currentLocation.area,updatedAt:currentLocation.updatedAt,source:reportedSource,...(truck.locationIsDemo?{demo:true as const}:{})}:null;
 const coverage=current?.availabilityGeometry==='ROUTE'&&current.status!=='OFF_DUTY'?{kind:'ROUTE' as const,places:current.route,partial:current.status==='PARTIAL'}:undefined;
 const canPlan=Boolean(canPublish&&truck.driverId&&current&&current.status!=='OFF_DUTY');
 const reviewItinerary=useMemo(()=>itinerary?.filter(route=>coverageGeometry('ROUTE',route.places)),[itinerary]);
 const canOpenPlan=canPlan||Boolean(reviewItinerary?.length);
 const routeEnded=useTripTimeReached(canPlan&&coverage&&coverage.places.length>=2?current?.journeyEndAt:null);
 const color=(capacityStatusPresentation[current?.status as keyof typeof capacityStatusPresentation]??capacityStatusPresentation.OFF_DUTY).text;
 const canQuickLocate=truck.canLocate&&(truck.selectedLocationSource===undefined||truck.selectedLocationSource==='MOBILE');
 const canEditRegular=canRegular&&!!truck.driverId&&preferredIndex===0&&(pairCount>0||regular.length===0);
 const capacityLabel=canPublish?'Current capacity':'Duty status';
 const plannedTitle=(itinerary?.length||0)>1?'Planned routes':'Planned route';
 const title=section==='PHOTO'?'Current trip photo':section==='REGULAR'?preferredLabel:section==='LOCATION'?'Vehicle location':section==='SHARING'?'Who can see it?':section==='PLANNED'||planning?plannedTitle:capacityLabel;
 function open(signal:DriverSignal,index=0){
  if(controlsDisabled||section||savingRef.current)return;
  setIsEditor(false);setPlanning(false);setSignal(value=>value??{section:signal,preferredIndex:index});
 }
 function close(){
  if(savingRef.current)return;
  if(section==='PHOTO')void photoSummary.refresh();
  setIsEditor(false);setSignal(null);
 }
 function saved(){
  setIsEditor(false);setSignal(null);void refresh();
 }
 function changeBusy(value:boolean){savingRef.current=value;setSaving(value);}
 function edit(){setIsEditor(true);editorScroll.current?.scrollTo({y:0,animated:false});}
 const hidden=signal!==null&&!assignmentPending;
 return <>
  <View style={styles.capacitySummary} aria-hidden={hidden} importantForAccessibility={hidden?'no-hide-descendants':'auto'} accessibilityElementsHidden={hidden}>
    {assignmentPending?<Text accessibilityLiveRegion="polite" style={styles.small}>{t('Loading vehicle capacity')}</Text>:<>
     <Text accessibilityLiveRegion="polite" style={[styles.status,{color}]}>{status}</Text>
     {current?<Text style={styles.small}>{localizedSavedUpdate(current.updatedAt,t)}</Text>:null}
    </>}
  </View>
  <View testID="driver-home-map" style={styles.map} aria-hidden={hidden} importantForAccessibility={hidden?'no-hide-descendants':'auto'} accessibilityElementsHidden={hidden}>
   {reportedLocation||coverage||regular.length||itinerary?.some(route=>route.places.length>=2)?<TrackingMap fill driverHome additionalRoutes={itinerary} regular={regular} vehicleConfiguration={truck.configuration||'Vehicle'} location={reportedLocation} coverage={coverage}
    truckPressLabel="Vehicle location" onTruckPress={controlsDisabled?undefined:()=>open('LOCATION')} onLocationPress={controlsDisabled?undefined:()=>open('LOCATION')}
    onCapacityPress={controlsDisabled?undefined:()=>open('CAPACITY')} onPlannedPress={controlsDisabled||!canOpenPlan?undefined:()=>open('PLANNED')} onPreferredPress={controlsDisabled?undefined:index=>open('REGULAR',index)}/>:<EmptyMap/>}
   <View style={styles.mapOverlay} pointerEvents="box-none">
    <View style={styles.actions} pointerEvents="box-none"><ScrollView style={styles.rail} contentContainerStyle={styles.railContent} showsVerticalScrollIndicator>
     <GroupButton label={capacityLabel} icon="truck" disabled={controlsDisabled} onPress={()=>open('CAPACITY')}/>
     {canOpenPlan&&<GroupButton label={routeEnded?'Review route timing':'Planned route'} icon="calendar" disabled={controlsDisabled} onPress={()=>open('PLANNED')}/>}
     {(reportedLocation||truck.canLocate||truck.canSetPhoneLocation)&&<GroupButton label="Location" attention={location.error?'Could not save vehicle location. Please try again.':undefined} icon="pin" disabled={controlsDisabled} onPress={()=>open('LOCATION')}/>}
     {(regular.length>0||canRegular&&!!truck.driverId)&&<GroupButton label={regularLabel} icon="repeat" disabled={controlsDisabled} onPress={()=>open('REGULAR')}/>}
     {coverage&&coverage.places.length>=2&&<GroupButton label={pendingPhoto?'Photo requested':'Current trip photo'} icon="camera" disabled={controlsDisabled} onPress={()=>open('PHOTO')}/>}
     {(current||canRegular)&&<GroupButton label="Who can see it?" icon="users" disabled={controlsDisabled} onPress={()=>open('SHARING')}/>}
    </ScrollView></View>
    {!!loadError&&<View style={styles.dock}><View style={styles.error}><ErrorText message={t(loadError)}/><Button secondary compact message="Refresh" onPress={()=>{void refresh();}}/></View></View>}
   </View>
  </View>
  <Modal visible={hidden} transparent animationType="slide" onRequestClose={close}>
   <KeyboardAvoidingView behavior="padding" enabled={isEditor&&section==='CAPACITY'} style={{flex:1}}>
   <SafeAreaView style={styles.backdrop}>
    <View style={styles.sheet} accessibilityViewIsModal>
     <View style={styles.sheetHeader}>
      <View style={styles.sheetIdentity}>
       <Text accessibilityRole="header" style={styles.truckName}>{t(title)}</Text>
       {isEditor&&<Text numberOfLines={2} style={styles.small}><Text style={truck.platformNumber?styles.number:undefined}>{vehicleNumber}</Text>{vehicleNumber?' · ':''}{truck.label}</Text>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} accessibilityState={{disabled:saving}} disabled={saving} onPress={close} style={styles.iconButton}><AppIcon name="close" color={palette.blue}/></Pressable>
     </View>
     {isEditor&&section==='CAPACITY'?<CapacityEditor persistentActions scrollRef={editorScroll} confirmRefresh={confirmRefresh} refreshPlan={refresh} reviewEvent={reviewEvent} section={canPublish&&truck.location?'CAPACITY':'HOME'} showJourneyTimesInitially={routeEnded} showClose={false} truck={truck} canPublish={canPublish} onPlanningChange={setPlanning} onBusy={changeBusy} onSaved={saved} onCancel={close}/>:<ScrollView ref={editorScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.editor}>
      {section==='PHOTO'&&<CargoSpacePhoto vehicleId={truck.id} assignedDriverId={truck.driverId} canRemove={canRegular} inSheet onBusyChange={changeBusy}/>}
      {isEditor&&section==='REGULAR'&&canEditRegular&&<RegularService embedded startEditing vehicleId={truck.id} expectedDriverId={truck.driverId} confirmRefresh={confirmRefresh} onBusy={changeBusy} onSaved={saved}/>}
      {isEditor&&section==='LOCATION'&&truck.canSetPhoneLocation&&<DriverLocationEditor truck={truck} onBusy={changeBusy} onSaved={saved}/>}
      {section==='PLANNED'&&canPlan&&<TripPlanEditor vehicle={truck.id} currentEndsAt={current?.journeyEndAt} open showHeading={false} showClose={false} onOpenChange={close} onCurrent={()=>{setSignal({section:'CAPACITY',preferredIndex:0});edit();}} onBusy={changeBusy} onStart={saved} onUpdate={refresh}/>}
      {section==='PLANNED'&&!canPlan&&reviewItinerary?.map((route,index)=>{
       const departure=routeReportTime(route.starts,locale),arrival=routeReportTime(route.ends,locale),estimateUpdated=routeReportTime(route.spaceUpdatedAt,locale);
       return <View key={route.id||index} style={styles.readout}>
        {(reviewItinerary.length>1)&&<Text style={styles.readoutTitle}>{t('Planned route')} {index+1}</Text>}
        <Text style={styles.readoutTitle}>{plannedSpaceSummary(route.reserved,t)}</Text>
        {departure?<Copy>{t('Departs {time} EAT',{time:departure})}</Copy>:null}
        {arrival?<Copy>{t('Arrives {time} EAT',{time:arrival})}</Copy>:null}
        {!departure&&!arrival?<Copy message="Dates not provided"/>:null}
        <Copy>{route.places.map(place=>place.label).join(' → ')}</Copy>
        {typeof route.inquiries==='boolean'?<Copy message={route.inquiries?'Open to freight inquiries':'Route information only'}/>:null}
        {estimateUpdated?<Text style={styles.small}>{t('Estimate updated {time} EAT',{time:estimateUpdated})}</Text>:null}
       </View>;
      })}

      {!isEditor&&section==='CAPACITY'&&<>
       <View style={styles.readout}>
        <Text style={[styles.status,{color}]}>{status}</Text>
        {current&&<Text style={styles.small}>{localizedSavedUpdate(current.updatedAt,t)}</Text>}
       </View>
       {!!coverage&&coverage.places.length>=2&&<View style={styles.readout}><Text style={styles.readoutTitle}>{t('Current route')}</Text><Copy>{coverage.places.map(place=>place.label).join(' → ')}</Copy></View>}
       {Boolean(reviewEvent)&&canPublish&&<Copy message="Review available space after loading"/>}
       {!canPublish&&<Copy message="Your fleet owner manages capacity. You can share location and change your duty status."/>}
       <Button message={canPublish?(current?'Edit current capacity':'Set capacity'):'Update duty status'} onPress={edit}/>
      </>}
      {!isEditor&&section==='REGULAR'&&<>
       {preferred?<Copy>{preferred.places.map(place=>place.label).join(preferred.kind==='ROUTE'?' ↔ ':' · ')}</Copy>:<Copy message="No preferred route or area published."/>}
       {canEditRegular&&<Button message={preferred?.kind==='RADIUS'?'Edit preferred area':preferred?'Edit preferred route':'Add preferred route'} onPress={edit}/>}
      </>}
      {!isEditor&&section==='LOCATION'&&<>
       <View style={styles.readout}>
        <Text style={styles.readoutTitle}>{reportedLocation?locationAreaLabel(reportedLocation.area,t):t(truck.selectedLocationSource===null?'Choose GPS or Phone':'No driver location shared yet')}</Text>
        {reportedLocation&&<>
         <Copy>{[reportedSource&&t(locationSourceLabel(reportedSource)),t('{radius} km radius',{radius:reportedLocation.radius})].filter(Boolean).join(' · ')}</Copy>
         <Text style={styles.small}>{localizedSavedUpdate(reportedLocation.updatedAt,t,'location')}</Text>
        </>}
       </View>
       <Copy message="Location is approximate, not exact."/>
       <ErrorText message={location.error}/>
       {canQuickLocate&&<Button message={reportedLocation?'Refresh vehicle location':'Share vehicle location'} busy={location.busy} onPress={()=>{void location.shareLocation();}}/>}
       {truck.canSetPhoneLocation&&<Button secondary={canQuickLocate} message="Edit location source" onPress={edit}/>}
      </>}
      {section==='SHARING'&&<>
       <View style={styles.readout}><Text style={styles.readoutTitle}>{truck.externallyShareable===false?t('Private vehicle'):current&&current.status!=='OFF_DUTY'?t(capacitySharingLabel(capacitySharingMode(current.sharingMode))):status}</Text><Copy message={truck.externallyShareable===false?'Sharing is paused until this vehicle is live and its required documents are verified.':'Only selected partners can see your private capacity and location updates.'}/></View>
       {canRegular&&<AppLink href="/network" message="Manage vehicle sharing" style={styles.link} onPress={close}/>}
      </>}
     </ScrollView>}
    </View>
   </SafeAreaView>
   </KeyboardAvoidingView>
  </Modal>
 </>;
}
function GroupButton({label,attention,icon,disabled,onPress}:{label:string;attention?:string;icon:IconName;disabled:boolean;onPress:()=>void}){
 const {t}=useLanguage();
 return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} accessibilityHint={attention?t(attention):undefined} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.group,disabled&&styles.disabled]}>
  <AppIcon name={icon} size={20} color={palette.blue}/>
  <Text style={styles.groupText}>{t(label)}</Text>
 </Pressable>;
}

function EmptyMap(){return <Map style={{flex:1}} androidView="texture" mapStyle={mapStyle} attribution><Camera initialViewState={{center:[38.74,9.03],zoom:5}}/></Map>;}
const styles=StyleSheet.create({
 rail:{flexGrow:0,flexShrink:1,width:90},railContent:{gap:6,padding:3},group:{width:84,minHeight:46,paddingHorizontal:5,paddingVertical:5,backgroundColor:'rgba(255,255,255,.98)',borderRadius:12,borderWidth:1,borderColor:palette.border,flexDirection:'column',alignItems:'center',justifyContent:'center',gap:2,boxShadow:'0px 2px 8px rgba(23,44,70,.13)'},groupText:{fontSize:11,fontWeight:'700',color:palette.ink,textAlign:'center'},
 disabled:{opacity:.64},
 home:{flex:1,backgroundColor:'#fff'},map:{flex:1,minHeight:0,position:'relative'},
 truckName:{fontSize:17,fontWeight:'700',color:palette.ink},small:{fontSize:12,lineHeight:18,color:palette.muted},number:{fontWeight:'700',color:palette.blue},status:{fontSize:14,lineHeight:19,fontWeight:'700'},
 capacitySummary:{paddingHorizontal:12,paddingVertical:6,borderBottomWidth:1,borderColor:palette.border,flexDirection:'row',flexWrap:'wrap',alignItems:'baseline',gap:5},
 readout:{gap:4,padding:12,borderRadius:10,borderWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.canvas},readoutTitle:{color:palette.ink,fontSize:15,fontWeight:'700'},
 mapOverlay:{...StyleSheet.absoluteFill},dock:{position:'absolute',left:12,right:108,bottom:12,gap:6},actions:{position:'absolute',right:9,top:6,bottom:18,justifyContent:'center',alignItems:'flex-end'},
 error:{backgroundColor:palette.surface,borderWidth:1,borderColor:'#fee2e2',padding:8,borderRadius:9,gap:6},empty:{position:'absolute',bottom:20,left:16,right:16,backgroundColor:palette.surface,borderRadius:16,padding:16,gap:12,borderWidth:1,borderColor:palette.border},link:{color:palette.blue,fontSize:16,fontWeight:'700',paddingVertical:12},
 sheetIdentity:{flex:1,minWidth:0},

 backdrop:{flex:1,backgroundColor:'rgba(23,44,70,.16)',justifyContent:'flex-end',paddingHorizontal:8,paddingTop:16},sheet:{maxHeight:'94%',width:'100%',maxWidth:640,alignSelf:'center',backgroundColor:'#fff',borderRadius:20,overflow:'hidden',flexShrink:1},sheetHeader:{flexDirection:'row',alignItems:'center',gap:10,padding:16,borderBottomWidth:1,borderColor:palette.border},iconButton:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'},editor:{padding:18,gap:14,paddingBottom:28}
});
