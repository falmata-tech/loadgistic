import {WorkspaceRecovery} from '../components/workspace-recovery';
import {useCallback,useMemo,useRef,useState} from 'react';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {previewCoverage,previewRole,previewReservedPercent,previewSchedule,previewSpaceStatus,transporterPreviewRoles,transporterPreviewVehicles,type PreviewVehicle} from '../../../../src/lib/transporter-preview';
import {logisticsDirectoryFilters} from '../../../../src/lib/logistics-directory-links';
import type {FleetMapItem,FleetMapRoute} from '../api/fleet-map';
import {AppIcon} from '../components/app-icon';
import {Choices} from '../components/choices';
import {ExampleBadge} from '../components/example-badge';
import {CapacityDraft,DriverHomePreview} from '../components/driver-home-preview';
import {FleetDispatchMap} from '../components/fleet-dispatch-map';
import {LogisticsDirectory} from '../components/logistics-directory';
import {PublicWorkspaceHeader,WorkspaceModeTabs,workspaceHeaderStyles} from '../components/public-workspace-header';
import {PartnerSharingPreview,TransporterPreviewSheet,VehicleSharingPreview} from '../components/transporter-preview-sheet';
import {Button,LoadingSkeleton,Page,Title,palette} from '../components/ui';
import {WorkspaceAction,WorkspaceFact,WorkspaceTaskPane} from '../components/workspace-task';
import {useLanguage} from '../localization/provider';
import {hasProviderHome,workspaceHome} from '../navigation/destinations';
import {useAccount} from '../session/provider';

const tabs=[['workspace','Manage Fleet','Fleet'],['partners','Manage partners','Partners'],['directory','Discover logistics providers','Discover']] as const;
const wideTabs=tabs.map(([key,label])=>[key,label] as const);

export default function ForTransporters(){
 const {view,role:roleParam,...params}=useLocalSearchParams<{view?:string;role?:string;q?:string;after?:string;examples?:string}>();
 const {t}=useLanguage();
 const {width}=useWindowDimensions();
 const filters=logisticsDirectoryFilters(params);
 // Older directory links used view=partners plus the search filters.
 const directory=view==='directory'||(view==='partners'&&!roleParam&&Object.keys(params).length>0);
 const selected=directory?'directory':view==='partners'?'partners':'workspace';
 const {session,busy,restoreRetryable,cleanupRequired,error,reload}=useAccount();
 const viewport=useRef<ScrollView>(null);
 const [inspecting,setInspecting]=useState(false);
 const role=previewRole(roleParam);
 const [choosingRole,setChoosingRole]=useState(false);
 const isFleet=role==='fleet';
 const roleName=transporterPreviewRoles.find(item=>item.id===role)!.label;
 const focusVehicle=useCallback((open:boolean)=>{
  setInspecting(open);
  viewport.current?.scrollTo({y:0,animated:false});
 },[]);
 if(busy&&!session)return <Page><LoadingSkeleton layout="list"/></Page>;
 if(!session&&(restoreRetryable||cleanupRequired||error)){
  return restoreRetryable&&!cleanupRequired?<WorkspaceRecovery retry={reload}/>:<Redirect href="/account"/>;
 }
 if(session){
  if(selected==='partners'&&hasProviderHome(session))return <Redirect href="/network"/>;
  if(!directory||!hasProviderHome(session))return <Redirect href={workspaceHome(session)}/>;
  return <Page>
   <Title message="Discover logistics providers"/>
   <LogisticsDirectory key={JSON.stringify([session.user.id,filters])} partner initialSelection={filters.selection} invalid={filters.invalid} initialQuery={filters.query} initialAfter={filters.after} initiallyHideExamples={filters.examples==='0'}/>
  </Page>;
 }
 function gate(){
  router.push('/account');
 }
 const floatingRole=selected==='workspace'&&!isFleet;
 const rolePicker=<Pressable accessibilityRole="button" accessibilityLabel={t(roleName)} onPress={()=>setChoosingRole(true)} style={[styles.role,floatingRole?styles.mapRole:styles.flexRole]}>
  <AppIcon name={isFleet?'truck':'user'} color={palette.blue} size={18}/>
  {floatingRole?<View style={styles.roleBody}>
   <Text style={styles.roleLabel}>{t(roleName)}</Text><ExampleBadge kind="vehicle"/>
  </View>:<Text style={styles.roleName}>{t(roleName)}</Text>}
  <AppIcon name="chevronDown" size={16}/>
 </Pressable>;
 return <ScrollView ref={viewport} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page,width<690&&styles.compactPage]}>
  <View style={width>=690?workspaceHeaderStyles.frame:styles.compactHeader}>
   {(!inspecting||selected!=='workspace'||!isFleet)&&<PublicWorkspaceHeader compact={width<690}/>}
   <WorkspaceModeTabs value={selected} items={width<690?tabs:wideTabs} onChange={next=>{if(next!==selected){focusVehicle(false);router.setParams({view:next,role});}}}/>
  </View>
  {selected==='partners'&&<>
   <View style={styles.roleRow}>{rolePicker}</View>
   <PartnerSharingPreview key={role} role={role} onManage={gate}/>
  </>}
  {selected==='workspace'&&(isFleet?<FleetPreview tools={rolePicker} inspecting={inspecting} onInspection={focusVehicle} onSignIn={gate}/>:
   <DriverHomePreview key={role} role={role} rolePicker={rolePicker} onSignIn={gate}/>)}
  <WorkspaceTaskPane active={directory}>
   <LogisticsDirectory role={role} key={JSON.stringify(filters)} initialSelection={filters.selection} invalid={filters.invalid} initialQuery={filters.query} initialAfter={filters.after} initiallyHideExamples={filters.examples==='0'} active={directory}/>
  </WorkspaceTaskPane>
  {choosingRole&&<TransporterPreviewSheet title={t('Account type')} close={()=>setChoosingRole(false)}>
   <Choices value={role} options={transporterPreviewRoles.map(item=>({id:item.id,label:t(item.label)}))} onChange={value=>{
    const next=transporterPreviewRoles.find(item=>item.id===value);
    if(next){router.setParams({role:next.id});setChoosingRole(false);focusVehicle(false);}
   }}/>
  </TransporterPreviewSheet>}
 </ScrollView>;
}

