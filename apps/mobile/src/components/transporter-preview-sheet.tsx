import {useState,type PropsWithChildren} from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {previewPartnerAccess,previewPartners,previewPartnerStatus,type PreviewRole,type PreviewVehicle} from '../../../../src/lib/transporter-preview';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {useSheetViewport} from './map-filter-sheet';
import {ExampleBadge} from './example-badge';
import {Button,palette} from './ui';

type SheetProps=PropsWithChildren<{
 title:string;
 subtitle?:string;
 close:()=>void;
 back?:()=>void;
 editing?:boolean;
}>;

export function TransporterPreviewSheet({title,subtitle,children,close,back,editing=false}:SheetProps){
 const {t}=useLanguage();
 const {animationType,maxHeight}=useSheetViewport();
 return <Modal transparent animationType={animationType} visible onRequestClose={back||close}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} enabled={editing} style={styles.backdrop}>
   <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
  <SafeAreaView style={[styles.sheet,{maxHeight}]} edges={['left','right','bottom']} accessibilityViewIsModal>
    <View style={styles.header}>
     {back&&<Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={back} style={styles.iconButton}><AppIcon name="back" color={palette.blue}/></Pressable>}
     <View style={styles.identity}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {!!subtitle&&<Text style={styles.detail}>{subtitle}</Text>}
     </View>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={close} style={styles.iconButton}><AppIcon name="close" color={palette.blue}/></Pressable>
    </View>
    {/* The capacity editor keeps its own action bar above the bottom inset. */}
    {editing?children:<ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>{children}</ScrollView>}
   </SafeAreaView>
  </KeyboardAvoidingView>
 </Modal>;
}

function SharingIcon({status}:{status:ReturnType<typeof previewPartnerStatus>}){
 return <AppIcon name={status==='Not shared'?'hidden':status==='Exclusive share'?'exclusive':'visible'}
  color={status==='Not shared'?palette.muted:palette.blue} size={20}/>;
}

// A vehicle can explain its own visibility. Invitations and relationships
// belong to Manage partners, separate from any vehicle or assignment.
export function VehicleSharingPreview({vehicle,onManage}:{vehicle:PreviewVehicle;onManage:()=>void}){
 const {t}=useLanguage();
 return <>
  {previewPartners.map((name,index)=>{
   const status=previewPartnerStatus(vehicle,index);
   return <View key={name} style={styles.partner}>
    <SharingIcon status={status}/>
    <View style={styles.identity}>
     <Text style={styles.name}>{name}</Text>
     <Text style={styles.detail}>{t(status)}</Text>
    </View>
   </View>;
  })}
  <Button message="Manage vehicle sharing" onPress={onManage}/>
 </>;
}

// Same preview grants as the vehicle sheet, grouped by partner instead.
export function PartnerSharingPreview({role,onManage}:{role:PreviewRole;onManage:()=>void}){
 const {t}=useLanguage();
 const [name,setName]=useState('');
 const partners=previewPartnerAccess(role);
 const selected=partners.find(partner=>partner.name===name);
 return <View style={styles.list} testID="transporter-partners">
  {partners.map(partner=>{
   const count=t(partner.vehicleCount===1?'{count} shared vehicle':'{count} shared vehicles',{count:partner.vehicleCount});
   return <Pressable key={partner.name} accessibilityRole="button" accessibilityLabel={[partner.name,count,t('Example profile')].join(' · ')}
    onPress={()=>setName(partner.name)} style={({pressed})=>[styles.row,pressed&&styles.pressed]}>
    <AppIcon name="network" color={palette.blue} size={20}/>
    <View style={styles.identity}>
     <Text style={styles.name}>{partner.name}</Text>
     <View style={styles.meta}><Text style={styles.detail}>{count}</Text><ExampleBadge kind="profile"/></View>
    </View>
    <AppIcon name="next" color={palette.muted} size={18}/>
   </Pressable>;
  })}
  {selected&&<TransporterPreviewSheet title={selected.name} subtitle={t('Vehicle sharing')} close={()=>setName('')}>
   {selected.vehicles.map(({vehicle,status})=><View key={vehicle.number} style={styles.partner}>
    <SharingIcon status={status}/>
    <View style={styles.identity}>
     <Text style={styles.name}>{vehicle.model} · {vehicle.number}</Text>
     <Text style={styles.detail}>{t(status)}</Text>
    </View>
   </View>)}
   <Button message="Manage vehicle sharing" onPress={()=>{setName('');onManage();}}/>
  </TransporterPreviewSheet>}
 </View>;
}

const styles=StyleSheet.create({
 list:{gap:6},
 row:{flexDirection:'row',alignItems:'center',padding:10,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
 meta:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:5},
 pressed:{backgroundColor:palette.blueSoft},
 backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(11,29,58,.12)'},
 sheet:{width:'100%',maxWidth:580,alignSelf:'center',backgroundColor:palette.surface,borderTopLeftRadius:16,borderTopRightRadius:16,overflow:'hidden',flexShrink:1},
 header:{flexDirection:'row',alignItems:'center',paddingHorizontal:6,paddingVertical:4,borderBottomWidth:1,borderColor:palette.border},
 identity:{flex:1,minWidth:0,paddingHorizontal:8,gap:2},
 title:{fontSize:17,fontWeight:'700',color:palette.ink},
 iconButton:{width:44,height:44,borderRadius:9,backgroundColor:palette.canvas,alignItems:'center',justifyContent:'center'},
 scroll:{flexGrow:0,flexShrink:1,minHeight:0},body:{gap:10,padding:12},
 partner:{flexDirection:'row',alignItems:'center',minHeight:46,paddingVertical:8,borderBottomWidth:1,borderColor:palette.borderSoft},
 name:{fontSize:15,fontWeight:'600',color:palette.ink},
 detail:{fontSize:13,color:palette.muted},
});
