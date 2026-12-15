import Link from 'next/link';
import Image from 'next/image';
import {redirect} from 'next/navigation';
import {ArrowLeft,ArrowRight,Check,Eye,List,Map as MapIcon,KeyRound,Plus,Satellite,Save,Search,Truck,UserRound} from 'lucide-react';
import {Text,Localized} from '@/components/localization';
import {requireUser} from '@/lib/auth';
import {canManageProviderVehicles,getFleetDriverPage,getFleetDriver,getFleetVehiclePage} from '@/lib/fleet.js';
import {pendingFleetInvitations} from '@/lib/fleet-driver-management';
import {fleetReturnPath} from '@/lib/fleet-navigation.js';
import {fleetRosterFilters,fleetRosterParams} from '@/lib/fleet-roster.js';
import {getProviderCapacityWorkspace} from '@/lib/provider-capacity.js';
import {getVerificationCenter} from '@/lib/verification.js';
import {retiredVehiclePage} from '@/lib/lifecycle.js';
import {selectedCapacityLocation} from '@/lib/capacity-location-selection.js';
import {DisplayDate} from '@/components/display-date';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {FleetInvitations,FleetDriverContact} from '@/components/fleet-driver-tools';
import {PageHeader} from '@/components/page-header';
import {StatusPill} from '@/components/status-pill';
import {Flash} from '@/components/flash';
import {Pagination} from '@/components/pagination';
import {VerificationBadges} from '@/components/verification-badges';
import {SubjectDocuments} from '@/components/subject-documents';
import {VehicleLifecycleControl} from '@/components/lifecycle-controls';
import {WorkspaceTaskDialog} from '@/components/workspace-task-dialog';
import {FleetDevices} from './fleet-devices';
import {FleetDispatchMap} from './fleet-dispatch-map';
import {readOwnerFleetMap} from '@/lib/fleet-map-server.js';
import {PracticeEntry} from './practice-entry';
import {FleetVehicleChoices} from './fleet-vehicle-choices';
import styles from './provider-fleet-workspace.module.css';

