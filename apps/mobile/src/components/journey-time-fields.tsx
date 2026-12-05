import {View} from 'react-native';
import {DatePicker} from './date-picker';
import {Copy} from './ui';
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

function JourneyMoment({message,departure,value,onChange,disabled,required}:{
  message:string;departure?:boolean;value:string;onChange:(value:string)=>void;disabled?:boolean;required?:boolean;
}){
  const [day='',clock='']=value.split(/[T ]/);
  return <View style={{gap:6}}>
    <DatePicker message={message} value={day} onChange={next=>onChange(next?next+'T'+clock:'')} disabled={disabled} required={required} timeZone="Africa/Addis_Ababa"/>
    <JourneyClock message={departure?'Departure (EAT)':'Arrival (EAT)'} value={clock} onChange={time=>onChange(day+'T'+time)} disabled={!day||disabled}/>
  </View>;
}

export function JourneyTimeFields({filtering=false,required=false,showHeading=true,departure,arrival,onDeparture,onArrival,disabled}:Props){
  return <View style={{gap:12}}>
    {showHeading?<Copy message={required?'Journey times':'Journey times (optional)'}/>:null}
    <JourneyMoment message={filtering?'Depart after':'Journey departure'} departure value={departure}
      onChange={onDeparture} required={required} disabled={disabled}/>
    <JourneyMoment message={filtering?'Arrive by':'Journey arrival'} value={arrival}
      onChange={onArrival} required={required} disabled={disabled}/>
    <Copy message="Times are in Ethiopia (EAT)."/>
  </View>;
}
