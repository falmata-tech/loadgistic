import {StyleSheet,Text,View} from 'react-native';
import {useLanguage} from '../localization/provider';
import {palette} from './ui';

/** Keep the origin of a record visible even when the map or profile is opened directly. */
export function ExampleBadge({kind}:{kind:'profile'|'vehicle'|'account'}){
 const {t}=useLanguage();
 return <View style={styles.badge}>
  <Text style={styles.label}>{t(kind==='vehicle'?'Example vehicle':kind==='profile'?'Example profile':'Example account')}</Text>
 </View>;
}

const styles=StyleSheet.create({
 badge:{alignSelf:'flex-start',maxWidth:'100%',borderRadius:12,backgroundColor:palette.blueSoft,paddingHorizontal:7,paddingVertical:2},
 label:{fontWeight:'700',fontSize:11,lineHeight:15,color:palette.bluePressed},
});
