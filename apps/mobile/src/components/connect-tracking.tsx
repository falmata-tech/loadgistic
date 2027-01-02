import {RouteStops} from './route-stops';
import {vehicleUseLabel} from '../../../../src/lib/tracking-sessions/next-delivery';
import {dispatchOperationLabels} from '../../../../src/lib/business-workspaces/dispatch-groups';
import {formatStopWindow} from '../api/tracking-stop-draft';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {useCallback,useEffect,useState,type RefObject} from 'react';
import {View} from 'react-native';
import {useTrackingRequests,type SendTrackingRequest} from '../../../../src/lib/tracking-sessions/request-workflow';
import {requestStatusMessages} from '../../../../src/lib/tracking-sessions/requests';
import type {TrackingRequestStatus} from '../../../../src/lib/tracking-sessions/status';
import {useAccount} from '../session/provider';
import {AppLink} from './app-link';
import {Button,Card,Copy,ErrorText,Field,Title} from './ui';
import {PartialLoadWarning} from './partial-load-warning';
import {useLanguage} from '../localization/provider';

export function TrackingRequests({sessionId,initialQuery='',initialVehicleId,onBusyChange,refreshInboxRef,onRequestStatusChange}:{refreshInboxRef?:RefObject<null|(()=>void)>;sessionId?:string;initialQuery?:string;initialVehicleId?:string;onBusyChange?:(busy:boolean)=>void;onRequestStatusChange?:(status:TrackingRequestStatus|null)=>void}){
 const account=useAccount(),{t,locale}=useLanguage(),request=account.request;
 const send=useCallback<SendTrackingRequest>(async command=>{
  const path=command.action==='INBOX'?'/api/tracking/requests?terms=1':'/api/tracking/requests';
  onBusyChange?.(true);
  try{const response=await request(path,command) as {ok:boolean;data:unknown};
   if(!response.ok)throw Error();
   return response.data;
  }finally{onBusyChange?.(false);}
 },[request,onBusyChange]);
 const w=useTrackingRequests(send,sessionId,initialQuery,initialVehicleId),[locationId,setLocationId]=useState('');
 const revision=w.target?.revision,status=w.target?.status;
 useEffect(()=>{
  onRequestStatusChange?.(sessionId&&revision!==undefined&&status?{sessionId,revision,status}:null);
 },[onRequestStatusChange,sessionId,revision,status]);
 const refresh=w.refresh;
 useEffect(()=>{
  if(!refreshInboxRef||sessionId)return;
  refreshInboxRef.current=refresh;
  return ()=>{refreshInboxRef.current=null;};
 },[refreshInboxRef,refresh,sessionId]);
 if(refreshInboxRef&&!sessionId&&!w.error&&!w.incoming.length&&!w.shipment){
  return w.busy?<Copy message="Loading Tracking"/>:null;
 }
 const statusMessage=w.target?.status?requestStatusMessages[w.target.status]:'';
 const pausedNotice=<Copy message="This vehicle can’t accept the request. Check the shipment with your partner."/>;
 const choices=w.target?.items.map(row=><View key={row.vehicleId} style={{gap:8}}>
  <Copy>{row.label}{row.connected?' · '+t('In your network'):''}</Copy>
  <PartialLoadWarning value={row.partialLoadOwners}/>
  <Button secondary={!w.suggestedVehicle} message="Request tracking" disabled={w.busy} onPress={()=>void w.select(row)}/>
 </View>);
 return <Card><Title message={sessionId?'Request a vehicle':'Tracking requests'}/>
  {!!w.error&&<ErrorText message={w.error}/>}
  {sessionId?<>{!!w.target?.selected&&<Copy>{t('Requested vehicle')} · {w.target.selected}</Copy>}
   <PartialLoadWarning value={w.target?.selectedPartialLoadOwners}/>
   {!!statusMessage&&<Copy>{t(statusMessage)}</Copy>}
   {w.target?.acceptancePaused&&pausedNotice}
   {!!w.target?.selected&&<Button secondary message="Withdraw tracking request" disabled={w.busy} onPress={()=>void w.withdraw()}/>}
   {w.target?.status!=='EXPIRED'?<>
   {w.suggestedVehicle?choices:null}
   <Field message="Vehicle number, driver or transporter" value={w.query} editable={!w.busy} onChangeText={w.setQuery} maxLength={100}/>
   <Button secondary message="Search" disabled={w.busy||w.query.trim().length<2} onPress={()=>void w.search()}/>
   {!w.suggestedVehicle?choices:null}
   {w.target&&w.target.items.length===0&&w.searched&&!w.busy?<Copy message="No shared vehicles match your search. Ask a connected transporter to share a vehicle."/>:null}
   </>:null}
  </>:<>
   {!w.busy&&!w.error&&!w.incoming.length&&<Copy message="No pending tracking requests."/>}
   {w.incoming.map(row=>{
    const proposed=row.continuityTerms?.proposed;
    const cities=row.route.map(p=>p.label).filter((city,index,all)=>city!==all[index-1]);
    const sameDay=!!row.pickupDate&&row.pickupDate===row.deliveryDate;
    const schedule=[
     {label:'Pickup',date:row.pickupDate,window:row.pickupWindow},
     {label:'Delivery',date:row.deliveryDate,window:row.deliveryWindow},
    ];
    return <View key={row.id} style={{gap:10}}>
    <Copy>{row.broker} · {row.reference}</Copy>
    <Copy>{[!row.vehicleUse&&row.dispatchOperation&&t(dispatchOperationLabels[row.dispatchOperation]),row.cargo,row.vehicle].filter(Boolean).join(' · ')}</Copy>
    {row.vehicleUse&&<View style={{gap:3}}>
     <Copy>{t('Vehicle use')} · {t(vehicleUseLabel(row.vehicleUse))}</Copy>
     <Copy message={row.vehicleUse==='EXCLUSIVE'?'No unrelated cargo on this trip.':'Can travel with other customers’ goods.'}/>
    </View>}
    <RouteStops compact kind="current" stops={cities}/>
    <View style={{gap:4}}>
     {sameDay&&<Copy>{formatWeekdayDate(row.pickupDate,locale)}</Copy>}
     {schedule.map(({label,date,window})=>{
      const time=window?formatStopWindow({windowStart:window.start,windowEnd:window.end}):'';
      const day=sameDay?'':date?formatWeekdayDate(date,locale):time?t('Date not set'):'';
      return (day||time)?<Copy key={label}>{[t(label),day,time&&time+' EAT'].filter(Boolean).join(' · ')}</Copy>:null;
     })}
    </View>
    <PartialLoadWarning value={row.partialLoadOwners} reporter/>
    {row.acceptancePaused?pausedNotice:<>
    {proposed?<Card>
      <Title message="Proposed GPS reporting terms" />
      <Copy>{t('Status and approximate location')} · {t('Photos required at loading and unloading')}</Copy>
      <Copy>{proposed.reportingWindowMinutes} {t('minutes without a GPS update')}</Copy>
      <Copy>{t(proposed.agreementText)}</Copy>
      {!!proposed.handlingNote&&<Copy>{t('Handling or handover instructions')} · {proposed.handlingNote}</Copy>}
      {row.continuityTerms?.continuityAvailable===false&&<Copy message="GPS reporting agreements are temporarily unavailable." />}
     </Card>:<Button secondary message={locationId===row.id?'Status and approximate location':'Status only'} disabled={w.busy} onPress={()=>setLocationId(locationId===row.id?'':row.id)}/>}
    <Button message={proposed?'Agree and accept tracking request':'Accept tracking request'}
     disabled={w.busy||Boolean(proposed&&(!row.continuityTerms?.canDecide||row.continuityTerms.continuityAvailable===false))}
     onPress={()=>void w.accept(row,proposed||locationId===row.id?'LOCATION_AND_STATUS':'STATUS_ONLY')}/>
    </>}
    <Button secondary message="Decline tracking request" disabled={w.busy} onPress={()=>void w.decline(row)}/>
   </View>})}
   {!!w.shipment&&<AppLink href={{pathname:'/shipment-detail',params:{id:w.shipment}}} message="Open Tracking"/>}
  </>}
  {w.busy&&<Copy message="Loading Tracking"/>}
  {(!refreshInboxRef||!!sessionId)&&<Button secondary message="Refresh requests" disabled={w.busy} onPress={()=>void w.refresh()}/>}
 </Card>;
}
