import {formatDeviceDate} from '../localization/device-date';
import { useRef, useState } from 'react';
import {ApiError} from '../api/response';
import { Modal,ScrollView,View } from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Switch} from './branded-switch';
import {ConfirmationButton} from './confirmation-button';
import { useAccount } from '../session/provider';
import {useLanguage} from '../localization/provider';
import { Card, Title, Copy, Field, Button, ErrorText,palette } from './ui';
import { ConfigurationPicker, type Configuration } from './configuration-picker';
import type {TruckAuthority} from './truck-authority';
import {WorkspaceFact,WorkspaceTaskHeader} from './workspace-task';
export type ManagedTruck = { id: string; make: string; model: string; platformNumber?:string; plate: string; configuration: string; image: string; driver: string | null; interchangeable: boolean; supported: string[];publicationState:string;authority?:TruckAuthority;useBasis?:'OWNED'|'FINANCED'|'PERMISSION'|null };
export function TruckControls({ truck, configurations, reload, onReadbackPending, onRetired }: { truck: ManagedTruck; configurations: Configuration[]; reload: () => Promise<void>; onReadbackPending?:(pending:boolean)=>void; onRetired?:()=>void }) {
 const {t}=useLanguage(),account = useAccount(), lock = useRef(false), [saved,setSaved] = useState(false), [editing, setEditing] = useState(false), [make, setMake] = useState(truck.make), [model, setModel] = useState(truck.model), [plate, setPlate] = useState(truck.plate), [configuration, setConfiguration] = useState(truck.configuration), [error, setError] = useState(''), [busy, setBusy] = useState(false);
 const [useBasis,setUseBasis]=useState(truck.useBasis||'');
 async function save(action:'EDIT_TRUCK'|'TRAILER'){if(lock.current)return;lock.current=true;let persisted=saved;setBusy(true);onReadbackPending?.(true);setError('');try{if(!persisted){await account.request('/api/mobile/fleet',action==='TRAILER'?{action,vehicleId:truck.id,cargoConfiguration:configuration}:{action,vehicleId:truck.id,make,model,plate,cargoConfiguration:configuration,useBasis});persisted=true;setSaved(true);}await reload();persisted=false;setSaved(false);setEditing(false);}catch(error){setError(persisted?'Your change is saved. Refresh to load the updated details.':error instanceof Error?error.message:'Could not confirm the change. Refresh before retrying.');}finally{lock.current=false;setBusy(false);onReadbackPending?.(persisted);}}
 const reset=()=>{setMake(truck.make);setModel(truck.model);setPlate(truck.plate);setConfiguration(truck.configuration);setUseBasis(truck.useBasis||'');setError('');};
 const close=()=>{if(lock.current||saved)return;reset();setEditing(false);};
 return <>{!editing?<Button secondary message="Edit vehicle" disabled={busy} onPress={()=>{reset();setEditing(true);}}/>:<Modal visible animationType="slide" onRequestClose={close}><SafeAreaView accessibilityViewIsModal style={{flex:1,backgroundColor:palette.canvas}}><View style={{paddingHorizontal:16,paddingBottom:12,borderBottomWidth:1,borderColor:palette.borderSoft}}><WorkspaceTaskHeader title={t('Edit vehicle')} subtitle={[truck.make,truck.model,truck.platformNumber||truck.plate].filter(Boolean).join(' · ')} backMessage="Details" disabled={busy||saved} onBack={close}/></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingBottom:32,gap:14}}><Field message="Make" value={make} onChangeText={setMake} editable={!busy&&!saved}/><Field message="Model" value={model} onChangeText={setModel} editable={!busy&&!saved}/><Field message="Plate" value={plate} onChangeText={setPlate} editable={!busy&&!saved}/><Copy message="How do you use this vehicle?"/><Button secondary={useBasis!=='OWNED'} message="I own this vehicle" busy={busy} disabled={saved} onPress={()=>setUseBasis('OWNED')}/><Button secondary={useBasis!=='FINANCED'} message="I am buying this vehicle through financing" busy={busy} disabled={saved} onPress={()=>setUseBasis('FINANCED')}/><Button secondary={useBasis!=='PERMISSION'} message="I rent it or have permission to use it" busy={busy} disabled={saved} onPress={()=>setUseBasis('PERMISSION')}/><Copy message="Document review is shown separately."/><ConfigurationPicker value={configuration} options={configurations.filter(item=>truck.interchangeable?truck.supported.includes(item.name):!item.name.startsWith('Tractor + '))} onChange={setConfiguration} disabled={busy||saved}/><ErrorText message={error}/><Button message={saved?"Refresh":"Save vehicle details"} busy={busy} disabled={!useBasis} onPress={()=>{void save('EDIT_TRUCK');}}/>{truck.interchangeable&&<><Copy message="Only the currently attached trailer is shown in capacity searches."/><Button secondary message="Update attached trailer" busy={busy} disabled={saved} onPress={()=>{void save('TRAILER');}}/></>}</ScrollView></SafeAreaView></Modal>}{!editing&&<VehicleLifecycle id={truck.id} reload={reload} onConfirmed={onRetired}/>}</>;

}
export function VehicleLifecycle({ id, retired = false, reload, onConfirmed }: { id: string; retired?: boolean; reload: () => Promise<void>; onConfirmed?:()=>void }) {
 const {t}=useLanguage();
 const [confirmed,setConfirmed]=useState(false);
 const account = useAccount(), lock = useRef(false), [open, setOpen] = useState(false), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
 const [checkpoint,setCheckpoint]=useState<'COMMITTED'|'UNKNOWN'|null>(null),[checked,setChecked]=useState(false);
 const pending=useRef<'COMMITTED'|'UNKNOWN'|null>(null);
 async function readback(){
  await reload();
  if(pending.current==='COMMITTED'){pending.current=null;setCheckpoint(null);setOpen(false);setConfirmed(false);onConfirmed?.();}
  else setChecked(true);
 }
 async function checkSaved(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{await readback();}catch{setError(pending.current==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':'Could not confirm the change. Refresh before retrying.');}
  finally{lock.current=false;setBusy(false);}
 }
 async function save() {
  if(lock.current||pending.current||!confirmed)return;lock.current=true;setBusy(true);setError('');setChecked(false);
  try{
   pending.current='UNKNOWN';setCheckpoint('UNKNOWN');
   const result=await account.request('/api/mobile/fleet',{action:'LIFECYCLE',vehicleId:id,active:retired,reason,confirm:true});
   if(!result||typeof result!=='object'||(result as {ok?:unknown}).ok!==true)throw Error('Could not confirm the change. Refresh before retrying.');
   pending.current='COMMITTED';setCheckpoint('COMMITTED');await readback();
  }catch(error){
   if(pending.current!=='COMMITTED'&&error instanceof ApiError&&[400,401,403,404,409,410,422,429].includes(error.status)){pending.current=null;setCheckpoint(null);}
   setError(pending.current==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':error instanceof Error?error.message:'Could not confirm this change.');
  }finally{lock.current=false;setBusy(false);}
 }

 const label = retired ? 'Restore vehicle' : 'Retire vehicle';
 return <View style={{ gap: 10 }}>{!open?<Button secondary label={t(label)} disabled={busy} onPress={() => {setReason('');setConfirmed(false);setOpen(true);}} />:<Card><Copy message={retired ? 'Restored vehicles return to Draft. Assign a driver, then choose Go live.' : 'Remove the vehicle from active work while retaining its history. Active Tracking must be resolved first.'}/><Field message="Reason for vehicle change" value={reason} onChangeText={setReason} maxLength={500} editable={!busy&&!checkpoint} /><ErrorText message={error} /><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Switch accessibilityLabel={t('I confirm this vehicle change.')} value={confirmed} onValueChange={setConfirmed} disabled={busy||Boolean(checkpoint)}/><View style={{flex:1}}><Copy message="I confirm this vehicle change."/></View></View><Button message="Confirm" busy={busy} disabled={Boolean(checkpoint)||reason.trim().length < 5||!confirmed} onPress={() => {void save();}} />{checkpoint&&<Button secondary message="Refresh" busy={busy} onPress={()=>{void checkSaved();}}/>}{checkpoint==='UNKNOWN'&&checked&&<Button secondary message="Resume draft" disabled={busy} onPress={()=>{pending.current=null;setCheckpoint(null);setChecked(false);setError('');}}/>}<Button secondary message="Cancel" busy={busy} disabled={Boolean(checkpoint)} onPress={()=>{setOpen(false);setConfirmed(false);setReason('');}}/></Card>}</View>;
}
export function DriverContact({ driver, reload, onRemoved }: { driver: { id: string; name: string; phone: string }; reload: () => Promise<void>; onRemoved:()=>void }) {
 const account = useAccount(), lock = useRef(false), [open, setOpen] = useState(false), [name, setName] = useState(driver.name), [phone, setPhone] = useState(driver.phone), [busy, setBusy] = useState(false), [error, setError] = useState('');
 async function save(remove: boolean) {
  if (lock.current) return;
  lock.current = true; setBusy(true); setError('');
  try {
   const receipt = await account.request('/api/mobile/fleet', remove
    ? { action: 'REMOVE_DRIVER', driverId: driver.id, confirm: true }
    : { action: 'DRIVER_CONTACT', driverId: driver.id, name, phone });
   if (!receipt || typeof receipt !== 'object' || (receipt as {ok?:unknown}).ok !== true) throw Error('Could not confirm the driver change.');
   // Leaving the editor loads the roster or vehicle. The removed driver can
   // no longer be read through this screen's selected-driver query.
   if (remove) { onRemoved(); return; }
   await reload(); setOpen(false);
  } catch (error) {
   setError(error instanceof Error ? error.message : 'Could not confirm the driver change.');
  } finally { lock.current = false; setBusy(false); }
 }
 return <Card>{!open?<><WorkspaceFact message="Driver phone" value={driver.phone}/><Button secondary message="Edit contact" disabled={busy} onPress={()=>{setName(driver.name);setPhone(driver.phone);setError('');setOpen(true);}}/><ErrorText message={error}/><ConfirmationButton message="Remove driver from fleet" busy={busy} title="Remove this driver?" detail="Their assignments and fleet access will end. Past records are retained." cancel="Keep driver" confirm="Remove driver" onConfirm={()=>{void save(true);}}/></>:<><Field message="Driver name" value={name} onChangeText={setName} editable={!busy} /><Field message="Driver phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!busy} /><ErrorText message={error} /><Button message="Save driver contact" busy={busy} onPress={() => { void save(false); }} /><Button secondary message="Cancel" busy={busy} onPress={()=>{setName(driver.name);setPhone(driver.phone);setError('');setOpen(false);}}/></>}</Card>;
}
export function TrailerSetup({ configuration, configurations, supported, onChange, disabled }: { configuration: string; configurations: Configuration[]; supported: string[]; onChange: (items: string[]) => void; disabled: boolean }) {
 const {t}=useLanguage();
 return <View style={{ gap: 10 }}><Copy message={"Choose compatible trailers. The attached trailer always stays selected."}/>{configurations.filter(item => item.name.startsWith('Tractor + ')).map(item => <View key={item.name} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Switch accessibilityLabel={t('Compatible {configuration}',{configuration:t(item.name)})} value={supported.includes(item.name) || item.name === configuration} disabled={disabled || item.name === configuration} onValueChange={value => onChange(value ? [...new Set([...supported, item.name])] : supported.filter(name => name !== item.name))} /><View style={{ flex: 1 }}><Copy>{t(item.name)}</Copy></View></View>)}</View>;
}
export function FleetInvitation({ item, reload }: { item: { id: string; name: string; email: string; expiresAt: string; sentAt: string | null }; reload: () => Promise<void> }) {
 const {t,locale}=useLanguage();
 const account = useAccount(), lock = useRef(false), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('');
 const [checkpoint,setCheckpoint]=useState<'COMMITTED'|'UNKNOWN'|null>(null),[checked,setChecked]=useState(false);
 const pending=useRef<{state:'COMMITTED'|'UNKNOWN';message:string}|null>(null);
 async function readback(){
  await reload();
  if(pending.current?.state==='COMMITTED'){setMessage(pending.current.message);pending.current=null;setCheckpoint(null);setChecked(false);}
  else setChecked(true);
 }
 async function checkSaved(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{await readback();}catch{setError(pending.current?.state==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':'Could not confirm the change. Refresh before retrying.');}
  finally{lock.current=false;setBusy(false);}
 }
 async function save(operation:'SEND'|'CANCEL'){
  if(lock.current||pending.current)return;lock.current=true;setBusy(true);setError('');setMessage('');setChecked(false);
  try{
   pending.current={state:'UNKNOWN',message:''};setCheckpoint('UNKNOWN');
   const result=await account.request('/api/mobile/fleet',{action:'INVITATION',invitationId:item.id,operation}) as {ok?:boolean;delivery?:string};
   if(result?.ok!==true||operation==='SEND'&&!['sent','recent','failed'].includes(result.delivery||''))throw Error('Could not confirm the change. Refresh before retrying.');
   const message=operation==='CANCEL'?'Invitation cancelled.':result.delivery==='sent'?'Invitation email sent.':result.delivery==='recent'?'An invitation was sent recently. Try again later.':'Email delivery failed. The invitation is retained; you can retry.';
   pending.current={state:'COMMITTED',message};setCheckpoint('COMMITTED');await readback();
  }catch(error){
   if(pending.current?.state!=='COMMITTED'&&error instanceof ApiError&&[400,401,403,404,409,410,422,429].includes(error.status)){pending.current=null;setCheckpoint(null);}
   setError(pending.current?.state==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':error instanceof Error?error.message:'Could not confirm this change.');
  }finally{lock.current=false;setBusy(false);}
 }

 return <Card><Title>{item.name}</Title><Copy>{item.email}</Copy><Copy>{t('Invitation expires {date}',{date:formatDeviceDate(item.expiresAt,locale,false)})}</Copy><ErrorText message={error} />{checkpoint&&<Button secondary message="Refresh" busy={busy} onPress={()=>{void checkSaved();}}/>}{checkpoint==='UNKNOWN'&&checked&&<Button secondary message="Resume draft" disabled={busy} onPress={()=>{pending.current=null;setCheckpoint(null);setChecked(false);setError('');}}/>}{!!message && <Copy>{t(message)}</Copy>}<Button secondary message="Send invitation email" busy={busy} disabled={Boolean(checkpoint)} onPress={() => { void save('SEND'); }} /><ConfirmationButton message="Cancel invitation" busy={busy} disabled={Boolean(checkpoint)} title="Cancel invitation?" detail="This driver will no longer be able to accept it." cancel="Keep invitation" confirm="Cancel invitation" onConfirm={()=>{void save('CANCEL');}}/></Card>;
}
