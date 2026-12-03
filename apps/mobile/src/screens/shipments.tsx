import {dateOnly} from '../../../../src/lib/date-calendar';
import {DatePicker} from '../components/date-picker';
import {useLanguage} from '../localization/provider';
import { AppLink } from '../components/app-link';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import {Switch} from '../components/branded-switch';
import { Redirect, router } from 'expo-router';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { ApiError } from '../api/http';
import { statusLabel, type TrackingWorkspace } from '../api/tracking';
import { Page, Title, Copy, Card, Field, Button, ErrorText, LoadingSpinner } from '../components/ui';
import { Choices } from '../components/choices';
import {TrackingDemoLabel} from '../components/tracking-demo-label';
import {isDemoTrackingShipment} from '../../../../src/lib/demo-tracking-identity.js';
import {workspaceCapabilities} from '../navigation/destinations';
import { PlacePicker, emptyPlace } from '../components/place-picker';
import {TrackingRequests} from '../components/connect-tracking';
export default function Shipments() {
 const {t}=useLanguage();
 const account = useAccount(), query = useAccountQuery<TrackingWorkspace>('/api/mobile/shipments');
 const [creating, setCreating] = useState(false);
 if (account.busy) return <Page><LoadingSpinner /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 return <Page><Title message={"Tracking"}/><Copy message={"Keep customers informed after you agree the transport work."}/><ErrorText message={query.error} />
  {!query.data && !query.error && <LoadingSpinner accessibilityLabel="Loading shipments" />}
  <Button secondary message="Refresh shipments" onPress={() => { void query.reload(); }} busy={query.loading} />
  {query.data?.canManage&&<TrackingRequests/>}
  {query.data?.canManage && !creating && <Button message="Start tracking" onPress={() => setCreating(true)} />}
  {creating && query.data && <CreateTracking workspace={query.data} onClose={() => { setCreating(false); void query.reload(); }} />}
  {query.data && !query.data.canManage && <Copy message={"Your fleet owner can enable Tracking access for you."}/>}
  {query.data?.shipments.length === 0 && <Copy message={"No shipments yet."}/>}
  {query.data?.shipments.map(item => <Card key={item.id}><Title>{item.origin} → {item.destination}</Title>{isDemoTrackingShipment(item.id)&&<TrackingDemoLabel/>}<Copy>{item.code} · {t(statusLabel(item.status))}</Copy><Copy>{item.truck} · {item.driver}</Copy><Copy>{item.cargo}</Copy><AppLink href={{ pathname: '/shipment-detail', params: { id: item.id } }} style={{ color: '#155eef', paddingVertical: 12 }} message={"Open shipment"}/></Card>)}
  {!!query.data?.shipments.length && <Copy>{t('Showing the latest {count} shipments.',{count:query.data.shipments.length})}</Copy>}
 </Page>;
}
function CreateTracking({ workspace, onClose }: { workspace: TrackingWorkspace; onClose: () => void }) {
 const account = useAccount(), lock = useRef(false);
 const [vehicleId, setVehicle] = useState(workspace.vehicles.length === 1 ? workspace.vehicles[0].id : '');
 const [origin, setOrigin] = useState(emptyPlace), [passing,setPassing]=useState(emptyPlace), [destination, setDestination] = useState(emptyPlace);
 const [cargo, setCargo] = useState(''), [email, setEmail] = useState('');
 const [pickup, setPickup] = useState(''), [delivery, setDelivery] = useState(''), [location, setLocation] = useState(false);
 const [busy, setBusy] = useState(false), [error, setError] = useState(''), [uncertain, setUncertain] = useState(false);
 async function create() {
  if (lock.current || uncertain) return;
  if (!vehicleId || !origin.placeRef || !destination.placeRef || cargo.trim().length < 3) { setError('Choose a vehicle, pickup and delivery cities, and cargo.'); return; }
  const stops=[origin.placeRef,passing.placeRef,destination.placeRef].filter(Boolean);
  if(new Set(stops).size!==stops.length){setError('Choose distinct cities for the route.');return;}
  if(!dateOnly(delivery)){setError('Choose an expected delivery date.');return;}
  lock.current = true; setBusy(true); setError('');
  try {
   const result = await account.request('/api/mobile/shipments', { vehicleId, originPlaceRef: origin.placeRef, ...(passing.placeRef?{passingPlaceRef:passing.placeRef}:{}), destinationPlaceRef: destination.placeRef, cargoSummary: cargo.trim(), customerEmail: email.trim(), expectedPickupDate: pickup.trim(), expectedDeliveryDate: delivery.trim(), trackingMode: location ? 'LOCATION_AND_STATUS' : 'STATUS_ONLY' }) as { id: string };
   onClose(); router.push({ pathname: '/shipment-detail', params: { id: result.id } });
  } catch (error) {
   if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) { setUncertain(true); setError('We could not confirm the result. Check your shipments before starting again; this shipment may already be saved.'); }
   else setError(error instanceof Error ? error.message : 'Could not start tracking.');
  } finally { lock.current = false; setBusy(false); }
 }
 return <Card><Title message={"New shipment"}/>{workspace.vehicles.length ? <><Copy message={"Vehicle and assigned driver"}/>{!workspaceCapabilities(account.session).canManageFleet?<Copy>{workspace.vehicles[0]?.label}</Copy>:<Choices value={vehicleId} options={workspace.vehicles} onChange={setVehicle} disabled={busy} />}
  <PlacePicker label="Pickup city" value={origin} onChange={setOrigin} disabled={busy} />
  <PlacePicker label="Passing through city (optional)" value={passing} onChange={setPassing} disabled={busy}/>
  {passing.placeRef?<Button secondary message="Remove passing-through city" disabled={busy} onPress={()=>setPassing(emptyPlace())}/>:null}
  <PlacePicker label="Delivery city" value={destination} onChange={setDestination} disabled={busy} />
  <Field message="Cargo" value={cargo} onChangeText={setCargo} maxLength={500} editable={!busy} />
  <Copy message="Choose one shipper or broker now, or add their account later."/><Field message="Shipper or broker account email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!busy} />
  <DatePicker message="Expected pickup" value={pickup} onChange={setPickup} disabled={busy} /><DatePicker message="Expected delivery" value={delivery} onChange={setDelivery} required disabled={busy} />
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Switch accessibilityLabel="Include approximate location" value={location} onValueChange={setLocation} disabled={busy} /><Copy message={"Include approximate location"}/></View>
  {location?<Copy message="The assigned driver shares an approximate location until unloading is approved. This choice stays with the shipment."/>:<Copy message="Customers see shipment status updates without a location."/>}
  <ErrorText message={error} /><Button message="Create shipment" busy={busy} disabled={uncertain} onPress={() => { void create(); }} /></> : <Copy message={"No assigned vehicle is available. Add a vehicle and assign its driver first."}/>}
  <Button secondary label={uncertain ? 'Check saved shipments' : 'Close'} busy={busy} onPress={onClose} />
 </Card>;
}
