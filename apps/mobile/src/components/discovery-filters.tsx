import {matchesExampleDispatchGroup,type ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {capacityStatusPresentation} from '../theme/capacity-status-presentation';
import { useRef,useState,type ReactNode,type RefObject } from 'react';
import {useLanguage} from '../localization/provider';
import { Pressable,ScrollView,StyleSheet,Text,View } from 'react-native';
import { capacityFilterValues,capacityFilterValue,type TruckFilters } from '../api/discovery';
import { captureNearbyLocation } from '../location/capture';
import { Button,Copy,ErrorText,palette } from './ui';
import { AppIcon,type IconName } from './app-icon';
import { PlacePicker } from './place-picker';
import {JourneyTimeFields} from './journey-time-fields';
import {capacityJourneyInput,capacityJourneyWindow} from '../../../../src/lib/capacity-journey.js';
import {privatePhotoFilterAvailable} from '../../../../src/lib/business-capacity/photo-filter.js';
import type { Configuration } from './configuration-picker';
import { MultipleConfigurationPicker } from './multiple-configuration-picker';
import {DispatchGroups} from './dispatch-groups';
import {DispatchProviderFilter} from './dispatch-provider-filter';
import {MapFilterSheet} from './map-filter-sheet';
import {CAPACITY_FILTER_DEFAULT_SECTIONS,CAPACITY_FILTER_PRESENTATION as filterPresentation,routeStatusChoices,initialCapacityQueryShape,capacityQueryForShape,type CapacityQueryShape} from '../../../../src/lib/capacity-filter-presentation';
function Options({label,value,choices,onChange,multiple}:{label:string;value:string;choices:readonly (readonly [string,string])[];onChange:(value:string)=>void;multiple?:'status'|'stopOption'|'freshness'|'locationSource'}) {
 const {t}=useLanguage();
 const selected=multiple?capacityFilterValues(multiple,value):value?[value]:[];
 return <View style={{gap:8}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(label)}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{choices.map(([id,title])=>{
  const checked=id?selected.includes(id):selected.length===0;
  const status=multiple==='status'&&(id==='EMPTY'||id==='PARTIAL'||id==='FULL')?capacityStatusPresentation[id]:null;
  return <Pressable key={id} accessibilityRole={multiple?'checkbox':'radio'} accessibilityLabel={t(title)} accessibilityState={{checked}} aria-checked={checked}
   onPress={()=>onChange(multiple?(id?capacityFilterValue(multiple,checked?selected.filter(item=>item!==id):[...selected,id]):''):id)}
   style={{minHeight:46,maxWidth:'100%',flexDirection:'row',alignItems:'center',gap:6,borderRadius:12,padding:12,borderWidth:1,borderColor:checked?palette.blue:palette.border,backgroundColor:status?.soft??(checked?palette.blueSoft:palette.surface)}}>
   {multiple&&<View aria-hidden style={{width:18,height:18,borderWidth:1,borderRadius:4,borderColor:checked?palette.blue:palette.controlBorder,backgroundColor:checked?palette.blue:palette.surface,alignItems:'center',justifyContent:'center'}}>{checked&&<AppIcon name="check" size={13} color={palette.surface}/>}</View>}
   <Text style={{flexShrink:1,color:status?.text??palette.ink}}>{t(title)}</Text>
  </Pressable>;
 })}</View></View>;
}
function Documents({label,value,onChange,options}:{label:string;value:string;onChange:(value:string)=>void;options:readonly (readonly [string,string])[]}) {
 const {t}=useLanguage();
 const selected=value?value.split(','):[];
 return <View style={{gap:8}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(label)}</Text>{options.map(([id,title])=>{const checked=selected.includes(id);return <Pressable key={id} accessibilityRole="checkbox" accessibilityLabel={t(title)} accessibilityState={{checked}} aria-checked={checked} onPress={()=>onChange((checked?selected.filter(item=>item!==id):[...selected,id]).join(','))} style={{minHeight:46,padding:12,borderRadius:12,borderWidth:1,borderColor:checked?palette.blue:palette.border,backgroundColor:checked?'#eaf1ff':'#fff',flexDirection:'row',alignItems:'center',gap:10}}><View style={{width:22,height:22,borderRadius:5,borderWidth:1,borderColor:checked?palette.blue:'#8a9bb4',backgroundColor:checked?palette.blue:'#fff',alignItems:'center',justifyContent:'center'}}>{checked&&<AppIcon name="check" size={17} color="#fff"/>}</View><Text style={{color:palette.ink,flex:1}}>{t(title)}</Text></Pressable>;})}</View>;
}
type ProviderScope={workspaceId:string;request:(path:string)=>Promise<unknown>};
export function DiscoveryFilters({initial,configurations,onApply,onClose,onClearProfile,privateBusiness=false,privateRoutes=privateBusiness,providerScope,mapSurface,exampleGroup}:{initial:TruckFilters;exampleGroup?:ExampleDispatchGroup;configurations:Configuration[];onApply:(filters:TruckFilters)=>void;onClose:()=>void;onClearProfile?:()=>void;privateBusiness?:boolean;privateRoutes?:boolean;providerScope?:ProviderScope;mapSurface?:RefObject<View|null>}) {
 const {t}=useLanguage();
 const [draft,setDraft]=useState<TruckFilters>(()=>{const {loadType:_retiredControl,...visibleFilters}=initial;return {...visibleFilters,...(visibleFilters.departAfter?{departAfter:capacityJourneyInput(visibleFilters.departAfter)}:{}),
  ...(visibleFilters.arriveBy?{arriveBy:capacityJourneyInput(visibleFilters.arriveBy)}:{})};}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[openGroups,setOpenGroups]=useState(()=>({...CAPACITY_FILTER_DEFAULT_SECTIONS})),epoch=useRef(0);
 const [groups,setGroups]=useState(false);
 const [queryShape,setQueryShape]=useState<CapacityQueryShape>(()=>initialCapacityQueryShape(initial));
 const set=(key:keyof TruckFilters,value:string)=>setDraft(d=>({...d,[key]:value}));
 // A filter kept across guest groups must stay removable until explicitly cleared.
 const selectedTypes=capacityFilterValues('vehicleCategory',draft.vehicleCategory);
 const availableTypes=exampleGroup&&!privateBusiness
  ?configurations.filter(item=>matchesExampleDispatchGroup(exampleGroup,item.name)||selectedTypes.includes(item.name))
  :configurations;
 const preferred=draft.routeScope==='PREFERRED';
 const showPhoto=privateBusiness&&privatePhotoFilterAvailable(draft.routeScope);
 function changeRouteScope(scope:string){
  if(scope===draft.routeScope)return;
  if(scope!=='PREFERRED'&&!preferred){
   setDraft(previous=>({...previous,routeScope:scope,status:'',...(!privatePhotoFilterAvailable(scope)?{photoPresent:'',photoMaxAgeHours:''}:{})}));return;
  }
  setQueryShape('ROUTE');
  setDraft(previous=>({
   ...capacityQueryForShape(capacityQueryForShape(previous,'AREA'),'ROUTE'),
   routeScope:scope,geometry:'',status:'',minAvailablePercent:'',photoPresent:'',photoMaxAgeHours:'',freshness:'',stopOption:'',locationSource:'',
   truckCityPlaceRef:'',truckCityLabel:'',truckLocationRadiusKm:'',nearLat:'',nearLng:'',nearRadiusKm:'',
  }));
 }
 const cancel=()=>{epoch.current++;onClose();};
 const nearby=async()=>{const id=++epoch.current;setBusy(true);setError('');try{const fix=await captureNearbyLocation(5);if(id===epoch.current)setDraft(d=>({...d,truckCityPlaceRef:'',truckCityLabel:'',truckLocationRadiusKm:'',nearLat:String(fix.approximateLat),nearLng:String(fix.approximateLng),nearRadiusKm:d.nearRadiusKm||String(filterPresentation.nearbyDistance.defaultKm)}));}catch(e){if(id===epoch.current)setError(e instanceof Error?e.message:'Could not find your location.');}finally{if(id===epoch.current)setBusy(false);}};
 const group=(key:keyof typeof openGroups,icon:IconName,children:ReactNode)=>{
  const definition=filterPresentation.groups[key],expanded=openGroups[key];
  return <View key={key} testID={`capacity-filter-${key}`} style={styles.group}>
   <Pressable accessibilityRole="button" accessibilityLabel={t(definition.label)} accessibilityState={{expanded}} aria-expanded={expanded} onPress={()=>setOpenGroups(value=>({...value,[key]:!value[key]}))} style={[styles.groupTrigger,expanded&&styles.groupExpanded]}>
    <AppIcon name={icon} size={18} color={palette.blue}/><Text style={styles.groupLabel}>{t(definition.label)}</Text><AppIcon name={expanded?'chevronUp':'chevronDown'} size={17} color={palette.bluePressed}/>
   </Pressable>
   {expanded?<View style={styles.groupBody}>{children}</View>:null}
  </View>;
 };
 if(groups&&providerScope&&!onClearProfile)return <DispatchGroups workspaceId={providerScope.workspaceId}
  selectedId={draft.dispatchGroup||''} onBack={()=>setGroups(false)} onSelect={choice=>{
   setDraft(previous=>({...previous,dispatchGroup:choice?.id,dispatchGroupName:choice?.name}));
   setGroups(false);
  }}/>;
 return <MapFilterSheet mapSurface={mapSurface} title="Vehicle filters" closeLabel="Close filters" onClose={cancel} testID="dispatch-filter-dialog" backdropTestID="dispatch-filter-backdrop">
 <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
 {onClearProfile&&<View style={{gap:8}}><Copy message="Showing selected profile vehicles"/><Button secondary message="Show all transporters" onPress={()=>{onClearProfile();onClose();}}/></View>}
 {!onClearProfile&&providerScope?<Pressable accessibilityRole="button" accessibilityLabel={t('Dispatch groups')}
  style={styles.groupPicker} disabled={busy} onPress={()=>setGroups(true)}>
   <AppIcon name="truck" color={palette.blue} size={18}/>
   <View style={{flex:1,gap:3}}><Text style={styles.groupName}>{t('Dispatch groups')}</Text>
    {!!draft.dispatchGroupName&&<Text style={styles.chosenGroup}>{draft.dispatchGroupName}</Text>}
   </View>
   <AppIcon name={draft.dispatchGroup?"check":"next"} color={palette.blue} size={16}/>
 </Pressable>:null}
 {!onClearProfile&&providerScope&&group('providers','users',<DispatchProviderFilter {...providerScope} value={draft.providers||''} onChange={value=>set('providers',value)}/>)}
 {group('vehicle','truck',<>
  <MultipleConfigurationPicker value={draft.vehicleCategory||''} options={availableTypes} onChange={value=>set('vehicleCategory',value)}/>
  {!preferred?<><Options multiple="status" label="Vehicle availability" value={draft.status||''} choices={[[ '',privateRoutes?'Any status':'Any available vehicle'],...routeStatusChoices(privateRoutes,draft.routeScope)]} onChange={value=>set('status',value)}/>
  <Options label={filterPresentation.availableSpace.label} value={draft.minAvailablePercent||''} choices={filterPresentation.availableSpace.options} onChange={value=>set('minAvailablePercent',value)}/></>:null}
  {!preferred&&group('location','pin',<><View style={{gap:10}}><PlacePicker label="Vehicle in or near a city" value={{placeRef:draft.truckCityPlaceRef||'',label:draft.truckCityLabel||''}} onChange={place=>{epoch.current++;setBusy(false);setDraft(d=>({...d,truckCityPlaceRef:place.placeRef,truckCityLabel:place.label,truckLocationRadiusKm:d.truckLocationRadiusKm||String(filterPresentation.cityDistance.defaultKm),nearLat:'',nearLng:'',nearRadiusKm:''}));}}/>{!!draft.truckCityPlaceRef&&<><Options label="Distance from city" value={draft.truckLocationRadiusKm||String(filterPresentation.cityDistance.defaultKm)} choices={filterPresentation.cityDistance.choices} onChange={value=>set('truckLocationRadiusKm',value)}/><Button secondary message="Clear selected city" onPress={()=>setDraft(d=>({...d,truckCityPlaceRef:'',truckCityLabel:'',truckLocationRadiusKm:''}))}/></>}<Button secondary label={draft.nearLat?'Update my approximate area':'Use my approximate area'} busy={busy} onPress={()=>void nearby()}/>{!!draft.nearLat&&<><Options label="Distance from my area" value={draft.nearRadiusKm||String(filterPresentation.nearbyDistance.defaultKm)} choices={filterPresentation.nearbyDistance.choices} onChange={value=>set('nearRadiusKm',value)}/><Button secondary message="Remove my area" onPress={()=>setDraft(d=>({...d,nearLat:'',nearLng:'',nearRadiusKm:''}))}/></>}</View><Options multiple="locationSource" label={filterPresentation.locationSource.label} value={draft.locationSource||''} choices={[["",filterPresentation.locationSource.anyLabel] as const,...filterPresentation.locationSource.options]} onChange={value=>set('locationSource',value)}/></>)}
 </>)}
 {group('availability','route',<>
  {privateRoutes&&<Options label={filterPresentation.routeScope.label} value={draft.routeScope||''} choices={filterPresentation.routeScope.options.filter(([value])=>privateBusiness||value!=='PREFERRED')} onChange={changeRouteScope}/>}
  {preferred?<View style={{flexDirection:'row',gap:8}}>{([['AREA','Area','map'],['ROUTE','Route','route']] as const).map(([value,label,icon])=><Pressable key={value} accessibilityRole="radio" accessibilityLabel={t(label)} accessibilityState={{checked:queryShape===value,disabled:busy}} disabled={busy} onPress={()=>setQueryShape(value)} style={{minHeight:48,flex:1,borderRadius:12,padding:12,borderWidth:1,borderColor:queryShape===value?palette.blue:palette.border,backgroundColor:queryShape===value?'#eaf1ff':'#fff',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}}><AppIcon name={icon} size={20} color={palette.blue}/><Text style={{color:palette.ink,fontWeight:'700'}}>{t(label)}</Text></Pressable>)}</View>:null}
  {queryShape==='AREA'?<View style={{gap:10}}><PlacePicker label="Area" value={{placeRef:draft.currentAreaPlaceRef||'',label:draft.currentAreaLabel||''}} onChange={place=>setDraft(d=>({...d,currentAreaPlaceRef:place.placeRef,currentAreaLabel:place.label,currentAreaRadiusKm:d.currentAreaRadiusKm||String(filterPresentation.cityDistance.defaultKm)}))}/>{!!draft.currentAreaPlaceRef&&<><Options label="Distance from city" value={draft.currentAreaRadiusKm||String(filterPresentation.cityDistance.defaultKm)} choices={filterPresentation.cityDistance.choices} onChange={value=>set('currentAreaRadiusKm',value)}/><Button secondary message="Clear selected city" onPress={()=>setDraft(d=>({...d,currentAreaPlaceRef:'',currentAreaLabel:'',currentAreaRadiusKm:''}))}/></>}</View>:<>
<View style={{gap:10}}>{(['origin','destination'] as const).map(kind=><PlacePicker key={kind} label={kind==='origin'?'Origin':'Destination'} value={{placeRef:draft[`${kind}PlaceRef`]||'',label:draft[`${kind}Label`]||''}} onChange={place=>setDraft(d=>({...d,[`${kind}PlaceRef`]:place.placeRef,[`${kind}Label`]:place.label,[`${kind}RadiusKm`]:d[`${kind}RadiusKm`]||String(filterPresentation.routeDistance.defaultKm)}))}/>)}</View><View style={{gap:10}}>{(['origin','destination'] as const).map(kind=>draft[`${kind}PlaceRef`]?<View key={kind} style={{gap:8}}><Options label={kind==='origin'?'Origin range':'Destination range'} value={draft[`${kind}RadiusKm`]||String(filterPresentation.routeDistance.defaultKm)} choices={filterPresentation.routeDistance.choices} onChange={value=>set(`${kind}RadiusKm`,value)}/><Button secondary label={`Remove ${kind}`} onPress={()=>setDraft(d=>({...d,[`${kind}PlaceRef`]:'',[`${kind}Label`]:'',[`${kind}RadiusKm`]:''}))}/></View>:null)}</View>{!preferred&&!!(draft.originPlaceRef||draft.destinationPlaceRef)&&<Options label={filterPresentation.routeDirection.label} value={draft.directionMode||'DIRECT'} choices={filterPresentation.routeDirection.options} onChange={value=>set('directionMode',value)}/>}
   {!preferred?<JourneyTimeFields filtering
    departure={draft.departAfter||''} arrival={draft.arriveBy||''}
    onDeparture={value=>set('departAfter',value)} onArrival={value=>set('arriveBy',value)} disabled={busy}/>:null}
  </>}
 </>)}
 {group('more','filters',<>{!preferred?<><Options multiple="freshness" label={filterPresentation.freshness.label} value={draft.freshness||''} choices={[["",filterPresentation.freshness.anyLabel] as const,...filterPresentation.freshness.options]} onChange={value=>set('freshness',value)}/>{showPhoto?<Options label={filterPresentation.privatePhoto.label} value={draft.photoMaxAgeHours||draft.photoPresent==='true'&&'present'||''} choices={filterPresentation.privatePhoto.options} onChange={value=>setDraft(d=>({...d,photoPresent:value?'true':'',photoMaxAgeHours:value&&value!=='present'?value:''}))}/>:null}<Options multiple="stopOption" label={filterPresentation.stops.label} value={draft.stopOption||''} choices={[["",filterPresentation.stops.anyLabel] as const,...filterPresentation.stops.options]} onChange={value=>set('stopOption',value)}/></>:null}<View style={{gap:8}}><Text style={{fontWeight:'700',color:palette.ink}}>{t(filterPresentation.documents.title)}</Text><Copy message={"Only current, approved documents. Every selected document must match."}/></View>{filterPresentation.documents.groups.map(documentGroup=><Documents key={documentGroup.key} label={documentGroup.label} value={draft[documentGroup.key]||''} onChange={value=>set(documentGroup.key,value)} options={documentGroup.options}/>)}</>)}
 </ScrollView>
 {error?<View style={styles.error}><ErrorText message={error}/></View>:null}
 <View style={styles.footer}>
 <Pressable accessibilityRole="button" accessibilityLabel={t('Reset vehicle filters')} disabled={busy} onPress={()=>{epoch.current++;setBusy(false);setError('');setDraft({});setQueryShape('ROUTE');}} style={[styles.footerButton,styles.clear,busy&&styles.disabled]}><Text style={styles.clearLabel}>{t('Clear')}</Text></Pressable>
 <Pressable accessibilityRole="button" accessibilityLabel={t('Show vehicles')} disabled={busy} onPress={()=>{epoch.current++;const {departAfter,arriveBy,photoPresent,photoMaxAgeHours,...filters}=capacityQueryForShape(draft,queryShape);try{const window=capacityJourneyWindow(departAfter,arriveBy);
  onApply({...filters,...(showPhoto?{...(photoPresent?{photoPresent}:{}),...(photoMaxAgeHours?{photoMaxAgeHours}:{})}:{}),...(preferred?{geometry:queryShape==='AREA'?'RADIUS':'ROUTE'}:{}),...(window.start?{departAfter:window.start}:{}),...(window.end?{arriveBy:window.end}:{})});}catch(reason){setError(reason instanceof Error&&reason.message==='INVALID_CAPACITY_JOURNEY_RANGE'?'Journey arrival must be at or after departure.':'Enter a valid journey date and time.');}}} style={[styles.footerButton,styles.apply,busy&&styles.disabled]}><AppIcon name="map" size={17} color={palette.surface}/><Text style={styles.applyLabel}>{t('Show vehicles')}</Text></Pressable>
 </View></MapFilterSheet>;
}

const styles=StyleSheet.create({
 groupPicker:{flexDirection:'row',alignItems:'center',gap:9,padding:11,borderWidth:1,borderColor:palette.border,borderRadius:12,minHeight:48},
 groupName:{fontSize:15,color:palette.ink,fontWeight:'700'},
 chosenGroup:{fontSize:14,color:palette.bluePressed,fontWeight:'600'},
 scroll:{flexShrink:1,flexGrow:0,minHeight:0,backgroundColor:palette.canvas},content:{padding:12,gap:9},
 group:{borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface,overflow:'hidden'},
 groupTrigger:{minHeight:48,paddingHorizontal:11,paddingVertical:5,flexDirection:'row',alignItems:'center',gap:8},
 groupExpanded:{backgroundColor:palette.blueSoft},
 groupLabel:{flex:1,color:palette.ink,fontSize:15,lineHeight:20,fontWeight:'700'},
 groupBody:{padding:11,gap:14,borderTopWidth:1,borderColor:palette.borderSoft},
 error:{paddingHorizontal:12,paddingTop:7},
 footer:{flexDirection:'row',gap:8,padding:10,borderTopWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
 footerButton:{minHeight:46,paddingHorizontal:12,paddingVertical:5,borderRadius:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
 clear:{minWidth:82,borderWidth:1,borderColor:palette.border},clearLabel:{color:palette.bluePressed,fontWeight:'700',flexShrink:1},
 apply:{flex:1,backgroundColor:palette.blue},applyLabel:{color:palette.surface,fontWeight:'800',flexShrink:1},disabled:{opacity:.55},
});
