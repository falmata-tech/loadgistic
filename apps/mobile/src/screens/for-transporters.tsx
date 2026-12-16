import {useState} from 'react';
import {router,useLocalSearchParams} from 'expo-router';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {previewCoverage,previewPartners,transporterPreviewRoles,transporterPreviewVehicles,type PreviewRole} from '../../../../src/lib/transporter-preview';
import {logisticsDirectoryFilters} from '../../../../src/lib/logistics-directory-links';
import {Choices} from '../components/choices';
import {LogisticsDirectory} from '../components/logistics-directory';
import {Button,Card,Copy,Page,palette,Title} from '../components/ui';
import {WorkspaceAction,WorkspaceFact,WorkspaceTabs,WorkspaceTaskPane} from '../components/workspace-task';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';

const tabs=[{id:'workspace',message:'Transporter workspace'},{id:'partners',message:'Find logistics providers'}];
const signals=[{id:'current',message:'Current route'},{id:'planned',message:'Planned route'},{id:'coverage',message:'Preferred coverage'},{id:'location',message:'Current location'}];

export default function ForTransporters(){
 const {view,...params}=useLocalSearchParams<{view?:string;q?:string;after?:string;examples?:string}>();
 const filters=logisticsDirectoryFilters(params);
 const selected=view==='partners'?'partners':'workspace';
 return <Page>
  <Title message="For Transporters"/>
  <WorkspaceTabs balanced compact value={selected} items={tabs} onChange={next=>router.setParams({view:next})}/>
  <WorkspaceTaskPane active={selected==='workspace'}><WorkspacePreview/></WorkspaceTaskPane>
  <WorkspaceTaskPane active={selected==='partners'}>
   <LogisticsDirectory key={JSON.stringify(filters)} initialQuery={filters.query} initialAfter={filters.after} initiallyHideExamples={filters.examples==='0'} active={selected==='partners'}/>
  </WorkspaceTaskPane>
 </Page>;
}

