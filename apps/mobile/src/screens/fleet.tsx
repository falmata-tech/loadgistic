import {locationWarning} from '../location/freshness';
import {PracticeEntry} from '../components/practice-entry';
import {fleetRosterFilters,fleetVehicleMatches,fleetPublicationLabel} from '../../../../src/lib/fleet-roster.js';
import type {FleetMapVehicle} from '../../../../src/lib/fleet-map.js';
import {fleetMapItem} from '../api/fleet-map';
import {useLanguage} from '../localization/provider';
import {WorkspaceTabs,WorkspaceTaskHeader,WorkspaceFact,WorkspaceAction,WorkspaceTaskPane} from '../components/workspace-task';
import {workspaceCapabilities} from '../navigation/destinations';
import {customerFleetRoster,customerFleetSelection,customerLinkUuid} from '../navigation/customer-app-link';
import {fleetDriverEditorKey} from '../navigation/current-driving-pair';
import {TruckAuthorityBadges,TruckPublicationControl} from '../components/truck-authority';
import CapacityManagement from '../screens/manage-capacity';
import Documents from '../screens/documents';
import { TruckControls, VehicleLifecycle, DriverContact, TrailerSetup, FleetInvitation, type ManagedTruck } from '../components/fleet-management';
import { useEffect,useMemo,useRef,useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {Switch} from '../components/branded-switch';
import { ConfigurationSheet } from '../components/configuration-sheet';
import { Redirect,router,useLocalSearchParams } from 'expo-router';
import { apiOrigin } from '../api/http';
import {ApiError} from '../api/response';
import { useAccountQuery } from '../hooks/account-query';
import { useAccount } from '../session/provider';
import { Page, Card, Title, Copy, Field, Button, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import {AppIcon} from '../components/app-icon';
import {FleetDevices,TruckLocationSource} from '../components/fleet-devices';
import {FleetShifts} from '../components/fleet-shifts';
import {FleetDispatchMap,type FleetMapCamera} from '../components/fleet-dispatch-map';
type Truck = ManagedTruck&{driverId?:string|null;locationSource?:'GPS'|'MOBILE'|null;locationUpdatedAt?:string|null;capacityStatus?:string|null;sharingMode?:string|null;externallyShareable?:boolean};
type VehicleChoice = Pick<Truck,'id'|'make'|'model'|'platformNumber'|'plate'>;
type Driver = { isOwner:boolean; id: string; name: string; email: string; phone: string; vehicleId: string; assignedVehicle?:string|null; canManageCapacity: boolean; canManageTracking: boolean };
type Fleet = {currentDriverId:string|null;currentDrivenVehicleId:string|null;canAddTruck:boolean;singleTruck?:boolean;retired: { id: string; label: string }[]; retiredPage: number; retiredPageCount: number; invitations: { id: string; name: string; email: string; expiresAt: string; sentAt: string | null }[]; canManage: boolean; canManageDrivers: boolean; vehicles: Truck[]; dispatch?:FleetMapVehicle[]; drivers: Driver[]; configurations: { name: string; image: string }[]; driverPage: number; driverPageCount: number; activeTotal?:number; vehiclePage?:number;vehiclePageCount?:number;mapAvailable?:boolean;hasRetiredVehicles?:boolean };
export default function FleetScreen({embeddedHome=false,active=true}:{embeddedHome?:boolean;active?:boolean}={}) {
 const account=useAccount();
 const {id,view,setup,driver}=useLocalSearchParams<{id?:string;view?:string;setup?:string;driver?:string}>();
 const selection=embeddedHome||driver!==undefined?null:customerFleetSelection(id,view);
 const rosterTarget=embeddedHome||id!==undefined?null:customerFleetRoster(view,driver);
 const capabilities=workspaceCapabilities(account.session);
 const firstTask=embeddedHome&&active&&capabilities.canManageFleet&&capabilities.drivesTruck
  &&(setup==='assign-self'||setup==='add-vehicle')?setup:null;
 useEffect(()=>{
  if(firstTask)router.setParams({setup:undefined});
 },[firstTask]);
 if(account.busy)return <Page><LoadingSkeleton layout="list"/></Page>;
 if(!account.session||!capabilities.canManageFleet)return <Redirect href="/account"/>;
 if(!embeddedHome&&(id!==undefined||view!==undefined||driver!==undefined)&&!selection&&!rosterTarget)return <Redirect href="/link-unavailable"/>;
 // An explicit Home action opens a fresh task. Resolve the assignment only
 // from this signed-in identity, never from an ID supplied by a link.
 return <OwnerFleet initialTask={firstTask} key={`${account.session.user.id}:${selection?.id||''}:${selection?.view||''}:${rosterTarget?.view||''}:${rosterTarget?.driver||''}`} embeddedHome={embeddedHome} active={active} selection={selection} rosterTarget={rosterTarget}/>;
}
function OwnerFleet({embeddedHome,active,selection,rosterTarget,initialTask}:{initialTask:'assign-self'|'add-vehicle'|null;embeddedHome:boolean;active:boolean;selection:ReturnType<typeof customerFleetSelection>;rosterTarget?:ReturnType<typeof customerFleetRoster>}){
 const {t}=useLanguage();
 const account = useAccount(), lock = useRef(false); const [retiredPage, setRetiredPage] = useState(1), [supported, setSupported] = useState<string[]>([]); const [error, setError] = useState(''), [page, setPage] = useState(1), [mode, setMode] = useState<'truck' | 'driver' | null>(null), [saving, setSaving] = useState(false);
 const [make, setMake] = useState(''), [model, setModel] = useState(''), [plate, setPlate] = useState(''), [configuration, setConfiguration] = useState('');
 const [useBasis,setUseBasis]=useState<''|'OWNED'|'FINANCED'|'PERMISSION'>('');
 const [name, setName] = useState(''), [email, setEmail] = useState(''), [phone, setPhone] = useState(''), [choosing, setChoosing] = useState(false);
 const [creationReadback,setCreationReadback]=useState<''|'SAVED'|'UNKNOWN'>(''),[creationNotice,setCreationNotice]=useState('');
 const [pendingAdd,setPendingAdd]=useState(initialTask==='add-vehicle');
 const ownAssignment=initialTask==='assign-self'?account.session?.user.id:null;
 const firstDriver=ownAssignment||rosterTarget?.driver;
 const [selected,setSelected]=useState(selection?`truck:${selection.id}`:firstDriver?`driver:${firstDriver}`:'');
 const [driverOrigin,setDriverOrigin]=useState<{vehicleId:string;list:boolean}|null>(null);
 const [view,setView]=useState(firstDriver?'DRIVERS':rosterTarget?.view||'TRUCKS'),[archive,setArchive]=useState(false);
 const fleetHome=embeddedHome&&account.session?.user.operatingModel==='FLEET_TRANSPORTER';
 const [presentation,setPresentation]=useState(fleetHome&&!initialTask?'MAP':'LIST'),[showFilters,setShowFilters]=useState(false);
 const [compactInspection,setCompactInspection]=useState(false);
 const [mapCamera,setMapCamera]=useState<FleetMapCamera|null>(null);
 const [mapSelection,setMapSelection]=useState('');
 const [mapEntry,setMapEntry]=useState<'SIGNALS'|'DETAILS'>('DETAILS');
 const [vehicleQuery,setVehicleQuery]=useState(''),[publication,setPublication]=useState(''),[reportedSpace,setReportedSpace]=useState(false);
 const [vehicleRequest,setVehicleRequest]=useState({query:'',page:1});
 const [vehicleListPosition,resetVehicleListPosition]=useState(0);
 const roster=useMemo(()=>fleetRosterFilters({query:vehicleQuery,publication,space:reportedSpace?'REPORTED':''}),[vehicleQuery,publication,reportedSpace]);
 useEffect(()=>{
  if(roster.query===vehicleRequest.query)return;
  const timeout=setTimeout(()=>setVehicleRequest({query:roster.query,page:1}),300);
  return ()=>clearTimeout(timeout);
 },[roster.query,vehicleRequest.query]);
 const selectedKind=selected.startsWith('truck:')?'vehicle':selected.startsWith('driver:')?'driver':'';
 const requestView=selectedKind|| (view==='DRIVERS'?'drivers':view==='DEVICES'?'devices':archive?'archive':presentation==='MAP'?'map':'vehicles');
 const params=new URLSearchParams({view:requestView});
 if(selectedKind)params.set('id',selected.split(':')[1]);
 if(requestView==='drivers')params.set('driverPage',String(page));
 if(requestView==='archive')params.set('retiredPage',String(retiredPage));
 if(requestView==='vehicles'){
  params.set('truckPage',String(vehicleRequest.page));
  if(vehicleRequest.query)params.set('vehicleQuery',vehicleRequest.query);
  if(roster.publication)params.set('publication',roster.publication);
  if(roster.space)params.set('space',roster.space);
 }
 const {data,error:loadError,reload,reloadConfirmed,loading,refreshing}=useAccountQuery<Fleet>(`/api/mobile/fleet?${params}`);
 // A new fleet needs its roster to assign a location source before the map is useful.
 const [initialMapPending,setInitialMapPending]=useState(fleetHome);
 if(initialMapPending&&requestView==='map'&&data?.dispatch){
  setInitialMapPending(false);
  if(data.activeTotal&&!data.dispatch.some(item=>item.location))setPresentation('LIST');
 }
 const [knownTotal,setKnownTotal]=useState<number|undefined>(undefined);
 const activeTotal=data?.activeTotal??(data&&data.mapAvailable===undefined?data.vehicles.length:undefined);
 if(activeTotal!==undefined&&activeTotal!==knownTotal)setKnownTotal(activeTotal);
 const singleTruckOccupied=Boolean(data?.canManage&&activeTotal&& (data.singleTruck||account.session?.user.operatingModel==='SELF_MANAGED_DRIVER'));
 const canAddTruck=Boolean(data?.canAddTruck&&!singleTruckOccupied);
 // Await the authorized roster before offering creation, including if a
 // second device added the first vehicle since the driver viewed Home.
 if(pendingAdd&&data&&!loading&&!refreshing&&!loadError){
  setPendingAdd(false);
  if(canAddTruck&&activeTotal===0&&!mode)setMode('truck');
 }
 const canSwitchArchive=archive||Boolean(data?.canManage&&(data.hasRetiredVehicles||data.retired.length>0||data.retiredPage>1));
 const confirmReload=async()=>{if(!await reloadConfirmed())throw Error('Your change is saved. Refresh to load the updated details.');};
 const uncertainCreation='Could not confirm the fleet change. Check the roster before adding again.';
 const openTruckForm=()=>{if(!canAddTruck)return;setSelected('');setUseBasis('');setMake('');setModel('');setPlate('');setConfiguration('');setSupported([]);setError('');setCreationNotice('');setMode('truck');};
 function finishCreation(receipt:typeof creationReadback){
  if(mode==='truck'&&receipt==='SAVED'){
   setPresentation('LIST');
   setArchive(false);
   clearFilters();
  }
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
 const filteredByRoster=Boolean(roster.query||roster.publication||roster.space);
 const listedVehicles=useMemo(()=>data?.vehiclePage!==undefined?data.vehicles:data?.vehicles.filter(vehicle=>fleetVehicleMatches({number:vehicle.platformNumber,plate:vehicle.plate,
  make:vehicle.make,model:vehicle.model,driver:vehicle.driver,publication:vehicle.publicationState,capacityStatus:vehicle.capacityStatus},roster)),[data,roster]);
 const dispatch=data?.dispatch;
 const mapView=presentation==='MAP'&&!archive&&view==='TRUCKS';
 const mayShowMap=mapView||knownTotal!==undefined||Boolean(data?.canManage&&(data.mapAvailable||Array.isArray(dispatch)));
 const mappedVehicles=useMemo(()=>{
  if(!mapView||!dispatch)return [];
  const visibleIds=new Set(listedVehicles?.map(vehicle=>vehicle.id));
  return dispatch.filter(vehicle=>visibleIds.has(vehicle.id)).map(fleetMapItem);
 },[mapView,dispatch,listedVehicles]);
 const operatingModel=account.session?.user.operatingModel;
 const solo=operatingModel==='SELF_MANAGED_DRIVER'||(operatingModel==='OWNER_OPERATOR'&&(activeTotal??knownTotal??0)<=1);
 const openMapVehicle=(id:string,tab:'DETAILS'|'SIGNALS'='DETAILS')=>{
  setMapEntry(tab);
  setSelected('truck:'+id);
 };
 const returnToVehicle=()=>{
  if(!driverOrigin)return;
  setMapEntry('DETAILS');
  setSelected('truck:'+driverOrigin.vehicleId);
  setView('TRUCKS');
  setDriverOrigin(null);
 };
 const openAssignment=()=>{
  if(!truck||!data?.canManageDrivers)return;
  const id=truck.driverId;
  setDriverOrigin({vehicleId:truck.id,list:!id});
  if(id)setSelected('driver:'+id);
  else{setPage(1);setSelected('');setView('DRIVERS');}
 };
 const closeRecord=()=>{
  if(driverOrigin){
   if(driverOrigin.list)setSelected('');
   else returnToVehicle();
   return;
  }
  setMapEntry('DETAILS');
  if(selection)router.replace('/account?tab=vehicles');
  else setSelected('');
 };
 const setVehiclePage=(next:number)=>setVehicleRequest(current=>({...current,page:next}));
 const clearFilters=()=>{setVehicleQuery('');setPublication('');setReportedSpace(false);setVehicleRequest({query:'',page:1});};
 const filterableList=(activeTotal??knownTotal??0)>1||filteredByRoster;
 const filteringAvailable=mapView?Boolean(data?.vehicles.length||filteredByRoster):filterableList;
 const mapFilters=filteringAvailable&&<Button compact secondary message={showFilters?'Hide filters':'Filters'} onPress={()=>setShowFilters(value=>!value)}/>;
 const adding=canAddTruck&&<Button compact message="Add vehicle" onPress={openTruckForm}/>;
 const mapTools=!compactInspection&&<>{adding}{mapFilters}</>;
 const addDriver=data?.canManageDrivers&&<Button secondary={solo} message="Add driver" onPress={()=>{setSelected('');setMode('driver');setError('');}}/>;
 const rosterActions=!compactInspection&&!mapView&&(canAddTruck||canSwitchArchive||filterableList)&&<View style={fleetStyles.mapActions}>
  {adding}
  {!archive&&mapFilters}
  {!archive&&filteredByRoster&&!showFilters&&<Button compact secondary message="Clear filters" onPress={clearFilters}/>}
  {canSwitchArchive&&<Button compact secondary message={archive?'Active vehicles':'Retired vehicles'} onPress={()=>setArchive(value=>!value)}/>}
 </View>;
 if(truck&&data)return <Page key={selected}><TruckWorkspace key={truck.id} truck={truck} data={data} reload={confirmReload} loadError={loadError} initialTab={selection?.view.toUpperCase()??mapEntry} onAssignment={openAssignment} onBack={closeRecord}/></Page>;
 if(driver&&data)return <Page key={selected}><DriverWorkspace key={fleetDriverEditorKey(driver)} driver={driver} fromVehicle={!!driverOrigin&&!driverOrigin.list} legacyChoices={data.mapAvailable===undefined?data.vehicles:undefined} onSaved={confirmReload} loadError={loadError} onBack={closeRecord}/></Page>;
 if(selected)return <Page key={selected}><WorkspaceTaskHeader title={t(selectedKind==='vehicle'?'Vehicle details':'Driver')} backMessage={selectedKind==='vehicle'?'Back to vehicles':driverOrigin&&!driverOrigin.list?'Back to vehicle':'Back to drivers'} hardwareBack onBack={closeRecord}/>{loading?<LoadingSkeleton/>:loadError?<><ErrorText message={loadError}/><Button secondary message="Try again" onPress={()=>void reload()}/></>:<Copy message="This link cannot be opened"/>}</Page>;
 // Keep the tab strip and roster controls in place when a new request
 // replaces a page of results. Never reuse another view's records.
 const feedback=<>
  <ErrorText message={error || loadError}/>
  {!!loadError&&<Button compact secondary message="Try again" busy={refreshing} onPress={()=>void reload()}/>}
  {!!creationNotice&&<Copy>{t(creationNotice)}</Copy>}
  {!data&&!loadError&&<LoadingSkeleton layout={mapView?'map':'list'}/>}
 </>;
 const position=requestView==='vehicles'?vehicleListPosition:requestView==='drivers'?page-1:requestView==='archive'?retiredPage-1:0;
 return <Page compact={!mode} key={position}>
  {mode?<><WorkspaceTaskHeader title={t(mode==='truck'?'Add vehicle':'Add driver')} backMessage={mode==='truck'?'Back to vehicles':'Back to drivers'} hardwareBack disabled={saving} onBack={leaveCreation}/><ErrorText message={error || loadError}/></>:embeddedHome?null:<Title message="Manage vehicles"/>}
   {mode&&creationReadback ? <Card><Button secondary message="Refresh" busy={saving} onPress={save}/></Card>
  : mode === 'truck'&&singleTruckOccupied ? <Card><Copy message="Retire your active vehicle before adding or restoring another one."/></Card>
  : mode === 'truck' ? <Card><Copy message="New vehicles start as drafts."/><Copy message="How do you use this vehicle?"/><Button secondary={useBasis!=='OWNED'} message="I own this vehicle" busy={saving} onPress={()=>setUseBasis('OWNED')}/><Button secondary={useBasis!=='FINANCED'} message="I am buying this vehicle through financing" busy={saving} onPress={()=>setUseBasis('FINANCED')}/><Button secondary={useBasis!=='PERMISSION'} message="I rent it or have permission to use it" busy={saving} onPress={()=>setUseBasis('PERMISSION')}/><Field message="Make" value={make} onChangeText={setMake} editable={!saving}/><Field message="Model" value={model} onChangeText={setModel} editable={!saving}/><Field message="Plate number" value={plate} onChangeText={setPlate} editable={!saving}/><Button secondary label={configuration?t(configuration):t('Choose vehicle type')} busy={saving} onPress={() => setChoosing(true)} />{configuration.startsWith('Tractor + ') && <TrailerSetup configuration={configuration} configurations={data?.configurations || []} supported={supported} onChange={setSupported} disabled={saving} />}<Button message="Add vehicle" busy={saving} disabled={!validCreation} onPress={save} /><Button secondary message="Cancel" busy={saving} onPress={leaveCreation} /></Card>
  : mode === 'driver' ? <Card><Copy message="You can assign a vehicle immediately. The driver verifies their email when signing in."/><Field message="Driver name" value={name} onChangeText={setName} editable={!saving}/><Field message="Driver email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!saving}/><Field message="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!saving}/><Button message="Add driver" busy={saving} disabled={!validCreation} onPress={save} /><Button secondary message="Cancel" busy={saving} onPress={leaveCreation} /></Card>
  : <>
   {view!=='TRUCKS'&&(solo||driverOrigin)?<WorkspaceTaskHeader title={t(view==='DRIVERS'?'Drivers':'GPS devices')}
    hardwareBack backMessage={driverOrigin?'Back to vehicle':'Back to vehicles'} onBack={driverOrigin?returnToVehicle:()=>setView('TRUCKS')}/>
    :!solo&&!compactInspection&&<WorkspaceTabs balanced compact value={view}
      items={[{id:'TRUCKS',message:'Vehicles',count:activeTotal??knownTotal},{id:'DRIVERS',message:'Drivers'},{id:'DEVICES',message:'GPS devices'}]} onChange={setView}/>}
   {view!=='TRUCKS'&&feedback}
   {view==='TRUCKS'&&<>
    {!archive&&mayShowMap&&!compactInspection&&(!mapView||!listedVehicles?.length)&&!!(activeTotal??knownTotal)&&<WorkspaceTabs value={presentation} items={[{id:'MAP',message:'Map'},{id:'LIST',message:'List'}]} onChange={next=>{setInitialMapPending(false);setPresentation(next);}} balanced compact/>}
    {mapView&&!compactInspection&&!listedVehicles?.length&&<View style={fleetStyles.mapActions}>
     {mapTools}
     {canSwitchArchive&&<Button compact secondary message="Retired vehicles" onPress={()=>setArchive(true)}/>}
    </View>}
    {archive&&<>{rosterActions}{feedback}</>}
    {archive?data?.retired.map(item=><Card key={item.id}><Text style={fleetStyles.name}>{item.label}</Text>{!singleTruckOccupied&&<VehicleLifecycle id={item.id} retired reload={confirmReload}/>}</Card>):<>
     {mapView&&!compactInspection&&filteredByRoster&&!showFilters&&<Button compact secondary message="Clear filters" onPress={clearFilters}/>}
     {rosterActions}
     {!compactInspection&&(mapView?showFilters:filterableList)?<View style={fleetStyles.rosterFilters}>
      <Field message="Search vehicles" placeholder={t('Number, model, driver')} value={vehicleQuery} onChangeText={setVehicleQuery} maxLength={80} autoCapitalize="none"/>
      {showFilters&&<>
      <Text style={fleetStyles.filterLabel}>{t('Publication status')}</Text>
      <View style={fleetStyles.filterChoices} accessibilityRole="radiogroup" accessibilityLabel={t('Publication status')}>
       {[{value:'',label:t('Any')},{value:'LIVE',label:t('Ready to report')},{value:'DRAFT',label:t('Draft')}].map(option=><Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{checked:publication===option.value}} onPress={()=>{setPublication(option.value);setVehiclePage(1);}} style={[fleetStyles.filterChoice,publication===option.value&&fleetStyles.filterSelected]}><Text style={fleetStyles.filterLabel}>{option.label}</Text></Pressable>)}
      </View>
      <View style={fleetStyles.rosterSpace}><Text style={fleetStyles.filterLabel}>{t('Reported space only')}</Text><Switch accessibilityLabel={t('Reported space only')} value={reportedSpace} onValueChange={value=>{setReportedSpace(value);setVehiclePage(1);}}/></View>
      {filteredByRoster?<Button compact secondary message="Clear filters" onPress={clearFilters}/>:null}
      </>}
     </View>:null}
     {feedback}
     {listedVehicles?.length===0&&<Card><Copy message={activeTotal?'No vehicles match your filters.':'No vehicles added yet.'}/>{activeTotal===0?<PracticeEntry/>:null}</Card>}
     {mapView?active&&!!listedVehicles?.length&&<FleetDispatchMap vehicles={mappedVehicles} filtered={filteredByRoster} tools={mapTools} actorId={account.session?.user.id} initialCamera={mapCamera} initialSelected={mapSelection} onSelection={setMapSelection} onCompactInspection={setCompactInspection} onCamera={setMapCamera} onManage={openMapVehicle} onSharing={id=>router.push({pathname:'/network',params:{view:'vehicles',vehicle:id}})} onTracking={id=>router.push({pathname:'/shipments',params:{fleetVehicle:id}})} onList={()=>setPresentation('LIST')}/>:listedVehicles?.map(truck=><Pressable key={truck.id} accessibilityRole="button" accessibilityLabel={t('Manage vehicle: {truck}',{truck:`${truck.make} ${truck.model} · ${truck.platformNumber||truck.plate}`})} onPress={()=>setSelected(`truck:${truck.id}`)} style={fleetStyles.summary}><Image source={{uri:apiOrigin+truck.image}} style={fleetStyles.thumbnail} resizeMode="contain" accessibilityLabel={t(truck.configuration)}/><View style={fleetStyles.identity}><Text style={fleetStyles.name}>{truck.make} {truck.model}</Text><Text style={fleetStyles.meta}><Text style={truck.platformNumber?fleetStyles.vehicleNumber:undefined}>{truck.platformNumber||truck.plate}</Text>{truck.platformNumber||truck.plate?' · ':''}{t(truck.configuration)}</Text><Text style={fleetStyles.meta}>{truck.driver?t('Driver: {name}',{name:truck.driver}):t('No driver assigned')}</Text><View style={fleetStyles.facts}><Text style={fleetStyles.fact}>{t(fleetPublicationLabel(truck.publicationState,truck.externallyShareable??truck.authority?.externallyShareable))}</Text><Text style={fleetStyles.fact}>{t(truck.capacityStatus==='EMPTY'?'Empty':truck.capacityStatus==='PARTIAL'?'Partial':truck.capacityStatus==='FULL'?'Full':truck.capacityStatus==='OFF_DUTY'?'Off Duty':'No capacity published yet')}</Text></View></View><AppIcon name="next" size={20}/></Pressable>)}</>}
    {requestView==='vehicles'&&data?.vehiclePage!==undefined&&<VehiclePager page={data.vehiclePage} pageCount={data.vehiclePageCount??1} disabled={refreshing||roster.query!==vehicleRequest.query} onPage={next=>{setVehiclePage(next);resetVehicleListPosition(current=>current+1);}}/>}
    {archive&&data&&<>{data.retiredPage>1&&<Button secondary message="Previous retired vehicles" onPress={()=>setRetiredPage(data.retiredPage-1)}/ >}{data.retiredPage<data.retiredPageCount&&<Button secondary message="More retired vehicles" onPress={()=>setRetiredPage(data.retiredPage+1)}/ >}</>}
   </>}
   {solo&&view==='TRUCKS'&&!archive&&!compactInspection&&data?.canManage&&<View style={fleetStyles.contextActions}>
    {data.canManageDrivers&&<View style={fleetStyles.contextItem}><Button compact secondary message="Drivers" onPress={()=>setView('DRIVERS')}/></View>}
    <View style={fleetStyles.contextItem}><Button compact secondary message="GPS devices" onPress={()=>setView('DEVICES')}/></View>
   </View>}
   {view==='DRIVERS'&&<>{!solo&&addDriver}{data?.drivers.map(driver=><Pressable key={driver.id} accessibilityRole="button" accessibilityLabel={t('Manage driver: {name}',{name:driver.name})} onPress={()=>setSelected(`driver:${driver.id}`)} style={fleetStyles.summary}><View style={fleetStyles.driverIcon}><AppIcon name="user" color={palette.blue}/></View><View style={fleetStyles.identity}><Text style={fleetStyles.name}>{driver.name}{driver.isOwner?` · ${t('You')}`:''}</Text><Text style={fleetStyles.meta}>{data.vehicles.find(truck=>truck.id===driver.vehicleId)?.plate||t(driver.vehicleId&&data.mapAvailable?'Assigned vehicle':'No vehicle assigned')}</Text>{!!driver.phone&&<Text style={fleetStyles.meta}>{driver.phone}</Text>}</View><AppIcon name="next" size={20}/></Pressable>)}{solo&&addDriver}{data?.invitations.length? <><Text style={fleetStyles.heading}>{t('Invitations')}</Text>{data.invitations.map(item=><FleetInvitation key={item.id} item={item} reload={confirmReload}/>)}</>:null}{!!data&&data.driverPage>1&&<Button secondary message="Previous drivers" onPress={()=>setPage(data.driverPage-1)}/ >}{!!data&&data.driverPage<data.driverPageCount&&<Button secondary message="More drivers" onPress={()=>setPage(data.driverPage+1)}/ >}</>}
   {data?.canManage&&<WorkspaceTaskPane active={view==='DEVICES'}><FleetDevices active={active&&view==='DEVICES'}/></WorkspaceTaskPane>}
  </>}
  {choosing && <ConfigurationSheet title={t('Vehicle type')} options={data?.configurations??[]} selected={configuration}
    onSelect={setConfiguration} onClose={() => setChoosing(false)}/>}
 </Page>;
}
function TruckWorkspace({truck,data,reload,loadError,initialTab='DETAILS',onAssignment,onBack}:{truck:Truck;data:Fleet;reload:()=>Promise<void>;loadError:string;initialTab?:string;onAssignment:()=>void;onBack:()=>void}){
 const [tab,setTab]=useState(initialTab==='LOCATION'&&!data.canManage?'SIGNALS':initialTab),[blocked,setBlocked]=useState(false),{t}=useLanguage();
 const source=truck.locationSource;
 const device=source==='GPS'?'GPS device':source==='MOBILE'?'Driver’s phone':source===null?'Choose GPS or Phone':'Location source';
 const dateNotice=truck.locationUpdatedAt?locationWarning(truck.locationUpdatedAt):null;
 const [sourceBusy,setSourceBusy]=useState(false);
 return <><WorkspaceTaskHeader title={`${truck.make} ${truck.model}`} subtitle={[truck.platformNumber||truck.plate,t(truck.configuration)].filter(Boolean).join(' · ')} backMessage="Back to vehicles" hardwareBack disabled={blocked||sourceBusy} onBack={()=>{if(!blocked&&!sourceBusy)onBack();}}/><ErrorText message={loadError}/><WorkspaceTabs balanced compact value={tab} items={[{id:'DETAILS',message:'Details'},{id:'SIGNALS',message:'Capacity'},{id:'DOCUMENTS',message:'Documents'},...(data.canManage?[{id:'LOCATION',message:'Location source'}]:[])]} onChange={setTab}/>
  <WorkspaceTaskPane active={tab==='SIGNALS'}><CapacityManagement embedded vehicleId={truck.id} active={tab==='SIGNALS'}/></WorkspaceTaskPane>
  <WorkspaceTaskPane active={tab==='DETAILS'}><Card>
   {data.canManage&&tab==='DETAILS'&&!loadError&&!blocked&&<FleetShifts scope={{vehicleId:truck.id}}/>}
   {data.canManageDrivers&&!blocked&&!sourceBusy?
    <WorkspaceAction icon="user" label={truck.driver||t('No driver assigned')} detail={t(truck.driverId?'Assigned driver':'Manage drivers')} onPress={onAssignment}/>
    :<WorkspaceFact message="Driver" value={truck.driver||t('No driver assigned')}/>}
   {data.canManage&&<WorkspaceAction icon={source==='GPS'?'gps':source==='MOBILE'?'phone':'pin'} label={t(device)}
    detail={t(dateNotice||(source&&truck.locationUpdatedAt===null?'Not reported yet':'Location source'))} onPress={()=>setTab('LOCATION')}/>}
   <WorkspaceFact message="Plate" value={truck.plate}/><TruckAuthorityBadges authority={truck.authority}/>{data.canManage&&<TruckPublicationControl vehicleId={truck.id} state={truck.publicationState} externallyShareable={truck.externallyShareable??truck.authority?.externallyShareable} openDocuments={()=>setTab('DOCUMENTS')} onSaved={reload}/>}</Card>{data.canManage&&<TruckControls truck={truck} configurations={data.configurations} reload={reload} onReadbackPending={setBlocked} onRetired={onBack}/>}</WorkspaceTaskPane>
  <WorkspaceTaskPane active={tab==='DOCUMENTS'}><Documents embedded scope={{kind:'ENTITY',subjectKind:'VEHICLE',id:truck.id}}/></WorkspaceTaskPane>
  {data.canManage&&<WorkspaceTaskPane active={tab==='LOCATION'}><TruckLocationSource vehicleId={truck.id} onBusy={setSourceBusy} onSaved={()=>{void reload();}}/></WorkspaceTaskPane>}
 </>;
}
function DriverWorkspace({driver,legacyChoices,onSaved,loadError,onBack,fromVehicle}:{driver:Driver;fromVehicle:boolean;legacyChoices?:VehicleChoice[];onSaved:()=>Promise<void>;loadError:string;onBack:()=>void}){
 const [tab,setTab]=useState('ASSIGNMENT'),[blocked,setBlocked]=useState(false);
 return <><WorkspaceTaskHeader title={driver.name} subtitle={driver.email} backMessage={fromVehicle?'Back to vehicle':'Back to drivers'} hardwareBack disabled={blocked} onBack={()=>{if(!blocked)onBack();}}/><ErrorText message={loadError}/><WorkspaceTabs balanced compact value={tab} items={[{id:'ASSIGNMENT',message:'Vehicle and access'},...(!driver.isOwner?[{id:'CONTACT',message:'Contact'}]:[]),{id:'DOCUMENTS',message:'Documents'}]} onChange={setTab}/><WorkspaceTaskPane active={tab==='ASSIGNMENT'}><DriverAssignment driver={driver} legacyChoices={legacyChoices} onSaved={onSaved} onReadbackPending={setBlocked}/ ></WorkspaceTaskPane>{!driver.isOwner&&<WorkspaceTaskPane active={tab==='CONTACT'}><DriverContact driver={driver} reload={onSaved} onRemoved={onBack}/ ></WorkspaceTaskPane>}<WorkspaceTaskPane active={tab==='DOCUMENTS'}><Documents embedded scope={{kind:'ENTITY',subjectKind:'DRIVER',id:driver.id}}/></WorkspaceTaskPane></>;
}
function VehiclePager({page,pageCount,disabled,onPage}:{page:number;pageCount:number;disabled:boolean;onPage:(page:number)=>void}){
 const {t}=useLanguage();
 if(pageCount<=1)return null;
 return <View style={fleetStyles.pager}><Copy>{t('Page {page} of {pages}',{page,pages:pageCount})}</Copy>
  <View style={fleetStyles.mapActions}><Button compact secondary message="Previous page" disabled={disabled||page<=1} onPress={()=>onPage(page-1)}/><Button compact secondary message="Next page" disabled={disabled||page>=pageCount} onPress={()=>onPage(page+1)}/></View>
 </View>;
}
const fleetStyles=StyleSheet.create({
 mapActions:{flexDirection:'row',flexWrap:'wrap',gap:8},
 pager:{gap:8,paddingTop:6},
 rosterFilters:{gap:6,padding:12,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface},
 filterLabel:{color:palette.ink,fontSize:13,fontWeight:'700',textAlign:'center'},
 filterChoices:{flexDirection:'row',gap:6},
 rosterSpace:{flexDirection:'row',minHeight:44,alignItems:'center',justifyContent:'space-between',gap:8},
 filterChoice:{flex:1,minWidth:0,minHeight:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:palette.border,borderRadius:8,padding:6},
 filterSelected:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
 vehicleNumber:{fontWeight:'700',color:palette.blue},contextActions:{flexDirection:'row',flexWrap:'wrap',gap:8},contextItem:{flexBasis:125,flexGrow:1},heading:{fontSize:18,fontWeight:'700',color:palette.ink,marginTop:6},summary:{flexDirection:'row',alignItems:'center',gap:10,padding:14,minHeight:88,borderBottomWidth:1,borderBottomColor:palette.border},thumbnail:{width:68,height:58},identity:{flex:1,minWidth:0,gap:3},name:{fontSize:16,lineHeight:22,fontWeight:'700',color:palette.ink},meta:{fontSize:12,lineHeight:18,color:palette.muted},facts:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:3},fact:{fontSize:11,fontWeight:'600',color:palette.ink,backgroundColor:palette.blueSoft,borderRadius:6,paddingHorizontal:7,paddingVertical:3},driverIcon:{width:42,height:42,borderRadius:12,backgroundColor:palette.blueSoft,alignItems:'center',justifyContent:'center'}});
