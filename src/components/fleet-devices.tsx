'use client';

import {SurfaceSkeleton} from './loading-state';
import {formatWeekdayDate} from '@/lib/date-calendar.js';
import React from 'react';
import Link from 'next/link';
import {Satellite,Smartphone,Pencil,RefreshCw,ArrowLeft,ArrowRight,Truck} from 'lucide-react';
import {parseFleetDeviceWorkspace,type FleetDeviceWorkspace,type FleetDevice,type FleetLocation,type FleetPhone} from '@/lib/telematics-workspace';
import {commandStateLabel,telematicsAlarmLabel} from '@/lib/telematics-copy.js';
import {Text,FeedbackText,useTranslation} from './localization';
import styles from './fleet-devices.module.css';
import {CapacityEditDialog} from './capacity-edit-dialog';
import {browserRequest} from '@/lib/browser-request';
import {nextCapacityPrivacyRadius} from '@/lib/location-privacy.js';
import {isDemoAdminSpare,gpsDeviceDisplayLabel} from '@/lib/demo-admin-spare.js';
const endpoint='/api/fleet/devices';
function useFleetDevices(vehicleId?:string):{data:FleetDeviceWorkspace|null;error:string;loading:boolean;reload:()=>Promise<boolean>;save:(action:string,input:unknown)=>Promise<boolean>;busy:boolean;dirty:boolean;verifySave:boolean;markDirty:(key:string,value:boolean)=>void;host:{current:HTMLElement|null};page:number;setPage:(value:number|((page:number)=>number))=>void}{
 const [snapshot,setSnapshot]=React.useState(null as {scope?:string;data:FleetDeviceWorkspace}|null),[error,setError]=React.useState(''),[loading,setLoading]=React.useState(false),[page,setPage]=React.useState(1),[verifySave,setVerifySave]=React.useState(false);
 const data=snapshot&&snapshot.scope===vehicleId?snapshot.data:null;
 const activeScope=React.useRef(vehicleId);activeScope.current=vehicleId;
 const [drafts,setDrafts]=React.useState({} as Record<string,boolean>);
 const markDirty=React.useCallback((key:string,value:boolean)=>setDrafts((previous:Record<string,boolean>)=>previous[key]===value?previous:{...previous,[key]:value}),[]);
 const dirty=Object.values(drafts).some(Boolean),hasDraft=React.useRef(false);hasDraft.current=dirty;
 const readRequest=React.useRef(null as AbortController|null);
 const host=React.useRef(null as HTMLElement|null),epoch=React.useRef(0),mounted=React.useRef(true),lock=React.useRef(false),[busy,setBusy]=React.useState(false);
 const reload=React.useCallback(async()=>{
  if(!mounted.current||activeScope.current!==vehicleId)return false;
  const generation=++epoch.current;
  readRequest.current?.abort();
  const controller=new AbortController();
  readRequest.current=controller;
  const current=()=>mounted.current&&activeScope.current===vehicleId&&generation===epoch.current;
  const targeted=vehicleId!==undefined;
  const query=targeted?'vehicleId='+encodeURIComponent(vehicleId):'page='+page;
  const timeout=AbortSignal.timeout(targeted?35000:15000);
  setLoading(true);
  try{
   const response=await fetch(endpoint+'?'+query,{cache:'no-store',signal:AbortSignal.any([controller.signal,timeout])});
   if(!current())return false;
   if(!response.ok){
    if([401,403,404].includes(response.status))setSnapshot(null);
    setError(targeted&&response.status===404?'Vehicle unavailable':'Could not load GPS devices.');
    return false;
   }
   const result=parseFleetDeviceWorkspace(await response.json());
   if(!current())return false;
   if(targeted){
    // Never display an unscoped inventory, another vehicle or a replaced device.
    const vehicle=result.vehicles[0],device=result.devices[0];
    if(result.vehicles.length!==1||vehicle.id!==vehicleId||result.devices.length>1||
      (device?.id??null)!==vehicle.selection.deviceId||device&&device.vehicleId!==vehicleId||
      result.commands.some(command=>command.deviceId!==device?.id)){
     setSnapshot(null);setError('Vehicle unavailable');return false;
    }
   }
   setSnapshot({scope:vehicleId,data:result});
   if(!targeted)setPage(result.page);
   setError('');setVerifySave(false);return true;
  }catch(error){
   if(current())setError(timeout.aborted||error instanceof Error&&error.name==='TimeoutError'
    ?'The connection took too long. Try again.':'Could not load GPS devices.');
  }finally{
   if(readRequest.current===controller)readRequest.current=null;
   if(current())setLoading(false);
  }
  return false;
 },[page,vehicleId]);
 React.useEffect(()=>{mounted.current=true;void reload();return()=>{mounted.current=false;epoch.current++;readRequest.current?.abort();};},[reload]);
 React.useEffect(()=>{const timer=window.setInterval(()=>{const node=host.current;if(document.visibilityState==='visible'&&node?.getClientRects().length&&!lock.current&&!readRequest.current&&!hasDraft.current&&!node.contains(document.activeElement))void reload();},30000);return()=>window.clearInterval(timer);},[reload]);
 async function save(action:string,input:unknown){
  if(!mounted.current||activeScope.current!==vehicleId||lock.current||verifySave)return false;
  lock.current=true;setBusy(true);setError('');
  try{
   const {response,data:body}=await browserRequest<{ok?:boolean;error?:{message?:string}}>(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,input})});
   if(!mounted.current||activeScope.current!==vehicleId)return false;
   if(!response.ok&&response.status<500){
    if(response.status===409)setVerifySave(true);
    setError(body?.error?.message||'Could not confirm this change. Refresh before retrying.');return false;
   }
   if(response.ok&&body?.ok){if(await reload())return true;setVerifySave(true);return false;}
  }catch{}
  finally{lock.current=false;setBusy(false);}
  setVerifySave(true);setError('Could not confirm this change. Refresh before retrying.');return false;
 }
 return {data,error,loading,reload,save,busy,dirty,verifySave,markDirty,host,page,setPage};
}
export function FleetDevices(){
 const state=useFleetDevices(),{t}=useTranslation(),[selected,setSelected]=React.useState(null as string|null);
 const device=state.data?.devices.find(item=>item.id===selected);
 return <section ref={state.host} className={styles.workspace} aria-label={t('GPS devices')}>
  {state.error?<p className="alert error" role="alert"><FeedbackText message={state.error} fallback="Could not load GPS devices."/></p>:null}
  {!state.data&&state.loading?<SurfaceSkeleton compact label="Loading GPS devices…"/>:null}
  {device?<DeviceRow device={device} workspace={state.data!} busy={state.busy} save={state.save} markDirty={state.markDirty} error={state.error} onBack={()=>setSelected(null)} onRefresh={()=>void state.reload()} verifySave={state.verifySave} refreshDisabled={state.busy||state.loading||state.dirty&&!state.verifySave}/>:<>
   <header className={styles.heading}><div><h2><Text message="GPS devices"/></h2>{state.data?<span className={styles.note}>{state.data.total}</span>:null}</div><button className="button secondary small" disabled={state.busy||state.loading||state.dirty} onClick={()=>void state.reload()}><RefreshCw size={16}/><Text message="Refresh"/></button></header>
   <Link className="button secondary small" href="/app/support?new=1&category=GPS_SETUP"><Satellite size={16} aria-hidden="true"/><Text message="Ask Support to add GPS"/></Link>
   {state.data?.devices.length===0?<div className={styles.empty}><Satellite aria-hidden="true"/><p><Text message="Have a GPS tracker? Contact Loadgistic to connect it to your fleet."/></p></div>:null}
   <div className={styles.list}>{state.data?.devices.map(item=><article key={item.id} className={styles.deviceRow}><span className={styles.deviceIcon}><Satellite aria-hidden="true"/></span><span className={styles.identity}><strong>{gpsDeviceDisplayLabel(item)}</strong>{item.synthetic&&!gpsDeviceDisplayLabel(item).toLowerCase().includes('demo')?<small><Text message="Demo GPS device"/></small>:null}<small>{state.data?.vehicles.find(vehicle=>vehicle.id===item.vehicleId)?.label||t('Not assigned to a vehicle')}</small></span><span className={styles.connection}><i className={item.connection==='ONLINE'?styles.online:styles.offline}/><Text message={item.connection==='ONLINE'?'Recent report':item.connection==='STALE'?'Older report':'Not reported yet'}/></span><button className="button secondary small" onClick={()=>setSelected(item.id)}><Text message="View device"/><ArrowRight aria-hidden="true"/></button></article>)}</div>
   {state.data&&state.data.pageCount>1?<div className={styles.actions}><button className="button secondary small" disabled={state.page===1||state.busy||state.dirty} onClick={()=>state.setPage(p=>p-1)}><Text message="Previous"/></button><span>{state.page} / {state.data.pageCount}</span><button className="button secondary small" disabled={state.page>=state.data.pageCount||state.busy||state.dirty} onClick={()=>state.setPage(p=>p+1)}><Text message="Next"/></button></div>:null}
  </>}
 </section>;
}
type Save=(action:string,input:unknown)=>Promise<boolean>;
function DeviceRow({device,workspace,busy,save,markDirty,onBack,backLabel='GPS devices',devicesHref,error,onRefresh,refreshDisabled,verifySave=false}:{device:FleetDevice;workspace:FleetDeviceWorkspace;busy:boolean;save:Save;markDirty:(key:string,value:boolean)=>void;onBack?:()=>void;backLabel?:string;devicesHref?:string;error?:string;onRefresh?:()=>void;refreshDisabled?:boolean;verifySave?:boolean}){
 const {t,locale}=useTranslation(),[vehicleId,setVehicleId]=React.useState(device.vehicleId||''),[interval,setInterval]=React.useState('60'),[assignmentDirty,setAssignmentDirty]=React.useState(false),[assignmentOpen,setAssignmentOpen]=React.useState(false),[task,setTask]=React.useState('overview'),[commandEditor,setCommandEditor]=React.useState(null as 'REBOOT'|'REPORT_INTERVAL'|null);
 const assignmentBase=React.useRef({vehicleId:device.vehicleId||'',revision:device.revision});
 const commandKeys=React.useRef(new Map<string,string>());
 React.useEffect(()=>{if(!assignmentDirty&&!assignmentOpen){assignmentBase.current={vehicleId:device.vehicleId||'',revision:device.revision};setVehicleId(device.vehicleId||'');}},[device.vehicleId,device.revision,assignmentDirty,assignmentOpen]);
 React.useEffect(()=>{markDirty('assignment-'+device.id,assignmentDirty||assignmentOpen);return()=>markDirty('assignment-'+device.id,false);},[assignmentDirty,assignmentOpen,device.id,markDirty]);
 const vehicle=workspace.vehicles.find(v=>v.id===device.vehicleId),position=device.position;
 async function command(value:string){const key=value==='REPORT_INTERVAL'?value+':'+interval:value;let id=commandKeys.current.get(key);if(!id){id=crypto.randomUUID();commandKeys.current.set(key,id);}if(await save('COMMAND',{deviceId:device.id,command:value,idempotencyKey:id,...(value==='REPORT_INTERVAL'?{intervalSeconds:Number(interval)}:{})})){commandKeys.current.delete(key);setCommandEditor(null);}}
 return <article className={styles.device}>
  {onBack?<button className={styles.back} type="button" onClick={onBack} disabled={busy||assignmentDirty||assignmentOpen}><ArrowLeft aria-hidden="true"/><Text message={backLabel}/></button>:null}
  <header className={styles.heading}><span className={styles.deviceIcon}><Satellite aria-hidden="true"/></span><span className={styles.identity}><h2>{gpsDeviceDisplayLabel(device)}</h2><small>{device.protocol} · {device.imei}</small></span><span className={styles.connection}><i className={device.connection==='ONLINE'?styles.online:styles.offline}/><Text message={device.connection==='ONLINE'?'Recent report':device.connection==='STALE'?'Older report':'Not reported yet'}/></span>{onRefresh?<button type="button" className="button secondary small" disabled={refreshDisabled} onClick={onRefresh}><RefreshCw size={16}/><Text message="Refresh"/></button>:null}</header>
  <nav className={styles.tabs} aria-label={t('GPS device')}><button type="button" aria-current={task==='overview'?'page':undefined} onClick={()=>setTask('overview')}><Text message="Overview"/></button><button type="button" aria-current={task==='commands'?'page':undefined} onClick={()=>setTask('commands')}><Text message="Device commands"/></button></nav>
  {device.tripGpsLocked&&<aside role="status" className={styles.summary}>
   <strong><Text message="GPS assigned to active trips"/></strong>
   <small><Text message="This GPS device stays assigned until every shipment using it ends."/></small>
  </aside>}
  {task==='overview'?<>
   {device.synthetic?<p className={styles.note}><Text message="Demo GPS device"/></p>:null}
   <dl className={styles.facts}>
    <div><dt><Text message="Last report"/></dt><dd>{device.lastSeenAt?formatWeekdayDate(device.lastSeenAt,locale,{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}):t('Not reported yet')}</dd></div>
    <div><dt><Text message="Location time"/></dt><dd>{position?formatWeekdayDate(position.observedAt,locale,{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}):'—'}</dd></div>
    <div><dt><Text message="Received at"/></dt><dd>{position?formatWeekdayDate(position.receivedAt,locale,{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}):'—'}</dd></div>
    <div><dt><Text message="Speed"/></dt><dd>{position?Math.round(position.speedKph)+' km/h':'—'}</dd></div>
    <div><dt><Text message="Heading"/></dt><dd>{position?.course==null?'—':position.course.toLocaleString(locale)+'°'}</dd></div>
    <div><dt><Text message="Battery"/></dt><dd>{position?.battery==null?'—':position.battery+'%'}</dd></div>
    {position?.ignition!=null?<div><dt><Text message="Ignition"/></dt><dd>{t(position.ignition?'On':'Off')}</dd></div>:null}
   </dl>
   {telematicsAlarmLabel(device.lastAlarm||position?.alarm)?<p role="status" className="alert warning"><Text message={telematicsAlarmLabel(device.lastAlarm||position?.alarm)}/>{device.alarmAt?' · '+formatWeekdayDate(device.alarmAt,locale,{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}):''}</p>:null}
   <section className={styles.summary}><div className={styles.heading}><h3><Text message="Assigned vehicle"/></h3>{device.tripGpsLocked?null:devicesHref?<Link className="button secondary small" href={devicesHref}><Satellite aria-hidden="true"/><Text message="GPS devices"/></Link>:<button type="button" className="button secondary small" disabled={busy} onClick={()=>setAssignmentOpen(true)}><Pencil aria-hidden="true"/><Text message="Change assignment"/></button>}</div><div className={styles.assignment}><Truck aria-hidden="true"/><strong>{vehicle?.label||t('Not assigned to a vehicle')}</strong></div></section>
   {device.vehicleId&&vehicle?<SourceSummary key={vehicle.id} vehicle={vehicle} busy={busy} save={save} markDirty={markDirty} error={error} verifySave={verifySave} onRefresh={onRefresh} refreshDisabled={refreshDisabled}/>:null}
   {position?<p className={styles.note}>{position.latitude.toFixed(5)}, {position.longitude.toFixed(5)} · <Text message="Visible only in your fleet"/></p>:null}
  </>:<>
   <section className={styles.summary}><h3><Text message="Device commands"/></h3>{isDemoAdminSpare(device)?<p className={styles.note}><Text message="Commands are unavailable for this Demo GPS device. It reports simulated locations only."/></p>:<><div className={styles.commands}>{device.capabilities.includes('LOCATE')?<button className="button secondary small" disabled={busy||verifySave} onClick={()=>void command('LOCATE')}><Satellite aria-hidden="true"/><Text message="Request location"/></button>:null}{!device.tripGpsLocked&&device.capabilities.includes('REBOOT')?<button type="button" className="button secondary small" disabled={busy} onClick={()=>setCommandEditor('REBOOT')}><RefreshCw aria-hidden="true"/><Text message="Restart GPS device"/></button>:null}{!device.tripGpsLocked&&device.capabilities.includes('REPORT_INTERVAL')?<button type="button" className="button secondary small" disabled={busy} onClick={()=>setCommandEditor('REPORT_INTERVAL')}><Pencil aria-hidden="true"/><Text message="Reporting interval"/></button>:null}</div>{!device.capabilities.length?<p className={styles.note}><Text message="Commands need a compatible device setup checked by Loadgistic."/></p>:null}{device.capabilities.some(capability=>capability==='ENGINE_CUT'||capability==='ENGINE_RESTORE')?<p className={styles.note}><Text message="Engine control is not enabled for this installation."/></p>:null}</>}</section>
   {workspace.commands.some(c=>c.deviceId===device.id)?<section className={styles.summary}><h3><Text message="Recent activity"/></h3>{workspace.commands.filter(c=>c.deviceId===device.id).slice(0,5).map(c=><div className={styles.commandHistory} key={c.id} data-command-id={c.id}><span><Text message={c.command==='LOCATE'?'Request location':c.command==='REBOOT'?'Restart GPS device':c.command==='REPORT_INTERVAL'?'Reporting interval':'Engine control'}/><small>{formatWeekdayDate(c.requestedAt,locale,{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone})}</small></span><strong><Text message={commandStateLabel(c.state)}/></strong></div>)}</section>:null}
  </>}
  {assignmentOpen&&!devicesHref&&!device.tripGpsLocked?<CapacityEditDialog title={t('Assigned vehicle')} truck={gpsDeviceDisplayLabel(device)} busy={busy} onClose={()=>{if(!busy){setVehicleId(device.vehicleId||'');setAssignmentDirty(false);setAssignmentOpen(false);}}}>{error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="Could not confirm this change. Refresh before retrying."/></p>:null}{verifySave&&onRefresh?<button type="button" className="button secondary small" disabled={refreshDisabled||busy} onClick={onRefresh}><Text message="Refresh"/></button>:null}<form className={styles.form} onSubmit={async event=>{event.preventDefault();if(await save('ASSIGN',{deviceId:device.id,vehicleId:vehicleId||null,expectedRevision:assignmentBase.current.revision})){setAssignmentDirty(false);setAssignmentOpen(false);}}}><label><Text message="Assigned vehicle"/><select aria-label={t('Assigned vehicle')} value={vehicleId} disabled={busy} onChange={event=>{setVehicleId(event.target.value);setAssignmentDirty(event.target.value!==assignmentBase.current.vehicleId);}}><option value=""><Text message="Not assigned to a vehicle"/></option>{workspace.vehicles.map(v=><option value={v.id} key={v.id} disabled={workspace.devices.some(other=>other.vehicleId===v.id&&other.tripGpsLocked)}>{v.label}</option>)}</select></label><div className={styles.actions}><button className="button success" disabled={busy||verifySave||!assignmentDirty}><Text message="Save assignment"/></button><button type="button" className="button secondary" disabled={busy} onClick={()=>{setVehicleId(device.vehicleId||'');setAssignmentDirty(false);setAssignmentOpen(false);}}><Text message="Cancel"/></button></div></form></CapacityEditDialog>:null}
  {commandEditor&&!device.tripGpsLocked?<CapacityEditDialog title={t(commandEditor==='REBOOT'?'Restart GPS device':'Reporting interval')} truck={gpsDeviceDisplayLabel(device)} busy={busy} onClose={()=>{if(!busy)setCommandEditor(null);}}>{error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="Could not confirm this change. Refresh before retrying."/></p>:null}{verifySave&&onRefresh?<button type="button" className="button secondary small" disabled={refreshDisabled||busy} onClick={onRefresh}><Text message="Refresh"/></button>:null}{commandEditor==='REBOOT'?<div className={styles.form}><p className={styles.note}><Text message="The tracker may stop reporting briefly while it restarts."/></p><button className="button" disabled={busy||verifySave} onClick={()=>void command('REBOOT')}><Text message="Confirm restart"/></button></div>:<div className={styles.form}><label><Text message="Report every"/><select value={interval} onChange={event=>setInterval(event.target.value)} disabled={busy}>{[30,60,300,600].map(seconds=><option key={seconds} value={seconds}>{seconds} s</option>)}</select></label><button className="button" disabled={busy||verifySave} onClick={()=>void command('REPORT_INTERVAL')}><Text message="Save interval"/></button></div>}</CapacityEditDialog>:null}
 </article>;
}
export function TruckLocationSource({vehicleId,devicesHref='/app/home/vehicles?view=devices'}:{vehicleId:string;devicesHref?:string}){
 const state=useFleetDevices(vehicleId),vehicle=state.data?.vehicles.find(v=>v.id===vehicleId);
 const [openDevice,setOpenDevice]=React.useState(null as string|null);
 // A changed or off-page assignment must never open a different device's controls.
 const device=state.data?.devices.find(item=>item.vehicleId===vehicleId&&item.id===vehicle?.selection.deviceId);
 const refreshDisabled=state.loading||state.busy||state.dirty&&!state.verifySave;
 const controls={busy:state.busy,save:state.save,markDirty:state.markDirty,error:state.error,
  verifySave:state.verifySave,onRefresh:()=>void state.reload(),refreshDisabled};
 const inventoryLink=<Link className="button secondary small" href={devicesHref}><Satellite aria-hidden="true"/><Text message="GPS devices"/></Link>;
 return <section ref={state.host} className={styles.workspace}>
  {state.error?<p className="alert error" role="alert"><FeedbackText message={state.error} fallback="Could not load GPS devices."/></p>:null}
  {state.error&&(!device||openDevice!==device.id)?<button type="button" className="button secondary small" disabled={refreshDisabled} onClick={controls.onRefresh}><Text message="Refresh"/></button>:null}
  {vehicle&&device&&openDevice===device.id?
   <DeviceRow key={device.id} device={device} workspace={state.data!} {...controls} devicesHref={devicesHref} backLabel="Location source" onBack={()=>setOpenDevice(null)}/>:
   vehicle?<>
    <SourceSummary key={vehicle.id} vehicle={vehicle} {...controls}/>
    {device?<section className={styles.assignedDevice}>
     <Satellite aria-hidden="true"/>
     <span><Text message="GPS device"/><strong>{gpsDeviceDisplayLabel(device)}</strong></span>
     <button className="button secondary small" type="button" disabled={state.busy||state.dirty} onClick={()=>setOpenDevice(device.id)}><Text message="View device"/><ArrowRight aria-hidden="true"/></button>
    </section>:inventoryLink}
   </>:state.loading?<SurfaceSkeleton compact label="Loading vehicle location…"/>:state.data&&!state.error?<>
    <p className="alert" role="status"><Text message="Vehicle unavailable"/></p>{inventoryLink}
   </>:null}
 </section>;
}
function SourceSummary({vehicle,busy,save,markDirty,error,verifySave=false,onRefresh,refreshDisabled}:{vehicle:FleetLocation;busy:boolean;save:Save;markDirty:(key:string,value:boolean)=>void;error?:string;verifySave?:boolean;onRefresh?:()=>void;refreshDisabled?:boolean}){
 const {t,locale}=useTranslation(),[editing,setEditing]=React.useState(false);
 const canChange=vehicle.selection.canChangeLocationSource;
 React.useEffect(()=>{if(!canChange)setEditing(false);},[canChange]);
 React.useEffect(()=>{markDirty('source-editor-'+vehicle.id,editing);return()=>markDirty('source-editor-'+vehicle.id,false);},[editing,vehicle.id,markDirty]);
 const label=vehicle.selection.source==='GPS'?'GPS device':vehicle.selection.source==='MOBILE'?'Driver’s phone':'Choose GPS or Phone';
 const Icon=vehicle.selection.source==='GPS'?Satellite:Smartphone;
 return <section className={styles.summary}><div className={styles.heading}><h3><Text message="Location source"/></h3>{canChange?<button type="button" className="button secondary small" disabled={busy} onClick={()=>setEditing(true)}><Pencil aria-hidden="true"/><Text message="Edit location source"/></button>:null}</div><div className={styles.savedSource}>{vehicle.selection.source?<Icon aria-hidden="true"/>:null}<strong><Text message={label}/></strong>{vehicle.selection.source?<span>{vehicle.selection.precisionKm} km · <Text message="Location privacy radius"/></span>:null}</div>{vehicle.selection.source==='MOBILE'?<PhoneSourceSummary phone={vehicle.phone}/>:vehicle.selection.source?<dl className={styles.sourceFacts}><div><dt><Text message="Last report"/></dt><dd>{vehicle.published?.source===vehicle.selection.source&&vehicle.published.updatedAt?formatWeekdayDate(vehicle.published.updatedAt,locale,{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}):t('Not reported yet')}</dd></div></dl>:null}{!canChange?<p className={styles.note}><Text message="Assigned driver must choose a location source."/></p>:null}{vehicle.selection.source&&vehicle.published?.source&&vehicle.published.source!==vehicle.selection.source?<p className={styles.note}><Text message="Waiting for a report from the selected source. The map still shows the previous report."/></p>:null}
  {editing&&canChange?<CapacityEditDialog title={t('Location source')} truck={vehicle.label} busy={busy} onClose={()=>{if(!busy)setEditing(false);}}>{error?<p className="alert error" role="alert"><FeedbackText message={error} fallback="Could not confirm this change. Refresh before retrying."/></p>:null}{verifySave&&onRefresh?<button type="button" className="button secondary small" disabled={refreshDisabled||busy} onClick={onRefresh}><Text message="Refresh"/></button>:null}<SourceForm vehicle={vehicle} busy={busy} verifySave={verifySave} save={save} markDirty={markDirty} onSaved={()=>setEditing(false)} onCancel={()=>setEditing(false)} showTitle={false}/></CapacityEditDialog>:null}
 </section>;
}
function PhoneSourceSummary({phone}:{phone?:FleetPhone|null}){
 const {t,locale}=useTranslation();
 if(!phone)return <div className={styles.phoneSummary}><strong><Text message="No phone linked"/></strong><p className={styles.note}><Text message="Open the Loadgistic app on the assigned driver’s phone to link it."/></p></div>;
 const number=(value:number|null,unit:string)=>value===null?t('Not reported yet'):`${value.toLocaleString(locale,{maximumFractionDigits:1})} ${unit}`;
 return <div className={styles.phoneSummary} data-testid="private-phone-summary"><div className={styles.phoneStatus}><i className={phone.connected?styles.online:styles.offline} aria-hidden="true"/><strong><Text message={phone.connected?'Phone link active':'Phone link inactive'}/></strong></div><dl className={styles.phoneIdentity}><div><dt><Text message="Last report"/></dt><dd>{phone.lastObservedAt?<time dateTime={phone.lastObservedAt}>{formatWeekdayDate(phone.lastObservedAt,locale,{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone})}</time>:t('Not reported yet')}</dd></div></dl><dl className={styles.phoneMetrics}><div><dt><Text message="Phone location accuracy"/></dt><dd>{number(phone.accuracyMeters,'m')}</dd></div><div><dt><Text message="Speed"/></dt><dd>{number(phone.speedKph,'km/h')}</dd></div><div><dt><Text message="Heading"/></dt><dd>{number(phone.headingDegrees,'°')}</dd></div></dl><dl className={styles.phoneIdentity}><div><dt><Text message="Phone ID"/></dt><dd><code>{phone.installationId}</code></dd></div></dl></div>;
}
function SourceForm({vehicle,busy,verifySave=false,save,markDirty,onSaved,onCancel,showTitle=true}:{vehicle:FleetLocation;busy:boolean;verifySave?:boolean;save:Save;markDirty:(key:string,value:boolean)=>void;onSaved?:()=>void;onCancel?:()=>void;showTitle?:boolean}){
 const {t}=useTranslation(),[source,setSource]=React.useState(vehicle.selection.source),[precision,setPrecision]=React.useState(nextCapacityPrivacyRadius(vehicle.selection.precisionKm)),[dirty,setDirty]=React.useState(vehicle.selection.precisionKm>20);
 const base=React.useRef(vehicle);
 React.useEffect(()=>{if(!dirty){base.current=vehicle;setSource(vehicle.selection.source);setPrecision(nextCapacityPrivacyRadius(vehicle.selection.precisionKm));}},[vehicle.selection.revision,dirty]);
 function draft(nextSource:typeof source,nextPrecision:number){setSource(nextSource);setPrecision(nextPrecision);setDirty(nextSource!==base.current.selection.source||nextPrecision!==base.current.selection.precisionKm);}
 React.useEffect(()=>{markDirty('source-'+vehicle.id,dirty);return()=>markDirty('source-'+vehicle.id,false);},[dirty,vehicle.id,markDirty]);
 const choices=[{id:'GPS',Icon:Satellite,message:'GPS device'},{id:'MOBILE',Icon:Smartphone,message:'Driver’s phone'}] as const;
 const allowed=vehicle.selection.canChangeLocationSource&&(source==='MOBILE'||source==='GPS'&&Boolean(vehicle.selection.deviceId));
 return <form className={styles.form} onSubmit={async event=>{event.preventDefault();if(busy||!dirty||!allowed)return;if(await save('SOURCE',{vehicleId:vehicle.id,source,precisionKm:precision,expectedRevision:base.current.selection.revision})){setDirty(false);onSaved?.();}}}>
  {showTitle?<h3 style={{fontSize:'1rem',margin:0}}><Text message="Location source"/></h3>:null}<div className={styles.sourceChoices}>{choices.map(({id,Icon,message})=><label key={id}><input type="radio" name={`source-${vehicle.id}`} checked={source===id} onChange={()=>draft(id,precision)} disabled={busy||!vehicle.selection.canChangeLocationSource||id==='GPS'&&!vehicle.selection.deviceId}/><Icon size={18}/><Text message={message}/></label>)}</div>
  {source===null?<p className={styles.note}><Text message="Choose GPS or Phone"/></p>:null}
  {vehicle.selection.precisionKm>20?<p className={styles.note}><Text message="Last saved radius: {radius} km." values={{radius:vehicle.selection.precisionKm}}/></p>:null}
  <label><Text message="Location privacy radius"/><select aria-label={t('Location privacy radius')} value={precision} onChange={event=>draft(source,Number(event.target.value))} disabled={busy||!vehicle.selection.canChangeLocationSource}>{[1,3,5,10,20].map(radius=><option key={radius} value={radius}>{radius} km</option>)}</select></label>
  <p className={styles.note}><Text message="The capacity map shows an approximate area, not the exact GPS point."/></p>
  {vehicle.published?.source&&vehicle.published.source!==vehicle.selection.source?<p className={styles.note}><Text message="Waiting for a report from the selected source. The map still shows the previous report."/></p>:null}
  <div><button className="button small" disabled={busy||verifySave||!dirty||!allowed}><Text message="Save location source"/></button>{dirty||onCancel?<button type="button" className="button secondary small" disabled={busy} onClick={()=>{setSource(vehicle.selection.source);setPrecision(nextCapacityPrivacyRadius(vehicle.selection.precisionKm));setDirty(false);onCancel?.();}}><Text message="Cancel"/></button>:null}</div>
 </form>;
}
