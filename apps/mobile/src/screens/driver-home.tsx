import {localizedSavedUpdate} from '../../../../src/lib/i18n/update-label.js';
import {capacityCoverageLabel} from '../../../../src/lib/capacity-coverage-label.js';
import {CapacityCoverageIndicators} from '../components/capacity-coverage-indicators';
import {availableSpacePercent,emptyShipmentPreferenceLabel} from '../../../../src/lib/capacity-space-estimate.js';
import {locationSourceKind,locationSourceLabel} from '../../../../src/lib/location-source.js';
import {capacitySharingLabel} from '../../../../src/lib/capacity-sharing';
import {useEffect,useMemo,useRef,useState} from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { Button, Copy, ErrorText, palette, LoadingSpinner } from '../components/ui';
import {capacityMapColors,capacityStatusPresentation} from '../theme/capacity-status-presentation';
import {TrackingMap} from '../components/tracking-map';
import type {TrackingArea} from '../location/tracking-area';
import {Map,Camera} from '../components/map-platform';
import {mapStyle} from '../components/map-style';
import {CapacityEditor} from './manage-capacity';
import {CargoSpacePhoto} from '../components/cargo-space-photo';
import {cargoPhotoCollectionPath} from '../api/cargo-space-photo-path';
import {DriverLocationEditor} from '../components/driver-location-editor';
import RegularService from './regular-service';
import type {MapCoverage} from '../components/tracking-map';

export function DriverHome({active=true}:{active?:boolean}){
 const {t}=useLanguage(),account=useAccount();
 const {data,error,reload,refresh}=useAccountQuery<CapacityWorkspace>('/api/mobile/capacity');
 const wasActive=useRef(active);
 useEffect(()=>{if(active&&!wasActive.current)void refresh();wasActive.current=active;},[active,refresh]);
 const capabilities=workspaceCapabilities(account.session);
 const truck=currentDrivingTruck(data?.vehicles,account.session?.user.id);
 return <View style={styles.home}>
  {truck?<HomeTruck reviewEvent={data?.reviews?.find(task=>task.vehicleId===truck.id)?.eventId} key={`${truck.id}:${truck.driverId}`} truck={truck} canPublish={!!data?.canPublish} canRegular={capabilities.ownsProviderAccount} refresh={reload} loadError={error}/>:<>
   <View testID="driver-home-map" style={styles.map}><EmptyMap/></View>
   <View style={styles.empty}>
    {!!error?<><ErrorText message={t(error)}/><Button message="Refresh" onPress={()=>{void reload();}}/></>:!data?<LoadingSpinner accessibilityLabel={t('Loading vehicle capacity')}/>:<>{!capabilities.canManageFleet?<Copy message="Ask your fleet owner to assign your vehicle."/>:<><Copy message="Choose the vehicle you drive under Manage vehicles."/><AppLink href="/account?tab=vehicles" message="Manage vehicles" style={styles.link}/></>}</>}
   </View>
  </>}
 </View>;
}

type HomeTruckProps={reviewEvent?:string;truck:CapacityTruck;canPublish:boolean;canRegular:boolean;refresh:()=>Promise<void>;loadError:string};
function HomeTruck(props:HomeTruckProps){return <DriverTruck {...props}/>;}

