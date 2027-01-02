import {FleetShifts} from '../components/fleet-shifts';
import {DriverActiveTracking} from '../components/driver-active-tracking';
import {RouteStops} from '../components/route-stops';
import {locationWarning} from '../location/freshness';
import {phoneCapacityRadius} from '../location/foreground-capacity';
import {PracticeEntry} from '../components/practice-entry';
import {ReportedOperations} from '../components/dispatch-updates';
import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import {localCoverage} from '../map/local-coverage';
import {capacityCoverageLabel} from '../../../../src/lib/capacity-coverage-label.js';
import {capacityRouteStyle} from '../../../../src/lib/capacity-route-style.js';
import {capacitySharingLabel,capacitySharingMode} from '../../../../src/lib/capacity-sharing';
import {availableSpacePercent,emptyShipmentPreferenceLabel,plannedSpaceSummary,routeReportTime} from '../../../../src/lib/capacity-space-estimate.js';
import {locationSourceKind,locationSourceLabel} from '../../../../src/lib/location-source.js';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {useEffect,useMemo,useRef,useState} from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {currentCapacityLocation,currentStopLabel,type CapacityTruck,type CapacityWorkspace} from '../api/capacity';
import {useAccountQuery} from '../hooks/account-query';
import {useCapacityLocation} from '../hooks/capacity-location';
import {useLanguage} from '../localization/provider';
import {locationAreaLabel} from '../localization/location-copy';
import {useAccount} from '../session/provider';
import {workspaceCapabilities} from '../navigation/destinations';
import {currentDrivingTruck} from '../navigation/current-driving-pair';
import {AppIcon} from '../components/app-icon';
import {useSheetViewport} from '../components/map-filter-sheet';
import {DriverSignalRail,type DriverSignal} from '../components/driver-signal-rail';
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
 const adding=capabilities.canManageFleet&&data?.vehicles.length===0;
 return <View style={styles.home}>
  {truck?<HomeTruck active={active} reviewEvent={data?.reviews?.find(task=>task.vehicleId===truck.id)?.eventId} key={`${truck.id}:${truck.driverId}`} truck={truck} canPublish={!!data?.canPublish} canRegular={capabilities.ownsProviderAccount} refresh={reload} confirmRefresh={reloadConfirmed} loadError={error} assignmentPending={assignmentPending}/>:<>
   <View testID="driver-home-map" style={styles.map}><EmptyMap/></View>
   <View style={styles.empty}>
    {error?<><ErrorText message={t(error)}/><Button message="Refresh" onPress={()=>{void reload();}}/></>
     :!data||assignmentPending?<LoadingSkeleton layout="map" accessibilityLabel={t('Loading vehicle capacity')}/>
     :<>
      <Text accessibilityRole="header" style={styles.setupTitle}>{t(adding?'No vehicles added yet.':'No vehicle assigned')}</Text>
      <Copy message={!capabilities.canManageFleet?'Ask your fleet owner to assign your vehicle.':adding?
       'Add your vehicle to start reporting available space.':'Choose the vehicle you drive to report available space.'}/>
      {capabilities.canManageFleet&&<AppLink push href={adding?'/account?tab=vehicles&setup=add-vehicle':'/account?tab=vehicles&setup=assign-self'}
       message={adding?'Add vehicle':'Choose a vehicle'} style={styles.setupAction}/>}
      <PracticeEntry/>
     </>}
   </View>
  </>}
 </View>;
}

type HomeTruckProps={active:boolean;reviewEvent?:string;truck:CapacityTruck;canPublish:boolean;canRegular:boolean;refresh:()=>Promise<void>;confirmRefresh:()=>Promise<boolean>;loadError:string;assignmentPending:boolean};
function HomeTruck(props:HomeTruckProps){return <DriverTruck {...props}/>;}

function preferredCoverageKey({kind,places}:MapCoverage){
 const refs=places.map(place=>place.placeRef);
 const directions=[refs,[...refs].reverse()];
 const ordered=kind==='RADIUS'?directions.flatMap(direction=>direction.map((_,index)=>[...direction.slice(index),...direction.slice(0,index)])):directions;
 return kind+':'+ordered.map(order=>JSON.stringify(order)).sort()[0];
}

function preferencePlaces(item:MapCoverage){
 return item.places.map(place=>place.label).join(item.kind==='ROUTE'?' ↔ ':' · ');
}

