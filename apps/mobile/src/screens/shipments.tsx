import {TrackingListTools} from '../components/tracking-list-tools';
import {dateOnly} from '../../../../src/lib/date-calendar';
import {DatePicker} from '../components/date-picker';
import {useLanguage} from '../localization/provider';
import {AppIcon} from '../components/app-icon';
import {RouteStops} from '../components/route-stops';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import {Switch} from '../components/branded-switch';
import { Redirect, router, useFocusEffect,useLocalSearchParams } from 'expo-router';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { ApiError } from '../api/http';
import { statusLabel, type TrackingWorkspace } from '../api/tracking';
import { Page, Title, Copy, Card, Field, Button, ErrorText, LoadingSkeleton, palette } from '../components/ui';
import { Choices } from '../components/choices';
import {PickerSheet} from '../components/picker-sheet';
import {canonicalVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {TrackingDemoLabel} from '../components/tracking-demo-label';
import {isDemoTrackingShipment} from '../../../../src/lib/demo-tracking-identity.js';
import {workspaceCapabilities} from '../navigation/destinations';
import {customerLinkUuid} from '../navigation/customer-app-link';
import { PlacePicker, emptyPlace } from '../components/place-picker';
import {TrackingRequests} from '../components/connect-tracking';
import {WorkspaceTaskHeader} from '../components/workspace-task';
import {providerShipmentHistoryParams} from '../../../../src/lib/provider-shipment-history.js';
export default function Shipments() {
 const {t}=useLanguage();
 const {fleetVehicle}=useLocalSearchParams<{fleetVehicle?:string}>();
 const [reference,setReference]=useState(''),[page,setPage]=useState(1);
 const account = useAccount(), query = useAccountQuery<TrackingWorkspace>(`/api/mobile/shipments?${providerShipmentHistoryParams({page,reference})}`);
 const [creating, setCreating] = useState(false);
 const refreshRequestsRef=useRef<null|(()=>void)>(null);
 const reloadShipments=query.reload;
 function refreshList(){
  refreshRequestsRef.current?.();
  void reloadShipments();
 }
 const closeCreate=useCallback(()=>{setCreating(false);void reloadShipments();},[reloadShipments]);
 const backToFleet=()=>{if(router.canGoBack())router.back();else router.replace('/account?tab=vehicles');};
 function search(value:string){
  const next=value.trim();
  if(next===reference&&page===1)refreshList();
  else {setReference(next);setPage(1);}
 }
 if (account.busy) return <Page><LoadingSkeleton layout="list" /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 if(fleetVehicle!==undefined){
  if(typeof fleetVehicle!=='string'||!customerLinkUuid.test(fleetVehicle))return <Redirect href="/link-unavailable"/>;
  if(query.data?.canManage&&workspaceCapabilities(account.session).canManageFleet&&query.data.vehicles.some(vehicle=>vehicle.id===fleetVehicle)){
   return <CreateTracking key={fleetVehicle} workspace={query.data} selectedVehicle={fleetVehicle} onClose={backToFleet} onCreated={id=>router.replace({pathname:'/shipment-detail',params:{id}})}/>;
  }
  return <Page><WorkspaceTaskHeader title={t('New shipment')} backMessage="Back to vehicles" onBack={backToFleet}/>{query.loading?<LoadingSkeleton/>:query.error?<><ErrorText message={query.error}/><Button secondary message="Refresh shipments" onPress={()=>{void reloadShipments();}}/></>:<Copy message="This vehicle is no longer available in your workspace."/>}</Page>;
 }
 if (creating && query.data?.canManage) return <CreateTracking workspace={query.data} onClose={closeCreate}/>;
 const showSearch=query.data?query.data.canManage&&query.data.page!==undefined:Boolean(reference||page>1);
 const currentPage=query.data?.page??1,pageCount=query.data?.pageCount??1;
 return <Page key="shipments" compact><Title message="Tracking"/><ErrorText message={query.error} />
  {Boolean(query.data||query.error||showSearch) && <TrackingListTools
    collection="shipments" onCreate={query.data?.canManage&&!reference?()=>setCreating(true):undefined}
    onSearch={showSearch?search:undefined} reference={reference}
    onRefresh={refreshList} busy={query.loading||query.refreshing}/>}
  {!query.data && !query.error && <LoadingSkeleton layout="list" accessibilityLabel="Loading shipments" />}
  {query.data?.canManage&&!reference&&<TrackingRequests refreshInboxRef={refreshRequestsRef}/>}
  {query.data && !query.data.canManage && <Copy message={"Your fleet owner can enable Tracking access for you."}/>}
  {query.data?.canManage&&query.data.shipments.length===0&&<Copy message={reference?'No shipments match that reference.':'No shipments yet.'}/>}
  {query.data?.canManage&&query.data.shipments.map(item=>{
   const stops=item.origin===item.destination?[item.origin]:[item.origin,item.destination];
   const status=t(statusLabel(item.status));
   const vehicle=[item.truck,item.driver].filter(Boolean).join(' · ');
   return <Pressable key={item.id} accessibilityRole="link" accessibilityLabel={[t('Open shipment'),item.code,status,...stops,item.cargo,vehicle].filter(Boolean).join(' · ')}
     onPress={()=>router.push({pathname:'/shipment-detail',params:{id:item.id}})}
     style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:8,padding:12,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:pressed?palette.blueSoft:palette.surface})}>
     <View style={{flex:1,minWidth:0,gap:4}}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',columnGap:8,rowGap:2}}>
       <Text style={{fontSize:14,fontWeight:'800',color:palette.ink}}>{item.code}</Text>
       <Text style={{fontSize:13,fontWeight:'700',color:palette.bluePressed}}>{status}</Text>
      </View>
      <RouteStops compact kind="current" stops={stops}/>
      {!!item.cargo&&<Text numberOfLines={2} style={{color:palette.ink,fontSize:14,lineHeight:19}}>{item.cargo}</Text>}
      {!!vehicle&&<Text style={{color:palette.muted,fontSize:13,lineHeight:18}}>{vehicle}</Text>}
      {isDemoTrackingShipment(item.id)&&<TrackingDemoLabel/>}
     </View>
     <AppIcon name="next" color={palette.blue} size={19}/>
    </Pressable>;
  })}
  {pageCount>1&&<Card>
   <Copy>{t('Page {page} of {pages}',{page:currentPage,pages:pageCount})}</Copy>
   {currentPage>1&&<Button secondary message="Previous page" onPress={()=>setPage(currentPage-1)}/>}
   {currentPage<pageCount&&<Button secondary message="Next page" onPress={()=>setPage(currentPage+1)}/>}
  </Card>}
  {!!query.data?.shipments.length&&query.data.page===undefined&&<Copy>{t('Showing the latest {count} shipments.',{count:query.data.shipments.length})}</Copy>}
 </Page>;
}
function ShipmentVehiclePicker({vehicles, value, onChange, disabled}: {
 vehicles: TrackingWorkspace['vehicles']; value: string; onChange: (id:string)=>void; disabled: boolean;
}) {
 const {t}=useLanguage();
 // A null query closes the picker and discards the last search without changing the draft.
 const [query,setQuery]=useState<string|null>(null);
 if(vehicles.length<=3)return <Choices value={value} options={vehicles} onChange={onChange} disabled={disabled}/>;
 const current=vehicles.find(vehicle=>vehicle.id===value);
 const needle=canonicalVehicleNumber(query||'').toLowerCase();
 const matches=needle?vehicles.filter(vehicle=>vehicle.label.toLowerCase().includes(needle)):vehicles;
 return <>
  <Button secondary label={current?.label||t('Choose a vehicle')} disabled={disabled} onPress={()=>setQuery('')}/>
  {query!==null&&<PickerSheet title={t('Vehicle and assigned driver')} count={matches.length} onClose={()=>setQuery(null)}
   search={<Field message="Search vehicles" value={query} onChangeText={setQuery} autoCapitalize="none" maxLength={80}/>}>
   {matches.length?<Choices value={value} options={matches} disabled={disabled} onChange={id=>{onChange(id);setQuery(null);}}/>
    :<Copy message="No vehicles match this search."/>}
  </PickerSheet>}
 </>;
}
function CreateTracking({ workspace, onClose,selectedVehicle,onCreated }: { workspace: TrackingWorkspace; onClose: () => void;selectedVehicle?:string;onCreated?:(id:string)=>void }) {
 const account = useAccount(), lock = useRef(false);
 const [vehicleId, setVehicle] = useState(selectedVehicle||(workspace.vehicles.length === 1 ? workspace.vehicles[0].id : ''));
 const [origin, setOrigin] = useState(emptyPlace), [passing,setPassing]=useState(emptyPlace), [destination, setDestination] = useState(emptyPlace);
 const [cargo, setCargo] = useState(''), [email, setEmail] = useState('');
 const [pickup, setPickup] = useState(''), [delivery, setDelivery] = useState(''), [location, setLocation] = useState(false);
 const [busy, setBusy] = useState(false), [error, setError] = useState(''), [uncertain, setUncertain] = useState(false);
 const {t}=useLanguage();
 const back=useCallback(()=>{if(!lock.current)onClose();},[onClose]);
 useFocusEffect(useCallback(()=>{
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});
  return ()=>subscription.remove();
 },[back]));
 async function create() {
  if (lock.current || uncertain) return;
  if(passing.label&&!passing.placeRef){setError('Choose the stop from the search results or clear it.');return;}
  if (!workspace.vehicles.some(vehicle=>vehicle.id===vehicleId) || !origin.placeRef || !destination.placeRef || cargo.trim().length < 3) { setError('Choose a vehicle, pickup and delivery cities, and cargo.'); return; }
  const stops=[origin.placeRef,passing.placeRef,destination.placeRef].filter(Boolean);
  if(new Set(stops).size!==stops.length){setError('Choose distinct cities for the route.');return;}
  if(!dateOnly(delivery)){setError('Choose an expected delivery date.');return;}
  lock.current = true; setBusy(true); setError('');
  try {
   const result = await account.request('/api/mobile/shipments', { vehicleId, originPlaceRef: origin.placeRef, ...(passing.placeRef?{passingPlaceRef:passing.placeRef}:{}), destinationPlaceRef: destination.placeRef, cargoSummary: cargo.trim(), customerEmail: email.trim(), expectedPickupDate: pickup.trim(), expectedDeliveryDate: delivery.trim(), trackingMode: location ? 'LOCATION_AND_STATUS' : 'STATUS_ONLY' }) as { id: string };
   if(!result||typeof result.id!=='string'||!customerLinkUuid.test(result.id))throw new ApiError(503,'INVALID_RESPONSE','Could not start tracking.');
   if(onCreated)onCreated(result.id);else{onClose();router.push({pathname:'/shipment-detail',params:{id:result.id}});}
  } catch (error) {
   if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) { setUncertain(true); setError('We could not confirm the result. Check your shipments before starting again; this shipment may already be saved.'); }
   else setError(error instanceof Error ? error.message : 'Could not start tracking.');
  } finally { lock.current = false; setBusy(false); }
 }
 return <Page><WorkspaceTaskHeader title={t('New shipment')} backMessage={selectedVehicle?'Back to vehicles':'Back to Tracking'} onBack={back}/><Card>{workspace.vehicles.length ? <><Copy message="Vehicle and assigned driver"/>
  {selectedVehicle?<Copy>{workspace.vehicles.find(vehicle=>vehicle.id===selectedVehicle)?.label}</Copy>
   :workspace.vehicles.length===1||!workspaceCapabilities(account.session).canManageFleet?<Copy>{workspace.vehicles[0]?.label}</Copy>
   :<ShipmentVehiclePicker vehicles={workspace.vehicles} value={vehicleId} onChange={setVehicle} disabled={busy}/>}
  <PlacePicker label="Pickup city" value={origin} onChange={setOrigin} disabled={busy} />
  <PlacePicker label="Passing through city (optional)" value={passing} onChange={setPassing} disabled={busy}/>
  {passing.placeRef?<Button secondary message="Remove passing-through city" disabled={busy} onPress={()=>setPassing(emptyPlace())}/>:null}
  <PlacePicker label="Delivery city" value={destination} onChange={setDestination} disabled={busy} />
  <Field message="Cargo" value={cargo} onChangeText={setCargo} maxLength={500} editable={!busy} />
  <Copy message={account.session?.user.operatingModel==='FLEET_TRANSPORTER'&&account.session.user.ownsProviderAccount?'Enter the team’s registered email for this shipment only. Leave blank for a direct shipment.':'Add the team now or later for this shipment only. This does not share your vehicle for future work.'}/><Field message="Logistics team email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!busy} />
  <DatePicker message="Expected pickup" value={pickup} onChange={setPickup} disabled={busy} /><DatePicker message="Expected delivery" value={delivery} onChange={setDelivery} required disabled={busy} />
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Switch accessibilityLabel="Include approximate location" value={location} onValueChange={setLocation} disabled={busy} /><View style={{flex:1}}><Copy message="Include approximate location"/></View></View>
  {location?<Copy message="The assigned driver shares an approximate location until unloading is approved. This choice stays with the shipment."/>:<Copy message="Customers see shipment status updates without a location."/>}
  <ErrorText message={error} /><Button message="Create shipment" busy={busy} disabled={uncertain} onPress={() => { void create(); }} /></> : <Copy message={"No assigned vehicle is available. Add a vehicle and assign its driver first."}/>}
  {uncertain&&<Button secondary message="Check saved shipments" busy={busy} onPress={selectedVehicle?()=>router.replace('/shipments'):back}/>}
 </Card></Page>;
}