export async function FleetWorkspace({searchParams,basePath='/app/fleet',embedded=false}:{searchParams:Promise<Record<string,string|undefined>>;basePath?:string;embedded?:boolean}){
 const user=await requireUser();
 if(!canManageProviderVehicles(user))redirect('/app/home');
 const query=await searchParams;
 // Older assignment links retain their exact context without opening every editor.
 const view=query.view==='devices'?'devices':query.view==='drivers'||query.driver||query.vehicle?'drivers':'trucks';
 const driverTask=query.task==='documents'?'documents':query.task==='contact'?'contact':'assignment';
 const [retired,driverResult]=await Promise.all([
  view==='trucks'&&query.scope==='retired'?retiredVehiclePage(user,Number(query.retiredPage||1)):retiredVehiclePage(user,1,1),
  getFleetDriverPage(user,{page:view==='drivers'?query.driverPage:1,pageSize:view==='drivers'?10:1})
 ]);
 const archived=query.scope==='retired'&&retired.total>0;
 const layout=query.layout==='map'&&!archived?'map':'list';
 const roster=fleetRosterFilters({query:query.vehicleQuery,publication:query.publication,space:query.space});
 const filteredByRoster=Boolean(roster.query||roster.publication||roster.space);
 const showVehicleRows=view==='trucks'&&!archived&&layout==='list';
 const targetId=view==='drivers'&&typeof query.vehicle==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(query.vehicle)?query.vehicle:null;
 const [vehicleResult,capacityWorkspace,targetVehicleResult]=await Promise.all([
  getFleetVehiclePage(user,showVehicleRows?{page:query.truckPage,pageSize:10,filters:roster}:{pageSize:1,optionsOnly:true}),
  view==='trucks'&&layout==='map'?getProviderCapacityWorkspace(user):null,
  targetId?getFleetVehiclePage(user,{vehicleId:targetId,pageSize:1,optionsOnly:true}):null
 ]);
 const activeTotal=vehicleResult.activeTotal;
 const singleTruckOccupied=user.provider_operating_model==='SELF_MANAGED_DRIVER'&&activeTotal>0;
 const latest=new Map(vehicleResult.capacities.map((item:{vehicle_id:string})=>[item.vehicle_id,item]));
 const vehicles:any[]=vehicleResult.items,drivers:any[]=driverResult.items;
 const targetVehicle=targetVehicleResult?.items[0];
 let selectedDriver=drivers.find(driver=>driver.id===query.driver);
 if(query.driver&&!selectedDriver){
  try{selectedDriver=await getFleetDriver(user,query.driver);}
  catch(error){
   if(error instanceof Error&&error.message==='FORBIDDEN')redirect('/app/home');
   const unavailable=error instanceof Error&&error.message==='NOT_FOUND';
   return <div className={'page '+styles.page}><PageHeader icon={Truck} title={<Text message="Manage vehicles"/>}/><p className="alert error" role="alert"><Text message={unavailable?'This driver is no longer available in your fleet.':'Unable to load driver details. Try again.'}/></p><Link className="button secondary" href={`${basePath}?view=drivers`}><ArrowLeft aria-hidden="true"/><Text message="Drivers"/></Link></div>;
  }
 }
 const fleetMap=capacityWorkspace?await readOwnerFleetMap(user,capacityWorkspace):[];
 const assignVehicleId=targetVehicle?.id||selectedDriver?.assigned_vehicle_id||'';
 const choicePage=selectedDriver&&driverTask==='assignment'?await getFleetVehiclePage(user,{pageSize:10,optionsOnly:true}):null;
 const assignedChoice=assignVehicleId&&choicePage
  ?choicePage.items.find((vehicle:{id:string})=>vehicle.id===assignVehicleId)
    ??(await getFleetVehiclePage(user,{vehicleId:assignVehicleId,pageSize:1,optionsOnly:true})).items[0]
  :null;
 const baseQuery={layout:layout==='map'?'map':undefined,mapVehicle:query.mapVehicle,truckPage:query.truckPage,driverPage:query.driverPage,vehicle:query.vehicle,
  vehicleQuery:roster.query||undefined,publication:roster.publication||undefined,space:roster.space||undefined};
 const href=(next:Record<string,string|undefined>)=>{
  const params=new URLSearchParams();for(const [key,value]of Object.entries({...baseQuery,...next}))if(value)params.set(key,value);
  return basePath+'?'+params;
 };
 const returnTo=fleetReturnPath(href({view:'drivers',driver:selectedDriver?.id,task:driverTask}));
 function vehicleHref(id:string,view?:string){
  const params=fleetRosterParams(roster,view?query.truckPage:vehicleResult.page);
  if(view)params.set('view',view);
  return `/app/fleet/${id}${params.size?'?'+params:''}`;
 }
 const returnVehicle=targetVehicle?fleetReturnPath(vehicleHref(targetVehicle.id,'details')):returnTo;
 const [invitations,verification]=await Promise.all([
  view==='drivers'?pendingFleetInvitations(user.id):Promise.resolve([]),
  view==='drivers'&&selectedDriver&&driverTask==='documents'?getVerificationCenter(user):Promise.resolve(null)
 ]);
 const rosterFilter=!archived&&(activeTotal>1||filteredByRoster)?<Localized key={JSON.stringify(roster)+layout} as="form" method="get" action={basePath} copy={['aria-label']} aria-label="Filter fleet vehicles" className={styles.rosterFilters}>
     <input type="hidden" name="view" value="trucks"/><input type="hidden" name="layout" value={layout}/>
     <label className="form-group"><Text message="Search vehicles"/><Localized as="input" copy={['placeholder']} type="search" name="vehicleQuery" placeholder="Number, model, driver" defaultValue={roster.query} maxLength={80}/></label>
     <label className="form-group"><Text message="Publication status"/><select name="publication" defaultValue={roster.publication}><option value=""><Text message="Any"/></option><option value="LIVE"><Text message="Live"/></option><option value="DRAFT"><Text message="Draft"/></option></select></label>
     <label className={styles.rosterSpace}><input type="checkbox" name="space" value="REPORTED" defaultChecked={roster.space==='REPORTED'}/><Text message="Reported space only"/></label>
     <div className={styles.rosterActions}><button type="submit" className="button secondary"><Search aria-hidden="true"/><Text message="Filter"/></button>{filteredByRoster?<Link href={href({vehicleQuery:undefined,publication:undefined,space:undefined,truckPage:undefined})} className="button secondary"><Text message="Clear filters"/></Link>:null}</div>
    </Localized>:null;
 const addAction=view==='trucks'&&!singleTruckOccupied?<Link className="button success small" href="/app/fleet/new"><Plus aria-hidden="true"/><Text message="Add vehicle"/></Link>:
  view==='drivers'&&!selectedDriver?<Link className="button success small" href={'/app/fleet/drivers/new?returnTo='+encodeURIComponent(returnTo)}><Plus aria-hidden="true"/><Text message="Add driver"/></Link>:null;
 const showPractice=view==='trucks'&&!activeTotal&&!archived&&!filteredByRoster;
 const actions=showPractice||addAction?<div className={styles.headerActions}>
  {showPractice?<PracticeEntry actorId={user.id} source="fleet"/>:null}
  {addAction}
 </div>:null;
 return <div className={'page '+styles.page}>
  {embedded?actions:<PageHeader icon={Truck} title={<Text message="Manage vehicles"/>} action={actions}/>}
  <Flash error={query.error} success={query.success}/>
  <Localized as="nav" copy={['aria-label']} className={[styles.tabs,styles.vehicleTabs].join(' ')} aria-label="Manage vehicles">
   <Link href={href({view:'trucks',vehicle:undefined})} aria-current={view==='trucks'?'page':undefined}><Truck aria-hidden="true"/><span className={styles.tabLabel}><Text message="Vehicles"/><span className={styles.tabCount}>{activeTotal}</span></span></Link>
   <Link href={href({view:'drivers'})} aria-current={view==='drivers'?'page':undefined}><UserRound aria-hidden="true"/><span className={styles.tabLabel}><Text message="Drivers"/><span className={styles.tabCount}>{driverResult.total}</span></span></Link>
   <Link href={href({view:'devices',vehicle:undefined})} aria-current={view==='devices'?'page':undefined}><Satellite aria-hidden="true"/><span className={styles.tabLabel}><Text message="GPS devices"/></span></Link>
  </Localized>
  {view==='trucks'?<>
   {singleTruckOccupied?<p className="permission-note"><Text message="Retire your active vehicle before adding or restoring another one."/></p>:null}
   {retired.total>0?<div className={styles.scope}><Link href={href({view:'trucks',scope:undefined})} aria-current={!archived?'page':undefined}><Text message="Active"/> · {activeTotal}</Link><Link href={href({view:'trucks',scope:'retired'})} aria-current={archived?'page':undefined}><Text message="Retired vehicles"/> · {retired.total}</Link></div>:null}
   <Localized as="section" copy={['aria-label']} className={[styles.surface,layout==='map'?styles.mapSurface:''].join(' ')} aria-label={archived?'Retired vehicles':'Vehicles'}>
    {!archived?<div className={styles.layoutToolbar}><Localized as="nav" copy={['aria-label']} aria-label="View"><Link className="button secondary small" href={href({layout:undefined,mapVehicle:undefined})} aria-current={layout==='list'?'page':undefined}><List aria-hidden="true"/><Text message="List"/></Link><Link className="button secondary small" href={href({layout:'map'})} aria-current={layout==='map'?'page':undefined}><MapIcon aria-hidden="true"/><Text message="Map"/></Link></Localized>{layout==='map'&&rosterFilter?<WorkspaceTaskDialog title="Filter fleet vehicles" triggerLabel="Filter" icon={<Search aria-hidden="true"/>}>{rosterFilter}</WorkspaceTaskDialog>:null}</div>:null}
    {layout==='list'?rosterFilter:null}
    {layout==='map'?<FleetDispatchMap key={user.id} initial={fleetMap} filters={roster} actorId={user.id} basePath={basePath} initialSelected={query.mapVehicle}/>:<>
    {archived?<div className={styles.rows}>{retired.items.map((truck:any)=><article className={styles.archiveRow} key={truck.id}><div><strong>{truck.make} {truck.model}</strong><span className="meta">{truck.platform_number}</span></div>{!singleTruckOccupied?<VehicleLifecycleControl id={truck.id} retired returnTo={href({view:'trucks',scope:'retired',retiredPage:String(retired.page)})}/>:null}</article>)}</div>:
     vehicles.length?<div className={styles.rows}>{vehicles.map(vehicle=>{
      const cap:any=latest.get(vehicle.id),location=selectedCapacityLocation({selection:vehicle.location_selection,published:cap?.location_updated_at?{area:cap.location_area,updatedAt:cap.location_updated_at}:null,phone:vehicle.driver_location});
      return <article className={styles.truckRow} key={vehicle.id}>
       <Image className={styles.thumbnail} src={vehicleConfigurationImage(vehicle.cargo_configuration||vehicle.category)} alt="" width={88} height={72}/>
       <div className={styles.identity}><strong>{vehicle.make} {vehicle.model}</strong><span>{vehicle.platform_number||vehicle.plate} · <Text message={vehicle.cargo_configuration||vehicle.category}/></span><span className={styles.driver}><UserRound aria-hidden="true"/>{vehicle.assigned_driver?.name||<Text message="No driver assigned"/>}</span></div>
       <div className={styles.location}><strong>{location?.area||<Text message="Location not updated"/>}</strong><span>{location?.updatedAt?<DisplayDate value={location.updatedAt} time/>:<Text message="No location timestamp"/>}</span></div>
       <div className={styles.states}><span className={'status '+(vehicle.publication_status==='LIVE'?'verified':'expired')}><Text message={vehicle.publication_status==='LIVE'?'Live':'Draft'}/></span>{cap?<StatusPill status={cap.status}/>:null}{vehicle.publication_status==='LIVE'&&vehicle.authority?.externallyShareable===false?<span className="meta"><Text message="Private vehicle"/></span>:null}</div>
       <Link href={vehicleHref(vehicle.id)} className="button secondary small"><Eye aria-hidden="true"/><Text message="View vehicle"/></Link>
      </article>;
     })}</div>:<div className={styles.empty}><Truck aria-hidden="true"/><h2><Text message={activeTotal?'No vehicles match your filters.':'No vehicles added yet.'}/></h2>{!activeTotal?<p><Text message="Add the first vehicle before publishing capacity or starting Tracking."/></p>:null}</div>}
    {(archived?retired:vehicleResult).pageCount>1?<Pagination path={basePath} query={{...baseQuery,view:'trucks',scope:archived?'retired':undefined}} page={(archived?retired:vehicleResult).page} pageCount={(archived?retired:vehicleResult).pageCount} total={(archived?retired:vehicleResult).total} pageParam={archived?'retiredPage':'truckPage'}/>:null}
    </>}
   </Localized>
  </>:null}
  {view==='devices'?<section className={styles.surface}><FleetDevices/></section>:null}
  {view==='drivers'?<section className={styles.surface} id="driver-access">
   {selectedDriver?<>
    <Link className={styles.back} href={href({view:'drivers',driver:undefined})}><ArrowLeft aria-hidden="true"/><Text message="Drivers"/></Link>
    <header className={styles.entityHeading}><span className={styles.entityIcon}><UserRound aria-hidden="true"/></span><div><h2>{selectedDriver.name}{selectedDriver.is_owner?<small> · <Text message="You"/></small>:null}</h2><p>{selectedDriver.phone||<Text message="Phone not added"/>}</p></div></header>
    <Localized as="nav" copy={['aria-label']} className={styles.tabs} aria-label="Driver"><Link href={href({view:'drivers',driver:selectedDriver.id})} aria-current={driverTask==='assignment'?'page':undefined}><Text message="Assigned vehicle"/></Link><Link href={href({view:'drivers',driver:selectedDriver.id,task:'documents'})} aria-current={driverTask==='documents'?'page':undefined}><Text message="Driver documents"/></Link>{!selectedDriver.is_owner?<Link href={href({view:'drivers',driver:selectedDriver.id,task:'contact'})} aria-current={driverTask==='contact'?'page':undefined}><Text message="Contact"/></Link>:null}</Localized>
    {driverTask==='documents'?verification?<SubjectDocuments accountId={user.id} center={verification} kind="DRIVER" id={selectedDriver.id} returnTo={returnTo} readOnly/>:null:driverTask==='contact'?!selectedDriver.is_owner?<FleetDriverContact id={selectedDriver.id} name={selectedDriver.name} phone={selectedDriver.phone} returnTo={returnTo}/>:null:<>
     <div className={styles.sectionHeading}><h3><Text message="Assigned vehicle"/></h3><WorkspaceTaskDialog title="Assigned vehicle" triggerLabel="Edit assignment"><form action={'/api/fleet/drivers/'+selectedDriver.id+'/permissions'} method="post" className="stack">
      <input type="hidden" name="returnTo" value={returnVehicle}/>
     {choicePage&&<FleetVehicleChoices key={selectedDriver.id+':'+assignVehicleId} id={'driver-truck-'+selectedDriver.id} initial={choicePage} selected={assignedChoice??null}/>}
      {selectedDriver.is_owner?<><input type="hidden" name="canManageCapacity" value="on"/><input type="hidden" name="canManageTracking" value="on"/></>:<fieldset className={styles.permissions}><legend><Text message="Allowed work"/></legend><label><input type="checkbox" name="canManageCapacity" defaultChecked={Boolean(selectedDriver.can_manage_capacity)}/><Text message="Capacity updates"/></label><label><input type="checkbox" name="canManageTracking" defaultChecked={Boolean(selectedDriver.can_manage_tracking)}/><Text message="Tracking updates"/></label><p className="meta"><Text message="Duty control remains available for an assigned vehicle."/></p></fieldset>}
      <button className="button success"><Save aria-hidden="true"/><Text message="Save driver"/></button>
     </form></WorkspaceTaskDialog></div>
     <div className={styles.assignment}><Truck aria-hidden="true"/><strong>{selectedDriver.assigned_vehicles||<Text message="No vehicle assigned"/>}</strong>{selectedDriver.assigned_vehicle_id?<Link className="button secondary small" href={'/app/fleet/'+selectedDriver.assigned_vehicle_id}><Eye aria-hidden="true"/><Text message="View vehicle"/></Link>:null}</div>
     <h3><Text message="Allowed work"/></h3><div className={styles.access}><span className={selectedDriver.is_owner||selectedDriver.can_manage_capacity?styles.allowed:undefined}>{selectedDriver.is_owner||selectedDriver.can_manage_capacity?<Check aria-hidden="true"/>:<KeyRound aria-hidden="true"/>}<Text message="Capacity updates"/> · <Text message={selectedDriver.is_owner||selectedDriver.can_manage_capacity?'Allowed':'Not allowed'}/></span><span className={selectedDriver.is_owner||selectedDriver.can_manage_tracking?styles.allowed:undefined}>{selectedDriver.is_owner||selectedDriver.can_manage_tracking?<Check aria-hidden="true"/>:<KeyRound aria-hidden="true"/>}<Text message="Tracking updates"/> · <Text message={selectedDriver.is_owner||selectedDriver.can_manage_tracking?'Allowed':'Not allowed'}/></span></div>
     <VerificationBadges badges={selectedDriver.verification_badges} compact label="Driver documents"/><VerificationBadges badges={selectedDriver.truck_verification_badges} compact label="Assigned-vehicle authorization"/>
    </>}
   </>:<>
    {targetVehicle?<p className="alert"><Text message="Assign a driver to {truck}. Choose a driver below and save." values={{truck:targetVehicle.make+' '+targetVehicle.model}}/></p>:null}
    <div className={styles.rows}>{drivers.map(driver=><article className={styles.driverRow} key={driver.id}><span className={styles.entityIcon}><UserRound aria-hidden="true"/></span><div className={styles.identity}><strong>{driver.name}{driver.is_owner?<small> · <Text message="You"/></small>:null}</strong><span>{driver.assigned_vehicles||<Text message="No vehicle assigned"/>}</span></div><span className={styles.phone}>{driver.phone||<Text message="Phone not added"/>}</span><Link className="button secondary small" href={href({view:'drivers',driver:driver.id})}><Text message="Manage"/><ArrowRight aria-hidden="true"/></Link></article>)}</div>
    {!drivers.length?<div className={styles.empty}><UserRound aria-hidden="true"/><h2><Text message="No driver assigned"/></h2><p><Text message="Add a driver, then assign their vehicle. They verify their email when signing in."/></p></div>:null}
    {driverResult.pageCount>1?<Pagination path={basePath} query={{...baseQuery,view:'drivers'}} page={driverResult.page} pageCount={driverResult.pageCount} total={driverResult.total} pageParam="driverPage"/>:null}
    <FleetInvitations invitations={invitations} returnTo={returnTo} showAdd={false}/>
   </>}
  </section>:null}
 </div>;
}
