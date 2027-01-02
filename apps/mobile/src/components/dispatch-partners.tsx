import {Link} from 'expo-router';
import {useState} from 'react';
import {FlatList,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {demoDispatchProviders,type DemoDispatchProvider} from '../../../../src/lib/demo-dispatch-providers.js';
import {usePublicQuery} from '../hooks/public-query';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {ExampleBadge} from './example-badge';
import {PartnerReservationPreview} from './partner-reservation-preview';
import {Button,Copy,LoadingSkeleton,palette} from './ui';

// The preview has no invitation, connection or permission state of its own.
// Both links refer back to the same set of managed Dispatch records.
export function DispatchPartners({blocked}:{blocked:string[]}){
 const {t}=useLanguage();
 const [search,setSearch]=useState('');
 const [proposal,propose]=useState('');
 const {data,error,loading,reload}=usePublicQuery<DemoDispatchProvider[]>('/api/public/capacity/providers',demoDispatchProviders);
 const query=search.trim().toLowerCase();
 const items=data?.filter(item=>!blocked.includes(item.handle)&&
  (!query||(item.name+' @'+item.handle).toLowerCase().includes(query)))??[];
 const partner=items.find(item=>item.handle===proposal);
 return <View testID="dispatch-partners" style={styles.workspace}>
  <View style={styles.search}>
   <AppIcon name="search" color={palette.muted} size={18}/>
   <TextInput value={search} onChangeText={setSearch} style={styles.input} accessibilityLabel={t('Search transporters')}
    placeholderTextColor={palette.muted} placeholder={t('Search transporters')} maxLength={100} autoCapitalize="none" autoCorrect={false}/>
   {!!search&&<Pressable accessibilityRole="button" accessibilityLabel={t('Clear search')} onPress={()=>setSearch('')} style={styles.clear}>
    <AppIcon name="close" size={18}/>
   </Pressable>}
  </View>
  {error?<View style={styles.empty}><Copy message="Could not load transporters."/><Button message="Try again" onPress={()=>void reload()}/></View>:
   loading&&!data?<LoadingSkeleton layout="list" accessibilityLabel="Finding transporters"/>:
   <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" data={items}
    keyExtractor={item=>item.handle} contentContainerStyle={styles.list} ListEmptyComponent={<Copy message={query?'No transporters found.':'No transporters share vehicles with this workspace yet.'}/>}
    renderItem={({item})=>{
     const count=t(item.vehicleCount===1?'{count} shared vehicle':'{count} shared vehicles',{count:item.vehicleCount});
     return <View style={styles.card}>
      <Link href={{pathname:'/transporter',params:{handle:item.handle,origin:'partners'}}} asChild push>
       <Pressable accessibilityRole="link" accessibilityLabel={[t('Transporter profile'),item.name,'@'+item.handle,t('Example profile')].join(' · ')} style={styles.row}>
        <View style={styles.identity}>
         <Text style={styles.name}>{item.name}</Text>
         <View style={styles.meta}><Text style={styles.handle}>@{item.handle}</Text><ExampleBadge kind="profile"/></View>
        </View>
        <AppIcon name="next" color={palette.muted} size={18}/>
       </Pressable>
      </Link>
      <View style={styles.actions}>
       <Link href={{pathname:'/',params:{view:'private',provider:item.handle}}} asChild push>
        <Pressable accessibilityRole="link" accessibilityLabel={[t('Show vehicles on map'),item.name,count].join(' · ')} style={styles.vehicles}>
         <AppIcon name="map" color={palette.blue} size={18}/><Text style={styles.count}>{count}</Text>
        </Pressable>
       </Link>
       <Pressable accessibilityRole="button" accessibilityLabel={[t('Dedicated vehicles'),item.name].join(' · ')}
        onPress={()=>propose(item.handle)} style={[styles.vehicles,styles.propose]}>
        <AppIcon name="exclusive" color={palette.blue} size={17}/>
        <Text style={styles.count}>{t('Dedicated vehicles')}</Text>
       </Pressable>
      </View>
     </View>;
    }}
   />}
  {!!partner&&!error&&<PartnerReservationPreview key={partner.handle} partner={partner} close={()=>propose('')}/>}
 </View>;
}

const styles=StyleSheet.create({
 workspace:{flex:1,width:'100%',maxWidth:760,alignSelf:'center',paddingHorizontal:10,paddingTop:8,gap:10},
 search:{minHeight:46,paddingLeft:12,flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderRadius:9,borderColor:palette.controlBorder,backgroundColor:palette.surface},
 clear:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center'},
 input:{flex:1,minWidth:0,minHeight:44,fontSize:16,color:palette.ink},
 list:{gap:9,paddingBottom:12},empty:{gap:10},
 card:{borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface},
 row:{paddingHorizontal:12,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:8},
 identity:{flex:1,minWidth:0,gap:3},
 name:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink},
 meta:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:5},
 handle:{fontSize:13,lineHeight:18,color:palette.muted},
 actions:{flexDirection:'row',borderTopWidth:1,borderColor:palette.borderSoft},
 vehicles:{flex:1,minWidth:0,minHeight:48,paddingHorizontal:9,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:5},
 propose:{borderLeftWidth:1,borderColor:palette.borderSoft},
 count:{flex:1,fontSize:14,lineHeight:19,fontWeight:'700',color:palette.bluePressed},
});
