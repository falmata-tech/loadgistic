import {useRef,useState} from 'react';
import {ScrollView,StyleSheet,Text,View} from 'react-native';
import {partnerApiPath,type PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';
import {agreementCommand,readVehicles,type AgreementAction,type DedicatedVehicle} from '../api/dedicated-vehicles';
import {ApiError} from '../api/response';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import type {GPSHours} from '../../../../src/lib/vehicle-agreements';
import {AgreementHours} from './agreement-hours';
import {Choices} from './choices';
import {MapFilterSheet} from './map-filter-sheet';
import {Button,Copy,ErrorText,LoadingSkeleton,palette} from './ui';
import {WorkspaceAction} from './workspace-task';

type Props={
 partner:{id:string;name:string};workspace?:PartnerWorkspace;
 onDismiss:(changed:boolean)=>void;
};

const terms=[1,7,30] as const;
export function agreementLabel(status?:string|null){
 return status==='REVIEW'?'Review request':status==='INCOMING'?'Review proposal':status==='OUTGOING'?'Awaiting reply':status==='ACTIVE'?'Active agreement':'Dedicated vehicles';
}
function summary(agreement:NonNullable<DedicatedVehicle['agreement']>){
 const state=agreement.gpsCase?.state;
 if(state==='RECORDED')return 'Interruption recorded';
 if(state==='OPEN'||state==='ESCALATED')return 'Under review';
 if(agreement.gpsStatus==='STOPPED')return 'Work-hour checks stopped';
 return agreementLabel(agreement.status);
}
function duration(days:number){return days===1?'1 day':days===7?'7 days':'30 days';}
const saved={PROPOSE:'Proposal sent',ACCEPT:'Agreement accepted',CANCEL:'Proposal withdrawn',DECLINE:'Proposal declined',END:'Agreement ended',REPORT:'Review requested'};
const failure='Could not load agreements. Try again.';

export function DedicatedVehicles({partner,workspace,onDismiss}:Props){
 const {t,locale}=useLanguage(),{request}=useAccount();
 const [page,setPage]=useState(1),[chosen,setChosen]=useState<DedicatedVehicle|null>(null);
 const [days,setDays]=useState<1|7|30>(7),[ending,setEnding]=useState(false);
 const [notice,setNotice]=useState('');
 const [hours,setHours]=useState<GPSHours|null>(null);
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),changed=useRef(false);
 const path=partnerApiPath('/api/vehicle-agreements?connectionId='+partner.id+'&page='+page,workspace);
 const query=useAccountQuery<unknown>(path);
 useForegroundRefresh(query.refresh,!saving,null);
 const data=readVehicles(query.data,page);
 const selected=chosen&&data?.items.find(row=>row.vehicleId===chosen.vehicleId);
 const reset=()=>{setChosen(null);setEnding(false);setDays(7);setHours(null);};
 function back(){if(lock.current)return;if(ending)setEnding(false);else reset();}
 function close(){if(!lock.current)onDismiss(changed.current);}
 async function save(action:AgreementAction){
  if(lock.current||!selected||query.refreshing||error||query.error)return;
  const body=agreementCommand(selected,action,days,hours);
  if(!body)return;
  lock.current=true;setSaving(true);
  try{
   const result=await request(path,body);
   if(!readVehicles(result,page))throw Error();
   changed.current=true;query.replaceConfirmed(result);reset();setNotice(saved[action]);
  }catch(problem){
   // On a lost acknowledgement or an expired offer, require a fresh read
   // before another proposal or decision. Never replay a decision on retry.
   changed.current=true;
   reset();
   const server=problem instanceof ApiError?problem:null;
   setError(server?.code==='AGREEMENT_GPS_DISABLED'?'Work-hour checks unavailable':
    server?.code==='AGREEMENT_GPS_REQUIRED'?'Check the vehicle’s reporting source and try again.':
    server?.status===409&&action!=='REPORT'?'Vehicle unavailable. Check current shipments and agreements.':
    server?.status===403?'You cannot manage this agreement.':'Refresh to check whether the agreement changed.');
  }finally{lock.current=false;setSaving(false);}
 }
 const agreement=selected?.agreement;
 const stale=chosen&&(!selected||chosen.agreement?.id!==agreement?.id||chosen.agreement?.status!==agreement?.status||
  chosen.agreement?.gpsCase?.id!==agreement?.gpsCase?.id||JSON.stringify(chosen.agreement?.gps)!==JSON.stringify(agreement?.gps));
 const failed=error||(stale?'Vehicle unavailable. Check current shipments and agreements.':'')||
   (query.error||!data?failure:'');
 return <MapFilterSheet title="Dedicated vehicles" closeLabel="Close" testID="dedicated-vehicles" onMap={false}
   icon="route" onClose={close} onBack={chosen?back:undefined}>
  <ScrollView key={chosen?.vehicleId??page} keyboardShouldPersistTaps="handled" style={{flexShrink:1}} contentContainerStyle={s.body}>
   <Text style={s.partner}>{partner.name}</Text>
   {query.loading?<LoadingSkeleton layout="list"/>:failed||!data?<View style={s.panel}>
    <ErrorText message={failed}/>
    <Button compact secondary message="Retry" onPress={()=>{reset();setError('');void query.reload();}}/>
   </View>:selected?<>
    <View style={s.terms}>
     <Text style={s.title}>{selected.number||t('Vehicle')}</Text>
     {agreement?<><Text style={s.status}>{t(agreementLabel(agreement.status))} · {t(duration(agreement.days))}</Text>
      <Text style={s.summary}>{t(agreement.status==='ACTIVE'?'Ends {date}':agreement.status==='OUTGOING'?'Offer expires {date}':'Reply by {date}',{date:formatWeekdayDate(agreement.expiresAt,locale,{time:true,timeZone:'Africa/Addis_Ababa'})+' EAT'})}</Text>
      {agreement.status!=='ACTIVE'&&<Text style={s.summary}>{t('Starts on acceptance.')}</Text>}
     </>:null}
     <Text style={s.summary}>{t('Only {team} can plan shifts and assign new shipments during the reservation. Capacity sharing stays the same.',{team:workspace?.name??partner.name})}</Text>
     <Text style={s.expiry}>{t('Either partner can end it early. It also ends if you disconnect or the transporter stops sharing this vehicle with the team.')}</Text>
    </View>
    {agreement&&!ending&&<AgreementHours vehicle={selected} hours={hours} change={setHours} disabled={saving||query.refreshing} onDismiss={close}
      onReport={agreementCommand(selected,'REPORT',days)?()=>void save('REPORT'):undefined}/>}
    {!agreement?<>
     <Text style={s.label}>{t('Duration')}</Text>
     <Choices compact disabled={saving} value={String(days)} options={terms.map(day=>({id:String(day),label:t(duration(day))}))}
       onChange={value=>setDays(terms.find(day=>String(day)===value)??7)}/>
     <Text style={s.expiry}>{t('Starts on acceptance. Offer expires after 48 hours.')}</Text>
     <AgreementHours vehicle={selected} hours={hours} change={setHours} disabled={saving} onDismiss={close}/>
    </>:agreement.status==='INCOMING'?null:agreement.status==='OUTGOING'?
     <Button secondary message="Withdraw proposal" busy={saving} disabled={query.refreshing} onPress={()=>void save('CANCEL')}/>
    :ending?<>
     <Copy message="Scheduled shifts end. Accepted shipments continue."/>
     <Button message="Keep agreement" disabled={saving} onPress={back}/>
     <Button secondary message="End agreement" busy={saving} disabled={query.refreshing} onPress={()=>void save('END')}/>
    </>:<Button secondary disabled={saving||query.refreshing} message="End agreement" onPress={()=>setEnding(true)}/>}
   </>:<>
    {!!notice&&<Text accessibilityLiveRegion="polite" style={s.status}>{t(notice)}</Text>}
    {!data.total?<Copy message="No shared vehicles yet."/>:data.items.map(item=>
      <WorkspaceAction key={item.vehicleId} icon={item.agreement?'exclusive':'truck'} label={item.number||t('Vehicle')}
       detail={item.agreement?t(summary(item.agreement))+' · '+t(duration(item.agreement.days)):t('No agreement')}
       onPress={()=>{setNotice('');setChosen(item);}}/>)}
    {data.pageCount>1&&<View style={s.pages}>
     <Button compact secondary message="Previous" disabled={data.page===1} onPress={()=>setPage(data.page-1)}/>
     <Copy>{data.page} / {data.pageCount}</Copy>
     <Button compact secondary message="Next" disabled={data.page>=data.pageCount} onPress={()=>setPage(data.page+1)}/>
    </View>}
   </>}
  </ScrollView>
  {!failed&&!query.loading&&selected&&(!agreement||agreement.status==='INCOMING')?<View style={s.footer}>
   {agreement?<View style={s.actions}>
    <View style={s.action}><Button secondary message="Decline" disabled={saving||query.refreshing} onPress={()=>void save('DECLINE')}/></View>
    <View style={s.action}><Button message="Accept" busy={saving} disabled={query.refreshing||!agreementCommand(selected,'ACCEPT',days)} onPress={()=>void save('ACCEPT')}/></View>
   </View>:<Button message="Propose agreement" busy={saving} disabled={query.refreshing||!agreementCommand(selected,'PROPOSE',days,hours)} onPress={()=>void save('PROPOSE')}/>}
  </View>:null}
 </MapFilterSheet>;
}
const s=StyleSheet.create({
 footer:{paddingHorizontal:12,paddingVertical:8,borderTopWidth:1,borderTopColor:palette.borderSoft},
 actions:{flexDirection:'row',gap:8,flexWrap:'wrap'},action:{flexGrow:1,flexBasis:120},
 body:{padding:12,gap:8},panel:{gap:12},terms:{gap:5,padding:11,backgroundColor:palette.blueSoft,borderRadius:12},
 partner:{color:palette.muted,fontSize:14,fontWeight:'600'},title:{color:palette.ink,fontSize:19,fontWeight:'700'},
 summary:{fontSize:14,lineHeight:19,color:palette.muted},
 expiry:{flexShrink:1,fontSize:13,lineHeight:18,color:palette.muted},
 label:{color:palette.ink,fontSize:15,fontWeight:'700'},status:{color:palette.bluePressed,fontSize:15,fontWeight:'700'},
 pages:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8},
});
