import type {ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {DispatchAssignmentPreview} from './dispatch-assignment-preview';
import {vehicleAuthorityUnverified} from '../../../../src/lib/public-truck-authority.js';
import {ExampleBadge} from './example-badge';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {useState,type ReactNode} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {Link} from 'expo-router';
import * as Linking from 'expo-linking';
import type {CapacitySignal} from '../api/public-capacity';
import {externalDestination,type PublicBadge} from '../api/public-content';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {availableSpacePercent,emptyShipmentPreferenceLabel} from '../../../../src/lib/capacity-space-estimate.js';
import {vehicleConfigurationImage} from '../../../../src/lib/vehicle-configurations';
import {AppIcon} from './app-icon';
import {PublicCardImage} from './public-card';
import {ErrorText,palette} from './ui';
import {localizedUpdateLabel} from '../../../../src/lib/i18n/update-label.js';

const documentLabels:Record<string,string>={IDENTITY:'National ID',BUSINESS_LICENSE:'Business licence',BUSINESS_ADDRESS:'Business address',DRIVER_IDENTITY:'Driving licence',VEHICLE_OWNERSHIP:'Vehicle ownership',VEHICLE_OPERATING_LICENSE:'Vehicle operating licence',VEHICLE_AUTHORIZATION:'Permission to use vehicle',VEHICLE_AUTHORITY:'Vehicle document',TRUCK_AUTHORIZATION:'Permission to use vehicle'};
export function CapacityDocumentGroups({truck}:{truck:CapacitySignal}){
 const {t,locale}=useLanguage(),[expanded,setExpanded]=useState<string|null>(null);
 const groups=[{key:'driver',label:'Driver documents',badges:truck.driverBadges},{key:'vehicle',label:'Vehicle documents',badges:truck.truckBadges}];
 const active=groups.find(group=>group.key===expanded);
 return <View style={styles.documents}>
  <View style={styles.documentSummaries}>{groups.map(group=>{
   const reviewed=group.badges.filter(badge=>badge.reviewed&&!badge.expired).length;
   return <Pressable key={group.key} accessibilityRole="button" accessibilityLabel={t(group.label)} aria-expanded={expanded===group.key} onPress={()=>setExpanded(expanded===group.key?null:group.key)} style={styles.documentSummary}>
    <AppIcon name={reviewed?'shield':'documents'} size={16} color={reviewed?palette.blue:palette.muted}/>
    <View style={styles.documentCopy}><Text style={styles.documentHeading}>{t(group.label)}</Text>
     <Text style={styles.documentState}>{group.badges.length?t('{reviewed} of {total} reviewed',{reviewed,total:group.badges.length}):t('Not verified')}</Text></View>
    <AppIcon name={expanded===group.key?'chevronUp':'chevronDown'} size={14}/>
   </Pressable>;
  })}</View>
  {active&&<View accessibilityLabel={t(active.label)} style={styles.documentEvidence}>
   {active.badges.length?active.badges.map((badge:PublicBadge,index)=><View key={`${badge.type}:${index}`} style={styles.documentBadge}>
    <Text style={styles.personName}>{t(documentLabels[badge.type])}</Text>
    <Text style={styles.meta}>{t(badge.reviewed&&!badge.expired?'Loadgistic reviewed':badge.expired?'Expired':'Not verified')}</Text>
    {!!badge.reviewedAt&&<Text style={styles.meta}>{t('Reviewed {date}.',{date:formatWeekdayDate(badge.reviewedAt,locale,{timeZone:'UTC'})})}</Text>}
    {!!badge.expiresOn&&<Text style={styles.meta}>{t('Expires {date}.',{date:formatWeekdayDate(badge.expiresOn,locale)})}</Text>}
   </View>):<Text style={styles.meta}>{t('No current reviewed evidence.')}</Text>}
   <Text style={styles.meta}>{t('Confirm current originals and operating authority directly.')}</Text>
  </View>}
 </View>;
}

type ContactProps={
 truck:CapacitySignal;
 profile?:boolean;
 hideProfile?:boolean;
 inline?:boolean;
 trackingHref?:string;
 previewDispatch?:boolean;
 exampleGroup?:ExampleDispatchGroup;
 compact?:boolean;
 additionalActions?:ReactNode;
 onOpenProfile:()=>void;
};

export function CapacityTruckProfile({truck,profile,onOpenProfile,inline}:ContactProps){
 const {t}=useLanguage();
 if(!truck.handle)return null;
 return <Link href={{pathname:'/transporter',params:{handle:truck.handle,origin:'capacity',...(profile?{...(truck.platformNumber?{vehicle:truck.platformNumber}:{truck:truck.id})}:{})}}} asChild>
  <Pressable accessibilityRole="link" onPress={onOpenProfile} style={StyleSheet.flatten([styles.profile,inline&&styles.inlineProfile])}><Text style={styles.actionText}>{t(profile?'Vehicle capacity profile':'Transporter profile')}</Text><AppIcon name="external" size={16} color={palette.blue}/></Pressable>
 </Link>;
}

export function CapacityTruckContact({truck,profile=false,hideProfile=false,inline=false,trackingHref,previewDispatch=false,exampleGroup='',compact=false,additionalActions,onOpenProfile}:ContactProps){
 const {t}=useLanguage(),[error,setError]=useState('');
 const [draft,setDraft]=useState(false);
 const preview=previewDispatch&&truck.accountIsDemo===true;
 const driver=truck.accountIsDemo?null:externalDestination(`tel:${truck.driverPhone}`);
 const destination=driver||(truck.accountIsDemo?null:externalDestination(`tel:${truck.providerPhone}`));
 const callLabel=t(driver||(preview&&truck.driver)?'Call driver':'Call transporter');
 const showProfile=!hideProfile&&Boolean(truck.handle);
 const track=preview||trackingHref;
 const assignStyle=StyleSheet.flatten([styles.call,inline&&!compact&&styles.inlineCall]);
 const assignLabel=<>{!compact&&<AppIcon name="tracking" size={18} color={palette.surface}/>}<Text style={styles.callText}>{t('Assign shipment')}</Text></>;
 if(!track&&!destination&&!showProfile&&!additionalActions)return null;
 const callStyle=StyleSheet.flatten([track||compact?styles.profile:styles.call,inline&&!compact&&styles.inlineCall,compact&&styles.compactCall]);
 const callContent=<>
  <AppIcon name="call" size={18} color={track||compact?palette.blue:palette.surface}/>
  {!compact&&<Text style={track?styles.actionText:styles.callText}>{callLabel}</Text>}
 </>;
 const call=preview?<Link href="/account?from=capacity" asChild>
  <Pressable accessibilityRole="link" accessibilityLabel={callLabel} onPress={onOpenProfile} style={callStyle}>{callContent}</Pressable>
 </Link>:destination?<Pressable accessibilityRole="button" accessibilityLabel={callLabel} onPress={()=>{setError('');void Linking.openURL(destination).catch(()=>setError('This phone could not open that contact. Please try another contact method.'));}} style={callStyle}>
  {callContent}
 </Pressable>:track?<Pressable disabled accessibilityRole="button" accessibilityState={{disabled:true}} accessibilityLabel={callLabel} accessibilityHint={t('Phone not published')} style={[callStyle,{opacity:.55}]}>
  {callContent}
 </Pressable>:null;
 return <View style={[!inline&&styles.contact,!!track&&styles.trackingContact]}>
  {(!!track||compact)&&<View style={styles.dispatchActions}>
   {call}
   {preview?<Pressable accessibilityRole="button" style={assignStyle} onPress={()=>setDraft(true)}>{assignLabel}</Pressable>:
    !!trackingHref&&<Link href={trackingHref} asChild><Pressable accessibilityRole="link" onPress={onOpenProfile} style={assignStyle}>{assignLabel}</Pressable></Link>}
   {compact&&additionalActions}
  </View>}
  {!compact&&Boolean(showProfile||additionalActions||(!track&&destination))&&<View style={[styles.contactRow,inline&&styles.inlineActions]}>
   {!track&&call}
   {showProfile&&<CapacityTruckProfile truck={truck} profile={profile} onOpenProfile={onOpenProfile} inline={inline}/>}
   {additionalActions}
  </View>}
  {preview&&draft&&<DispatchAssignmentPreview key={truck.id+exampleGroup} truck={truck} group={exampleGroup} close={()=>setDraft(false)}/>}
  <ErrorText message={error?t(error):''}/>
 </View>;
}

export function CapacityTruckDetails({truck,showAvailability=false,compact=false,connected=false}:{truck:CapacitySignal;showAvailability?:boolean;compact?:boolean;connected?:boolean}){
 const {t}=useLanguage();
 const percent=availableSpacePercent(truck.status,truck.availablePercent,truck.availablePercentReportedAt);
 const load=emptyShipmentPreferenceLabel(percent,truck.acceptedLoads);
 const vehicleFacts=[truck.platformNumber,t(truck.configuration)].filter(Boolean).join(' · ');
 const provider=truck.handle?'@'+truck.handle:truck.provider!==truck.driver?truck.provider:'';
 const people=[truck.driver,provider].filter(Boolean).join(' · ');
 const unverified=vehicleAuthorityUnverified(truck.authority);
 const badges=<>{unverified&&<Text style={styles.unverified}>{t('Unverified vehicle')}</Text>}{connected&&<Text style={styles.connected}>{t('Connected')}</Text>}{truck.accountIsDemo&&<ExampleBadge kind="vehicle"/>}</>;
 if(compact)return <View style={styles.identity}>
  <View style={styles.compactTitle}><Text numberOfLines={1} style={[styles.name,{flexShrink:1}]}>{truck.truck}</Text></View>
  <Text numberOfLines={1} style={styles.meta}>{[truck.platformNumber,truck.driver,truck.provider!==truck.driver?truck.provider:''].filter(Boolean).join(' · ')}</Text>
  {(unverified||connected||truck.accountIsDemo)&&<View style={styles.compactTitle}>{badges}</View>}
 </View>;
 return <View style={styles.vehicleFacts}>
  <View style={styles.hero}>
   <View style={styles.illustration}><Image source={{uri:apiOrigin+vehicleConfigurationImage(truck.configuration)}} resizeMode="contain" style={{width:'100%',height:35}}/></View>
   <View style={styles.identity}>
    <Text accessibilityRole="header" style={styles.name}>{truck.truck}</Text>
    <Text style={styles.meta}>{vehicleFacts}</Text>
    {!!people&&<View style={styles.people}>{!!truck.portrait&&!!truck.driver&&<PublicCardImage path={truck.portrait} label={truck.driver} portrait compact identity="person"/>}<Text style={[styles.meta,styles.identity]}>{people}</Text></View>}
    {(unverified||connected||truck.accountIsDemo)&&<View style={styles.compactTitle}>{badges}</View>}
   </View>
  </View>
  {showAvailability&&truck.currentVisible&&<View style={styles.availability}>
   <Text style={styles.personName}>{percent===null?t('Available space not reported'):t('Available space: {percent}%',{percent})}</Text>
   {load?<Text style={styles.meta}>{t(load)}</Text>:null}
   <Text style={styles.meta}>{localizedUpdateLabel(truck.capacityAge,t)}</Text>
   {truck.capacityConfirmationNeeded&&<Text style={styles.meta}>{t('Confirm availability directly.')}</Text>}
  </View>}
 </View>;
}

const styles=StyleSheet.create({
 unverified:{fontSize:12,lineHeight:16,fontWeight:'600',color:palette.muted},
 connected:{fontWeight:'700',fontSize:12,lineHeight:16,color:palette.bluePressed},
 compactTitle:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:4},
 compactCall:{flex:0,width:44},
 vehicleFacts:{gap:5},
 hero:{flexDirection:'row',alignItems:'center',gap:9},
 illustration:{width:52,height:42,borderRadius:8,borderWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.canvas,justifyContent:'center'},
 name:{fontSize:16,lineHeight:21,fontWeight:'800',color:palette.ink},
 people:{flexDirection:'row',alignItems:'center',gap:6},
 identity:{flex:1,minWidth:0,gap:1},
 personName:{fontSize:14,lineHeight:18,fontWeight:'600',color:palette.ink},
 meta:{fontSize:12,lineHeight:16,color:palette.muted},
 availability:{flexDirection:'row',flexWrap:'wrap',alignItems:'baseline',columnGap:8,rowGap:2},
 documents:{gap:6},
 documentSummaries:{flexDirection:'row',gap:6},
 documentSummary:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',minHeight:46,borderWidth:1,borderColor:palette.border,borderRadius:8,padding:6,gap:4,backgroundColor:palette.blueSoft},
 documentCopy:{flex:1,minWidth:0,gap:1},
 documentHeading:{fontSize:12,lineHeight:15,fontWeight:'700',color:palette.ink},
 documentState:{fontSize:11,lineHeight:15,color:palette.muted},
 documentEvidence:{padding:10,gap:10,borderWidth:1,borderColor:palette.borderSoft,borderRadius:8},
 documentBadge:{gap:3},
 contact:{paddingHorizontal:12,paddingVertical:6,borderTopWidth:1,borderColor:palette.borderSoft,backgroundColor:'#fff'},
 contactRow:{flexDirection:'row',gap:8},
 trackingContact:{gap:6},
 dispatchActions:{flexDirection:'row',gap:6},
 inlineActions:{flexWrap:'wrap',gap:5},
 inlineProfile:{minWidth:142,paddingHorizontal:8},
 inlineCall:{minWidth:92,paddingHorizontal:8},
 profile:{flex:1,minHeight:44,minWidth:44,borderWidth:1,borderColor:palette.border,borderRadius:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,padding:6},
 actionText:{color:palette.blue,fontSize:13,lineHeight:18,fontWeight:'700',flexShrink:1,textAlign:'center'},
 call:{flex:1,minHeight:44,minWidth:44,padding:6,borderRadius:8,backgroundColor:palette.blue,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
 callText:{fontSize:13,lineHeight:18,fontWeight:'700',color:'#fff',flexShrink:1,textAlign:'center'},
});