function DriverTruck({active,reviewEvent,truck,canPublish,canRegular,refresh,confirmRefresh,loadError,assignmentPending}:HomeTruckProps){
 const {t,locale}=useLanguage();
 const [signal,setSignal]=useState<{section:DriverSignal;preferredKey?:string;fromList?:boolean}|null>(null),[isEditor,setIsEditor]=useState(false);
 const [saving,setSaving]=useState(false),[planning,setPlanning]=useState(false);
 const section=signal?.section;
 const savingRef=useRef(false),editorScroll=useRef<ScrollView|null>(null);
 const vehicleNumber=truck.platformNumber||truck.plate;
 const current=truck.current;
 const {regular,pairCount,preferences,itinerary}=useMemo(()=>{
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
  const plan=current?.mapRoutes?.find(route=>route.kind==='leg');
  const itinerary=plan?[plan]:[];
  // An inherited route can change position on refresh. Keep the open record
  // and its edit scope tied to the assignment or fleet entry that was chosen.
  let areas=0,routes=0;
  const preferences=regular.map((item,index)=>{
   const key=(index<pairCount?'pair:':'fleet:')+(item.id||preferredCoverageKey(item));
   const area=item.kind==='RADIUS',routeIndex=area?areas++:routes++;
   const style=capacityRouteStyle(area?'area':'regular',routeIndex);
   return {key,item,style,routeIndex};
  });
  return {regular,pairCount,preferences,itinerary};
 },[truck.id,truck.driverId,truck.regularServices,current?.mapRoutes]);
 const photoSummary=useAccountQuery<{currentRoute:{id:string}|null;requests:{id:string}[]}>(cargoPhotoCollectionPath(truck.id));
 const pendingPhoto=Boolean(photoSummary.data?.currentRoute?.id&&photoSummary.data.requests.length);
 const controlsDisabled=assignmentPending||Boolean(loadError);
 const [footerHeight,setFooterHeight]=useState(0);
 const location=useCapacityLocation(truck,controlsDisabled||isEditor||section==='PHOTO',refresh);
 const area=current?.capacityAreaUntil?localCoverage(current):null;
 const localEnded=useTripTimeReached(area?.until);
 const availableSpace=localEnded?null:availableSpacePercent(current?.status,current?.availablePercent,current?.availablePercentReportedAt);
 const load=emptyShipmentPreferenceLabel(availableSpace,current?.acceptedLoads);
 const stops=currentStopLabel(current);
 const status=!current?t('No capacity published yet'):localEnded?t('Availability ended'):current.status==='OFF_DUTY'?t('Off Duty'):availableSpace===null?t('Available space not reported'):t('Available space: {percent}%',{percent:availableSpace});
 const preferredIndex=signal?.preferredKey?preferences.findIndex(item=>item.key===signal.preferredKey):0;
 if(preferredIndex<0){setSignal(null);setIsEditor(false);}
 const preferred=regular[preferredIndex];
 const choosing=section==='REGULAR'&&regular.length>1&&!signal?.preferredKey&&!isEditor;
 const backToList=signal?.fromList&&regular.length>1&&!isEditor;
 const preferredLabel=capacityCoverageLabel('preferred',preferred?.kind,preferred?.places)||'Preferred route';
 const regularLabel=regular.length>1?(regular.some(item=>item.kind==='RADIUS')?'Preferred coverage':'Preferred routes'):preferredLabel;
 const sourceKind=locationSourceKind(truck.publishedLocationSource),reportedSource=sourceKind==='GPS'||sourceKind==='MOBILE'||sourceKind==='EXAMPLE'?sourceKind:null;
 const currentLocation=currentCapacityLocation(truck);
 const reportedLocation:TrackingArea|null=reportedSource&&currentLocation?.coordinate?{latitude:currentLocation.coordinate[1],longitude:currentLocation.coordinate[0],radius:currentLocation.radius,area:currentLocation.area,updatedAt:currentLocation.updatedAt,source:reportedSource,...(truck.locationIsDemo?{demo:true as const}:{})}:null;
 const markerSpace=!assignmentPending&&reportedLocation&&current&&availableSpace!==null
  ?{percent:availableSpace,updated:localizedSavedUpdate(current.updatedAt,t)}:undefined;
 const changedSource=!!reportedLocation&&!!truck.selectedLocationSource&&reportedSource!==truck.selectedLocationSource;
 const locationNotice=reportedLocation?locationWarning(reportedLocation.updatedAt):null;
 const coverage=current?.availabilityGeometry==='ROUTE'&&current.status!=='OFF_DUTY'?{kind:'ROUTE' as const,places:current.route,partial:current.status==='PARTIAL'}:undefined;
 const canPlan=Boolean(canPublish&&truck.driverId&&current&&!localEnded&&current.status!=='OFF_DUTY');
 const reviewItinerary=useMemo(()=>itinerary?.filter(route=>coverageGeometry('ROUTE',route.places)),[itinerary]);
 const canOpenPlan=canPlan||Boolean(reviewItinerary?.length);
 const routeEnded=useTripTimeReached(canPlan&&coverage&&coverage.places.length>=2?current?.journeyEndAt:null);
 const color=(capacityStatusPresentation[current?.status as keyof typeof capacityStatusPresentation]??capacityStatusPresentation.OFF_DUTY).text;
 const canQuickLocate=truck.canLocate&&(truck.selectedLocationSource===undefined||truck.selectedLocationSource==='MOBILE');
 const quickRadius=canQuickLocate?phoneCapacityRadius(truck):null;
 const showQuickRadius=quickRadius!==null&&quickRadius!==reportedLocation?.radius;
 const canEditRegular=canRegular&&!!truck.driverId&&preferredIndex===0&&(pairCount>0||regular.length===0);
 const capacityLabel=canPublish?'Current capacity':'Duty status';
 const plannedTitle='Planned route';
 const title=section==='PHOTO'?'Current trip photo':section==='REGULAR'?(choosing?regularLabel:preferredLabel):section==='LOCATION'?'Vehicle location':section==='SHARING'?'Who can see it?':section==='PLANNED'||planning?plannedTitle:capacityLabel;
 function open(signal:DriverSignal,index?:number){
  if(controlsDisabled||section||savingRef.current)return;
  const preferredKey=signal==='REGULAR'&&(index!==undefined||regular.length===1)?preferences[index??0]?.key:undefined;
  setIsEditor(false);setPlanning(false);setSignal(value=>value??{section:signal,preferredKey});
 }
 function showPreferences(){
  setSignal({section:'REGULAR'});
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
 const {animationType,maxHeight,wide}=useSheetViewport(true);
 return <>
  {!markerSpace&&<View style={styles.capacitySummary} aria-hidden={hidden} importantForAccessibility={hidden?'no-hide-descendants':'auto'} accessibilityElementsHidden={hidden}>
    {assignmentPending?<Text accessibilityLiveRegion="polite" style={styles.small}>{t('Loading vehicle capacity')}</Text>:<>
     <Text accessibilityLiveRegion="polite" style={[styles.status,{color}]}>{status}</Text>
     {current?<Text style={styles.small}>{localizedSavedUpdate(current.updatedAt,t)}</Text>:null}
    </>}
  </View>}
  <View testID="driver-home-map" style={styles.map} aria-hidden={hidden} importantForAccessibility={hidden?'no-hide-descendants':'auto'} accessibilityElementsHidden={hidden}>
   {reportedLocation||(!localEnded&&area)||coverage||regular.length>0||itinerary?.some(route=>route.places.length>=2)?<TrackingMap fill driverHome driverSpace={markerSpace} driverFooter={footerHeight?footerHeight+32:locationNotice?64:0} focus={choosing?undefined:section} preferredIndex={preferredIndex} additionalRoutes={itinerary} regular={regular} vehicleConfiguration={truck.configuration||'Vehicle'} location={reportedLocation} coverage={coverage} workArea={localEnded?null:area}
    truckPressLabel="Vehicle location" onTruckPress={controlsDisabled?undefined:()=>open('LOCATION')} onLocationPress={controlsDisabled?undefined:()=>open('LOCATION')}
    onCapacityPress={controlsDisabled?undefined:()=>open('CAPACITY')} onPlannedPress={controlsDisabled||!canOpenPlan?undefined:()=>open('PLANNED')} onPreferredPress={controlsDisabled?undefined:index=>open('REGULAR',index)}/>:<EmptyMap/>}
   <View style={styles.mapOverlay} pointerEvents="box-none">
    <DriverSignalRail open={open} disabled={controlsDisabled} capacityLabel={capacityLabel}
     plannedLabel={canOpenPlan?(routeEnded?'Review route timing':'Planned route'):undefined}
     showLocation={Boolean(reportedLocation||truck.canLocate||truck.canSetPhoneLocation)} locationError={!!location.error}
     preferredLabel={regular.length>0||canRegular&&truck.driverId?regularLabel:undefined}
     photoLabel={coverage&&coverage.places.length>=2?(pendingPhoto?'Photo requested':'Current trip photo'):undefined}
     showSharing={Boolean(current||canRegular)}/>
    <View pointerEvents="box-none" style={styles.notice} onLayout={event=>setFooterHeight(Math.ceil(event.nativeEvent.layout.height))}>
     {active&&!controlsDisabled&&<FleetShifts scope={{vehicleId:truck.id}}/>}
     {active&&!controlsDisabled&&<DriverActiveTracking actorId={truck.driverId} vehicleId={truck.id}/>}
     {locationNotice&&!controlsDisabled&&<View pointerEvents="none"><Text style={styles.oldLocation}>{t(locationNotice)}</Text></View>}
    </View>
    {!!loadError&&<View style={styles.dock}><View style={styles.error}><ErrorText message={t(loadError)}/><Button secondary compact message="Refresh" onPress={()=>{void refresh();}}/></View></View>}
   </View>
  </View>
  <Modal visible={hidden} transparent animationType={animationType} onRequestClose={backToList?showPreferences:close}>
   <KeyboardAvoidingView behavior="padding" enabled={isEditor&&section==='CAPACITY'} style={{flex:1}}>
   <View style={[styles.backdrop,wide&&styles.center]}>
    <SafeAreaView edges={['left','right','bottom']} style={[styles.sheet,wide&&styles.wide,{maxHeight}]} accessibilityViewIsModal>
     <View style={styles.sheetHeader}>
      {backToList&&<Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={showPreferences} style={styles.iconButton}><AppIcon name="back" color={palette.blue}/></Pressable>}
      <View style={styles.sheetIdentity}>
       <Text accessibilityRole="header" style={styles.truckName}>{t(title)}</Text>
       {isEditor&&<Text numberOfLines={2} style={styles.small}><Text style={truck.platformNumber?styles.number:undefined}>{vehicleNumber}</Text>{vehicleNumber?' · ':''}{truck.label}</Text>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} accessibilityState={{disabled:saving}} disabled={saving} onPress={close} style={styles.iconButton}><AppIcon name="close" color={palette.blue}/></Pressable>
     </View>
     {isEditor&&section==='CAPACITY'?<CapacityEditor persistentActions showPlanShortcut={routeEnded||!canOpenPlan} scrollRef={editorScroll} confirmRefresh={confirmRefresh} refreshPlan={refresh} reviewEvent={reviewEvent} section={canPublish&&truck.location?'CAPACITY':'HOME'} showJourneyTimesInitially={routeEnded} showClose={false} truck={truck} canPublish={canPublish} onPlanningChange={setPlanning} onBusy={changeBusy} onSaved={saved} onCancel={close}/>:<ScrollView ref={editorScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.editor}>
      {section==='PHOTO'&&<CargoSpacePhoto vehicleId={truck.id} assignedDriverId={truck.driverId} canRemove={canRegular} inSheet onBusyChange={changeBusy}/>}
      {isEditor&&section==='REGULAR'&&canEditRegular&&<RegularService embedded startEditing vehicleId={truck.id} expectedDriverId={truck.driverId} confirmRefresh={confirmRefresh} onBusy={changeBusy} onSaved={saved}/>}
      {isEditor&&section==='LOCATION'&&truck.canSetPhoneLocation&&<DriverLocationEditor truck={truck} onBusy={changeBusy} onSaved={saved}/>}
      {section==='PLANNED'&&canPlan&&<TripPlanEditor vehicle={truck.id} currentEndsAt={current?.journeyEndAt} open showHeading={false} showClose={false} onOpenChange={close} onCurrent={()=>{setSignal({section:'CAPACITY'});edit();}} onBusy={changeBusy} onStart={saved} onUpdate={refresh}/>}
      {section==='PLANNED'&&!canPlan&&reviewItinerary?.map((route,index)=>{
       const departure=routeReportTime(route.starts,locale),arrival=routeReportTime(route.ends,locale),estimateUpdated=routeReportTime(route.spaceUpdatedAt,locale);
       return <View key={route.id||index} style={styles.readout}>
        <Text style={styles.readoutTitle}>{plannedSpaceSummary(route.reserved,t)}</Text>
        {departure?<Copy>{t('Departs {time} EAT',{time:departure})}</Copy>:null}
        {arrival?<Copy>{t('Arrives {time} EAT',{time:arrival})}</Copy>:null}
        {!departure&&!arrival?<Copy message="Dates not provided"/>:null}
        <RouteStops compact kind="leg" stops={route.places.map(place=>place.label)}/>
        {typeof route.inquiries==='boolean'?<Copy message={route.inquiries?'Open to freight inquiries':'Route information only'}/>:null}
        {estimateUpdated?<Text style={styles.small}>{t('Estimate updated {time} EAT',{time:estimateUpdated})}</Text>:null}
       </View>;
      })}

      {!isEditor&&section==='CAPACITY'&&<>
       <View style={styles.readout}>
        <Text style={[styles.status,{color}]}>{status}</Text>
        {load?<Copy>{t(load)}</Copy>:null}
        {stops?<Copy>{t(stops)}</Copy>:null}
        {!!current?.operationsUntil&&!localEnded&&<ReportedOperations saved={current}/>}
        {current&&<Text style={styles.small}>{localizedSavedUpdate(current.updatedAt,t)}</Text>}
       </View>
       {area&&<View style={styles.readout}><Text style={styles.readoutTitle}>{t('Local availability')}</Text>
        <Copy>{area.label} · {area.km}{t(' km')}</Copy>
        <Copy>{localEnded?t('Availability ended'):t('Available until {time} EAT',{time:routeReportTime(area.until,locale)})}</Copy></View>}
       {!!coverage&&coverage.places.length>=2&&<View style={styles.readout}><Text style={styles.readoutTitle}>{t('Current route')}</Text><RouteStops compact kind="current" stops={coverage.places.map(place=>place.label)}/></View>}
       {Boolean(reviewEvent)&&canPublish&&<Copy message="Review available space after loading"/>}
       {!canPublish&&<Copy message="Your fleet owner manages capacity. You can share location and change your duty status."/>}
       <Button message={canPublish?(current?'Edit current capacity':'Set capacity'):'Update duty status'} onPress={edit}/>
      </>}
      {choosing&&preferences.map(({item,key:preferredKey,style,routeIndex})=>{
       const label=t(style.label),places=preferencePlaces(item);
       return <Pressable key={preferredKey} accessibilityRole="button" accessibilityLabel={label+' · '+places}
        disabled={controlsDisabled} onPress={()=>setSignal({section:'REGULAR',preferredKey,fromList:true})}
        style={[styles.preferenceRow,{borderLeftColor:style.color}]}>
        <View style={styles.sheetIdentity}><Text style={styles.readoutTitle}>{label}</Text>{item.kind==='RADIUS'?<Text style={styles.small}>{places}</Text>:<RouteStops compact kind="regular" routeIndex={routeIndex} stops={item.places.map(place=>place.label)}/>}</View>
        <AppIcon name="next" size={18} color={style.color}/>
       </Pressable>;
      })}
      {!isEditor&&section==='REGULAR'&&!choosing&&<>
       {preferred?.kind==='ROUTE'?<RouteStops compact kind="regular" routeIndex={preferences[preferredIndex]?.routeIndex} stops={preferred.places.map(place=>place.label)}/>:preferred?<Copy>{preferencePlaces(preferred)}</Copy>:<Copy message="No preferred route or area published."/>}
       {canEditRegular&&<Button message={preferred?.kind==='RADIUS'?'Edit preferred area':preferred?'Edit preferred route':'Add preferred route'} onPress={edit}/>}
      </>}
      {!isEditor&&section==='LOCATION'&&<>
       <View style={styles.readout}>
        {reportedLocation&&(changedSource||showQuickRadius)&&<Text style={styles.small}>{t('Last reported area')}</Text>}
        <Text style={styles.readoutTitle}>{reportedLocation?locationAreaLabel(reportedLocation.area,t):t(truck.selectedLocationSource===null?'Choose GPS or Phone':'No driver location shared yet')}</Text>
        {reportedLocation&&<>
         <Text style={styles.locationDetail}>{[reportedSource&&t(locationSourceLabel(reportedSource)),t('{radius} km radius',{radius:reportedLocation.radius})].filter(Boolean).join(' · ')}</Text>
         <Text style={styles.small}>{localizedSavedUpdate(reportedLocation.updatedAt,t,'location')}</Text>
        </>}
       </View>
       <View style={{gap:4}}>
        {changedSource?<Text style={styles.locationDetail}>{[t('Location source'),t(locationSourceLabel(truck.selectedLocationSource!)),
         showQuickRadius&&t('{radius} km radius',{radius:quickRadius})].filter(Boolean).join(' · ')}</Text>
         :showQuickRadius&&<Text style={styles.locationDetail}>{t('Location privacy radius')} · {quickRadius} {t('km')}</Text>}
        <Text style={styles.small}>{t('Location is approximate, not exact.')}</Text>
       </View>
       <ErrorText message={location.error}/>
       {canQuickLocate&&<Button compact message={changedSource?'Update from this phone':reportedLocation?'Refresh vehicle location':'Share vehicle location'} busy={location.busy} onPress={()=>{void location.shareLocation();}}/>}
       {truck.canSetPhoneLocation&&<Button compact secondary={canQuickLocate} message="Edit location source" onPress={edit}/>}
      </>}
      {section==='SHARING'&&<>
       <View style={styles.readout}><Text style={styles.readoutTitle}>{truck.externallyShareable===false?t('Private vehicle'):current&&current.status!=='OFF_DUTY'?t(capacitySharingLabel(capacitySharingMode(current.sharingMode))):status}</Text><Copy message={truck.externallyShareable===false?'Sharing is paused until this vehicle is live and its required documents are verified.':'Only selected partners can see your private capacity and location updates.'}/></View>
       {canRegular&&<AppLink href={`/network?view=vehicles&vehicle=${encodeURIComponent(truck.id)}`} message="Manage vehicle sharing" style={styles.link} onPress={close}/>}
      </>}
     </ScrollView>}
    </SafeAreaView>
   </View>
   </KeyboardAvoidingView>
  </Modal>
 </>;
}
function EmptyMap(){return <Map style={{flex:1}} androidView="texture" mapStyle={mapStyle} attribution><Camera initialViewState={{center:[38.74,9.03],zoom:5}}/></Map>;}
const styles=StyleSheet.create({
 home:{flex:1,backgroundColor:'#fff'},map:{flex:1,minHeight:0,position:'relative'},
 truckName:{fontSize:17,fontWeight:'700',color:palette.ink},small:{fontSize:12,lineHeight:18,color:palette.muted},number:{fontWeight:'700',color:palette.blue},status:{fontSize:14,lineHeight:19,fontWeight:'700'},
 notice:{position:'absolute',bottom:30,left:10,right:10,alignItems:'flex-start',gap:5},
 oldLocation:{color:palette.ink,fontSize:12,fontWeight:'700',paddingHorizontal:6,paddingVertical:2,borderRadius:5,backgroundColor:palette.canvas},
 capacitySummary:{paddingHorizontal:12,paddingVertical:6,borderBottomWidth:1,borderColor:palette.border,flexDirection:'row',flexWrap:'wrap',alignItems:'baseline',gap:5},
 readout:{gap:4,padding:12,borderRadius:10,borderWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.canvas},readoutTitle:{color:palette.ink,fontSize:15,fontWeight:'700'},
 locationDetail:{fontSize:13,lineHeight:19,color:palette.ink,fontWeight:'600'},
 mapOverlay:{...StyleSheet.absoluteFill},dock:{position:'absolute',left:12,right:12,bottom:12,gap:6},
 error:{backgroundColor:palette.surface,borderWidth:1,borderColor:'#fee2e2',padding:8,borderRadius:9,gap:6},
 empty:{position:'absolute',bottom:42,left:14,right:14,backgroundColor:palette.surface,borderRadius:16,padding:16,gap:8,borderWidth:1,borderColor:palette.border},
 setupTitle:{fontSize:17,lineHeight:22,fontWeight:'700',color:palette.ink},
 setupAction:{backgroundColor:palette.blue,color:'#fff',textAlign:'center',fontSize:15,fontWeight:'700',lineHeight:20,padding:12,borderRadius:10,overflow:'hidden',marginTop:4},
 link:{color:palette.blue,fontSize:16,fontWeight:'700',paddingVertical:12},
 sheetIdentity:{flex:1,minWidth:0},
 preferenceRow:{minHeight:48,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:8,borderWidth:1,borderLeftWidth:3,borderColor:palette.borderSoft,borderRadius:9},

 backdrop:{flex:1,backgroundColor:'rgba(11,29,58,.24)',justifyContent:'flex-end'},
 center:{justifyContent:'center',paddingHorizontal:16},
 sheet:{width:'100%',alignSelf:'center',backgroundColor:palette.surface,borderTopLeftRadius:18,borderTopRightRadius:18,overflow:'hidden',flexShrink:1},
 wide:{maxWidth:600,borderRadius:16},
 sheetHeader:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,paddingVertical:6,borderBottomWidth:1,borderColor:palette.border},
 iconButton:{width:44,height:44,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:'#eaf1ff'},
 editor:{padding:14,gap:12,paddingBottom:20}
});
