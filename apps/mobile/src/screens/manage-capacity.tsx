import {localCoverage} from '../map/local-coverage';
import {RouteStops} from '../components/route-stops';
import {locationWarning} from '../location/freshness';
import {capacitySetupSteps,nextCapacitySetup} from '../../../../src/lib/capacity-setup.js';
import {dispatchUpdateInput,type DispatchDraft} from '../api/dispatch-updates';
import {DispatchUpdateFields,ReportedOperations} from '../components/dispatch-updates';
import {capacityJourneyInput,capacityJourneyTime,capacityJourneyWindow} from '../../../../src/lib/capacity-journey.js';
import {useTripTimeReached} from '../../../../src/lib/use-trip-time-reached';
import {TripPlanEditor} from '../components/trip-plan';
import {JourneyTimeFields} from '../components/journey-time-fields';
import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import {capacityCoverageLabel} from '../../../../src/lib/capacity-coverage-label.js';
import {CapacityCoverageIndicators} from '../components/capacity-coverage-indicators';
import {capacitySharingMode,capacitySharingLabel} from '../../../../src/lib/capacity-sharing';
import {useLanguage} from '../localization/provider';
import {locationAreaLabel} from '../localization/location-copy';
import {CAPACITY_LOAD_CHOICES,capacityLoadExplanation} from '../../../../src/lib/capacity-load-preferences';
import {LOCAL_OFFER_HOURS,LOCAL_WORK_RADII} from '../../../../src/lib/local-availability.js';
import {availableSpacePercent,currentRouteSchedule,emptyShipmentPreferenceLabel} from '../../../../src/lib/capacity-space-estimate.js';
import {useCapacityLocation} from '../hooks/capacity-location';
import {currentCapacityLocation,currentStopLabel,type CapacityTruck as Truck,type CapacityWorkspace as Workspace} from '../api/capacity';
import {ApiError} from '../api/response';
import {CoveragePreview} from '../components/coverage-preview';
import {TrackingMap} from '../components/tracking-map';
import { AppLink } from '../components/app-link';
import { Cities } from '../components/cities';
import { ProfileSetup } from '../components/profile-setup';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { AppState, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import {Switch} from '../components/branded-switch';
import {SafeAreaView} from 'react-native-safe-area-context';
import { Redirect, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAccountQuery } from '../hooks/account-query';
import { useAccount } from '../session/provider';
import { Page, Card, Title, Copy, Button, ErrorText, Field, palette, LoadingSpinner, LoadingSkeleton } from '../components/ui';
import { emptyPlace, PlacePicker } from '../components/place-picker';
import { captureCapacityLocation } from '../location/capture';
import { privacyRadii, type ApproximateFix } from '../location/privacy';
import {phoneCapacityRadius} from '../location/foreground-capacity';
import RegularService from './regular-service';
import {WorkspaceSection} from '../components/workspace-section';
import {workspaceCapabilities} from '../navigation/destinations';
import Documents from './documents';
import {DriverSignalRail} from '../components/driver-signal-rail';
import {AppIcon,type IconName} from '../components/app-icon';
import {TruckLocationSource} from '../components/fleet-devices';
import {CargoSpacePhoto} from '../components/cargo-space-photo';
import {capacityStatusPresentation} from '../theme/capacity-status-presentation';

const vehicleNumberStyle={fontWeight:'700',color:palette.blue} as const;
const explain = (error: unknown) => error instanceof Error ? error.message : 'Could not save. Please try again.';
export default function CapacityManagement({embedded=false,vehicleId:embeddedVehicleId,active=true}:{embedded?:boolean;vehicleId?:string;active?:boolean}={}) {
  const {vehicleId:requestedVehicleId}=useLocalSearchParams<{vehicleId?:string}>();
  const vehicleId=embeddedVehicleId||(!embedded&&typeof requestedVehicleId==='string'?requestedVehicleId:undefined);
  const {t}=useLanguage();
  const account = useAccount(), [selected, setSelected] = useState('');
  const { data:receivedData, error, reload, reloadConfirmed } = useAccountQuery<Workspace>('/api/mobile/capacity');
  const data=receivedData?{...receivedData,vehicles:receivedData.vehicles.map(truck=>({...truck,location:currentCapacityLocation(truck)}))}:null;
  if (account.busy) return <Page embedded={embedded}><LoadingSkeleton layout="map" /></Page>;
  if (!account.session) return <Redirect href="/account" />;
  if(!embedded&&!vehicleId&&!workspaceCapabilities(account.session).ownsProviderAccount)return <Page><Title message="My vehicle"/><ErrorText message={error?t(error):''}/>{!data&&!error&&<LoadingSkeleton accessibilityLabel={t('Loading vehicle capacity')}/>}{!!error&&<Button message="Refresh" onPress={()=>{void reload();}}/>}{data?.vehicles.length===0&&<Copy message="Ask your fleet owner to assign your vehicle."/>}{data?.vehicles.map(truck=><Card key={truck.id}><Title>{truck.label}</Title><Copy><Text style={truck.platformNumber?vehicleNumberStyle:undefined}>{truck.platformNumber||truck.plate}</Text>{truck.platformNumber||truck.plate?' · ':''}{truck.driver}</Copy><Copy>{t(!truck.current?'No capacity published yet':truck.current.status==='EMPTY'?'Empty':truck.current.status==='PARTIAL'?'Partial':truck.current.status==='FULL'?'Full':'Off Duty')}</Copy>{truck.location&&<Copy>{locationAreaLabel(truck.location.area,t)} · {t('{radius} km radius',{radius:truck.location.radius})}</Copy>}<AppLink href="/account" message="Open driving controls" style={{color:'#155eef',fontWeight:'700',paddingVertical:12}}/>{truck.current?.availabilityGeometry==='ROUTE'&&truck.current.status!=='OFF_DUTY'&&truck.current.route.length>=2&&<CargoSpacePhoto vehicleId={truck.id} assignedDriverId={truck.driverId}/>}<WorkspaceSection message="Vehicle documents" icon="documents"><Documents embedded scope={{kind:'ENTITY',subjectKind:'VEHICLE',id:truck.id}}/></WorkspaceSection></Card>)}</Page>;
  return <Page embedded={embedded}>{!embedded&&<Title message={"Vehicle capacity"}/>}{(!embedded||!vehicleId)&&<Copy message="Keep your availability, coverage and approximate location up to date."/>}<ErrorText message={error?t(error):''} />
    {!data && !error && <LoadingSkeleton layout="map" accessibilityLabel="Loading vehicle capacity" />}
    {!!error && <Button message="Refresh" onPress={() => { void reload(); }} />}
    {!embedded&&<ProfileSetup published={data?.profilePublished} />}{data?.vehicles.length === 0 && <Card><Copy message={"Add your vehicle, or ask your fleet owner to assign one, before sharing capacity."}/>{workspaceCapabilities(account.session).ownsProviderAccount&&<AppLink href="/fleet" message={"Vehicles and drivers"}/>}</Card>}
    {!!vehicleId&&data&&!data.vehicles.some(truck=>truck.id===vehicleId)&&<Copy message="This vehicle is no longer available in your workspace."/>}
    {(vehicleId?data?.vehicles.filter(truck=>truck.id===vehicleId):data?.vehicles)?.map(truck => <TruckCapacity reviewEvent={data?.reviews?.find(review=>review.vehicleId===truck.id)?.eventId} key={`${truck.id}:${truck.driverId}`} truck={truck} showIdentity={!embedded||!vehicleId} active={active} canPublish={Boolean(data?.canPublish)} canRegular={workspaceCapabilities(account.session).ownsProviderAccount} canManageLocation={workspaceCapabilities(account.session).canManageFleet} editingSection={selected.startsWith(`${truck.id}:`)?selected.slice(truck.id.length+1) as CapacityTask:null} onEdit={task=>setSelected(`${truck.id}:${task}`)} onCancel={()=>setSelected('')} onSaved={()=>{setSelected('');void reload();}} refresh={reload} confirmRefresh={reloadConfirmed}/>)}
  </Page>;
}
type CapacityTask='CAPACITY'|'PLANNED'|'SHARING'|'ROUTES'|'LOCATION';
function TruckCapacity({reviewEvent,truck:receivedTruck,showIdentity,active,canPublish,canRegular,canManageLocation,editingSection,onEdit,onCancel,onSaved,refresh,confirmRefresh}:{reviewEvent?:string;truck:Truck;showIdentity:boolean;active:boolean;canPublish:boolean;canRegular:boolean;canManageLocation:boolean;editingSection:CapacityTask|null;onEdit:(task:CapacityTask)=>void;onCancel:()=>void;onSaved:()=>void;refresh:()=>Promise<void>;confirmRefresh:()=>Promise<boolean>}) {
  const truck={...receivedTruck,location:currentCapacityLocation(receivedTruck)};
  const {t,locale}=useLanguage(),[saving,setSaving]=useState(false),[planning,setPlanning]=useState(false);
  const editorScroll=useRef<ScrollView|null>(null);
  const automatic=useCapacityLocation(truck,Boolean(editingSection)||!active,refresh);
  const regular=useMemo(()=>(truck.regularServices||[]).filter(item=>item.vehicleId===truck.id&&item.driverId===truck.driverId).map(item=>({kind:item.geometry,places:item.geometry==='ROUTE'?item.route:item.boundary,partial:false})),[truck.id,truck.driverId,truck.regularServices]);
  const locationNotice=truck.location?locationWarning(truck.location.updatedAt):null;
  const mapLocation=truck.location?.coordinate?{latitude:truck.location.coordinate[1],longitude:truck.location.coordinate[0],radius:truck.location.radius,area:truck.location.area,updatedAt:truck.location.updatedAt,source:truck.publishedLocationSource,...(truck.locationIsDemo?{demo:true as const}:{})}:null;
  const area=truck.current?.capacityAreaUntil?localCoverage(truck.current):null;
  const areaEnded=useTripTimeReached(area?.until);
  const coverage=truck.current?.availabilityGeometry==='ROUTE'&&truck.current.status!=='OFF_DUTY'?{kind:'ROUTE' as const,places:truck.current.route,partial:truck.current.status==='PARTIAL'}:undefined;
  const canPlan=Boolean(canPublish&&truck.driverId&&truck.current&&truck.current.status!=='OFF_DUTY');
  const routeEnded=useTripTimeReached(canPlan&&coverage&&coverage.places.length>=2?truck.current?.journeyEndAt:null);
  const hasMapSignals=Boolean(mapLocation||area||coverage||regular.length);
  const availableSpace=availableSpacePercent(truck.current?.status,truck.current?.availablePercent,truck.current?.availablePercentReportedAt);
  const markerSpace=mapLocation&&truck.current&&availableSpace!==null
    ?{percent:availableSpace,updated:localizedSavedUpdate(truck.current.updatedAt,t)}:undefined;
  const openLocation=active&&canManageLocation&&!editingSection?()=>onEdit('LOCATION'):undefined;
  const load=emptyShipmentPreferenceLabel(availableSpace,truck.current?.acceptedLoads);
  const stops=currentStopLabel(truck.current);
  const capacityTone=capacityStatusPresentation[truck.current?.status as keyof typeof capacityStatusPresentation]??capacityStatusPresentation.OFF_DUTY;
  const availability=!truck.current?t('No capacity published yet'):areaEnded?t('Availability ended'):truck.current.status==='OFF_DUTY'?t('Off Duty'):availableSpace===null?t('Available space not reported'):t('Available space: {percent}%',{percent:availableSpace});
  const planned=area?'Local availability':capacityCoverageLabel('current',coverage?.kind,coverage?.places);
  const preferred=capacityCoverageLabel('preferred',regular[0]?.kind,regular[0]?.places);
  const regularTitle=preferred||'Preferred route';
  const plannedTitle='Planned route';
  const taskTitle=editingSection==='PLANNED'?plannedTitle:editingSection==='CAPACITY'?(planning?plannedTitle:canPublish?'Update current capacity':'Update duty status'):editingSection==='SHARING'?'Sharing settings':editingSection==='ROUTES'?regularTitle:'Vehicle location';
  const close=()=>{if(saving)return;onCancel();void refresh();};
  function editCapacity(){setPlanning(false);onEdit('CAPACITY');}
  const setupFacts={assigned:Boolean(truck.driverId),source:truck.selectedLocationSource,
    reported:Boolean(truck.location),hasOffer:Boolean(truck.dutyConfigured||truck.current&&truck.current.status!=='OFF_DUTY'),canPublish,ownsVehicle:canRegular,drives:truck.canSetPhoneLocation};
  const setup=nextCapacitySetup(setupFacts);
  return <>
    <Card>{setup?<WorkspaceSection message={setup} icon="truck">{capacitySetupSteps(setupFacts).map(step=><Copy key={step.label}>{t(step.label)} · {t(step.done?'Done':'To do')}</Copy>)}</WorkspaceSection>:null}{reviewEvent&&canPublish?<><Button secondary message="Review available space after loading" onPress={editCapacity}/></>:null}{showIdentity&&<><Title>{truck.label}</Title><Copy><Text style={truck.platformNumber?vehicleNumberStyle:undefined}>{truck.platformNumber||truck.plate}</Text>{truck.platformNumber||truck.plate?' · ':''}{truck.driver||t('No driver assigned')}</Copy></>}
      <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8}}>
        {!markerSpace&&<View style={{paddingHorizontal:10,paddingVertical:6,borderRadius:8,backgroundColor:capacityTone.soft}}><Text style={{fontSize:13,fontWeight:'700',color:capacityTone.text}}>{availability}</Text></View>}
        {truck.current&&<Text style={{fontSize:13,fontWeight:'600',color:palette.muted}}>{t(truck.externallyShareable===false?'Private vehicle':capacitySharingLabel(capacitySharingMode(truck.current.sharingMode,truck.current.visibility)))}</Text>}
        {(load||stops)?<Text style={{fontSize:13,fontWeight:'600',color:palette.ink}}>{[load&&t(load),stops&&t(stops)].filter(Boolean).join(' · ')}</Text>:null}
      </View>
      {locationNotice&&<Text style={{fontSize:13,color:palette.ink,fontWeight:'700'}}>{t(locationNotice)}</Text>}
      {area?<Copy>{area.label} · {area.km}{t(' km')} · {areaEnded?t('Availability ended'):t('Available until {time} EAT',{time:currentRouteSchedule(null,area.until,locale).arrival})}</Copy>:null}
      <CapacityCoverageIndicators planned={planned} preferred={preferred}/>
      <View testID="fleet-capacity-map" style={{height:390,position:'relative',borderRadius:14,overflow:'hidden',borderWidth:1,borderColor:palette.border}}>
        <TrackingMap fill driverHome driverSpace={markerSpace} additionalRoutes={truck.current?.mapRoutes} regular={regular}
          vehicleConfiguration={truck.configuration||'Vehicle'} location={mapLocation} coverage={coverage} workArea={area} onCapacityPress={canPublish?editCapacity:undefined}
          truckPressLabel="Set vehicle location" onTruckPress={mapLocation?openLocation:undefined} onLocationPress={mapLocation?openLocation:undefined}/>
        {!hasMapSignals&&<View pointerEvents="none" style={{position:'absolute',left:10,right:10,bottom:28,alignItems:'flex-start'}}><View style={{paddingHorizontal:12,paddingVertical:9,borderRadius:11,borderWidth:1,borderColor:palette.border,backgroundColor:'rgba(255,255,255,.96)'}}><Text style={{fontSize:13,fontWeight:'700',color:palette.ink}}>{t('No signal on the map yet')}</Text><Text style={{fontSize:12,lineHeight:18,color:palette.muted}}>{t('Add a location or publish capacity to see it here.')}</Text></View></View>}
        <DriverSignalRail
          capacityLabel={canPublish?'Update current capacity':'Update duty status'}
          plannedLabel={canPlan?(routeEnded?'Review route timing':plannedTitle):undefined}
          showLocation={canManageLocation} locationLabel="Set vehicle location"
          preferredLabel={canRegular&&truck.driverId?'Update preferred coverage':undefined}
          showSharing sharingLabel="Update sharing settings" sharingDisabled={!canPublish||!truck.current}
          open={signal=>{
            if(signal==='CAPACITY')editCapacity();
            if(signal==='PLANNED'&&canPlan)onEdit('PLANNED');
            if(signal==='LOCATION')openLocation?.();
            if(signal==='REGULAR'&&canRegular&&truck.driverId)onEdit('ROUTES');
            if(signal==='SHARING'&&canPublish&&truck.current)onEdit('SHARING');
          }}
        />
      </View>
      <Copy>{truck.location?`${locationAreaLabel(truck.location.area,t)} · ${t('{radius} km radius',{radius:truck.location.radius})}`:t('No driver location shared yet')}</Copy>
      {!!truck.current?.operationsUntil&&!areaEnded&&<ReportedOperations saved={truck.current}/>}
      {truck.current?<Copy>{localizedSavedUpdate(truck.current.updatedAt,t)}</Copy>:null}
      {truck.location?<Copy>{localizedSavedUpdate(truck.location.updatedAt,t,'location')}</Copy>:null}
      {truck.canLocate&&(truck.selectedLocationSource===undefined||truck.selectedLocationSource==='MOBILE')&&truck.current&&truck.current.status!=='OFF_DUTY'&&<Copy message="Approximate location updates every 10 minutes while Capacity is open."/>}
      {automatic.busy&&<Copy message="Updating vehicle location…"/>}<ErrorText message={automatic.error?t(automatic.error):''}/>
    </Card>
    {coverage&&coverage.places.length>=2&&<CargoSpacePhoto vehicleId={truck.id} assignedDriverId={truck.driverId} canRemove={canRegular}/>}
    <Modal visible={Boolean(editingSection)} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" enabled={editingSection==='CAPACITY'} style={{flex:1}}>
      <SafeAreaView style={{flex:1,backgroundColor:'rgba(11,29,58,.2)',justifyContent:'flex-end',paddingHorizontal:8,paddingTop:18}}>
        <View style={{width:'100%',maxWidth:640,maxHeight:'94%',alignSelf:'center',backgroundColor:'#fff',borderRadius:20,overflow:'hidden',flexShrink:1}} accessibilityViewIsModal>
          <View style={{flexDirection:'row',alignItems:'center',gap:10,padding:14,borderBottomWidth:1,borderColor:palette.border}}>
            <View style={{flex:1,minWidth:0,gap:3}}><Text accessibilityRole="header" style={{fontSize:18,lineHeight:24,fontWeight:'700',color:palette.ink}}>{t(taskTitle)}</Text><Text numberOfLines={2} style={{fontSize:12,color:palette.muted}}><Text style={truck.platformNumber?vehicleNumberStyle:undefined}>{truck.platformNumber||truck.plate}</Text>{truck.platformNumber||truck.plate?' · ':''}{truck.label}</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Close capacity editor')} accessibilityState={{disabled:saving}} disabled={saving} onPress={close} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><AppIcon name="close" color={palette.blue}/></Pressable>
          </View>
          {editingSection==='CAPACITY'?<CapacityEditor persistentActions showPlanShortcut={routeEnded||!canPlan} scrollRef={editorScroll} confirmRefresh={confirmRefresh} refreshPlan={refresh} reviewEvent={reviewEvent} section="CAPACITY" showJourneyTimesInitially={routeEnded} showClose={false} truck={truck} canPublish={canPublish} onPlanningChange={setPlanning} onBusy={setSaving} onCancel={close} onSaved={onSaved}/>:<ScrollView ref={editorScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:14,paddingBottom:28}}>
            {editingSection==='PLANNED'&&canPlan&&<TripPlanEditor vehicle={truck.id} currentEndsAt={truck.current?.journeyEndAt} open showHeading={false} showClose={false} onOpenChange={close} onCurrent={editCapacity} onBusy={setSaving} onStart={onSaved} onUpdate={refresh}/>}
            {editingSection==='SHARING'&&truck.externallyShareable===false&&<Copy message="Sharing is paused until this vehicle is live and its required documents are verified."/>}
            {editingSection==='SHARING'&&<CapacityEditor scrollRef={editorScroll} confirmRefresh={confirmRefresh} refreshPlan={refresh} section="SHARING" showClose={false} truck={truck} canPublish={canPublish} onBusy={setSaving} onCancel={close} onSaved={onSaved}/>}
            {editingSection==='ROUTES'&&<RegularService embedded vehicleId={truck.id} expectedDriverId={truck.driverId} confirmRefresh={confirmRefresh} onBusy={setSaving} onSaved={onSaved}/>}
            {editingSection==='LOCATION'&&canManageLocation&&<TruckLocationSource vehicleId={truck.id} onBusy={setSaving} onSaved={onSaved}/>}
          </ScrollView>}
        </View>
      </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  </>;
}
function TaskHeading({message,icon}:{message:string;icon:IconName}){const {t}=useLanguage();return <View style={{flexDirection:'row',alignItems:'center',gap:9}}><AppIcon name={icon} size={20} color={palette.blue}/><Text style={{fontSize:18,lineHeight:24,fontWeight:'800',color:palette.ink}}>{t(message)}</Text></View>;}
function Choices({ value, options, onChange, busy, availability=false }: { availability?:boolean; value: string; options: [string, string][]; onChange: (value: string) => void; busy: boolean }) {
  const {t}=useLanguage();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: availability?5:8 }}>{options.map(([id, label]) => {
    const tone=availability?capacityStatusPresentation[id as keyof typeof capacityStatusPresentation]:undefined;
    return <Pressable key={id} accessibilityRole="radio" accessibilityLabel={t(label)} accessibilityState={{ checked: value === id, disabled: busy }} disabled={busy} onPress={() => onChange(id)} style={{ minHeight: 48, minWidth: availability?58:70, paddingVertical: availability?8:12, paddingHorizontal:availability?5:12, flexGrow:availability?1:0, borderRadius: 12, borderWidth: 1, borderColor: value === id ? '#155eef' : '#cbd5e1', backgroundColor: tone?.soft ?? (value === id ? '#155eef' : '#fff'), justifyContent: 'center' }}><Text style={{ textAlign:'center', color: tone?.text ?? (value === id ? '#fff' : '#0b1d3a'), fontWeight: '600' }}>{t(label)}</Text></Pressable>;
  })}</View>;
}
export type CapacitySection='ALL'|'HOME'|'LOCATION'|'CAPACITY'|'SHARING';
type CapacitySaveCheck = {state:'checking'|'unavailable'|'denied'} | {state:'review';report:Truck['current']};
function completeJourneyTime(value:string) {
  try{return capacityJourneyTime(value);}catch{return '';}
}
export function CapacityEditor({ showPlanShortcut=true,persistentActions=false,scrollRef,refreshPlan,confirmRefresh,reviewEvent,truck:receivedTruck, canPublish, onSaved, onCancel, onBusy, onPlanningChange, section='ALL',showClose=true,showJourneyTimesInitially=false }: { showPlanShortcut?:boolean;persistentActions?:boolean;scrollRef?:RefObject<ScrollView|null>;refreshPlan?:()=>void;confirmRefresh:()=>Promise<boolean>;reviewEvent?:string;truck: Truck; canPublish: boolean; onSaved: () => void; onCancel: () => void; onBusy?: (busy: boolean) => void; onPlanningChange?:(open:boolean)=>void; section?:CapacitySection;showClose?:boolean;showJourneyTimesInitially?:boolean }) {
  const {t,locale}=useLanguage();
  const truck={...receivedTruck,location:currentCapacityLocation(receivedTruck)};
  const sourceUnavailable=truck.selectedLocationSource!==undefined&&truck.selectedLocationSource!=='GPS'&&truck.selectedLocationSource!=='MOBILE';
  const phoneSelected=truck.selectedLocationSource===undefined||truck.selectedLocationSource==='MOBILE';
  const account = useAccount(), current = truck.current;
  const internalScroll=useRef<ScrollView|null>(null),contentScroll=scrollRef||internalScroll;
  const fixedActions=persistentActions&&canPublish&&(section==='CAPACITY'||section==='HOME');
  const home=section==='HOME', [advanced,setAdvanced]=useState(false);
  const [showTrips,setShowTrips]=useState(false);
  const all=section==='ALL'||(home&&!canPublish);
  const savedRoute=current?.availabilityGeometry==='ROUTE'?current.route:[];
  const needsCoverage=savedRoute.length<2||savedRoute.some(place=>!place.placeRef)
    ||new Set(savedRoute.map(place=>place.placeRef)).size!==savedRoute.length;
  const show=(group:'CAPACITY'|'COVERAGE'|'SHARING'|'LOADS'|'LOCATION')=>all||section===group||(group==='COVERAGE'&&section==='SHARING'&&needsCoverage)||(section==='CAPACITY'&&(group==='CAPACITY'||group==='COVERAGE'||group==='LOADS'))||(home&&(group==='CAPACITY'||group==='COVERAGE'||group==='SHARING'||(group==='LOADS'&&advanced)||(group==='LOCATION'&&!truck.location)));
  const [status, setStatus] = useState(current?.status || 'EMPTY'), [loads, setLoads] = useState(current?.acceptedLoads || 'FTL');
  const [local,setLocal]=useState(current?.availabilityGeometry==='RADIUS'&&Boolean(current.capacityAreaUntil));
  const [updates,setUpdates]=useState<DispatchDraft>({});
  const operations=dispatchUpdateInput(status,updates);
  // Sharing grants are managed on the partner screen. Never republish a
  // complete report (which would clear its updates) to change a grant.
  const onlySharing=section==='SHARING'&&(status==='OFF_DUTY'||(!needsCoverage||local)&&
    !(status==='PARTIAL'&&!current?.availablePercentReportedAt));
  const localEnded=useTripTimeReached(current?.capacityAreaUntil);
  const [area,setArea]=useState(()=>current?.areaCenter||emptyPlace());
  const [workRadius,setWorkRadius]=useState(current?.workRadiusKm||10);
  const [hours,setHours]=useState(4);
  const [openedReview]=useState(reviewEvent),[openedReport]=useState(current?.id??null);
  const [confirmSpace,setConfirmSpace]=useState(false);
  const [availablePercent,setAvailablePercent]=useState(current?.status==='PARTIAL'&&current.availablePercentReportedAt&&current.availablePercent!=null?String(current.availablePercent):'');
  const [route,setRoute]=useState(()=>Array.from({length:Math.max(savedRoute.length,2)},(_,index)=>savedRoute[index]??emptyPlace()));
  const routeIncomplete=route.length<2||route.some(place=>!place.placeRef);
  const routeHasDuplicates=new Set(route.map(place=>place.placeRef)).size!==route.length;
  const [departure,setDeparture]=useState(capacityJourneyInput(current?.journeyStartAt));
  const [arrival,setArrival]=useState(capacityJourneyInput(current?.journeyEndAt));
  const [showJourneyTimes,setShowJourneyTimes]=useState(showJourneyTimesInitially);
  const [multiPick, setMultiPick] = useState(current?.acceptsMultiPick || false), [multiDrop, setMultiDrop] = useState(current?.acceptsMultiDrop || false), [radius, setRadius] = useState(phoneCapacityRadius(truck));
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [locationSaved, setLocationSaved] = useState(false), [fix, setFix] = useState<ApproximateFix | null>(null);
  const [saveCheck,setSaveCheck] = useState<CapacitySaveCheck|null>(null);
  const running = useRef(false), active = useRef(false), generation = useRef(0);
  useFocusEffect(useCallback(() => { active.current = true; return () => { active.current = false; generation.current++; }; }, []));
  useEffect(() => { const listener = AppState.addEventListener('change', state => { if (state !== 'active') generation.current++; }); return () => listener.remove(); }, []);
  const run = async (action: () => Promise<void>) => { if (running.current) return; running.current = true; onBusy?.(true); setBusy(true); setError(''); try { await action(); } catch (error) { setError(explain(error)); } finally { running.current = false; onBusy?.(false); setBusy(false); } };
  async function checkSavedCapacity() {
    setSaveCheck({state:'checking'});
    let authorityLost=false,parentRequested=false;
    try {
      const workspace=await account.request('/api/mobile/capacity') as Workspace;
      const scopedTruck=workspace.canPublish && workspace.vehicles.find(vehicle=>vehicle.id===truck.id&&vehicle.driverId===truck.driverId);
      authorityLost=!scopedTruck;parentRequested=true;
      const parentConfirmed=await confirmRefresh();
      setSaveCheck(!scopedTruck?{state:'denied'}:parentConfirmed?{state:'review',report:scopedTruck.current}:{state:'unavailable'});
    } catch(error) {
      const denied=authorityLost||error instanceof ApiError&&[401,403,404,410].includes(error.status);
      setSaveCheck({state:denied?'denied':'unavailable'});
      if(denied&&!parentRequested)await confirmRefresh();
    }
  }
  const locate = () => run(async () => {
    if(!phoneSelected)throw new Error('Choose GPS or Phone');
    let version = generation.current;
    const captured = await captureCapacityLocation(radius,true,()=>{
      if (!active.current || AppState.currentState !== 'active') throw new Error('Location sharing paused. Return to this screen and try again.');
      version=generation.current;
    });
    if (!active.current || AppState.currentState !== 'active' || version !== generation.current) throw new Error('Location sharing paused. Return to this screen and try again.');
    await account.request('/api/mobile/capacity', { action: 'LOCATION', vehicleId: truck.id, ...captured });
    setFix(captured); setLocationSaved(true);
  });
  const save = () => run(async () => {
    if(saveCheck||onlySharing)return;
    if(!operations)throw new Error('Enter a whole number from 0 to 50.');
    const free=availablePercent.trim();
    if(status==='PARTIAL'&&(!/^[1-9][0-9]?$/.test(free)))throw new Error('Enter 1% to 99% of space still free.');
    if (status !== 'OFF_DUTY') {
      if(sourceUnavailable)throw new Error('Choose GPS or Phone');
      if (!truck.driver) throw new Error('Assign a driver before publishing this vehicle.');
      if (!truck.location && !locationSaved) throw new Error(truck.selectedLocationSource==='GPS'?'Waiting for the first GPS report':truck.canSetPhoneLocation ? 'Update the Capacity map location first.' : truck.canLocate ? 'Share this vehicle’s location first.' : 'Ask the assigned driver to share the vehicle location, then refresh.');
      if(local&&!area.placeRef)throw new Error('Choose a service area and how long you are available.');
      if (!local&&routeIncomplete) throw new Error('Choose the cities for the current route.');
      if (!local&&routeHasDuplicates) throw new Error('Choose each city only once in this route or area.');
    }
    let journey={start:'',end:''};
    const saveLocal=status!=='OFF_DUTY'&&local;
    const saveTimes=status!=='OFF_DUTY'&&!local&&show('COVERAGE');
    if(saveTimes){
      try{journey=capacityJourneyWindow(departure,arrival);}
      catch(reason){
        setShowJourneyTimes(true);
        throw new Error(reason instanceof Error&&reason.message==='INVALID_CAPACITY_JOURNEY_RANGE'
          ?'Journey arrival must be at or after departure.':'Enter a valid journey date and time.');
      }
    }
    if(Object.keys(operations).length&&journey.end&&Date.parse(journey.end)<=Date.now()){
      setShowJourneyTimes(true);
      throw new Error('Expected arrival has passed. Update your arrival time if you are still on this route.');
    }
    try {
      const result:unknown=await account.request('/api/mobile/capacity', {
        action:'PUBLISH',vehicleId:truck.id,expectedReportId:openedReport,status,...operations,acceptedLoads:status==='PARTIAL'?'PTL':loads,
        ...(status==='PARTIAL'?{availablePercent:Number(free)}:{}),availabilityGeometry:saveLocal?'RADIUS':'ROUTE',
        ...(saveLocal?{capacityAreaCenterPlaceRef:area.placeRef,workRadiusKm:workRadius,capacityAreaHours:hours}:{}),
        ...(saveTimes?{journeyStartAt:journey.start||null,journeyEndAt:journey.end||null}:{}),
        currentRoutePlaces:local?[]:route.filter(place=>place.placeRef).map(place=>({placeRef:place.placeRef})),
        acceptsMultiPick:multiPick,acceptsMultiDrop:multiDrop,
        ...(status!=='OFF_DUTY'&&confirmSpace?{confirmSpace:true,...(openedReview?{capacityReviewEvent:openedReview}:{})}:{}),
      });
      if(!result||typeof result!=='object'||Array.isArray(result)||!('ok' in result)||result.ok!==true)throw new TypeError();
    } catch(error) {
      const denied=error instanceof ApiError&&[401,403,404,410].includes(error.status);
      if(denied){setSaveCheck({state:'denied'});await confirmRefresh();return;}
      const uncertain=!(error instanceof ApiError)||error.status===0||error.status===408||error.status>=500;
      if(!uncertain&&error.code!=='CAPACITY_REPORT_CHANGED')throw error;
      await checkSavedCapacity();
      return;
    }
    onSaved();
  });
  const spaceField=<View style={{flexDirection:'row',alignItems:'flex-end',gap:8}}><Field message="Available space" value={availablePercent} onChangeText={setAvailablePercent} keyboardType="number-pad" placeholder="1–99" accessibilityHint={t('Enter 1% to 99% of space still free.')} editable={!busy} style={{width:120}}/><Text style={{fontSize:18,lineHeight:50,fontWeight:'700',color:palette.ink}}>%</Text></View>;
  const duty = (onDuty: boolean) => run(async () => {
    if(onDuty&&sourceUnavailable)throw new Error('Choose GPS or Phone');
    if (onDuty && phoneSelected && !fix) throw new Error('Refresh the vehicle location before going On Duty.');
    await account.request('/api/mobile/capacity', { action: 'DUTY', vehicleId: truck.id, onDuty, ...(onDuty && fix ? fix : {}) }); onSaved();
  });
  const latestReport=saveCheck?.state==='review'?saveCheck.report:null;
  const canResume=saveCheck?.state==='review'&&(latestReport?.id??null)===openedReport;
  const latestSpace=availableSpacePercent(latestReport?.status,latestReport?.availablePercent,latestReport?.availablePercentReportedAt);
  const journey=currentRouteSchedule(completeJourneyTime(departure),completeJourneyTime(arrival),locale);
  const journeySummary=[journey.departure?t('Departs {time} EAT',{time:journey.departure}):'',journey.arrival?t('Arrives {time} EAT',{time:journey.arrival}):''].filter(Boolean).join(' · ');
  const incompleteJourney=Boolean(departure&&!journey.departure||arrival&&!journey.arrival);
  const saveAction=onlySharing?null:<Button message="Save current capacity" onPress={save} disabled={!operations||Boolean(saveCheck)||status!=='OFF_DUTY'&&sourceUnavailable} busy={busy}/>;
  if(saveCheck?.state==='denied')return <View style={{gap:16}}><ErrorText message={t('This vehicle is no longer available in your workspace.')}/><Button secondary message="Refresh" busy={busy} onPress={()=>run(checkSavedCapacity)}/>{showClose&&<Button secondary message="Close" busy={busy} onPress={onCancel}/>}</View>;
  const content=<View style={{ gap: 16 }}>
    {showPlanShortcut&&!saveCheck&&canPublish&&truck.driverId&&current&&current.status!=='OFF_DUTY'&&(home||section==='CAPACITY'||all)?<TripPlanEditor open={showTrips} currentEndsAt={current.journeyEndAt} showHeading={!onPlanningChange} onOpenChange={open=>{setShowTrips(open);onPlanningChange?.(open);}} onBusy={onBusy} onStart={onSaved} onUpdate={refreshPlan} key={truck.id} vehicle={truck.id}/>:null}
    {!showTrips&&<>
    {sourceUnavailable&&<Copy message="Choose GPS or Phone"/>}
    {truck.canLocate && phoneSelected && show('LOCATION') && <>{all&&<TaskHeading message="Vehicle location" icon="pin"/>}<Copy message={"Your exact position stays on your phone. Choose the approximate radius to share."}/><Choices value={String(radius)} options={privacyRadii.map(value => [String(value), `${value} km`])} busy={busy} onChange={value => { setRadius(Number(value)); setFix(null); }} /><Button message="Share vehicle location" onPress={locate} busy={busy} />{locationSaved && <Copy message={"Approximate location saved."}/>}</>}
    {fix&&!home&&show('LOCATION')&&<TrackingMap location={{latitude:fix.approximateLat,longitude:fix.approximateLng,radius:fix.locationPrecisionKm,area:'',updatedAt:''}}/>}
    {canPublish && section!=='LOCATION' ? <>{show('CAPACITY')&&<><TaskHeading message="Current capacity" icon="truck"/><Choices availability value={status} options={[['EMPTY', 'Empty'], ['PARTIAL', 'Partial'], ['FULL','Full'], ['OFF_DUTY', 'Off Duty']]} busy={busy} onChange={next=>{if(next==='FULL'||next==='OFF_DUTY')setUpdates({});setStatus(next);}} />
       {status!=='OFF_DUTY'&&<View style={{gap:7,paddingTop:10,borderTopWidth:1,borderColor:palette.borderSoft}}>{status==='EMPTY'?<><View style={{flexDirection:'row',alignItems:'center',gap:7}}><AppIcon name="boxes" size={17} color={palette.blue}/><Text style={{fontSize:14,fontWeight:'800',color:palette.ink}}>{t('Shipments accepted')}</Text></View><Choices value={loads} options={CAPACITY_LOAD_CHOICES} busy={busy} onChange={next=>{setLoads(next);}}/><Copy>{t(capacityLoadExplanation(loads))}</Copy></>:status==='PARTIAL'?spaceField:<Copy message="No space available on the current route."/>}</View>}</>}
      {status==='OFF_DUTY'&&onlySharing&&<AppLink href={`/network?view=vehicles&vehicle=${encodeURIComponent(truck.id)}`} message="Manage vehicle sharing" style={{color:'#155eef',fontWeight:'700',paddingVertical:12}}/>}
      {status !== 'OFF_DUTY' && <>
        {show('CAPACITY')&&(openedReview||status==='PARTIAL'&&current?.availablePercentReportedAt)?<View style={{flexDirection:'row',alignItems:'center',gap:10}}><Switch accessibilityLabel="I confirmed the available space" value={confirmSpace} onValueChange={setConfirmSpace} disabled={busy}/><Copy message="I confirmed the available space"/></View>:null}
        {(!onlySharing&&(status==='EMPTY'||status==='PARTIAL'))&&
          <DispatchUpdateFields draft={updates} change={setUpdates} invalid={!operations} busy={busy} saved={current}/>}
        {!onlySharing&&show('COVERAGE')&&<>
          <TaskHeading message="Where can you work?" icon="route"/>
          <Choices value={local?'LOCAL':'ROUTE'} options={[[ 'ROUTE','Current route'],['LOCAL','Local availability']]} busy={busy} onChange={mode=>setLocal(mode==='LOCAL')}/>
          {local?<View style={{gap:10}}>
            <PlacePicker label={t('Service area center')} value={area} onChange={setArea} disabled={busy}/>
            <TaskHeading message="Work radius" icon="pin"/>
            <Choices value={String(workRadius)} options={LOCAL_WORK_RADII.map(km=>[String(km),km+t(' km')])} busy={busy} onChange={value=>setWorkRadius(Number(value))}/>
            <TaskHeading message="Available for" icon="clock"/>
            <Choices value={String(hours)} options={LOCAL_OFFER_HOURS.map(n=>[String(n),n===1?t('1 hour'):t('{hours} hours',{hours:n})])} busy={busy} onChange={value=>setHours(Number(value))}/>
            <Copy message={current?.capacityAreaUntil&&!localEnded?'Saving restarts local availability.':'Starts when you save. Location privacy stays the same.'}/>
          </View>:<>
          {status==='PARTIAL'&&routeIncomplete&&<Copy message="Partial capacity needs a route. Choose the cities below."/>}
          <Cities items={route} onChange={setRoute} minimum={2} label={t('Route city')} busy={busy}/>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Journey times (optional)')} accessibilityState={{expanded:showJourneyTimes,disabled:busy}}
            disabled={busy} onPress={()=>setShowJourneyTimes(value=>!value)} style={{minHeight:48,paddingHorizontal:12,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderColor:palette.border,borderRadius:10}}>
            <AppIcon name="calendar" size={18} color={palette.blue}/>
            <View style={{flex:1,minWidth:0,gap:3}}>
              <Text style={{color:palette.ink,fontWeight:'700'}}>{t('Journey times (optional)')}</Text>
              {!showJourneyTimes&&journey.sharedDate?<Copy>{journey.sharedDate}</Copy>:null}
              {!showJourneyTimes&&journeySummary?<Copy>{journeySummary}</Copy>:null}
              {!showJourneyTimes&&incompleteJourney?<Copy message="Enter a valid journey date and time."/>:null}
            </View>
            <AppIcon name={showJourneyTimes?'chevronUp':'chevronDown'} size={18} color={palette.muted}/>
          </Pressable>
          {showJourneyTimes?<JourneyTimeFields showHeading={false}
            departure={departure} arrival={arrival} onDeparture={setDeparture} onArrival={setArrival} disabled={busy}/>:null}
          {!home&&<CoveragePreview status={status==='PARTIAL'?'PARTIAL':'EMPTY'} kind="ROUTE" places={route}/>}
          </>}
        </>}
        {home&&<Pressable accessibilityRole="button" accessibilityLabel={t('Stops')} accessibilityState={{expanded:advanced,disabled:busy}} disabled={busy} onPress={()=>setAdvanced(value=>!value)} style={{minHeight:46,paddingHorizontal:12,borderWidth:1,borderColor:palette.border,borderRadius:10,flexDirection:'row',alignItems:'center',gap:8,alignSelf:'flex-start'}}><AppIcon name="route" size={18} color={palette.blue}/><Text style={{fontWeight:'700',color:palette.ink}}>{t('Stops')}</Text><AppIcon name="chevronDown" size={17} color={palette.muted}/></Pressable>}
        {show('LOADS')&&<>
        <View style={{gap:6}}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><AppIcon name="route" size={17} color={palette.blue}/><Text style={{fontWeight:'800',color:palette.ink}}>{t('Stops')}</Text></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Copy message={"Multiple pickups"}/><Switch accessibilityLabel={t('Multiple pickups')} value={multiPick} onValueChange={next=>{setMultiPick(next);}} disabled={busy} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Copy message={"Multiple drop-offs"}/><Switch accessibilityLabel={t('Multiple drop-offs')} value={multiDrop} onValueChange={next=>{setMultiDrop(next);}} disabled={busy} /></View>
        </View></>}{show('SHARING')&&<>
          <TaskHeading message="Who can see it?" icon="users"/>
          <Copy message="Only selected partners can see your private capacity and location updates."/>
          {!show('CAPACITY')&&status==='PARTIAL'&&!current?.availablePercentReportedAt&&spaceField}
          <AppLink href={`/network?view=vehicles&vehicle=${encodeURIComponent(truck.id)}`} message="Manage vehicle sharing" style={{color:'#155eef',fontWeight:'700',paddingVertical:12}}/>
        </>}
        {!truck.canLocate && !truck.location && <Copy message={truck.canSetPhoneLocation?"Set your location using Vehicle location on Home before publishing.":"Choose the vehicle’s location source in Fleet, then refresh before publishing."}/>}
      </>}
      {saveCheck?<View testID="current-capacity-save-review" onLayout={scrollRef||persistentActions?()=>requestAnimationFrame(()=>contentScroll.current?.scrollToEnd({animated:false})):undefined} style={{gap:8,padding:12,borderWidth:1,borderColor:palette.border,borderRadius:10}}>
        {saveCheck.state==='checking'?<LoadingSpinner accessibilityLabel={t('Loading vehicle capacity')}/>:null}
        {saveCheck.state==='unavailable'?<><ErrorText message={t('Could not check the saved capacity. Your draft is still here.')}/><Button secondary message="Refresh" onPress={()=>run(checkSavedCapacity)} busy={busy}/></>:null}
        {saveCheck.state==='review'?<>
          <ErrorText message={t(canResume?'The saved report has not changed. Your draft is still here.':'Check the latest report before saving again. Close and reopen the editor to review it.')}/>
          <TaskHeading message="Latest published report" icon="truck"/>
          {!latestReport?<Copy message="No capacity published yet"/>:latestReport.status==='OFF_DUTY'?<Copy message="Off Duty"/>:<>
            {!!latestReport.operationsUntil&&<ReportedOperations saved={latestReport}/>}
            {latestSpace===null?<Copy message="Available space not reported"/>:<Copy>{t('Available space: {percent}%',{percent:latestSpace})}</Copy>}
            {latestReport.capacityAreaUntil?<Copy>{latestReport.areaCenter.label} · {latestReport.workRadiusKm}{t(' km')} · {t('Available until {time} EAT',{time:currentRouteSchedule(null,latestReport.capacityAreaUntil,locale).arrival})}</Copy>:null}
            {latestReport.route.length>1?<RouteStops compact kind="current" stops={latestReport.route.map(place=>place.label)}/>:null}
          </>}
          {canResume?<Button secondary message="Continue editing" onPress={()=>setSaveCheck(null)} busy={busy}/>:null}
        </>:null}
      </View>:null}
      {!fixedActions?<><ErrorText message={error?t(error):''}/>{saveAction}</>:null}
    </> : !canPublish && section!=='LOCATION' ? <><Copy message={"Your fleet owner manages capacity. You can share location and change your duty status."}/><ErrorText message={error?t(error):''} />{truck.current && truck.current.status !== 'OFF_DUTY' ? <Button message="Go Off Duty" busy={busy} onPress={() => duty(false)} /> : truck.dutyConfigured ? <Button message="Go On Duty" disabled={sourceUnavailable} busy={busy} onPress={() => duty(true)} /> : <Copy message={"Ask your fleet owner to set up capacity before going On Duty."}/>}</> : <ErrorText message={error?t(error):''}/>}
    {showClose&&section!=='HOME'&&<Button secondary message="Close" onPress={onCancel} busy={busy} />}
    </>}
  </View>;
  if(!persistentActions)return content;
  return <View style={{flexShrink:1,minHeight:0}}>
    <ScrollView ref={contentScroll} keyboardShouldPersistTaps="handled" style={{flexShrink:1}} contentContainerStyle={{padding:16,paddingBottom:24}}>{content}</ScrollView>
    {fixedActions&&!showTrips?<View testID="current-capacity-actions" style={{flexShrink:0,gap:8,padding:16,borderTopWidth:1,borderColor:palette.border,backgroundColor:palette.surface}}><ErrorText message={error?t(error):''}/>{saveAction}</View>:null}
  </View>;
}
