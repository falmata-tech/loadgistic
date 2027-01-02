import {router} from 'expo-router';
import {StyleSheet,Text,View} from 'react-native';
import {formatClockTime,formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {gpsHours,type GPSHours} from '../../../../src/lib/vehicle-agreements';
import {reportingReady,workHoursSource,type DedicatedVehicle} from '../api/dedicated-vehicles';
import {useLanguage} from '../localization/provider';
import {Switch} from './branded-switch';
import {Choices} from './choices';
import {JourneyClock} from './journey-clock';
import {Button,Copy,ErrorText,palette} from './ui';

type Props={
 vehicle:DedicatedVehicle;hours:GPSHours|null;change:(value:GPSHours|null)=>void;
 disabled:boolean;onDismiss:()=>void;onReport?:()=>void;
};
const statusLabels={SCHEDULED:'Scheduled',REPORTING:'Reporting',REVIEW:'Under review',RECOVERED:'Signal restored',STOPPED:'Work-hour checks stopped'};
const caseLabels={OPEN:'Under review',RESOLVED:'Resolved',ESCALATED:'Escalated',RECORDED:'Interruption recorded'};
const intervals=[30,60,120] as const;
const frequencies=['WEEKDAYS','DAILY'] as const;
const notice='Missed reports are saved privately. Either partner can request a review.';

export function AgreementHours({vehicle,hours,change,disabled,onDismiss,onReport}:Props){
 const {t,locale}=useLanguage();
 const {agreement,gpsReady,phoneReady,gpsEnabled}=vehicle;
 const interval=(minutes:number)=>t(minutes===30?'30 minutes':minutes===60?'60 minutes':'120 minutes');
 const schedule=(name:string)=>t(name==='DAILY'?'Every day':'Weekdays');
 const source=(value:GPSHours)=>t(value.source==='PHONE'?'Driver’s phone':'GPS device');
 const missing=!gpsEnabled?'Work-hour checks unavailable':'Connect a GPS device or the driver’s phone first.';
 if(agreement){
  const {gps,gpsStatus,gpsCase}=agreement;
  if(!gps)return null;
  return <View style={s.body}>
   <Text style={s.title}>{t('Work-hour checks')} · {source(gps)}</Text>
   <Text style={s.time}>{schedule(gps.schedule)} · {interval(gps.minutes)}</Text>
   <Text style={s.time}>{formatClockTime(gps.start,locale)} – {formatClockTime(gps.end,locale)} EAT</Text>
   {gps.source!=='PHONE'&&gpsStatus!=='STOPPED'?<Text style={s.time}>{t('GPS stays assigned during agreed hours.')}</Text>:null}
   {gpsStatus&&(!gpsCase||gpsStatus==='STOPPED')?<Text style={s.status}>{t(statusLabels[gpsStatus])}</Text>:null}
   {gpsStatus==='STOPPED'?<Text style={s.time}>{t('Agree on new terms to restart work-hour checks.')}</Text>:null}
   {gpsCase?<>
    <Text style={s.status}>{t(caseLabels[gpsCase.state])}{gpsStatus!=='STOPPED'&&(gpsCase.recovered||gpsStatus==='RECOVERED')?' · '+t('Signal restored'):''}</Text>
    {gpsCase.deadline?<Text style={s.time}>{t('Reporting deadline')} · {formatWeekdayDate(gpsCase.deadline,locale,{time:true,timeZone:'Africa/Addis_Ababa'})} EAT</Text>:null}
    {gpsCase.state==='RECORDED'?<>
     <Copy>{t(notice)}</Copy>
     {onReport?<Button compact secondary message="Request review" disabled={disabled} onPress={onReport}/>:null}
    </>:<>
     <Text selectable style={s.time}>{t('Case {id}',{id:gpsCase.id})}</Text>
     <Copy message="Share the case reference privately with Support."/>
     <Button compact secondary message="Contact Support" disabled={disabled} onPress={()=>{
      onDismiss();router.push({pathname:'/support',params:{category:'LOAD_TRACKING',new:'1'}});
     }}/>
    </>}
   </>:gpsStatus!=='STOPPED'?<Text style={s.time}>{t(notice)}</Text>:null}
   {agreement.status==='INCOMING'&&!reportingReady(vehicle,gps)?<ErrorText message="Work-hour checks unavailable"/>:null}
  </View>;
 }
 if(!gpsEnabled&&!hours)return null;
 const ready=!!gpsEnabled&&!!(gpsReady||phoneReady);
 return <View style={s.body}>
  <View style={s.head}>
   <Text style={s.title}>{t('Work-hour checks')}</Text>
   <Switch accessibilityLabel="Work-hour checks" disabled={disabled||(!hours&&!ready)} value={!!hours}
     onValueChange={on=>change(on?workHoursSource({schedule:'WEEKDAYS',minutes:60,start:'08:00',end:'17:00'},gpsReady?'GPS':'PHONE'):null)}/>
  </View>
  {!ready?<Copy>{t(missing)}</Copy>:hours?<>
   {gpsReady&&phoneReady?<Choices compact disabled={disabled} value={hours.source??'GPS'} options={[{id:'GPS',label:t('GPS device')},{id:'PHONE',label:t('Driver’s phone')}]}
    onChange={id=>change(workHoursSource(hours,id==='PHONE'?'PHONE':'GPS'))}/>:<Text style={s.status}>{source(hours)}</Text>}
   {!reportingReady(vehicle,hours)?<ErrorText message="Work-hour checks unavailable"/>:null}
   <Choices compact disabled={disabled} value={hours.schedule} options={frequencies.map(id=>({id,label:schedule(id)}))}
     onChange={id=>change({...hours,schedule:id==='DAILY'?'DAILY':'WEEKDAYS'})}/>
   <View style={s.times}>
    <View style={s.clock}><JourneyClock message="Start" disabled={disabled} value={hours.start} onChange={start=>change({...hours,start})}/></View>
    <View style={s.clock}><JourneyClock message="End" disabled={disabled} value={hours.end} onChange={end=>change({...hours,end})}/></View>
   </View>
   <Copy message="Times are in Ethiopia (EAT)."/>
   <Text style={s.title}>{t('Reporting interval')}</Text>
   <Choices compact disabled={disabled} value={String(hours.minutes)} options={intervals.map(number=>({id:String(number),label:interval(number)}))}
    onChange={id=>change({...hours,minutes:intervals.find(m=>String(m)===id)??60})}/>
   {!gpsHours.safeParse(hours).success?<ErrorText message="Choose work hours longer than the reporting interval."/>:null}
   {hours.source!=='PHONE'?<Copy message="GPS stays assigned during agreed hours."/>:null}
   <Copy>{t(notice)}</Copy>
  </>:null}
 </View>;
}
const s=StyleSheet.create({
 body:{padding:10,gap:8,borderRadius:10,borderWidth:1,borderColor:palette.borderSoft},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
 title:{flexShrink:1,fontSize:15,fontWeight:'700',color:palette.ink},
 time:{fontSize:14,lineHeight:19,color:palette.ink},
 status:{fontSize:14,fontWeight:'700',color:palette.bluePressed},
 times:{flexDirection:'row',gap:8,flexWrap:'wrap'},clock:{flexGrow:1,flexBasis:124,minWidth:120},
});
