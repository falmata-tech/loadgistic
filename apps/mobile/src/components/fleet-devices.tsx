import {formatDeviceDate} from '../localization/device-date';
import {useCallback,useEffect,useRef,useState,type RefObject} from 'react';
import {commandStateLabel,telematicsAlarmLabel} from '../../../../src/lib/telematics-copy.js';
import {randomUUID} from 'expo-crypto';
import { AppState, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {readFleetDeviceWorkspace,type FleetDeviceWorkspace,type FleetDevice,type FleetLocation,type FleetPhone} from '../../../../src/lib/telematics-workspace';
import {useAccount} from '../session/provider';
import {nextCapacityPrivacyRadius} from '../../../../src/lib/location-privacy.js';
import {isDemoAdminSpare,gpsDeviceDisplayLabel} from '../../../../src/lib/demo-admin-spare.js';
import {ApiError} from '../api/http';
import {useLanguage} from '../localization/provider';
import {WorkspaceTabs,WorkspaceTaskHeader,WorkspaceFact,WorkspaceTaskPane} from './workspace-task';
import {AppIcon} from './app-icon';
import { Button, Copy, ErrorText, palette, LoadingSkeleton } from './ui';
import {ConfirmationButton} from './confirmation-button';
type Save=(action:string,input:unknown)=>Promise<boolean>;
type Editing=(key:string,editing:boolean)=>void;
function useFormFocus(onEditing:Editing,prefix:string){
 const focused=useRef(new Set<string>());
 useEffect(()=>()=>{for(const key of focused.current)onEditing(key,false);focused.current.clear();},[onEditing,prefix]);
 return (control:string)=>{const key=`${prefix}:focus:${control}`;return {onFocus:()=>{focused.current.add(key);onEditing(key,true);},onBlur:()=>{focused.current.delete(key);onEditing(key,false);}};};
}
function useDevices(host:RefObject<View|null>,vehicleId?:string){
 const account=useAccount(),request=account.request,actorId=account.session?.user.id,dimensions=useWindowDimensions(),focus=useRef(false),lock=useRef<string|null>(null),reading=useRef<number|null>(null),generation=useRef(0),lastRead=useRef(0),edits=useRef(new Set<string>()),[editing,setEditing]=useState(false),[page,setRequestedPage]=useState(1),[busy,setBusy]=useState(false),[verifyKey,setVerifyKey]=useState<string|null>(null);
 // A vehicle detail is independent of the paged GPS inventory, including
 // while polling, changing vehicles, and reading back a saved source.
 const scoped=vehicleId!==undefined;
 const key=scoped?`${actorId||''}:vehicle:${vehicleId}`:`${actorId||''}:${page}`;
 const verifySave=verifyKey===key;
 const current=useRef({key,dimensions});current.current={key,dimensions};
 const [state,setState]=useState<{key:string;data:FleetDeviceWorkspace|null;error:string;loading:boolean}>({key:'',data:null,error:'',loading:true});
 const data=state.key===key?state.data:null;
 const onEditing=useCallback<Editing>((name,value)=>{if(value)edits.current.add(name);else edits.current.delete(name);setEditing(edits.current.size>0);},[]);
 const visible=useCallback(async()=>{
  if(!focus.current||AppState.currentState!=='active'||Platform.OS==='web'&&typeof document!=='undefined'&&document.visibilityState!=='visible')return false;
  const view=host.current;if(!view)return false;
  return new Promise<boolean>(resolve=>{const timeout=setTimeout(()=>resolve(false),250);try{view.measureInWindow((x,y,width,height)=>{clearTimeout(timeout);const screen=current.current.dimensions;resolve(focus.current&&AppState.currentState==='active'&&width>0&&height>0&&x<screen.width&&y<screen.height&&x+width>0&&y+height>0);});}catch{clearTimeout(timeout);resolve(false);}});
 },[host]);
 const reload=useCallback(async(quiet=false,afterSave=false)=>{
  const versionKey=key;
  if(!actorId||!await visible()||current.current.key!==versionKey||reading.current===generation.current||!afterSave&&(lock.current===versionKey||edits.current.size>0))return;
  const version=++generation.current;reading.current=version;lastRead.current=Date.now();
  if(!quiet)setState(previous=>({key:versionKey,data:previous.key===versionKey?previous.data:null,error:'',loading:true}));
  try{
   const query=scoped?`vehicleId=${encodeURIComponent(vehicleId)}`:`page=${page}`;
   const value=readFleetDeviceWorkspace(await request(`/api/mobile/fleet/devices?${query}`));
   if(!value)throw Error('Could not load GPS devices.');
   if(version!==generation.current||current.current.key!==versionKey)return;
   if(!scoped&&value.page!==page)setRequestedPage(value.page);
   setState({key:scoped?versionKey:`${actorId}:${value.page}`,data:value,error:'',loading:false});
   setVerifyKey(null);
   return true;
  }
  catch(error){if(version===generation.current&&current.current.key===versionKey){const denied=error instanceof ApiError&&[401,403,404].includes(error.status);if(denied){edits.current.clear();setEditing(false);}setState(previous=>({key:versionKey,data:!denied&&previous.key===versionKey?previous.data:null,error:error instanceof Error?error.message:'Could not load GPS devices.',loading:false}));}}
  finally{if(reading.current===version)reading.current=null;}
 },[actorId,key,page,request,scoped,vehicleId,visible]);
 useFocusEffect(useCallback(()=>{focus.current=true;void reload();const tick=()=>{if(Date.now()-lastRead.current>=30_000)void reload(true);};const timer=setInterval(tick,30_000),listener=AppState.addEventListener('change',status=>{if(status==='active')tick();});return()=>{focus.current=false;generation.current++;clearInterval(timer);listener.remove();};},[reload]));
 useEffect(()=>()=>{generation.current++;},[]);
 async function save(action:string,input:unknown){
  if(current.current.key!==key||lock.current||verifySave)return false;
  if(scoped&&(action!=='SOURCE'||!input||typeof input!=='object'||!('vehicleId' in input)||input.vehicleId!==vehicleId))return false;
  lock.current=key;setBusy(true);setState(previous=>({...previous,error:''}));
  try{
   await request('/api/mobile/fleet/devices',{action,input});
   if(await reload(false,true)===true)return true;
   if(current.current.key!==key)return false;
   setVerifyKey(key);
   setState(previous=>({...previous,error:previous.error||'Could not confirm this change. Refresh before retrying.'}));
  }catch(error){
   if(current.current.key!==key)return false;
   const uncertain=!(error instanceof ApiError)||error.status===0||error.status===409||error.status>=500;
   if(uncertain)setVerifyKey(key);
   const message=error instanceof ApiError&&error.code==='GPS_DEVICE_HAS_ACTIVE_TRACKING'?
    'This GPS device stays assigned until every shipment using it ends.':
    error instanceof ApiError&&error.code==='AGREEMENT_GPS_LOCKED'?
    'GPS is in use for this shift. To make changes, end the agreement in Manage partners.':
    error instanceof Error?error.message:'Could not confirm this change. Refresh before retrying.';
   setState(previous=>({...previous,error:message}));
  }finally{lock.current=null;setBusy(false);}
  return false;
 }
 function setPage(next:number){if(scoped||lock.current||reading.current===generation.current||edits.current.size||!Number.isSafeInteger(next)||next<1||next>(data?.pageCount||1))return;generation.current++;setRequestedPage(next);}
 return {data,busy,editing,verifySave,error:state.key===key?state.error:'',loading:state.key!==key||state.loading,reload:()=>reload(false,verifySave),save,onEditing,onLayout:()=>{if(Date.now()-lastRead.current>=30_000)void reload(true);},setPage};
}
export function FleetDevices({active=true}:{active?:boolean}={}){
 const host=useRef<View|null>(null),state=useDevices(host),{t}=useLanguage(),[selected,setSelected]=useState(''),device=state.data?.devices.find(item=>item.id===selected);
 return <View ref={host} onLayout={state.onLayout} role="region" accessibilityLabel={t('GPS devices')} style={{gap:12}}><ErrorText message={state.error}/>{device&&state.data?<><WorkspaceTaskHeader title={gpsDeviceDisplayLabel(device)} subtitle={t(device.connection==='ONLINE'?'Recent report':device.connection==='STALE'?'Older report':'Not reported yet')} backMessage="Back to GPS devices" hardwareBack={active} disabled={state.busy||state.editing} onBack={()=>{if(!state.busy&&!state.editing)setSelected('');}} actions={<Button secondary message="Refresh" disabled={state.editing&&!state.verifySave} busy={state.busy||state.loading} onPress={()=>void state.reload()}/>}/><DeviceDetails key={device.id+':'+!!device.tripGpsLocked} device={device} data={state.data} busy={state.busy} verifySave={state.verifySave} save={state.save} onEditing={state.onEditing}/></>:<><View style={{alignItems:'flex-end'}}><Button secondary message="Refresh" disabled={state.editing&&!state.verifySave} busy={state.busy||state.loading} onPress={()=>void state.reload()}/></View>{state.loading&&!state.data&&<LoadingSkeleton layout="list"/>}
  <Button secondary message="Ask Support to add GPS" onPress={()=>router.push({pathname:'/support',params:{category:'GPS_SETUP'}})}/>
  {state.data?.devices.length===0&&<Copy message="Have a GPS tracker? Ask Support to connect it to your fleet."/>}
  {state.data?.devices.map(device=><Pressable key={device.id} accessibilityRole="button" accessibilityLabel={t('View GPS device: {name}',{name:gpsDeviceDisplayLabel(device)})} accessibilityHint={device.tripGpsLocked?t('GPS assigned to active trips'):device.synthetic?t('Demo GPS device'):undefined} onPress={()=>setSelected(device.id)} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:16,borderBottomWidth:1,borderBottomColor:palette.border}}><View style={{width:42,height:42,alignItems:'center',justifyContent:'center',backgroundColor:palette.blueSoft,borderRadius:10}}><AppIcon name="gps" color={palette.blue}/></View><View style={{flex:1,gap:4}}><Text style={{fontSize:16,fontWeight:'700',color:palette.ink}}>{gpsDeviceDisplayLabel(device)}</Text>{device.synthetic&&!gpsDeviceDisplayLabel(device).toLowerCase().includes('demo')?<Text style={{fontSize:12,color:palette.muted}}>{t('Demo GPS device')}</Text>:null}<Text style={{fontSize:13,color:palette.muted}}>{state.data?.vehicles.find(vehicle=>vehicle.id===device.vehicleId)?.label||t('Not assigned to a vehicle')}</Text><Text style={{fontSize:12,color:device.connection==='ONLINE'?palette.blue:palette.muted}}>{t(device.connection==='ONLINE'?'Recent report':device.connection==='STALE'?'Older report':'Not reported yet')}</Text>
   {!!device.tripGpsLocked&&<Text style={{fontSize:12,fontWeight:'700',color:palette.bluePressed}}>{t('GPS assigned to active trips')}</Text>}
  </View><AppIcon name="next" size={18}/></Pressable>)}
  {state.data&&state.data.pageCount>1&&<View style={{gap:8}}><Copy>{state.data.page} / {state.data.pageCount}</Copy><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Button secondary message="Previous" disabled={state.data.page<=1||state.editing} busy={state.busy||state.loading} onPress={()=>state.setPage(state.data!.page-1)}/></View><View style={{flex:1}}><Button secondary message="Next" disabled={state.data.page>=state.data.pageCount||state.editing} busy={state.busy||state.loading} onPress={()=>state.setPage(state.data!.page+1)}/></View></View></View>}
  </>}
 </View>;
}
export function TruckLocationSource({vehicleId,onBusy,onSaved}:{vehicleId:string;onBusy?:(busy:boolean)=>void;onSaved?:()=>void}){
 const host=useRef<View|null>(null),state=useDevices(host,vehicleId),{t}=useLanguage(),vehicle=state.data?.vehicles.find(v=>v.id===vehicleId);
 const assignedDevice=state.data?.devices.find(item=>item.id===vehicle?.selection.deviceId&&item.vehicleId===vehicleId);
 useEffect(()=>{onBusy?.(state.busy);},[state.busy,onBusy]);
 return <View ref={host} onLayout={state.onLayout} role="region" accessibilityLabel={t('Location source')} style={{gap:12}}><ErrorText message={state.error}/>{(state.verifySave||!!state.error)&&<Button secondary message="Refresh" busy={state.busy||state.loading} disabled={state.editing&&!state.verifySave} onPress={()=>void state.reload()}/>}
 {state.loading&&!state.data&&<LoadingSkeleton layout="list"/>}
 {!!state.data&&!vehicle&&!state.error&&<Copy message="This link cannot be opened"/>}
 {vehicle&&assignedDevice?.tripGpsLocked&&<Copy message="Changing the capacity map source does not change active shipment tracking."/>}
 {vehicle&&<SourceSummary assignedDevice={assignedDevice} key={`${vehicle.id}:${vehicle.selection.canChangeLocationSource}`} vehicle={vehicle} busy={state.busy} verifySave={state.verifySave} save={state.save} onEditing={state.onEditing} onSaved={onSaved}/>}</View>;
}
function DeviceDetails({device,data,busy,verifySave=false,save,onEditing}:{device:FleetDevice;data:FleetDeviceWorkspace;busy:boolean;verifySave?:boolean;save:Save;onEditing:Editing}){
 const {t,locale}=useLanguage(),[tab,setTab]=useState('OVERVIEW'),[vehicleId,setVehicleId]=useState(device.vehicleId||''),[interval,setInterval]=useState(60),[choosingTruck,setChoosingTruck]=useState(false),keys=useRef(new globalThis.Map<string,string>());
 const [dirty,setDirty]=useState(false),baseRevision=useRef(device.revision),savedInterval=useRef(60),focusProps=useFormFocus(onEditing,device.id);
 useEffect(()=>()=>{onEditing(`${device.id}:assignment`,false);onEditing(`${device.id}:interval`,false);onEditing(`${device.id}:focus`,false);},[device.id,onEditing]);
 const locked=device.tripGpsLocked===true;
 const lockedTargets=new Set(data.devices.filter(row=>row.tripGpsLocked&&row.vehicleId).map(row=>row.vehicleId));
 function chooseTruck(id:string){if(locked||lockedTargets.has(id)||busy||verifySave)return;setChoosingTruck(false);if(!dirty)baseRevision.current=device.revision;setVehicleId(id);const changed=id!==(device.vehicleId||'');setDirty(changed);onEditing(`${device.id}:assignment`,changed);}
 async function assign(){if(locked||lockedTargets.has(vehicleId)||busy||verifySave)return;if(await save('ASSIGN',{deviceId:device.id,vehicleId:vehicleId||null,expectedRevision:baseRevision.current})){setDirty(false);onEditing(`${device.id}:assignment`,false);}}
 const selectedVehicleId=dirty?vehicleId:device.vehicleId||'';
 const vehicle=data.vehicles.find(v=>v.id===device.vehicleId),chosenTruck=data.vehicles.find(v=>v.id===selectedVehicleId),position=device.position;
 async function command(command:string){
  if(busy||verifySave||locked&&command!=='LOCATE')return;
  const key=command==='REPORT_INTERVAL'?`${command}:${interval}`:command;let id=keys.current.get(key);if(!id){id=randomUUID();keys.current.set(key,id);}if(await save('COMMAND',{deviceId:device.id,command,idempotencyKey:id,...(command==='REPORT_INTERVAL'?{intervalSeconds:interval}:{})})){keys.current.delete(key);if(command==='REPORT_INTERVAL'){savedInterval.current=interval;onEditing(`${device.id}:interval`,false);}}}
 return <View style={{gap:16}}><WorkspaceTabs balanced compact value={tab} items={[{id:'OVERVIEW',message:'Overview'},{id:'LOCATION',message:'Location source'},{id:'COMMANDS',message:'Commands'}]} onChange={setTab}/>
  {locked&&<View style={{gap:4,borderRadius:10,padding:11,backgroundColor:palette.blueSoft}}>
   <Text style={{fontSize:14,fontWeight:'700',color:palette.bluePressed}}>{t('GPS assigned to active trips')}</Text>
   <Text style={{fontSize:14,lineHeight:19,color:palette.ink}}>{t(tab==='LOCATION'?'Changing the capacity map source does not change active shipment tracking.':'This GPS device stays assigned until every shipment using it ends.')}</Text>
  </View>}
  <WorkspaceTaskPane active={tab==='OVERVIEW'}>{device.synthetic&&<Copy message="Demo GPS device"/>}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[['Last report',device.lastSeenAt?formatDeviceDate(device.lastSeenAt,locale):'—'],['Location time',position?formatDeviceDate(position.observedAt,locale):'—'],['Received at',position?formatDeviceDate(position.receivedAt,locale):'—'],['Speed',position?`${Math.round(position.speedKph)} km/h`:'—'],['Heading',position?.course==null?'—':`${position.course.toLocaleString(locale)}°`],['Battery',position?.battery==null?'—':`${position.battery}%`],...(position?.ignition==null?[]:[['Ignition',t(position.ignition?'On':'Off')]])].map(([name,value])=><View key={name} style={{minWidth:'45%',flex:1,padding:10,backgroundColor:palette.canvas,borderRadius:8}}><Text style={{fontSize:11,color:palette.muted}}>{t(name)}</Text><Text style={{fontSize:14,fontWeight:'600',color:palette.ink}}>{value}</Text></View>)}</View>
  {Boolean(telematicsAlarmLabel(device.lastAlarm||position?.alarm))&&<Copy>{t(telematicsAlarmLabel(device.lastAlarm||position?.alarm))}{device.alarmAt?` · ${formatDeviceDate(device.alarmAt,locale)}`:''}</Copy>}
  {locked?<WorkspaceFact message="Assigned vehicle" value={vehicle?.label||t('Vehicle')}/>:<>
   <Copy message="Assigned vehicle"/>
   <Button secondary label={chosenTruck?.label||t('Not assigned to a vehicle')} busy={busy} disabled={verifySave}
    onPress={()=>setChoosingTruck(value=>!value)}/>
   {choosingTruck&&<View style={{gap:7}}>{[{id:'',label:t('Not assigned to a vehicle')},...data.vehicles].map(v=>
    <Choice key={v.id} label={lockedTargets.has(v.id)?v.label+' · '+t('GPS assigned to active trips'):v.label}
     selected={selectedVehicleId===v.id} disabled={busy||verifySave||lockedTargets.has(v.id)}
     {...focusProps(`truck:${v.id}`)} onPress={()=>chooseTruck(v.id)}/>
   )}</View>}
   {dirty&&<>
    {lockedTargets.has(vehicleId)&&<Copy message="This GPS device stays assigned until every shipment using it ends."/>}
    <Button message="Save assignment" busy={busy} disabled={verifySave||lockedTargets.has(vehicleId)} onPress={()=>void assign()}/>
    <Button secondary message="Cancel" busy={busy} onPress={()=>{setDirty(false);setChoosingTruck(false);setVehicleId(device.vehicleId||'');baseRevision.current=device.revision;onEditing(`${device.id}:assignment`,false);}}/>
   </>}
  </>}
  <WorkspaceFact message="IMEI" value={device.imei}/><WorkspaceFact message="Protocol" value={device.protocol}/>{position&&<><WorkspaceFact message="Exact location" value={`${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}`}/><Copy message="Visible only in your fleet"/></>}</WorkspaceTaskPane>
  <WorkspaceTaskPane active={tab==='LOCATION'}>{vehicle?<SourceSummary key={`${vehicle.id}:${vehicle.selection.canChangeLocationSource}`} vehicle={vehicle} busy={busy} verifySave={verifySave} save={save} onEditing={onEditing}/>:<Copy message="Assign this device to a vehicle to choose its location source."/>}</WorkspaceTaskPane>
  <WorkspaceTaskPane active={tab==='COMMANDS'}>
   {isDemoAdminSpare(device)?<Copy message="Commands are unavailable for this Demo GPS device. It reports simulated locations only."/>:<>
    {device.capabilities.includes('LOCATE')&&<Button secondary message="Request location" busy={busy} disabled={verifySave} onPress={()=>void command('LOCATE')}/>}
    {!locked&&device.capabilities.includes('REBOOT')&&<ConfirmationButton message="Restart GPS device" disabled={verifySave} title="Restart GPS device"
     detail="The tracker may stop reporting briefly while it restarts." cancel="Cancel" confirm="Confirm restart" busy={busy} onConfirm={()=>void command('REBOOT')}/>}
    {!locked&&device.capabilities.includes('REPORT_INTERVAL')&&<>
     <Copy message="Report every"/>
     <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
      {[30,60,300,600].map(seconds=><Choice key={seconds} label={`${seconds} s`} selected={interval===seconds} disabled={busy||verifySave}
       {...focusProps(`interval:${seconds}`)} onPress={()=>{setInterval(seconds);onEditing(`${device.id}:interval`,seconds!==savedInterval.current);}}/>)}
     </View>
     <Button secondary message="Save interval" busy={busy} disabled={verifySave} onPress={()=>void command('REPORT_INTERVAL')}/>
     {interval!==savedInterval.current&&<Button secondary message="Cancel" busy={busy} onPress={()=>{setInterval(savedInterval.current);onEditing(`${device.id}:interval`,false);}}/>}
    </>}
    {!device.capabilities.length&&<Copy message="Commands need a compatible device setup checked by Loadgistic."/>}
    {device.capabilities.some(capability=>capability==='ENGINE_CUT'||capability==='ENGINE_RESTORE')&&<Copy message="Engine control is not enabled for this installation."/>}
   </>}
   {data.commands.filter(c=>c.deviceId===device.id).slice(0,5).map(c=><Copy key={c.id}>{t(c.command==='LOCATE'?'Request location':c.command==='REBOOT'?'Restart GPS device':c.command==='REPORT_INTERVAL'?'Reporting interval':'Engine control')} · {t(commandStateLabel(c.state))}</Copy>)}
  </WorkspaceTaskPane>
 </View>;
}
function SourceSummary({vehicle,assignedDevice,busy,verifySave=false,save,onEditing,onSaved}:{vehicle:FleetLocation;assignedDevice?:FleetDevice;busy:boolean;verifySave?:boolean;save:Save;onEditing:Editing;onSaved?:()=>void}){
 const {t,locale}=useLanguage(),[editing,setEditing]=useState(false);
 const canChange=vehicle.selection.canChangeLocationSource;
 const gps=vehicle.selection.source==='GPS'?assignedDevice:null;
 const label=t(vehicle.selection.source==='GPS'?'GPS device':vehicle.selection.source==='MOBILE'?'Driver’s phone':'Choose GPS or Phone');
 if(editing&&canChange)return <SourceForm vehicle={vehicle} busy={busy} verifySave={verifySave} save={save} onEditing={onEditing} onClose={()=>setEditing(false)} onSaved={onSaved}/>;
 return <View style={{gap:12}}><WorkspaceFact message="Location source" value={label}/>
  {gps&&<>
   <WorkspaceFact message="GPS device" value={gpsDeviceDisplayLabel(gps)}/>
   <WorkspaceFact message="Location time" value={gps.position?formatDeviceDate(gps.position.observedAt,locale):t('Not reported yet')}/>
  </>}
  {vehicle.selection.source&&<WorkspaceFact message="Location privacy radius" value={`${vehicle.selection.precisionKm} km`}/>}{vehicle.selection.source==='MOBILE'&&<PhoneSourceSummary phone={vehicle.phone}/>}{!canChange&&<Copy message="Assigned driver must choose a location source."/>}{vehicle.selection.source&&vehicle.published?.source&&vehicle.published.source!==vehicle.selection.source&&<Copy message="Waiting for a report from the selected source. The map still shows the previous report."/>}{canChange&&<Button secondary message="Edit location source" busy={busy} onPress={()=>setEditing(true)}/>}</View>;
}
function PhoneSourceSummary({phone}:{phone?:FleetPhone|null}){
 const {t,locale}=useLanguage();
 if(!phone)return <View style={{gap:6,padding:16,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.canvas}}><Text style={{fontWeight:'600',color:palette.ink}}>{t('No phone linked')}</Text><Copy message="Open the Loadgistic app on the assigned driver’s phone to link it."/></View>;
 const number=(value:number|null,unit:string)=>value===null?t('Not reported yet'):`${value.toLocaleString(locale,{maximumFractionDigits:1})} ${unit}`;
 const facts=[['Phone location accuracy',number(phone.accuracyMeters,'m')],['Speed',number(phone.speedKph,'km/h')],['Heading',number(phone.headingDegrees,'°')]];
 return <View testID="private-phone-summary" style={{gap:16,padding:16,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.canvas}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:7,height:7,borderRadius:4,backgroundColor:phone.connected?palette.success:palette.muted}}/><Text style={{fontWeight:'600',color:palette.ink}}>{t(phone.connected?'Phone link active':'Phone link inactive')}</Text></View><View style={{gap:4}}><Text style={{fontSize:12,color:palette.muted}}>{t('Phone ID')}</Text><Text selectable style={{fontSize:12,color:palette.ink,fontFamily:Platform.OS==='ios'?'Menlo':'monospace'}}>{phone.installationId}</Text></View><WorkspaceFact message="Last report" value={phone.lastObservedAt?formatDeviceDate(phone.lastObservedAt,locale):t('Not reported yet')}/><View style={{flexDirection:'row',gap:12,paddingTop:14,borderTopWidth:1,borderColor:palette.border}}>{facts.map(([label,value])=><View key={label} style={{flex:1,gap:5,minWidth:0}}><Text style={{fontSize:12,color:palette.muted}}>{t(label)}</Text><Text style={{fontSize:14,fontWeight:'600',color:palette.ink}}>{value}</Text></View>)}</View></View>;
}
function SourceForm({vehicle,busy,verifySave=false,save,onEditing,onClose,onSaved}:{vehicle:FleetLocation;busy:boolean;verifySave?:boolean;save:Save;onEditing:Editing;onClose?:()=>void;onSaved?:()=>void}){
 const {t}=useLanguage(),[source,setSource]=useState(vehicle.selection.source),[precision,setPrecision]=useState(nextCapacityPrivacyRadius(vehicle.selection.precisionKm));
 const [dirty,setDirty]=useState(vehicle.selection.precisionKm>20),baseRevision=useRef(vehicle.selection.revision),base=useRef({source:vehicle.selection.source,precision:vehicle.selection.precisionKm}),editKey=`${vehicle.id}:source`;
 const sourceKey=JSON.stringify([vehicle.selection.source,vehicle.selection.precisionKm,vehicle.selection.revision]);
 const [syncedKey,setSyncedKey]=useState(sourceKey);
 if(!dirty&&syncedKey!==sourceKey){setSyncedKey(sourceKey);setSource(vehicle.selection.source);setPrecision(nextCapacityPrivacyRadius(vehicle.selection.precisionKm));}
 useEffect(()=>()=>{onEditing(editKey,false);onEditing(`${editKey}:focus`,false);},[editKey,onEditing]);
 const focusProps=useFormFocus(onEditing,editKey);
 function change(nextSource=source,nextPrecision=precision){if(!dirty){baseRevision.current=vehicle.selection.revision;base.current={source:vehicle.selection.source,precision:vehicle.selection.precisionKm};}const changed=nextSource!==base.current.source||nextPrecision!==base.current.precision;setDirty(changed);onEditing(editKey,changed);}
 function cancel(){setDirty(false);onEditing(editKey,false);onEditing(`${editKey}:focus`,false);setSource(vehicle.selection.source);setPrecision(nextCapacityPrivacyRadius(vehicle.selection.precisionKm));baseRevision.current=vehicle.selection.revision;base.current={source:vehicle.selection.source,precision:vehicle.selection.precisionKm};onClose?.();}
 const allowed=vehicle.selection.canChangeLocationSource&&(source==='MOBILE'||source==='GPS'&&Boolean(vehicle.selection.deviceId));
 async function submit(){if(busy||!dirty||!allowed)return;if(await save('SOURCE',{vehicleId:vehicle.id,source,expectedRevision:baseRevision.current,precisionKm:precision})){setDirty(false);onEditing(editKey,false);onSaved?.();onClose?.();}}
 return <View style={{gap:12}}><Text style={{fontSize:16,fontWeight:'700',color:palette.ink}}>{t('Location source')}</Text>{([{id:'GPS',label:'GPS device'},{id:'MOBILE',label:'Driver’s phone'}] as const).map(choice=><Choice key={choice.id} label={t(choice.label)} selected={source===choice.id} disabled={busy||!vehicle.selection.canChangeLocationSource||choice.id==='GPS'&&!vehicle.selection.deviceId}{...focusProps(choice.id)} onPress={()=>{change(choice.id);setSource(choice.id);}}/>)}
  {source===null&&<Copy message="Choose GPS or Phone"/>}
  {vehicle.selection.precisionKm>20&&<Copy>{t('Last saved radius: {radius} km.',{radius:vehicle.selection.precisionKm})}</Copy>}<Copy message="Location privacy radius"/><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[1,3,5,10,20].map(radius=><Choice key={radius} label={`${radius} km`} selected={precision===radius} disabled={busy||!vehicle.selection.canChangeLocationSource}{...focusProps(`radius:${radius}`)} onPress={()=>{change(source,radius);setPrecision(radius);}}/>)}</View>
  <Copy message="The capacity map shows an approximate area, not the exact GPS point."/>{vehicle.published?.source&&vehicle.published.source!==vehicle.selection.source&&<Copy message="Waiting for a report from the selected source. The map still shows the previous report."/>}
  <Button message="Save location source" busy={busy} disabled={verifySave||!dirty||!allowed} onPress={()=>void submit()}/>{(dirty||onClose)&&<Button secondary message="Cancel" busy={busy} onPress={cancel}/>}
 </View>;
}

function Choice({label,selected,disabled,onPress,onFocus,onBlur}:{label:string;selected:boolean;disabled:boolean;onPress:()=>void;onFocus?:()=>void;onBlur?:()=>void}){return <Pressable accessibilityRole="radio" accessibilityLabel={label} aria-checked={selected} accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={onPress} onFocus={onFocus} onBlur={onBlur} style={{minHeight:44,padding:12,borderWidth:1,borderColor:selected?palette.blue:palette.border,borderRadius:8,backgroundColor:selected?palette.blueSoft:'#fff',opacity:disabled?0.5:1}}><Text style={{color:palette.ink,fontSize:14}}>{label}</Text></Pressable>;}
