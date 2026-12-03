import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {useCallback,useState} from 'react';
import {View} from 'react-native';
import {useTrackingRequests,type SendTrackingRequest} from '../../../../src/lib/tracking-sessions/request-workflow';
import {useAccount} from '../session/provider';
import {AppLink} from './app-link';
import {Button,Card,Copy,ErrorText,Field,Title} from './ui';
import {PartialLoadWarning} from './partial-load-warning';
import {useLanguage} from '../localization/provider';

export function TrackingRequests({sessionId,initialQuery=''}:{sessionId?:string;initialQuery?:string}){
 const account=useAccount(),{t,locale}=useLanguage(),request=account.request;
 const send=useCallback<SendTrackingRequest>(async command=>{
  const path=command.action==='INBOX'?'/api/tracking/requests?terms=1':'/api/tracking/requests';
  const response=await request(path,command) as {ok:boolean;data:unknown};
  if(!response.ok)throw Error();
  return response.data;
 },[request]);
 const w=useTrackingRequests(send,sessionId,initialQuery),[locationId,setLocationId]=useState('');
 return <Card><Title message={sessionId?'Request a vehicle':'Tracking requests'}/>
  {!!w.error&&<ErrorText message={w.error}/>}
  {sessionId?<>{!!w.target?.selected&&<Copy>{t('Requested vehicle')} · {w.target.selected}</Copy>}
   <PartialLoadWarning value={w.target?.selectedPartialLoadOwners}/>
   {w.target?.status==='DECLINED'&&<Copy message="The provider declined the request."/>}
   {w.target?.status==='WITHDRAWN'&&<Copy message="You withdrew the request."/>}
   {w.target?.status==='EXPIRED'&&<Copy message="This tracking request has expired."/>}
   {!!w.target?.selected&&<Button secondary message="Withdraw tracking request" disabled={w.busy} onPress={()=>void w.withdraw()}/>}
   {w.target?.status!=='EXPIRED'?<>
   <Field message="Vehicle number, driver or provider" value={w.query} editable={!w.busy} onChangeText={w.setQuery} maxLength={100}/>
   <Button secondary message="Search" disabled={w.busy||w.query.trim().length<2} onPress={()=>void w.search()}/>
   {w.target?.items.map(row=><View key={row.vehicleId}><Copy>{row.label}{row.connected?' · '+t('In your network'):''}</Copy>
    <PartialLoadWarning value={row.partialLoadOwners}/>
    <Button secondary message="Request tracking" disabled={w.busy} onPress={()=>void w.select(row)}/></View>)}
   {w.target&&w.target.items.length===0&&w.searched&&!w.busy?<Copy message="No vehicles match your search."/>:null}
   </>:null}
  </>:<>
   {!w.busy&&!w.error&&!w.incoming.length&&<Copy message="No pending tracking requests."/>}
   {w.incoming.map(row=>{
    const proposed=row.continuityTerms?.proposed;
    return <View key={row.id} style={{gap:10}}>
    <Copy>{row.broker} · {row.reference}</Copy><Copy>{row.cargo} · {row.vehicle}</Copy><Copy>{row.route.map(p=>p.label).join(' → ')}</Copy>
    <Copy>{[row.pickupDate,row.deliveryDate].map(value=>formatWeekdayDate(value,locale)).filter(Boolean).join(' → ')}</Copy>
    <PartialLoadWarning value={row.partialLoadOwners}/>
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
    <Button secondary message="Decline tracking request" disabled={w.busy} onPress={()=>void w.decline(row)}/>
   </View>})}
   {!!w.shipment&&<AppLink href={{pathname:'/shipment-detail',params:{id:w.shipment}}} message="Open Tracking"/>}
  </>}
  {w.busy&&<Copy message="Loading Tracking"/>}
  <Button secondary message="Refresh requests" disabled={w.busy} onPress={()=>void w.refresh()}/>
 </Card>;
}
