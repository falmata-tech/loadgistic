import {PracticeEntry} from '../components/practice-entry';
import {fleetRosterFilters,fleetVehicleMatches} from '../../../../src/lib/fleet-roster.js';
import type {FleetMapVehicle} from '../../../../src/lib/fleet-map.js';
import {fleetMapItem} from '../api/fleet-map';
import {useLanguage} from '../localization/provider';
import {WorkspaceTabs,WorkspaceTaskHeader,WorkspaceFact,WorkspaceTaskPane} from '../components/workspace-task';
import {workspaceCapabilities} from '../navigation/destinations';
import {customerFleetSelection,customerLinkUuid} from '../navigation/customer-app-link';
import {fleetDriverEditorKey} from '../navigation/current-driving-pair';
import {TruckAuthorityBadges,TruckPublicationControl} from '../components/truck-authority';
import CapacityManagement from '../screens/manage-capacity';
import Documents from '../screens/documents';
import { TruckControls, VehicleLifecycle, DriverContact, TrailerSetup, FleetInvitation, type ManagedTruck } from '../components/fleet-management';
import { useMemo,useRef,useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {Switch} from '../components/branded-switch';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect,router,useLocalSearchParams } from 'expo-router';
import { apiOrigin } from '../api/http';
import {ApiError} from '../api/response';
import { useAccountQuery } from '../hooks/account-query';
import { useAccount } from '../session/provider';
import { Page, Card, Title, Copy, Field, Button, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import {AppIcon} from '../components/app-icon';
import {FleetDevices,TruckLocationSource} from '../components/fleet-devices';
import {FleetDispatchMap,type FleetMapCamera} from '../components/fleet-dispatch-map';
type Truck = ManagedTruck&{capacityStatus?:string|null;sharingMode?:string|null;externallyShareable?:boolean};
type Driver = { isOwner:boolean; id: string; name: string; email: string; phone: string; vehicleId: string; canManageCapacity: boolean; canManageTracking: boolean };
type Fleet = {currentDriverId:string|null;currentDrivenVehicleId:string|null;canAddTruck:boolean;singleTruck?:boolean;retired: { id: string; label: string }[]; retiredPage: number; retiredPageCount: number; invitations: { id: string; name: string; email: string; expiresAt: string; sentAt: string | null }[]; canManage: boolean; canManageDrivers: boolean; vehicles: Truck[]; dispatch?:FleetMapVehicle[]; drivers: Driver[]; configurations: { name: string; image: string }[]; driverPage: number; driverPageCount: number };
export default function FleetScreen({embeddedHome=false,active=true}:{embeddedHome?:boolean;active?:boolean}={}) {
 const account=useAccount();
 const {id,view}=useLocalSearchParams<{id?:string;view?:string}>();
 const selection=embeddedHome?null:customerFleetSelection(id,view);
 if(account.busy)return <Page><LoadingSkeleton layout="list"/></Page>;
 if(!account.session||!workspaceCapabilities(account.session).canManageFleet)return <Redirect href="/account"/>;
 if(!embeddedHome&&(id!==undefined||view!==undefined)&&!selection)return <Redirect href="/link-unavailable"/>;
 return <OwnerFleet key={`${account.session.user.id}:${selection?.id||''}:${selection?.view||''}`} embeddedHome={embeddedHome} active={active} selection={selection}/>;
}
function OwnerFleet({embeddedHome,active,selection}:{embeddedHome:boolean;active:boolean;selection:ReturnType<typeof customerFleetSelection>}){
 const {t}=useLanguage();
 const account = useAccount(), lock = useRef(false); const [retiredPage, setRetiredPage] = useState(1), [supported, setSupported] = useState<string[]>([]); const [error, setError] = useState(''), [page, setPage] = useState(1), [mode, setMode] = useState<'truck' | 'driver' | null>(null), [saving, setSaving] = useState(false);
 const [make, setMake] = useState(''), [model, setModel] = useState(''), [plate, setPlate] = useState(''), [configuration, setConfiguration] = useState('');
 const [useBasis,setUseBasis]=useState<''|'OWNED'|'FINANCED'|'PERMISSION'>('');
 const [name, setName] = useState(''), [email, setEmail] = useState(''), [phone, setPhone] = useState(''), [choosing, setChoosing] = useState(false);
 const [creationReadback,setCreationReadback]=useState<''|'SAVED'|'UNKNOWN'>(''),[creationNotice,setCreationNotice]=useState('');
 const [selected,setSelected]=useState(selection?`truck:${selection.id}`:''),[view,setView]=useState('TRUCKS'),[archive,setArchive]=useState(false);
 const [presentation,setPresentation]=useState('LIST'),[showMapFilters,setShowMapFilters]=useState(false);
 const [compactInspection,setCompactInspection]=useState(false);
 const [mapCamera,setMapCamera]=useState<FleetMapCamera|null>(null);
 const [mapSelection,setMapSelection]=useState('');
 const [openedFromLink,setOpenedFromLink]=useState(Boolean(selection));
 const [vehicleQuery,setVehicleQuery]=useState(''),[publication,setPublication]=useState(''),[reportedSpace,setReportedSpace]=useState(false);
 const { data, error: loadError, reload, reloadConfirmed, refreshing } = useAccountQuery<Fleet>(`/api/mobile/fleet?driverPage=${page}&retiredPage=${retiredPage}`);
 const singleTruckOccupied=Boolean(data?.canManage&&data.vehicles.length>0&&(data.singleTruck||account.session?.user.operatingModel==='SELF_MANAGED_DRIVER'));
 const canAddTruck=Boolean(data?.canAddTruck&&!singleTruckOccupied);
 const canSwitchArchive=Boolean(data?.canManage&&(archive||data.retired.length>0||data.retiredPage>1));
 const confirmReload=async()=>{if(!await reloadConfirmed())throw Error('Your change is saved. Refresh to load the updated details.');};
 const uncertainCreation='Could not confirm the fleet change. Check the roster before adding again.';
 const openTruckForm=()=>{if(!canAddTruck)return;setSelected('');setUseBasis('');setMake('');setModel('');setPlate('');setConfiguration('');setSupported([]);setError('');setCreationNotice('');setMode('truck');};
 function finishCreation(receipt:typeof creationReadback){
  setMode(null);setCreationReadback('');setError('');
  setCreationNotice(receipt==='UNKNOWN'?uncertainCreation:'');
  setMake('');setModel('');setPlate('');setName('');setEmail('');setPhone('');
 }
 function leaveCreation(){
  if(lock.current)return;
  finishCreation(creationReadback);
  if(creationReadback)void reload();
 }
 const validCreation=mode==='truck'?Boolean(canAddTruck&&useBasis&&make.trim()&&model.trim()&&configuration):name.trim().length>=2&&!!email.trim()&&phone.trim().length>=7;
 async function save(){
  if(!mode||lock.current||!creationReadback&&!validCreation)return;
  lock.current=true;setSaving(true);setError('');
  let receipt=creationReadback;
  try{
   if(!receipt){
    try{
     const result=await account.request('/api/mobile/fleet',mode==='truck'?{action:'ADD_TRUCK',useBasis,make,model,plate,cargoConfiguration:configuration,trailerInterchangeable:configuration.startsWith('Tractor + '),supportedTrailerConfigurations:configuration.startsWith('Tractor + ')?[...new Set([...supported,configuration])]:[]}:{action:'ADD_DRIVER',name,email,phone}) as {ok?:boolean;id?:unknown}|null;
     if(result?.ok!==true||typeof result.id!=='string'||!customerLinkUuid.test(result.id))throw Error();
     receipt='SAVED';setCreationReadback(receipt);
    }catch(problem){
     if(problem instanceof ApiError&&problem.status!==0&&problem.status!==408&&problem.status<500){
      setError(problem.message);
      if(problem.code==='SINGLE_TRUCK_LIMIT')void reload();
      return;
     }
     setCreationReadback('UNKNOWN');setError(uncertainCreation);return;
    }
   }
   if(await reloadConfirmed())finishCreation(receipt);
   else setError(receipt==='SAVED'?'Your change is saved. Refresh to load the updated details.':uncertainCreation);
  }finally{lock.current=false;setSaving(false);}
 }
 const truck=data?.vehicles.find(item=>selected===`truck:${item.id}`),driver=data?.drivers.find(item=>selected===`driver:${item.id}`);
 const roster=useMemo(()=>fleetRosterFilters({query:vehicleQuery,publication,space:reportedSpace?'REPORTED':''}),[vehicleQuery,publication,reportedSpace]);
 const filteredByRoster=Boolean(roster.query||roster.publication||roster.space);
 const listedVehicles=useMemo(()=>data?.vehicles.filter(vehicle=>fleetVehicleMatches({number:vehicle.platformNumber,plate:vehicle.plate,
  make:vehicle.make,model:vehicle.model,driver:vehicle.driver,publication:vehicle.publicationState,capacityStatus:vehicle.capacityStatus},roster)),[data?.vehicles,roster]);
 const dispatch=data?.dispatch;
 const mayShowMap=data?.canManage&&Array.isArray(dispatch);
 const mapView=Boolean(mayShowMap&&presentation==='MAP');
 const mappedVehicles=useMemo(()=>{
  if(!mapView||!dispatch)return [];
  const visibleIds=new Set(listedVehicles?.map(vehicle=>vehicle.id));
  return dispatch.filter(vehicle=>visibleIds.has(vehicle.id)).map(fleetMapItem);
 },[mapView,dispatch,listedVehicles]);
 if(truck&&data)return <Page><TruckWorkspace key={truck.id} truck={truck} data={data} reload={confirmReload} loadError={loadError} initialTab={openedFromLink?selection?.view.toUpperCase():undefined} onBack={()=>{setOpenedFromLink(false);setSelected('');}}/></Page>;
 if(openedFromLink&&data&&!truck)return <Page><Title message="This link cannot be opened"/><Button message="Back to vehicles" onPress={()=>{setOpenedFromLink(false);setSelected('');}}/></Page>;
 if(driver&&data)return <Page><DriverWorkspace key={fleetDriverEditorKey(driver)} driver={driver} trucks={data.vehicles} onSaved={confirmReload} loadError={loadError} onBack={()=>setSelected('')}/></Page>;
 return <Page>{mode?<WorkspaceTaskHeader title={t(mode==='truck'?'Add vehicle':'Add driver')} backMessage={mode==='truck'?'Back to vehicles':'Back to drivers'} hardwareBack disabled={saving} onBack={leaveCreation}/>:embeddedHome?null:<Title message="Manage vehicles"/>}<ErrorText message={error || loadError} />
  {!data&&!loadError&&<LoadingSkeleton layout="list"/>}{!mode&&!!loadError&&<Button compact secondary message="Try again" busy={refreshing} onPress={()=>void reload()}/>}
  {!!creationNotice&&!mode&&<Copy>{t(creationNotice)}</Copy>}
   {mode&&creationReadback ? <Card><Button secondary message="Refresh" busy={saving} onPress={save}/></Card>
  : mode === 'truck'&&singleTruckOccupied ? <Card><Copy message="Retire your active vehicle before adding or restoring another one."/></Card>
  : mode === 'truck' ? <Card><Copy message="New vehicles start as drafts."/><Copy message="How do you use this vehicle?"/><Button secondary={useBasis!=='OWNED'} message="I own this vehicle" busy={saving} onPress={()=>setUseBasis('OWNED')}/><Button secondary={useBasis!=='FINANCED'} message="I am buying this vehicle through financing" busy={saving} onPress={()=>setUseBasis('FINANCED')}/><Button secondary={useBasis!=='PERMISSION'} message="I rent it or have permission to use it" busy={saving} onPress={()=>setUseBasis('PERMISSION')}/><Field message="Make" value={make} onChangeText={setMake} editable={!saving}/><Field message="Model" value={model} onChangeText={setModel} editable={!saving}/><Field message="Plate number" value={plate} onChangeText={setPlate} editable={!saving}/><Button secondary label={configuration?t(configuration):t('Choose vehicle type')} busy={saving} onPress={() => setChoosing(true)} />{configuration.startsWith('Tractor + ') && <TrailerSetup configuration={configuration} configurations={data?.configurations || []} supported={supported} onChange={setSupported} disabled={saving} />}<Button message="Add vehicle" busy={saving} disabled={!validCreation} onPress={save} /><Button secondary message="Cancel" busy={saving} onPress={leaveCreation} /></Card>
  : mode === 'driver' ? <Card><Copy message="You can assign a vehicle immediately. The driver verifies their email when signing in."/><Field message="Driver name" value={name} onChangeText={setName} editable={!saving}/><Field message="Driver email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!saving}/><Field message="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!saving}/><Button message="Add driver" busy={saving} disabled={!validCreation} onPress={save} /><Button secondary message="Cancel" busy={saving} onPress={leaveCreation} /></Card>
  : <>
   <WorkspaceTabs value={view} items={[{id:'TRUCKS',message:'Vehicles',count:data?.vehicles.length},{id:'DRIVERS',message:'Drivers'},...(data?.canManage?[{id:'DEVICES',message:'GPS devices'}]:[])]} onChange={setView}/>
   {view==='TRUCKS'&&<>
    {!compactInspection&&(canAddTruck||canSwitchArchive)&&<View style={mapView&&!archive?fleetStyles.mapActions:fleetStyles.contextActions}>{canAddTruck&&<Button compact={mapView&&!archive} message="Add vehicle" onPress={openTruckForm}/ >}{canSwitchArchive&&<Button compact={mapView&&!archive} secondary message={archive?'Active vehicles':'Retired vehicles'} onPress={()=>setArchive(value=>!value)}/>}</View>}
    {!compactInspection&&singleTruckOccupied&&<Copy message="Retire your active vehicle before adding or restoring another one."/>}
    {!archive&&mayShowMap&&!compactInspection&&<WorkspaceTabs value={presentation} items={[{id:'LIST',message:'List'},{id:'MAP',message:'Map'}]} onChange={setPresentation} balanced compact/>}
    {archive?data?.retired.map(item=><Card key={item.id}><Text style={fleetStyles.name}>{item.label}</Text>{!singleTruckOccupied&&<VehicleLifecycle id={item.id} retired reload={confirmReload}/>}</Card>):<>{mapView&&!compactInspection&&(data?.vehicles.length||filteredByRoster)?<View style={fleetStyles.mapActions}><Button compact secondary message={showMapFilters?'Hide filters':'Filters'} onPress={()=>setShowMapFilters(value=>!value)}/>{filteredByRoster&&!showMapFilters&&<Button compact secondary message="Clear filters" onPress={()=>{setVehicleQuery('');setPublication('');setReportedSpace(false);}}/>}</View>:null}
     {data&&!compactInspection&&(mapView?showMapFilters:data.vehicles.length>1||filteredByRoster)?<View style={fleetStyles.rosterFilters}>
      <Field message="Search vehicles" placeholder={t('Number, model, driver')} value={vehicleQuery} onChangeText={setVehicleQuery} maxLength={80} autoCapitalize="none"/>
      <Text style={fleetStyles.filterLabel}>{t('Publication status')}</Text>
      <View style={fleetStyles.filterChoices} accessibilityRole="radiogroup" accessibilityLabel={t('Publication status')}>
       {[{value:'',label:t('Any')},{value:'LIVE',label:t('Live')},{value:'DRAFT',label:t('Draft')}].map(option=><Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{checked:publication===option.value}} onPress={()=>setPublication(option.value)} style={[fleetStyles.filterChoice,publication===option.value&&fleetStyles.filterSelected]}><Text style={fleetStyles.filterLabel}>{option.label}</Text></Pressable>)}
      </View>
      <View style={fleetStyles.rosterSpace}><Text style={fleetStyles.filterLabel}>{t('Reported space only')}</Text><Switch accessibilityLabel={t('Reported space only')} value={reportedSpace} onValueChange={setReportedSpace}/></View>
      {filteredByRoster?<Button compact secondary message="Clear filters" onPress={()=>{setVehicleQuery('');setPublication('');setReportedSpace(false);}}/>:null}
     </View>:null}
     {listedVehicles?.length===0&&<Card><Copy message={data?.vehicles.length?'No vehicles match your filters.':'No vehicles added yet.'}/>{data?.vehicles.length===0&&!archive?<PracticeEntry/>:null}</Card>}
     {mapView?active&&!!listedVehicles?.length&&<FleetDispatchMap vehicles={mappedVehicles} actorId={account.session?.user.id} initialCamera={mapCamera} initialSelected={mapSelection} onSelection={setMapSelection} onCompactInspection={setCompactInspection} onCamera={setMapCamera} onManage={id=>setSelected(`truck:${id}`)} onTracking={id=>router.push({pathname:'/shipments',params:{fleetVehicle:id}})} onList={()=>setPresentation('LIST')}/>:listedVehicles?.map(truck=><Pressable key={truck.id} accessibilityRole="button" accessibilityLabel={t('Manage vehicle: {truck}',{truck:`${truck.make} ${truck.model} · ${truck.platformNumber||truck.plate}`})} onPress={()=>setSelected(`truck:${truck.id}`)} style={fleetStyles.summary}><Image source={{uri:apiOrigin+truck.image}} style={fleetStyles.thumbnail} resizeMode="contain" accessibilityLabel={t(truck.configuration)}/><View style={fleetStyles.identity}><Text style={fleetStyles.name}>{truck.make} {truck.model}</Text><Text style={fleetStyles.meta}><Text style={truck.platformNumber?fleetStyles.vehicleNumber:undefined}>{truck.platformNumber||truck.plate}</Text>{truck.platformNumber||truck.plate?' · ':''}{t(truck.configuration)}</Text><Text style={fleetStyles.meta}>{truck.driver?t('Driver: {name}',{name:truck.driver}):t('No driver assigned')}</Text><View style={fleetStyles.facts}><Text style={fleetStyles.fact}>{t(truck.publicationState==='LIVE'?'Live':'Draft')}</Text><Text style={fleetStyles.fact}>{t(truck.capacityStatus==='EMPTY'?'Empty':truck.capacityStatus==='PARTIAL'?'Partial':truck.capacityStatus==='FULL'?'Full':truck.capacityStatus==='OFF_DUTY'?'Off Duty':'No capacity published yet')}</Text></View></View><AppIcon name="next" size={20}/></Pressable>)}</>}
    {archive&&data&&<>{data.retiredPage>1&&<Button secondary message="Previous retired vehicles" onPress={()=>setRetiredPage(value=>value-1)}/ >}{data.retiredPage<data.retiredPageCount&&<Button secondary message="More retired vehicles" onPress={()=>setRetiredPage(value=>value+1)}/ >}</>}
   </>}
   {view==='DRIVERS'&&<>{data?.canManageDrivers&&<Button message="Add driver" onPress={()=>{setSelected('');setMode('driver');setError('');}}/>}{data?.drivers.map(driver=><Pressable key={driver.id} accessibilityRole="button" accessibilityLabel={t('Manage driver: {name}',{name:driver.name})} onPress={()=>setSelected(`driver:${driver.id}`)} style={fleetStyles.summary}><View style={fleetStyles.driverIcon}><AppIcon name="user" color={palette.blue}/></View><View style={fleetStyles.identity}><Text style={fleetStyles.name}>{driver.name}{driver.isOwner?` · ${t('You')}`:''}</Text><Text style={fleetStyles.meta}>{data.vehicles.find(truck=>truck.id===driver.vehicleId)?.plate||t('No vehicle assigned')}</Text>{!!driver.phone&&<Text style={fleetStyles.meta}>{driver.phone}</Text>}</View><AppIcon name="next" size={20}/></Pressable>)}{data?.invitations.length? <><Text style={fleetStyles.heading}>{t('Invitations')}</Text>{data.invitations.map(item=><FleetInvitation key={item.id} item={item} reload={confirmReload}/>)}</>:null}{!!data&&data.driverPage>1&&<Button secondary message="Previous drivers" onPress={()=>setPage(value=>value-1)}/ >}{!!data&&data.driverPage<data.driverPageCount&&<Button secondary message="More drivers" onPress={()=>setPage(value=>value+1)}/ >}</>}
   {data?.canManage&&<WorkspaceTaskPane active={view==='DEVICES'}><FleetDevices active={active&&view==='DEVICES'}/></WorkspaceTaskPane>}
  </>}
  <Modal visible={choosing} animationType="slide" onRequestClose={() => setChoosing(false)}><SafeAreaView style={{ flex: 1 }}><ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}><Title message={"Vehicle type"}/><Button secondary message="Close" onPress={() => setChoosing(false)} />{data?.configurations.map(item => <Pressable key={item.name} accessibilityRole="button" accessibilityLabel={t(item.name)} onPress={() => { setConfiguration(item.name); setChoosing(false); }} style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, gap: 12 }}><Image source={{ uri: apiOrigin + item.image }} style={{ width: 90, height: 70 }} resizeMode="contain" /><Text style={{ flex: 1 }}>{t(item.name)}</Text></Pressable>)}</ScrollView></SafeAreaView></Modal>
 </Page>;
}
function TruckWorkspace({truck,data,reload,loadError,initialTab='SIGNALS',onBack}:{truck:Truck;data:Fleet;reload:()=>Promise<void>;loadError:string;initialTab?:string;onBack:()=>void}){
 const [tab,setTab]=useState(initialTab==='LOCATION'&&!data.canManage?'SIGNALS':initialTab),[blocked,setBlocked]=useState(false),{t}=useLanguage();
 return <><WorkspaceTaskHeader title={`${truck.make} ${truck.model}`} subtitle={[truck.platformNumber||truck.plate,t(truck.configuration)].filter(Boolean).join(' · ')} backMessage="Back to vehicles" hardwareBack disabled={blocked} onBack={()=>{if(!blocked)onBack();}}/><ErrorText message={loadError}/><WorkspaceTabs value={tab} items={[{id:'SIGNALS',message:'Capacity'},{id:'DETAILS',message:'Details'},{id:'DOCUMENTS',message:'Documents'},...(data.canManage?[{id:'LOCATION',message:'Location source'}]:[])]} onChange={setTab}/>
  <WorkspaceTaskPane active={tab==='SIGNALS'}><CapacityManagement embedded vehicleId={truck.id} active={tab==='SIGNALS'}/></WorkspaceTaskPane>
  <WorkspaceTaskPane active={tab==='DETAILS'}><Card><WorkspaceFact message="Driver" value={truck.driver||t('No driver assigned')}/><WorkspaceFact message="Vehicle type" value={t(truck.configuration)}/><WorkspaceFact message="Plate" value={truck.plate}/><TruckAuthorityBadges authority={truck.authority}/>{data.canManage&&<TruckPublicationControl vehicleId={truck.id} state={truck.publicationState} externallyShareable={truck.externallyShareable??truck.authority?.externallyShareable} openDocuments={()=>setTab('DOCUMENTS')} onSaved={reload}/>}</Card>{data.canManage&&<TruckControls truck={truck} configurations={data.configurations} reload={reload} onReadbackPending={setBlocked}/>}</WorkspaceTaskPane>
  <WorkspaceTaskPane active={tab==='DOCUMENTS'}><Documents embedded scope={{kind:'ENTITY',subjectKind:'VEHICLE',id:truck.id}}/></WorkspaceTaskPane>
  {data.canManage&&<WorkspaceTaskPane active={tab==='LOCATION'}><TruckLocationSource vehicleId={truck.id}/></WorkspaceTaskPane>}
 </>;
}
function DriverWorkspace({driver,trucks,onSaved,loadError,onBack}:{driver:Driver;trucks:Truck[];onSaved:()=>Promise<void>;loadError:string;onBack:()=>void}){
 const [tab,setTab]=useState('ASSIGNMENT'),[blocked,setBlocked]=useState(false);
 return <><WorkspaceTaskHeader title={driver.name} subtitle={driver.email} backMessage="Back to drivers" hardwareBack disabled={blocked} onBack={()=>{if(!blocked)onBack();}}/><ErrorText message={loadError}/><WorkspaceTabs value={tab} items={[{id:'ASSIGNMENT',message:'Vehicle and access'},...(!driver.isOwner?[{id:'CONTACT',message:'Contact'}]:[]),{id:'DOCUMENTS',message:'Documents'}]} onChange={setTab}/><WorkspaceTaskPane active={tab==='ASSIGNMENT'}><DriverAssignment driver={driver} trucks={trucks} onSaved={onSaved} onReadbackPending={setBlocked}/ ></WorkspaceTaskPane>{!driver.isOwner&&<WorkspaceTaskPane active={tab==='CONTACT'}><DriverContact driver={driver} reload={onSaved}/ ></WorkspaceTaskPane>}<WorkspaceTaskPane active={tab==='DOCUMENTS'}><Documents embedded scope={{kind:'ENTITY',subjectKind:'DRIVER',id:driver.id}}/></WorkspaceTaskPane></>;
}
const fleetStyles=StyleSheet.create({
 mapActions:{flexDirection:'row',flexWrap:'wrap',gap:8},
 rosterFilters:{gap:6,padding:12,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface},
 filterLabel:{color:palette.ink,fontSize:13,fontWeight:'700',textAlign:'center'},
 filterChoices:{flexDirection:'row',gap:6},
 rosterSpace:{flexDirection:'row',minHeight:44,alignItems:'center',justifyContent:'space-between',gap:8},
 filterChoice:{flex:1,minWidth:0,minHeight:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:palette.border,borderRadius:8,padding:6},
 filterSelected:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
 vehicleNumber:{fontWeight:'700',color:palette.blue},contextActions:{gap:10},heading:{fontSize:18,fontWeight:'700',color:palette.ink,marginTop:6},summary:{flexDirection:'row',alignItems:'center',gap:10,padding:14,minHeight:88,borderBottomWidth:1,borderBottomColor:palette.border},thumbnail:{width:68,height:58},identity:{flex:1,minWidth:0,gap:3},name:{fontSize:16,lineHeight:22,fontWeight:'700',color:palette.ink},meta:{fontSize:12,lineHeight:18,color:palette.muted},facts:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:3},fact:{fontSize:11,fontWeight:'600',color:palette.ink,backgroundColor:palette.blueSoft,borderRadius:6,paddingHorizontal:7,paddingVertical:3},driverIcon:{width:42,height:42,borderRadius:12,backgroundColor:palette.blueSoft,alignItems:'center',justifyContent:'center'}});