const fleet=transporterPreviewVehicles.fleet;
function previewFleet():FleetMapItem[]{
 const now=Date.now();
 return fleet.map((vehicle,index)=>{
  const coverage=previewCoverage('fleet',index),place=coverage.location;
  const {starts,ends,plannedStarts,plannedEnds,updated}=previewSchedule(now,index);
  const stops=(points:typeof coverage.route):FleetMapRoute['stops']=>points.map(point=>({coordinate:[point.lng,point.lat],label:point.label}));
  return {
   id:vehicle.number,title:vehicle.model,number:vehicle.number,configuration:vehicle.configuration,
   driver:vehicle.driver,driverId:'',phone:'',canStartTracking:false,
   status:previewSpaceStatus(vehicle.space),availablePercent:vehicle.space,availablePercentReportedAt:updated,
   location:{coordinate:[place.lng,place.lat],area:place.label,radiusKm:coverage.radius,updatedAt:updated,source:vehicle.source},
   routes:[
    {kind:'current',geometry:'ROUTE',stops:stops(coverage.route),starts,ends},
    {kind:'planned',geometry:'ROUTE',stops:stops(coverage.planned),starts:plannedStarts,ends:plannedEnds,reserved:previewReservedPercent},
    {kind:'preferred',geometry:'ROUTE',stops:stops(coverage.preferred)},
   ],
  };
 });
}

type FleetProps={tools:React.ReactNode;inspecting:boolean;onInspection:(open:boolean)=>void;onSignIn:(destination:string)=>void};

function FleetPreview({tools,inspecting,onInspection,onSignIn}:FleetProps){
 const vehicles=useMemo(()=>previewFleet(),[]);
 return <FleetDispatchMap onCompactInspection={onInspection} vehicles={vehicles} onAddVehicle={()=>onSignIn('/account?tab=vehicles')}
  tools={!inspecting&&tools} previewActions={(item,signal,signalChoices)=>
   <FleetPreviewActions key={item.id} vehicle={fleet.find(record=>record.number===item.id)!} signal={signal} signalChoices={signalChoices} onSignIn={onSignIn}/>
  }/>;
}

type ActionProps={
 vehicle:PreviewVehicle;
 signal:'location'|FleetMapRoute['kind']|undefined;
 signalChoices:React.ReactNode;
 onSignIn:FleetProps['onSignIn'];
};