function WorkspacePreview(){
 const account=useAccount();
 const {t}=useLanguage();
 const [role,setRole]=useState<PreviewRole>('fleet');
 const [chooseRole,setChooseRole]=useState(false);
 const [view,setView]=useState('vehicles');
 const [vehicleIndex,selectVehicle]=useState(0);
 const [vehicleOpen,setVehicleOpen]=useState(false);
 const [signal,setSignal]=useState('current');
 const [partners,setPartners]=useState('sharing');
 const vehicles=transporterPreviewVehicles[role];
 const vehicle=vehicles[vehicleIndex];
 const data=previewCoverage(role,vehicleIndex);
 const fleet=role==='fleet';
 const roleName=transporterPreviewRoles.find(item=>item.id===role)!.label;
 const shareCount=vehicle.sharing==='multiple'?2:vehicle.sharing==='exclusive'?1:0;
 const gate=(signedInRoute:string)=>router.push(account.session?signedInRoute:'/account');
 const location=t(vehicle.source==='GPS'?'GPS device':'Driver’s phone');
 const currentView=[{id:'vehicles',message:fleet?'Manage vehicles':'Your vehicle'},{id:'capacity',message:fleet?'Vehicle capacity':'My capacity'},{id:'partners',message:'Manage partners'}];
 const places=(points:{label:string}[])=>points.map(point=>point.label).join(' → ');
 function changeRole(id:string){
  const next=transporterPreviewRoles.find(item=>item.id===id);
  if(!next)return;
  setRole(next.id);setChooseRole(false);selectVehicle(0);setVehicleOpen(false);setSignal('current');setPartners('sharing');setView(next.id==='fleet'?'vehicles':'capacity');
 }
 return <>
  <Text style={styles.preview}>{t('Example workspace · Sign in to make changes')}</Text>
  <WorkspaceAction message={roleName} detail={t('Account type')} icon={fleet?'truck':'user'} onPress={()=>setChooseRole(current=>!current)}/>
  {chooseRole&&<Choices value={role} options={transporterPreviewRoles.map(item=>({id:item.id,label:t(item.label)}))} onChange={changeRole} compact/>}
  <WorkspaceTabs balanced compact value={view} items={currentView} onChange={next=>{setView(next);if(next==='vehicles')setVehicleOpen(false);}}/>
  {view==='vehicles'&&(fleet&&!vehicleOpen?<>
   {vehicles.map((item,index)=><WorkspaceAction key={item.number} label={item.model} detail={`${item.number} · ${item.driver}`} icon="truck" onPress={()=>{selectVehicle(index);setVehicleOpen(true);}}/>)}
   <Button secondary message="Add vehicle" onPress={()=>gate('/account?tab=vehicles')}/>
  </>:<Card>
   {fleet&&<Button secondary compact message="Back to vehicles" onPress={()=>setVehicleOpen(false)}/>}
   <Title>{vehicle.model}</Title><Copy>{vehicle.number} · {t(vehicle.configuration)}</Copy>
   <WorkspaceFact message="Assigned driver" value={vehicle.driver}/>
   <WorkspaceFact message="Location source" value={location}/>
   {fleet&&<WorkspaceFact message="Capacity updates" value={t(vehicle.driverReports?'Driver can update':'Fleet manages updates')}/>}
   <Button secondary message="View capacity" onPress={()=>setView('capacity')}/>
   <Button message="Edit vehicle" onPress={()=>gate('/account?tab=vehicles')}/>
  </Card>)}
  {view==='capacity'&&<Card>
   <Title>{vehicle.model}</Title><Copy>{vehicle.number} · {vehicle.driver}</Copy>
   <View accessibilityRole="tablist" style={styles.signals}>{signals.map(option=>{
    const selected=signal===option.id;
    return <Pressable key={option.id} accessibilityRole="tab" accessibilityLabel={t(option.message)} accessibilityState={{selected}} aria-selected={selected} onPress={()=>setSignal(option.id)} style={[styles.signal,selected&&styles.selectedSignal]}>
     <Text style={[styles.signalLabel,selected&&styles.selectedSignalLabel]}>{t(option.message)}</Text>
    </Pressable>;
   })}</View>
   {signal==='current'&&<WorkspaceFact message="Current route" value={`${t('{space}% space available',{space:vehicle.space})}\n${places(data.route)}`}/>}
   {signal==='planned'&&<WorkspaceFact message="Planned route" value={`${t('Tomorrow at 8:30 AM')}\n${places(data.planned)}`}/>}
   {signal==='coverage'&&<WorkspaceFact message={role==='driver'?'Preferred area':'Preferred route'} value={role==='driver'?data.preferred.map(point=>point.label).join(' · '):places(data.preferred)}/>}
   {signal==='location'&&<WorkspaceFact message="Current location" value={`${location}\n${t('Within {distance} km of {place}',{distance:data.radius,place:data.location.label})}`}/>}
   <Button message={signal==='location'?'Manage location':signal==='planned'?'Edit planned route':signal==='coverage'?'Edit preferred coverage':fleet?'Manage vehicle capacity':'Publish capacity'} onPress={()=>gate(fleet?'/account?tab=vehicles':'/account')}/>
  </Card>}
  {view==='partners'&&<Card>
   <WorkspaceTabs balanced compact value={partners} items={[{id:'sharing',message:'Vehicle sharing'},{id:'connections',message:'Connections'}]} onChange={setPartners}/>
   {partners==='sharing'&&<><Title>{vehicle.model}</Title><Copy>{vehicle.number} · {t('Who can see this vehicle')}</Copy></>}
   {previewPartners.map((name,index)=><View key={name} style={styles.partner}>
    <Text style={styles.partnerName}>{name}</Text>
    <Text style={styles.partnerStatus}>{t(partners==='connections'?'Connected':index>=shareCount?'Not shared':vehicle.sharing==='exclusive'?'Exclusive share':'Can see capacity')}</Text>
   </View>)}
   <Button message={partners==='sharing'?'Manage vehicle sharing':'Invite a logistics provider'} onPress={()=>gate('/network')}/>
  </Card>}
  {!account.session&&<Button secondary message="Create a transporter account" onPress={()=>router.push('/signup?setup=provider')}/>}
 </>;
}

const styles=StyleSheet.create({
 preview:{fontSize:13,lineHeight:18,color:palette.muted,fontWeight:'600'},
 signals:{flexDirection:'row',flexWrap:'wrap',gap:6},
 signal:{flexBasis:'46%',flexGrow:1,minHeight:44,padding:7,justifyContent:'center',borderRadius:8,borderColor:palette.border,borderWidth:1},
 selectedSignal:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
 signalLabel:{fontSize:13,lineHeight:17,fontWeight:'600',textAlign:'center',color:palette.ink},
 selectedSignalLabel:{color:palette.blue},
 partner:{minHeight:46,paddingVertical:8,borderBottomWidth:1,borderBottomColor:palette.borderSoft,justifyContent:'center',gap:2},
 partnerName:{fontSize:15,fontWeight:'700',color:palette.ink},partnerStatus:{fontSize:13,color:palette.muted},
});
