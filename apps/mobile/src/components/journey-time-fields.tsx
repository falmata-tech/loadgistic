import {StyleSheet,Text,View} from 'react-native';
import {useLanguage} from '../localization/provider';
import {DatePicker} from './date-picker';
import {Copy,palette} from './ui';
import {JourneyClock} from './journey-clock';

type Props={
  filtering?:boolean;
  required?:boolean;
  showHeading?:boolean;
  departure:string;
  arrival:string;
  onDeparture:(value:string)=>void;
  onArrival:(value:string)=>void;
  disabled?:boolean;
};

function JourneyMoment({message,departure,value,onChange,disabled,required,filtering}:{
  message:string;departure?:boolean;value:string;onChange:(value:string)=>void;disabled?:boolean;required?:boolean;filtering:boolean;
}){
  const {t}=useLanguage();
  const [day='',clock='']=value.split(/[T ]/);
  return <View style={[styles.moment,filtering&&styles.bound]}>
    {filtering?<Text style={styles.boundTitle}>{t(message)}</Text>:null}
    <DatePicker message={message} value={day} onChange={next=>onChange(next?next+'T'+clock:'')} disabled={disabled} required={required} timeZone="Africa/Addis_Ababa" showLabel={!filtering}/>
    <JourneyClock message={departure?'Departure (EAT)':'Arrival (EAT)'} value={clock} onChange={time=>onChange(day+'T'+time)} disabled={!day||disabled} showLabel={!filtering}/>
  </View>;
}

export function JourneyTimeFields({filtering=false,required=false,showHeading=true,departure,arrival,onDeparture,onArrival,disabled}:Props){
  return <View style={{gap:12}}>
    {showHeading?<Copy message={required?'Journey times':'Journey times (optional)'}/>:null}
    <JourneyMoment message={filtering?'Depart after':'Journey departure'} departure value={departure} filtering={filtering}
      onChange={onDeparture} required={required} disabled={disabled}/>
    <JourneyMoment message={filtering?'Arrive by':'Journey arrival'} value={arrival} filtering={filtering}
      onChange={onArrival} required={required} disabled={disabled}/>
    <Copy message="Times are in Ethiopia (EAT)."/>
  </View>;
}
const styles=StyleSheet.create({
  moment:{gap:7},
  bound:{padding:9,borderWidth:1,borderColor:palette.borderSoft,borderRadius:9,backgroundColor:palette.canvas},
  boundTitle:{fontSize:14,lineHeight:19,fontWeight:'700',color:palette.ink},
});
