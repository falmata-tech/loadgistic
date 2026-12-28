import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {PickerSheet} from './picker-sheet';
import {Button, palette} from './ui';

export type Configuration = {name: string; image: string};
type ConfigurationSheetProps = {
  title: string;
  options: Configuration[];
  onClose: () => void;
  onSelect: (name: string) => void;
} & ({selected:string; onClear?:never} | {selected:string[]; onClear:()=>void});

export function ConfigurationSheet({title, options, selected, onSelect, onClear, onClose}: ConfigurationSheetProps) {
  const {t} = useLanguage();
  function select(name: string) {
    onSelect(name);
    if (!onClear) onClose();
  }
  return <PickerSheet title={title} onClose={onClose} count={onClear ? selected.length : undefined}>
    {onClear && <Button secondary message="All vehicle types" onPress={onClear}/>}
    {options.map(item => {
      const checked = Array.isArray(selected) ? selected.includes(item.name) : selected === item.name;
      return <Pressable key={item.name} accessibilityLabel={t(item.name)}
        accessibilityRole={onClear ? 'checkbox' : 'button'}
        accessibilityState={onClear ? {checked} : {selected:checked}}
        aria-checked={onClear ? checked : undefined}
        onPress={() => select(item.name)}
        style={[styles.option, checked && styles.selected]}>
        <Image source={{uri:apiOrigin + item.image}} style={styles.image} resizeMode="contain"/>
        <Text style={styles.name}>{t(item.name)}</Text>
        {onClear || checked ? <View style={onClear && [styles.box, checked && styles.checked]}>
          {checked && <AppIcon name="check" size={18} color={palette.blue}/>}
        </View> : null}
      </Pressable>;
    })}
  </PickerSheet>;
}

const styles = StyleSheet.create({
  option:{flexDirection:'row', alignItems:'center', minHeight:56, gap:10, paddingHorizontal:10, paddingVertical:5, borderRadius:10, borderWidth:1, borderColor:palette.borderSoft, backgroundColor:palette.surface},
  selected:{backgroundColor:palette.blueSoft, borderColor:palette.blue},
  image:{width:60, height:44},
  name:{flex:1, color:palette.ink, fontSize:15, lineHeight:20, fontWeight:'600'},
  box:{width:23, height:23, borderWidth:1, borderRadius:5, borderColor:palette.controlBorder, alignItems:'center', justifyContent:'center'},
  checked:{borderColor:palette.blue},
});