function FleetPreviewActions({vehicle,signal,signalChoices,onSignIn}:ActionProps){
 const {t}=useLanguage();
 const [editing,setEditing]=useState(false);
 const [panel,setPanel]=useState<'details'|'driver'|'capacity'|'sharing'|null>(null);
 function gate(destination='/account?tab=vehicles'){
  setEditing(false);setPanel(null);
  onSignIn(destination);
 }
 // A map tap returns directly to the card. A choice made in the capacity
 // sheet restores that sheet on Back, scoped to this selected vehicle.
 if(editing)return <TransporterPreviewSheet title={t('Edit current capacity')} subtitle={vehicle.model+' · '+vehicle.number} editing
    back={()=>setEditing(false)} close={()=>{setEditing(false);setPanel(null);}}>
   <CapacityDraft space={vehicle.space} publish={()=>gate()}/>
  </TransporterPreviewSheet>;
 if(signal)return <View style={styles.action}><Button compact message={
  signal==='location'?'Manage location':signal==='planned'?'Edit planned route':signal==='preferred'?'Edit preferred coverage':'Manage vehicle capacity'
 } onPress={()=>signal==='current'?setEditing(true):gate()}/></View>;
 return <>
  <View style={styles.action}><Button compact secondary message="Manage vehicle" onPress={()=>setPanel('details')}/></View>
  <View style={styles.action}><Button compact message="Capacity signals" onPress={()=>setPanel('capacity')}/></View>
  {panel&&<TransporterPreviewSheet
   title={panel==='driver'?vehicle.driver:panel==='capacity'?t('Capacity signals'):panel==='sharing'?t('Vehicle sharing'):vehicle.model}
   subtitle={panel==='details'?vehicle.number+' · '+t(vehicle.configuration):vehicle.model+' · '+vehicle.number}
   close={()=>setPanel(null)}
   back={panel==='sharing'?()=>setPanel('capacity'):panel==='driver'?()=>setPanel('details'):undefined}>
   {panel==='details'&&<>
    <WorkspaceAction icon="user" label={vehicle.driver} detail={t('Assigned driver')} onPress={()=>setPanel('driver')}/>
    <WorkspaceAction icon={vehicle.source==='GPS'?'gps':'phone'}
     label={vehicle.source==='GPS'?vehicle.gpsLabel||t('GPS device'):t('Driver’s phone')}
     detail={t(vehicle.source==='GPS'?'Manage GPS device':'Edit location source')} onPress={()=>gate()}/>
    <WorkspaceFact message="Vehicle authority" value={t('Verified ownership')}/>
    <Button secondary message="Documents" onPress={()=>gate()}/>
    <Button message="Edit vehicle" onPress={()=>gate()}/>
   </>}
   {panel==='capacity'&&<>
    <WorkspaceFact message="Current capacity" value={t('Available space: {percent}%',{percent:vehicle.space})}/>
    <WorkspaceFact message="Capacity updates" value={t(vehicle.driverReports?'Driver can update':'Fleet manages updates')}/>
    {signalChoices}
    <Button secondary message="Vehicle sharing" onPress={()=>setPanel('sharing')}/>
    <Button message="Manage vehicle capacity" onPress={()=>setEditing(true)}/>
   </>}
   {panel==='driver'&&<>
    <WorkspaceFact message="Update current capacity" value={t(vehicle.driverReports?'Allowed':'Not allowed')}/>
    <WorkspaceFact message="Update tracking" value={t('Allowed')}/>
    <Button message="Edit assignment and access" onPress={()=>gate()}/>
   </>}
   {panel==='sharing'&&<VehicleSharingPreview vehicle={vehicle} onManage={()=>gate('/network?view=vehicles')}/>}
  </TransporterPreviewSheet>}
 </>;
}

const styles=StyleSheet.create({
 compactPage:{paddingVertical:4,gap:4},
 page:{flexGrow:1,gap:6,padding:6,backgroundColor:palette.canvas},
 compactHeader:{gap:4},
 flexRole:{flex:1},
 role:{minWidth:145,maxWidth:365,minHeight:44,paddingVertical:6,paddingHorizontal:8,flexDirection:'row',alignItems:'center',gap:6,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface},
 mapRole:{minWidth:0,maxWidth:280,paddingVertical:5},
 roleBody:{flexShrink:1,gap:2},
 roleLabel:{fontSize:12,lineHeight:16,fontWeight:'700',color:palette.ink},
 roleName:{flex:1,fontSize:13,fontWeight:'700',color:palette.ink},
 roleRow:{flexDirection:'row',alignItems:'center'},
 action:{flex:1,minWidth:112},
});
