import {useState} from 'react';
import {Image, View} from 'react-native';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {ConfigurationSheet, type Configuration} from './configuration-sheet';
import {Button} from './ui';

export type {Configuration} from './configuration-sheet';

export function ConfigurationPicker({value, options, onChange, disabled = false, label = 'Choose vehicle type'}: {
  value:string; options:Configuration[]; onChange:(value:string)=>void; disabled?:boolean; label?:string;
}) {
  const {t} = useLanguage();
  const [open, setOpen] = useState(false);
  const selected = options.find(item => item.name === value);
  return <View style={{gap:8}}>
    {selected && <Image source={{uri:apiOrigin + selected.image}} accessibilityLabel={t(selected.name)} style={{width:140, height:100}} resizeMode="contain"/>}
    <Button secondary label={t(value || label)} disabled={disabled} onPress={() => setOpen(true)}/>
    {open && !disabled && <ConfigurationSheet title={t(label)} options={options} selected={value}
      onSelect={onChange} onClose={() => setOpen(false)}/>}
  </View>;
}