function choiceLabel(truck:VehicleChoice){return [`${truck.make} ${truck.model}`,truck.platformNumber,truck.plate].filter(Boolean).join(' · ');}
function AssignmentVehicleChoices({busy,onChoose}:{busy:boolean;onChoose:(truck:VehicleChoice|null)=>void}){
 const [draft,setDraft]=useState(''),[search,setSearch]=useState({query:'',page:1});
 const params=new URLSearchParams({view:'choices',truckPage:String(search.page),vehicleQuery:search.query});
 const query=useAccountQuery<{choices:VehicleChoice[];page:number;pageCount:number}>(`/api/mobile/fleet?${params}`);
 const apply=()=>setSearch({query:fleetRosterFilters({query:draft}).query,page:1});
 return <View style={fleetStyles.pager}>
  <Field message="Search vehicles" value={draft} maxLength={80} returnKeyType="search" editable={!busy} onChangeText={setDraft} onSubmitEditing={apply}/>
  <View style={fleetStyles.mapActions}><Button compact secondary message="Search" onPress={apply} disabled={busy}/>{!!search.query&&<Button compact secondary message="Clear search" onPress={()=>{setDraft('');setSearch({query:'',page:1});}} disabled={busy}/>}</View>
  <Button secondary message="No vehicle" disabled={busy} onPress={()=>onChoose(null)}/>
  {query.loading&&<LoadingSkeleton layout="list"/>}
  <ErrorText message={query.error}/>{!!query.error&&<Button compact secondary message="Try again" busy={query.refreshing} disabled={busy} onPress={()=>void query.reload()}/>}
  {query.data?.choices.length===0&&<Copy message={search.query?'No vehicles match your filters.':'No vehicles added yet.'}/>}
  {query.data?.choices.map(item=><Button key={item.id} secondary label={choiceLabel(item)} disabled={busy} onPress={()=>onChoose(item)}/>)}
  {query.data&&<VehiclePager page={query.data.page} pageCount={query.data.pageCount} disabled={busy||query.refreshing} onPage={page=>setSearch(current=>({...current,page}))}/>}
 </View>;
}
function DriverAssignment({ driver, legacyChoices, onSaved, onReadbackPending }: { driver: Driver; legacyChoices?:VehicleChoice[]; onSaved: () => Promise<void>; onReadbackPending:(pending:boolean)=>void }) {
 const {t}=useLanguage();
 const account = useAccount(),lock=useRef(false); const [saved,setSaved]=useState(false),[editing,setEditing]=useState(false),[vehicleId, setVehicleId] = useState(driver.vehicleId), [capacity, setCapacity] = useState(driver.canManageCapacity), [tracking, setTracking] = useState(driver.canManageTracking), [busy, setBusy] = useState(false), [error, setError] = useState(''), [choosing, setChoosing] = useState(false);
 const [pickedLabel,setPickedLabel]=useState<string|null>(null);
 const save = async () => { if(lock.current)return;lock.current=true;let persisted=saved;setBusy(true);onReadbackPending(true);setError('');try{if(!persisted){await account.request('/api/mobile/fleet',{action:'ASSIGN_DRIVER',driverId:driver.id,vehicleId,canManageCapacity:driver.isOwner?true:capacity,canManageTracking:driver.isOwner?true:tracking});persisted=true;setSaved(true);}await onSaved();persisted=false;setSaved(false);setEditing(false);}catch(error){setError(persisted?'Your change is saved. Refresh to load the updated details.':error instanceof Error?error.message:'Could not save.');}finally{lock.current=false;setBusy(false);onReadbackPending(persisted);}};
 const assignedTruck=legacyChoices?.find(item=>item.id===driver.vehicleId);
 const assignedLabel=driver.assignedVehicle||(assignedTruck?choiceLabel(assignedTruck):'');
 const choose=(truck:VehicleChoice|null)=>{setVehicleId(truck?.id??'');setPickedLabel(truck?choiceLabel(truck):null);setChoosing(false);};
 const cancel=()=>{if(saved||lock.current)return;setVehicleId(driver.vehicleId);setPickedLabel(null);setCapacity(driver.canManageCapacity);setTracking(driver.canManageTracking);setChoosing(false);setEditing(false);setError('');};
 if(!editing)return <Card><WorkspaceFact message="Assigned vehicle" value={assignedLabel||t('No vehicle assigned')}/>{!driver.isOwner&&<><WorkspaceFact message="Update current capacity" value={t(driver.canManageCapacity?'Allowed':'Not allowed')}/><WorkspaceFact message="Update tracking" value={t(driver.canManageTracking?'Allowed':'Not allowed')}/></>}<Button secondary message="Edit assignment and access" onPress={()=>setEditing(true)}/></Card>;
 return <Card><ErrorText message={error} /><Button secondary disabled={saved} label={(vehicleId&&(pickedLabel||assignedLabel))||t('Assign a vehicle')} busy={busy} onPress={() => setChoosing(value => !value)} />
  {choosing && !saved && (legacyChoices?<><Button secondary message="No vehicle" busy={busy} onPress={()=>choose(null)}/>{legacyChoices.map(item=><Button key={item.id} secondary label={choiceLabel(item)} busy={busy} onPress={()=>choose(item)}/>)}</>:<AssignmentVehicleChoices busy={busy} onChoose={choose}/>)}
  {!driver.isOwner&&<><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Copy message={"Update current capacity"}/><Switch accessibilityLabel={t('Update current capacity')} value={capacity} onValueChange={setCapacity} disabled={busy||saved} /></View>
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Copy message={"Update tracking"}/><Switch accessibilityLabel="Driver can update tracking" value={tracking} onValueChange={setTracking} disabled={busy||saved} /></View>
</>}
  <Button message={saved?"Refresh":"Save assignment and access"} onPress={save} busy={busy}/><Button secondary message="Cancel" busy={busy} disabled={saved} onPress={cancel}/>
 </Card>;
}
