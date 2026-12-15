import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {DatePicker} from '../components/date-picker';
import { useRef, useState } from 'react';

import {ConfirmationButton} from '../components/confirmation-button';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { Page, Copy, Card, Field, Button, ErrorText, LoadingSkeleton } from '../components/ui';
import { PlacePicker, type Place } from '../components/place-picker';
import { Choices } from '../components/choices';
import { ApiError } from '../api/http';
import {WorkspaceAction,WorkspaceTaskHeader,WorkspaceFact} from '../components/workspace-task';
import {useLanguage} from '../localization/provider';
type Recovery = { id: string; revision: string; status: string; cargo: string; origin: Place; passing:Place;destination: Place; pickupDate: string; deliveryDate: string; vehicleId: string; actions: string[]; vehicles: { id: string; label: string }[] };
export default function ManageShipment() {
 const { id } = useLocalSearchParams<{ id: string }>(), account = useAccount(),{t}=useLanguage();
 const query = useAccountQuery<Recovery>(`/api/mobile/shipments/${encodeURIComponent(typeof id === 'string' ? id : '')}/recovery`);
 if (account.busy) return <Page><LoadingSkeleton layout="detail" /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 const back=()=>{if(router.canGoBack())router.back();else router.replace({pathname:'/shipment-detail',params:{id}});};
 return <Page><ErrorText message={query.error} />{query.data?<RecoveryForm key={query.data.revision} data={query.data} reload={query.reload} onClose={back}/>:<><WorkspaceTaskHeader title={t('Manage shipment')} backMessage="Shipment details" onBack={back}/>{query.loading?<LoadingSkeleton/>:<Button secondary message="Reload current details" onPress={()=>void query.reload()}/>}</>}</Page>;
}
function RecoveryForm({ data,reload,onClose }: { data: Recovery;reload:()=>Promise<void>;onClose:()=>void }) {
 const account = useAccount(), lock = useRef(false),{t,locale}=useLanguage();
 const [action, setAction] = useState(''), [reason, setReason] = useState(''), [cargo, setCargo] = useState(data.cargo);
 const [origin, setOrigin] = useState(data.origin), [passing,setPassing]=useState(data.passing),[destination, setDestination] = useState(data.destination);
 const [pickup, setPickup] = useState(data.pickupDate), [delivery, setDelivery] = useState(data.deliveryDate), [vehicle, setVehicle] = useState('');
 const [busy, setBusy] = useState(false), [error, setError] = useState(''), [mustReload, setMustReload] = useState(false);
 const replacementVehicles=data.vehicles.filter(item=>item.id!==data.vehicleId);
 async function save() {
  if (lock.current || mustReload || !data.actions.includes(action)) return;
  if (reason.trim().length < 5) { setError('Add a short reason (at least 5 characters).'); return; }
  if (action === 'REASSIGN' && !replacementVehicles.some(item=>item.id===vehicle)) { setError('Choose a replacement vehicle.'); return; }
  lock.current = true; setBusy(true); setError('');
  try { const common = { action, revision: data.revision, reason: reason.trim() };
   await account.request(`/api/mobile/shipments/${data.id}/recovery`, action === 'CORRECT' ? { ...common, cargo_summary: cargo.trim(), origin_place_ref: origin.placeRef,passing_place_ref:passing.placeRef, destination_place_ref: destination.placeRef, expected_pickup_date: pickup.trim(), expected_delivery_date: delivery.trim() } : action === 'REASSIGN' ? { ...common, vehicle_id: vehicle } : { ...common, confirm: 'CANCEL' });
   router.back();
  } catch (error) { setError(error instanceof Error ? error.message : 'Could not confirm the change. Reload current details before trying again.'); if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500 || error.status === 409) setMustReload(true); }
  finally { lock.current = false; setBusy(false); }
 }
 const heading=<WorkspaceTaskHeader title={t('Manage shipment')} subtitle={data.cargo} backMessage="Shipment details" hardwareBack disabled={busy} onBack={()=>{if(!lock.current)onClose();}}/>;
 if (!data.actions.length) return <>{heading}<Copy message={"This shipment is closed. Its history is retained."}/></>;
 const routeEditable = ['CREATED', 'TO_PICKUP'].includes(data.status);
 const actions=[{id:'CORRECT',label:'Correct details',icon:'manual' as const},{id:'REASSIGN',label:'Change vehicle and driver',icon:'truck' as const},{id:'CANCEL',label:'Cancel tracking',icon:'close' as const}].filter(item=>data.actions.includes(item.id)&&(item.id!=='REASSIGN'||replacementVehicles.length>0));
 if(!actions.length)return <>{heading}<Copy message="No other eligible vehicle is available."/></>;
 if(!action)return <>{heading}<Card><WorkspaceFact message="Cargo" value={data.cargo}/><WorkspaceFact message="Route" value={[data.origin.label,data.passing.label,data.destination.label].filter(Boolean).join(' → ')}/>{actions.map(item=><WorkspaceAction key={item.id} message={item.label} icon={item.icon} onPress={()=>{setError('');setReason('');setAction(item.id);}}/>)}</Card><Button compact secondary message="Reload current details" onPress={()=>void reload()}/></>;
 return <Card><WorkspaceTaskHeader title={t(actions.find(item=>item.id===action)?.label||'Manage shipment')} subtitle={data.cargo} backMessage="Back to shipment actions" hardwareBack disabled={busy} onBack={()=>{if(!lock.current)setAction('');}}/>
  {mustReload&&<Button secondary message="Reload current details" busy={busy} onPress={()=>void reload()}/>}
  {action === 'CORRECT' && <><Field message="Cargo" value={cargo} onChangeText={setCargo} maxLength={500} editable={!busy} />{routeEditable ? <><PlacePicker label="Pickup city" value={origin} onChange={setOrigin} disabled={busy} /><PlacePicker label="Passing through city" value={passing} onChange={setPassing} disabled={busy}/><PlacePicker label="Delivery city" value={destination} onChange={setDestination} disabled={busy} /></> : <WorkspaceFact message="Route" value={[origin.label,passing.label,destination.label].filter(Boolean).join(' → ')}/>}<DatePicker message="Expected pickup" value={pickup} onChange={setPickup} disabled={busy} />{routeEditable?<DatePicker message="Expected delivery" value={delivery} onChange={setDelivery} disabled={busy}/>:<WorkspaceFact message="Expected delivery" value={formatWeekdayDate(delivery,locale)||t('Not set')}/>}</>}
  {action === 'REASSIGN' && <><Copy message="The new Driver takes over. A fresh location update is needed."/><Choices value={vehicle} options={replacementVehicles} onChange={setVehicle} disabled={busy} /></>}
  {action === 'CANCEL' && <Copy message={"Cancellation ends customer access and keeps your shipment history. It cannot be undone here."}/>}
  <Field message="Reason for this change" value={reason} onChangeText={setReason} maxLength={500} multiline editable={!busy} /><ErrorText message={error} />
  {mustReload && <Copy message={"Reload current details above before making another change."}/>}
  {action==='CANCEL'?<ConfirmationButton message="Cancel tracking" busy={busy} disabled={mustReload} title="Cancel this tracking?" detail="Customer access will end. Your shipment history will remain." cancel="Keep tracking" confirm="Cancel tracking" onConfirm={()=>{void save();}}/>:<Button message="Save change" busy={busy} disabled={mustReload} onPress={()=>{void save();}}/>}
 </Card>;
}
