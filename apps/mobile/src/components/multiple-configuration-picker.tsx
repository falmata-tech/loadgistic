import {useState} from 'react';
import {Text,View} from 'react-native';
import {capacityFilterValues,capacityFilterValue} from '../api/discovery';
import {useLanguage} from '../localization/provider';
import {Button,palette} from './ui';
import {ConfigurationSheet,type Configuration} from './configuration-sheet';

/** Filter-only picker; editing a truck still uses the single configuration picker. */
export function MultipleConfigurationPicker({value,options,onChange}:{value:string;options:Configuration[];onChange:(value:string)=>void}){
 const {t}=useLanguage(),[open,setOpen]=useState(false),selected=capacityFilterValues('vehicleCategory',value);
 const title=t('Vehicle type');
 const summary=selected.length===1?t(selected[0]):selected.length?t('{count} vehicle types').replace('{count}',String(selected.length)):t('All vehicle types');
 const toggle=(name:string)=>onChange(capacityFilterValue('vehicleCategory',selected.includes(name)?selected.filter(item=>item!==name):[...selected,name]));
 return <View style={{gap:8}}><Text style={{color:palette.ink,fontWeight:'700'}}>{title}</Text>
 <Button secondary label={summary} onPress={()=>setOpen(true)}/>
 {selected.length>1&&<Text testID="selected-vehicle-type-names" style={{color:palette.muted,fontSize:13,lineHeight:18}}>{selected.map(name=>t(name)).join(' · ')}</Text>}
 {open&&<ConfigurationSheet title={title} options={options} selected={selected} onSelect={toggle}
   onClear={()=>onChange('')} onClose={()=>setOpen(false)}/>}
 </View>;
}
