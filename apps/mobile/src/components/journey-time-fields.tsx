import {View} from 'react-native';
import {DatePicker} from './date-picker';
import {Copy,Field} from './ui';

type Props={
  filtering?:boolean;
  required?:boolean;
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
  function changeClock(input:string){
    const digits=input.replace(/[^0-9]/g,'').slice(0,4);
    const time=digits.length>2?digits.slice(0,2)+':'+digits.slice(2):digits;
    onChange(day+'T'+time);
  }
  return <View style={{gap:6}}>
    <DatePicker message={message} value={day} onChange={next=>onChange(next?next+'T'+clock:'')} disabled={disabled} required={required} timeZone="Africa/Addis_Ababa"/>
    <Field message={departure?'Departure (EAT)':'Arrival (EAT)'} value={clock} onChangeText={changeClock} placeholder="00:00"
      keyboardType="number-pad" editable={Boolean(day)&&!disabled} maxLength={5}/>
  </View>;
}

export function JourneyTimeFields({filtering=false,required=false,departure,arrival,onDeparture,onArrival,disabled}:Props){
  return <View style={{gap:12}}>
    <Copy message={required?'Journey times':'Journey times (optional)'}/>
    <JourneyMoment message={filtering?'Depart after':'Journey departure'} departure value={departure}
      onChange={onDeparture} required={required} disabled={disabled}/>
    <JourneyMoment message={filtering?'Arrive by':'Journey arrival'} value={arrival}
      onChange={onArrival} required={required} disabled={disabled}/>
    <Copy message="Times are in Ethiopia (EAT)."/>
  </View>;
}