function DriverTruck({reviewEvent,truck,canPublish,canRegular,refresh,loadError}:HomeTruckProps){
 const {t}=useLanguage(),[section,setSection]=useState<'CAPACITY'|'REGULAR'|'LOCATION'|'PHOTO'|null>(null),[saving,setSaving]=useState(false),[planning,setPlanning]=useState(false),savingRef=useRef(false);
 const editorScroll=useRef<ScrollView|null>(null);
 const vehicleNumber=truck.platformNumber||truck.plate;
 const regular:MapCoverage[]=useMemo(()=>(truck.regularServices||[]).filter(item=>item.vehicleId===truck.id&&item.driverId===truck.driverId).map(item=>({kind:item.geometry,places:item.geometry==='ROUTE'?item.route:item.boundary,partial:false})),[truck.id,truck.driverId,truck.regularServices]);
 const photoSummary=useAccountQuery<{requests:{id:string}[];routes?:{pending:boolean}[]}>(cargoPhotoCollectionPath(truck.id));
 const pendingPhoto=Boolean(photoSummary.data?.requests.length||photoSummary.data?.routes?.some(route=>route.pending));
 const editing=section!==null;
 const location=useCapacityLocation(truck,editing,refresh),current=truck.current;
 const availableSpace=availableSpacePercent(current?.status,current?.availablePercent,current?.availablePercentReportedAt);
 const load=emptyShipmentPreferenceLabel(availableSpace,current?.acceptedLoads);
 const status=!current?t('No capacity published yet'):current.status==='OFF_DUTY'?t('Off Duty'):availableSpace===null?t('Available space not reported'):t('Available space: {percent}%',{percent:availableSpace});
 const planned=current?.status!=='OFF_DUTY'?capacityCoverageLabel('current',current?.availabilityGeometry,current?.route):null;
 const preferred=capacityCoverageLabel('preferred',regular[0]?.kind,regular[0]?.places);
 const regularTitle=preferred||'Preferred route';
 const sourceKind=locationSourceKind(truck.publishedLocationSource),reportedSource=sourceKind==='GPS'||sourceKind==='MOBILE'||sourceKind==='EXAMPLE'?sourceKind:null;
 const currentLocation=currentCapacityLocation(truck);
 const reportedLocation:TrackingArea|null=reportedSource&&currentLocation?.coordinate?{latitude:currentLocation.coordinate[1],longitude:currentLocation.coordinate[0],radius:currentLocation.radius,area:currentLocation.area,updatedAt:currentLocation.updatedAt,source:reportedSource,...(truck.locationIsDemo?{demo:true as const}:{})}:null;
 const coverage=current?.availabilityGeometry==='ROUTE'&&current.status!=='OFF_DUTY'?{kind:'ROUTE' as const,places:current.route,partial:current.status==='PARTIAL'}:undefined;
 const color=(capacityStatusPresentation[current?.status as keyof typeof capacityStatusPresentation]??capacityStatusPresentation.OFF_DUTY).text;
 const close=()=>{if(savingRef.current)return;const previous=section;setSection(null);if(previous==='PHOTO')void photoSummary.refresh();else void refresh();};
 return <>
  <View style={styles.truckBar} aria-hidden={editing} importantForAccessibility={editing?'no-hide-descendants':'auto'} accessibilityElementsHidden={editing}>
   <View style={styles.truckIcon}><AppIcon name="truck" color={palette.blue}/></View>
   <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={styles.truckName}>{truck.label}</Text><Text numberOfLines={2} style={styles.small}><Text style={truck.platformNumber?styles.number:undefined}>{vehicleNumber}</Text>{vehicleNumber?' · ':''}{truck.driver||t('No driver assigned')}</Text><Text numberOfLines={2} style={[styles.status,{color}]}>{status}{load?` · ${t(load)}`:''}{current?` · ${t(capacitySharingLabel(current.sharingMode))}`:''}</Text><CapacityCoverageIndicators planned={planned} preferred={preferred}/>{current?<Text style={styles.small}>{localizedSavedUpdate(current.updatedAt,t)}</Text>:null}</View>
  </View>
  <View testID="driver-home-map" style={styles.map} aria-hidden={editing} importantForAccessibility={editing?'no-hide-descendants':'auto'} accessibilityElementsHidden={editing}>
   {reportedLocation||coverage||regular.length?<TrackingMap fill additionalRoutes={truck.current?.mapRoutes} regular={regular} vehicleConfiguration={truck.configuration||'Vehicle'} location={reportedLocation} coverage={coverage}/>:<EmptyMap/>}
   <View pointerEvents="box-none" style={styles.mapOverlay}>
    <View style={styles.locationNote}><View style={{flexDirection:'row',gap:7,alignItems:'center'}}><AppIcon name="location" size={16} color={capacityMapColors.location}/><Text numberOfLines={2} style={[styles.small,{flex:1}]}>{reportedLocation?locationAreaLabel(reportedLocation.area,t):t(truck.selectedLocationSource===null?'Choose GPS or Phone':'No driver location shared yet')}</Text></View>{reportedLocation&&<Text style={styles.updated}>{reportedLocation.source?`${t(locationSourceLabel(reportedLocation.source))} · `:''}{t('{radius} km radius',{radius:reportedLocation.radius})}{'\n'}{localizedSavedUpdate(reportedLocation.updatedAt,t,'location')}</Text>}</View>
    {truck.canLocate&&(truck.selectedLocationSource===undefined||truck.selectedLocationSource==='MOBILE')&&<Pressable accessibilityRole="button" accessibilityLabel={t(reportedLocation?'Refresh vehicle location':'Share vehicle location')} accessibilityState={{busy:location.busy,disabled:location.busy}} disabled={location.busy} onPress={()=>{void location.shareLocation();}} style={styles.locate}>{location.busy?<LoadingSpinner color={palette.blue}/>:<AppIcon name="location" color={palette.blue}/>}</Pressable>}
    <View style={styles.actions} pointerEvents="box-none"><ScrollView style={styles.rail} contentContainerStyle={styles.railContent} showsVerticalScrollIndicator>
      <GroupButton label={canPublish?'Current capacity':'Duty status'} hint={canPublish?'Update current capacity':'Update duty status'} icon="truck" color={color} onPress={()=>{setPlanning(false);setSection('CAPACITY');}}/>
      <GroupButton label={pendingPhoto?'Photo requested':'Photo'} hint="Cargo space photo" attention={pendingPhoto?'New photo requested':undefined} icon="camera" onPress={()=>setSection('PHOTO')}/>
      {canRegular&&!!truck.driverId&&<GroupButton label={regularTitle} hint="Update preferred coverage" icon="repeat" onPress={()=>setSection('REGULAR')}/>}
      {(truck.canLocate||truck.canSetPhoneLocation)&&<GroupButton label="Location" hint="Set vehicle location" icon="pin" onPress={()=>setSection('LOCATION')}/>}
     </ScrollView></View>
    {!!(loadError||location.error)&&<View style={styles.dock}><View style={styles.error}><ErrorText message={t(loadError||location.error)}/>{!!loadError&&<Button secondary message="Refresh" onPress={()=>{void refresh();}}/>}</View></View>}
   </View>
  </View>
  <Modal visible={editing} transparent animationType="slide" onRequestClose={close}>
   <SafeAreaView style={styles.backdrop}><View style={styles.sheet} accessibilityViewIsModal><View style={styles.sheetHeader}><View style={{flex:1}}><Text accessibilityRole="header" style={styles.truckName}>{section==='PHOTO'?t('Cargo space photo'):t(section==='REGULAR'?regularTitle:section==='LOCATION'?'Vehicle location':planning?'Planned routes':canPublish?'Update current capacity':'Location and availability')}</Text><Text numberOfLines={2} style={styles.small}><Text style={truck.platformNumber?styles.number:undefined}>{vehicleNumber}</Text>{vehicleNumber?' · ':''}{truck.label}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={t('Close')} accessibilityState={{disabled:saving}} disabled={saving} onPress={close} style={styles.iconButton}><AppIcon name="close" color={palette.blue}/></Pressable></View><ScrollView ref={editorScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.editor}>{section==='PHOTO'?<CargoSpacePhoto vehicleId={truck.id} assignedDriverId={truck.driverId} canRemove={canRegular} inSheet onBusyChange={value=>{savingRef.current=value;setSaving(value);}}/>:section==='REGULAR'?<RegularService embedded vehicleId={truck.id} expectedDriverId={truck.driverId} onBusy={value=>{savingRef.current=value;setSaving(value);}} onSaved={()=>{setSection(null);void refresh();}}/>:section==='LOCATION'?<DriverLocationEditor truck={truck} onBusy={value=>{savingRef.current=value;setSaving(value);}} onSaved={()=>{setSection(null);void refresh();}}/>:section&&<CapacityEditor scrollRef={editorScroll} refreshPlan={refresh} reviewEvent={reviewEvent} section="HOME" truck={truck} canPublish={canPublish} onPlanningChange={setPlanning} onBusy={value=>{savingRef.current=value;setSaving(value);}} onSaved={()=>{setSection(null);void refresh();}} onCancel={close}/>}</ScrollView></View></SafeAreaView>
  </Modal>
 </>;
}
function GroupButton({label,hint,attention,icon,color=palette.blue,onPress}:{label:string;hint?:string;attention?:string;icon:IconName;color?:string;onPress:()=>void}){const {t}=useLanguage();return <Pressable accessibilityRole="button" accessibilityLabel={t(hint||label)} accessibilityHint={attention?t(attention):undefined} onPress={onPress} style={styles.group}><AppIcon name={icon} size={20} color={color}/><Text style={styles.groupText}>{t(label)}</Text></Pressable>;}
function EmptyMap(){return <Map style={{flex:1}} androidView="texture" mapStyle={mapStyle} attribution><Camera initialViewState={{center:[38.74,9.03],zoom:5}}/></Map>;}
const styles=StyleSheet.create({
 rail:{flexGrow:0,flexShrink:1,width:90},railContent:{gap:7,padding:3},group:{width:84,minHeight:56,paddingHorizontal:4,paddingVertical:7,backgroundColor:'rgba(255,255,255,.98)',borderRadius:12,borderWidth:1,borderColor:palette.border,flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,boxShadow:'0px 2px 8px rgba(23,44,70,.13)'},groupText:{fontSize:11,fontWeight:'700',color:palette.ink,textAlign:'center'},
 home:{flex:1,backgroundColor:'#fff'},map:{flex:1,minHeight:0,position:'relative'},truckBar:{paddingHorizontal:14,paddingVertical:10,flexDirection:'row',gap:10,alignItems:'center',borderBottomWidth:1,borderColor:palette.border},truckIcon:{width:40,height:40,backgroundColor:'#eaf1ff',borderRadius:12,alignItems:'center',justifyContent:'center'},truckName:{fontSize:17,fontWeight:'700',color:palette.ink},small:{fontSize:12,lineHeight:18,color:palette.muted},number:{fontWeight:'700',color:palette.blue},status:{fontSize:12,lineHeight:18,fontWeight:'600'},
 mapOverlay:{...StyleSheet.absoluteFill,padding:12,justifyContent:'space-between'},locationNote:{alignSelf:'flex-start',maxWidth:'80%',backgroundColor:'rgba(255,255,255,.96)',padding:9,borderRadius:12,borderWidth:1,borderColor:palette.border},updated:{fontSize:10,lineHeight:16,color:palette.muted,marginLeft:23},dock:{position:'absolute',left:12,right:108,bottom:12,gap:6},actions:{position:'absolute',right:9,top:88,bottom:12,justifyContent:'center',alignItems:'flex-end'},locate:{position:'absolute',right:12,top:12,width:48,height:48,borderRadius:16,borderWidth:1,borderColor:palette.border,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',boxShadow:'0px 3px 12px rgba(23,44,70,.12)'},error:{backgroundColor:'#fff',borderWidth:1,borderColor:'#fee2e2',padding:8,borderRadius:9,gap:6},empty:{position:'absolute',bottom:20,left:16,right:16,backgroundColor:'#fff',borderRadius:16,padding:16,gap:12,borderWidth:1,borderColor:palette.border},link:{color:palette.blue,fontSize:16,fontWeight:'700',paddingVertical:12},
 backdrop:{flex:1,backgroundColor:'rgba(23,44,70,.16)',justifyContent:'flex-end',paddingHorizontal:8,paddingTop:16},sheet:{maxHeight:'94%',width:'100%',maxWidth:640,alignSelf:'center',backgroundColor:'#fff',borderRadius:20,overflow:'hidden',flexShrink:1},sheetHeader:{flexDirection:'row',alignItems:'center',gap:10,padding:16,borderBottomWidth:1,borderColor:palette.border},iconButton:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'},editor:{padding:18,gap:14,paddingBottom:28}
});
