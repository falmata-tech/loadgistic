import {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {Button, Field, LoadingSpinner, palette} from './ui';

type Props = {
  collection: 'sessions' | 'shipments';
  onCreate?: () => void;
  onSearch?: (value: string) => void;
  reference: string;
  onRefresh: () => void;
  busy: boolean;
};

export function TrackingListTools({collection,onCreate,onSearch,reference,onRefresh,busy}: Props) {
  const {t}=useLanguage();
  const [expanded,setExpanded]=useState(false);
  const [draft,setDraft]=useState(reference);
  const searching=expanded || Boolean(reference);
  const provider=collection==='shipments';
  const refreshLabel=t(provider?'Refresh shipments':'Refresh Tracking');
  if(!onCreate&&!onSearch)return <Button compact secondary label={refreshLabel} busy={busy} onPress={onRefresh}/>;
  function toggleSearch(){
    if(searching){
      setDraft('');
      if(reference)onSearch?.('');
    }
    setExpanded(!searching);
  }
  return <View style={styles.tools}>
    <View style={styles.row}>
      {onCreate && <View style={styles.primary}><Button compact message={provider?'Start tracking':'Create Tracking session'} onPress={onCreate}/></View>}
      {onSearch && <Pressable accessibilityRole="button" accessibilityLabel={t(searching?'Clear search':'Search by your shipment reference')}
        accessibilityState={{expanded:searching}} onPress={toggleSearch}
        style={({pressed})=>[styles.icon, (pressed||searching)&&styles.emphasis]}>
        <AppIcon name={searching?'close':'search'} color={palette.bluePressed}/>
      </Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel={refreshLabel} accessibilityState={{busy,disabled:busy}}
        disabled={busy} onPress={onRefresh} style={({pressed})=>[styles.icon,pressed&&styles.emphasis]}>
        {busy?<LoadingSpinner/>:<AppIcon name="refresh" size={21} color={palette.bluePressed}/>}
      </Pressable>
    </View>
    {onSearch && searching && <View style={styles.row}>
      <View style={styles.primary}>
        <Field message="Search by your shipment reference" value={draft} maxLength={provider?40:80}
          autoCapitalize={provider?'characters':'none'} autoCorrect={false} returnKeyType="search" autoFocus
          onChangeText={setDraft} onSubmitEditing={()=>onSearch(draft)}/>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Search')} onPress={()=>onSearch(draft)}
        style={({pressed})=>[styles.icon,styles.submit,pressed&&styles.activeSubmit]}>
        <AppIcon name="search" color={palette.surface}/>
      </Pressable>
    </View>}
  </View>;
}
const styles=StyleSheet.create({
  tools:{gap:10},
  row:{flexDirection:'row',alignItems:'center',gap:8},
  primary:{flex:1,minWidth:0},
  icon:{width:48,height:48,borderRadius:9,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:palette.controlBorder,backgroundColor:palette.surface},
  emphasis:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
  submit:{alignSelf:'flex-end',height:50,backgroundColor:palette.blue,borderColor:palette.blue},
  activeSubmit:{backgroundColor:palette.bluePressed},
});