function DriverAssignment({ driver, trucks, onSaved, onReadbackPending }: { driver: Driver; trucks: Truck[]; onSaved: () => Promise<void>; onReadbackPending:(pending:boolean)=>void }) {
 const {t}=useLanguage();
 const account = useAccount(),lock=useRef(false); const [saved,setSaved]=useState(false),[editing,setEditing]=useState(false),[vehicleId, setVehicleId] = useState(driver.vehicleId), [capacity, setCapacity] = useState(driver.canManageCapacity), [tracking, setTracking] = useState(driver.canManageTracking), [busy, setBusy] = useState(false), [error, setError] = useState(''), [choosing, setChoosing] = useState(false);
 const save = async () => { if(lock.current)return;lock.current=true;let persisted=saved;setBusy(true);onReadbackPending(true);setError('');try{if(!persisted){await account.request('/api/mobile/fleet',{action:'ASSIGN_DRIVER',driverId:driver.id,vehicleId,canManageCapacity:driver.isOwner?true:capacity,canManageTracking:driver.isOwner?true:tracking});persisted=true;setSaved(true);}await onSaved();persisted=false;setSaved(false);setEditing(false);}catch(error){setError(persisted?'Your change is saved. Refresh to load the updated details.':error instanceof Error?error.message:'Could not save.');}finally{lock.current=false;setBusy(false);onReadbackPending(persisted);}};
 const truck = trucks.find(item => item.id === vehicleId);
 const cancel=()=>{if(saved||lock.current)return;setVehicleId(driver.vehicleId);setCapacity(driver.canManageCapacity);setTracking(driver.canManageTracking);setChoosing(false);setEditing(false);setError('');};
 if(!editing)return <Card><WorkspaceFact message="Assigned vehicle" value={truck?`${truck.make} ${truck.model} · ${truck.plate}`:t('No vehicle assigned')}/>{!driver.isOwner&&<><WorkspaceFact message="Update current capacity" value={t(driver.canManageCapacity?'Allowed':'Not allowed')}/><WorkspaceFact message="Update tracking" value={t(driver.canManageTracking?'Allowed':'Not allowed')}/></>}<Button secondary message="Edit assignment and access" onPress={()=>setEditing(true)}/></Card>;
 return <Card><ErrorText message={error} /><Button secondary disabled={saved} label={truck ? `${truck.make} ${truck.model} · ${truck.plate}` : t('Assign a vehicle')} busy={busy} onPress={() => setChoosing(value => !value)} />
  {choosing && !saved && <><Button secondary message="No vehicle" busy={busy} onPress={() => { setVehicleId(''); setChoosing(false); }} />{trucks.map(item => <Button key={item.id} secondary label={`${item.make} ${item.model} · ${item.plate}`} busy={busy} onPress={() => { setVehicleId(item.id); setChoosing(false); }} />)}</>}
  {!driver.isOwner&&<><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Copy message={"Update current capacity"}/><Switch accessibilityLabel={t('Update current capacity')} value={capacity} onValueChange={setCapacity} disabled={busy||saved} /></View>
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Copy message={"Update tracking"}/><Switch accessibilityLabel="Driver can update tracking" value={tracking} onValueChange={setTracking} disabled={busy||saved} /></View>
</>}
  <Button message={saved?"Refresh":"Save assignment and access"} onPress={save} busy={busy}/><Button secondary message="Cancel" busy={busy} disabled={saved} onPress={cancel}/>
 </Card>;
}
