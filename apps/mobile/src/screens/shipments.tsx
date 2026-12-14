import {dateOnly} from '../../../../src/lib/date-calendar';
import {DatePicker} from '../components/date-picker';
import {useLanguage} from '../localization/provider';
import { AppLink } from '../components/app-link';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import {Switch} from '../components/branded-switch';
import { Redirect, router, useFocusEffect,useLocalSearchParams } from 'expo-router';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { ApiError } from '../api/http';
import { statusLabel, type TrackingWorkspace } from '../api/tracking';
import { Page, Title, Copy, Card, Field, Button, ErrorText, LoadingSkeleton } from '../components/ui';
import { Choices } from '../components/choices';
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
 const [reference,setReference]=useState(''),[draftReference,setDraftReference]=useState(''),[page,setPage]=useState(1);
 const account = useAccount(), query = useAccountQuery<TrackingWorkspace>(`/api/mobile/shipments?${providerShipmentHistoryParams({page,reference})}`);
 const [creating, setCreating] = useState(false);
 const reloadShipments=query.reload;
 const closeCreate=useCallback(()=>{setCreating(false);void reloadShipments();},[reloadShipments]);
 const backToFleet=()=>{if(router.canGoBack())router.back();else router.replace('/account?tab=vehicles');};
 function search(value:string){setReference(value.trim());setPage(1);}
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
 return <Page key="shipments"><Title message={"Tracking"}/><Copy message={"Keep customers informed after you agree the transport work."}/><ErrorText message={query.error} />
  {!query.data && !query.error && <LoadingSkeleton layout="list" accessibilityLabel="Loading shipments" />}
  <Button secondary message="Refresh shipments" onPress={() => { void query.reload(); }} busy={query.loading||query.refreshing} />
  {query.data?.canManage&&!reference&&<TrackingRequests/>}
  {query.data?.canManage && !reference && <Button message="Start tracking" onPress={() => setCreating(true)} />}
  {query.data && !query.data.canManage && <Copy message={"Your fleet owner can enable Tracking access for you."}/>}
  {showSearch&&<Card>
   <Field message="Search by your shipment reference" value={draftReference} maxLength={40} autoCapitalize="characters" returnKeyType="search" onChangeText={setDraftReference} onSubmitEditing={()=>search(draftReference)}/>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <Button secondary message="Search" onPress={()=>search(draftReference)}/>
    {!!reference&&<Button secondary message="Clear search" onPress={()=>{setDraftReference('');search('');}}/>}
   </View>
  </Card>}
  {query.data?.canManage&&query.data.shipments.length===0&&<Copy message={reference?'No shipments match that reference.':'No shipments yet.'}/>}
  {query.data?.shipments.map(item => <Card key={item.id}><Title>{item.origin} → {item.destination}</Title>{isDemoTrackingShipment(item.id)&&<TrackingDemoLabel/>}<Copy>{item.code} · {t(statusLabel(item.status))}</Copy><Copy>{item.truck} · {item.driver}</Copy><Copy>{item.cargo}</Copy><AppLink href={{ pathname: '/shipment-detail', params: { id: item.id } }} style={{ color: '#155eef', paddingVertical: 12 }} message={"Open shipment"}/></Card>)}
  {pageCount>1&&<Card>
   <Copy>{t('Page {page} of {pages}',{page:currentPage,pages:pageCount})}</Copy>
   {currentPage>1&&<Button secondary message="Previous page" onPress={()=>setPage(currentPage-1)}/>}
   {currentPage<pageCount&&<Button secondary message="Next page" onPress={()=>setPage(currentPage+1)}/>}
  </Card>}
  {!!query.data?.shipments.length&&query.data.page===undefined&&<Copy>{t('Showing the latest {count} shipments.',{count:query.data.shipments.length})}</Copy>}
 </Page>;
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
   if(onCreated)onCreated(result.id);else{onClose();router.push({pathname:'/shipment-detail',params:{id:result.id}});}
  } catch (error) {
   if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) { setUncertain(true); setError('We could not confirm the result. Check your shipments before starting again; this shipment may already be saved.'); }
   else setError(error instanceof Error ? error.message : 'Could not start tracking.');
  } finally { lock.current = false; setBusy(false); }
 }
 return <Page><WorkspaceTaskHeader title={t('New shipment')} backMessage={selectedVehicle?'Back to vehicles':'Back to Tracking'} onBack={back}/><Card>{workspace.vehicles.length ? <><Copy message={"Vehicle and assigned driver"}/>{selectedVehicle?<Copy>{workspace.vehicles.find(vehicle=>vehicle.id===selectedVehicle)?.label}</Copy>:!workspaceCapabilities(account.session).canManageFleet?<Copy>{workspace.vehicles[0]?.label}</Copy>:<Choices value={vehicleId} options={workspace.vehicles} onChange={setVehicle} disabled={busy} />}
  <PlacePicker label="Pickup city" value={origin} onChange={setOrigin} disabled={busy} />
  <PlacePicker label="Passing through city (optional)" value={passing} onChange={setPassing} disabled={busy}/>
  {passing.placeRef?<Button secondary message="Remove passing-through city" disabled={busy} onPress={()=>setPassing(emptyPlace())}/>:null}
  <PlacePicker label="Delivery city" value={destination} onChange={setDestination} disabled={busy} />
  <Field message="Cargo" value={cargo} onChangeText={setCargo} maxLength={500} editable={!busy} />
  <Copy message="Enter the shipment owner’s email now or add it later."/><Field message="Shipment owner email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!busy} />
  <DatePicker message="Expected pickup" value={pickup} onChange={setPickup} disabled={busy} /><DatePicker message="Expected delivery" value={delivery} onChange={setDelivery} required disabled={busy} />
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Switch accessibilityLabel="Include approximate location" value={location} onValueChange={setLocation} disabled={busy} /><Copy message={"Include approximate location"}/></View>
  {location?<Copy message="The assigned driver shares an approximate location until unloading is approved. This choice stays with the shipment."/>:<Copy message="Customers see shipment status updates without a location."/>}
  <ErrorText message={error} /><Button message="Create shipment" busy={busy} disabled={uncertain} onPress={() => { void create(); }} /></> : <Copy message={"No assigned vehicle is available. Add a vehicle and assign its driver first."}/>}
  {uncertain&&<Button secondary message="Check saved shipments" busy={busy} onPress={back}/>}
 </Card></Page>;
}
