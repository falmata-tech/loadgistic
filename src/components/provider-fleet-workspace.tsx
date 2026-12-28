import Link from 'next/link';
import {NavigationLink} from '@/components/navigation-link';
import Image from 'next/image';
import {redirect} from 'next/navigation';
import {ArrowLeft,ArrowRight,Check,Clock3,Eye,List,Map as MapIcon,KeyRound,Plus,Satellite,Save,Search,Settings2,Smartphone,Truck,UserRound} from 'lucide-react';
import {Text,Localized} from '@/components/localization';
import {requireUser} from '@/lib/auth';
import {canManageProviderVehicles,getFleetDriverPage,getFleetDriver,getFleetVehiclePage} from '@/lib/fleet.js';
import {pendingFleetInvitations} from '@/lib/fleet-driver-management';
import {fleetReturnPath} from '@/lib/fleet-navigation.js';
import {fleetRosterFilters,fleetRosterParams} from '@/lib/fleet-roster.js';
import {capacityReadUnavailable,getProviderCapacityWorkspace} from '@/lib/provider-capacity.js';
import {CapacityWorkspaceRetry} from './capacity-workspace-retry';
import {getVerificationCenter} from '@/lib/verification.js';
import {retiredVehiclePage} from '@/lib/lifecycle.js';
import {locationOutOfDate} from '@/lib/domain.js';
import {locationSourceLabel} from '@/lib/location-source.js';
import {capacityLocationSource,selectedCapacityLocation} from '@/lib/capacity-location-selection.js';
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
import {WorkspaceFilterForm} from './workspace-filter-form';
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
 const [retired,driverResult]=await Promise.all([
  view==='trucks'&&query.scope==='retired'?retiredVehiclePage(user,Number(query.retiredPage||1)):retiredVehiclePage(user,1,1),
  getFleetDriverPage(user,{page:view==='drivers'?query.driverPage:1,pageSize:view==='drivers'?10:1})
 ]);
 const archived=query.scope==='retired'&&retired.total>0;
 const fleet=user.provider_operating_model==='FLEET_TRANSPORTER'||(!user.provider_operating_model&&user.role==='TRANSPORTER'&&Boolean(user.organization_id));
 // Existing paginated links and detail returns open the full roster.
 const mapRequested=query.layout==='map'||(fleet&&query.layout!=='list'&&!query.truckPage);
 const layout=mapRequested&&!archived?'map':'list';
 const roster=fleetRosterFilters({query:query.vehicleQuery,publication:query.publication,space:query.space});
 const filteredByRoster=Boolean(roster.query||roster.publication||roster.space);
 const showVehicleRows=view==='trucks'&&!archived&&layout==='list';
 const targetId=view==='drivers'&&typeof query.vehicle==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(query.vehicle)?query.vehicle.toLowerCase():null;
 const vehicleReads=await Promise.all([
  getFleetVehiclePage(user,showVehicleRows?{page:query.truckPage,pageSize:10,filters:roster}:{pageSize:1,optionsOnly:true}),
  view==='trucks'&&layout==='map'?getProviderCapacityWorkspace(user):null,
  targetId?getFleetVehiclePage(user,{vehicleId:targetId,pageSize:1,optionsOnly:true}):null
 ]).catch((error:unknown)=>capacityReadUnavailable(error));
 if(!vehicleReads)return <CapacityWorkspaceRetry/>;
 const [vehicleResult,capacityWorkspace,targetVehicleResult]=vehicleReads;
 const activeTotal=vehicleResult.activeTotal;
 const singleTruckOccupied=user.provider_operating_model==='SELF_MANAGED_DRIVER'&&activeTotal>0;
 const latest=new Map(vehicleResult.capacities.map((item:{vehicle_id:string})=>[item.vehicle_id,item]));
 const vehicles:any[]=vehicleResult.items,drivers:any[]=driverResult.items;
 const targetVehicle=targetVehicleResult?.items.find((item:{id:string})=>item.id===targetId);
 // A retired vehicle or stale link must not silently open the assignment
 // editor for a different vehicle already driven by the selected person.
 if(view==='drivers'&&query.vehicle!==undefined&&!targetVehicle){
  const context=fleetRosterParams(roster,query.truckPage,{layout,selected:query.mapVehicle});
  return <div className={'page '+styles.page}>
   <PageHeader icon={Truck} title={<Text message="Manage vehicles"/>}/>
   <p className="alert error" role="alert"><Text message="Vehicle unavailable"/></p>
   <Link className={styles.back} href={basePath+(context.size?'?'+context:'')}><ArrowLeft aria-hidden="true"/><Text message="Back to vehicles"/></Link>
  </div>;
 }
 let selectedDriver=drivers.find(driver=>driver.id===query.driver);
 if(query.driver&&!selectedDriver){
  try{selectedDriver=await getFleetDriver(user,query.driver);}
  catch(error){
   if(error instanceof Error&&error.message==='FORBIDDEN')redirect('/app/home');
   const unavailable=error instanceof Error&&error.message==='NOT_FOUND';
   return <div className={'page '+styles.page}><PageHeader icon={Truck} title={<Text message="Manage vehicles"/>}/><p className="alert error" role="alert"><Text message={unavailable?'This driver is no longer available in your fleet.':'Unable to load driver details. Try again.'}/></p><Link className="button secondary" href={`${basePath}?view=drivers`}><ArrowLeft aria-hidden="true"/><Text message="Drivers"/></Link></div>;
  }
 }
 const driverTask=query.task==='documents'?'documents':query.task==='contact'&&!selectedDriver?.is_owner?'contact':'assignment';
 const fleetMap=capacityWorkspace?await readOwnerFleetMap(user,capacityWorkspace):[];
 const assignVehicleId=targetVehicle?.id||selectedDriver?.assigned_vehicle_id||'';
 const choicePage=selectedDriver&&driverTask==='assignment'?await getFleetVehiclePage(user,{pageSize:10,optionsOnly:true}):null;
 const assignedChoice=assignVehicleId&&choicePage
  ?choicePage.items.find((vehicle:{id:string})=>vehicle.id===assignVehicleId)
    ??(await getFleetVehiclePage(user,{vehicleId:assignVehicleId,pageSize:1,optionsOnly:true})).items[0]
  :null;
 const baseQuery={layout:archived?query.layout:layout==='map'?'map':fleet?'list':undefined,mapVehicle:query.mapVehicle,truckPage:query.truckPage,driverPage:query.driverPage,vehicle:query.vehicle,
  vehicleQuery:roster.query||undefined,publication:roster.publication||undefined,space:roster.space||undefined};
 const href=(next:Record<string,string|undefined>)=>{
  const params=new URLSearchParams();for(const [key,value]of Object.entries({...baseQuery,...next}))if(value)params.set(key,value);
  return basePath+'?'+params;
 };
 const returnTo=fleetReturnPath(href({view:'drivers',driver:selectedDriver?.id,task:driverTask}));
 function vehicleHref(id:string,view?:string){
  const params=fleetRosterParams(roster,view?query.truckPage:vehicleResult.page,{layout:fleet||query.layout?layout:undefined,selected:query.mapVehicle});
  params.set('view',view||'details');
  return `/app/fleet/${id}${params.size?'?'+params:''}`;
 }
 const returnVehicle=targetVehicle?fleetReturnPath(vehicleHref(targetVehicle.id,'details')):returnTo;
 const [invitations,verification]=await Promise.all([
  view==='drivers'?pendingFleetInvitations(user.id):Promise.resolve([]),
  view==='drivers'&&selectedDriver&&driverTask==='documents'?getVerificationCenter(user):Promise.resolve(null)
 ]);
 const rosterFilter=!archived&&(activeTotal>1||filteredByRoster)?<WorkspaceFilterForm key={JSON.stringify(roster)+layout} action={basePath} label="Filter fleet vehicles" className={styles.rosterFilters}>
     <input type="hidden" name="view" value="trucks"/><input type="hidden" name="layout" value={layout}/>
     <label className="form-group"><Text message="Search vehicles"/><Localized as="input" copy={['placeholder']} type="search" name="vehicleQuery" placeholder="Number, model, driver" defaultValue={roster.query} maxLength={80}/></label>
     <label className="form-group"><Text message="Publication status"/><select name="publication" defaultValue={roster.publication}><option value=""><Text message="Any"/></option><option value="LIVE"><Text message="Published"/></option><option value="DRAFT"><Text message="Draft"/></option></select></label>
     <label className={styles.rosterSpace}><input type="checkbox" name="space" value="REPORTED" defaultChecked={roster.space==='REPORTED'}/><Text message="Reported space only"/></label>
     <div className={styles.rosterActions}><button type="submit" className="button secondary"><Search aria-hidden="true"/><Text message="Filter"/></button>{filteredByRoster?<NavigationLink href={href({vehicleQuery:undefined,publication:undefined,space:undefined,truckPage:undefined})} className="button secondary"><Text message="Clear filters"/></NavigationLink>:null}</div>
    </WorkspaceFilterForm>:null;
 const addAction=view==='trucks'&&!singleTruckOccupied?<Link className={'button success small '+styles.addVehicle} href="/app/fleet/new"><Plus aria-hidden="true"/><span><Text message="Add vehicle"/></span></Link>:
  view==='drivers'&&!selectedDriver?<Link className={'button success small '+styles.addVehicle} href={'/app/fleet/drivers/new?returnTo='+encodeURIComponent(returnTo)}><Plus aria-hidden="true"/><span><Text message="Add driver"/></span></Link>:null;
 const showPractice=view==='trucks'&&!activeTotal&&!archived&&!filteredByRoster;
 const actions=showPractice||addAction?<div className={styles.headerActions}>
  {showPractice?<PracticeEntry actorId={user.id} source="fleet"/>:null}
  {addAction}
 </div>:null;
 const showMap=view==='trucks'&&layout==='map'&&activeTotal>0;
 const compactHeader=embedded&&((view==='trucks'&&activeTotal>0)||view==='drivers');
 const singleVehicle=!fleet&&view==='trucks'&&activeTotal===1&&driverResult.total<=1&&!archived;
 const listLabel=layout==='list'?'List':filteredByRoster?'Manage vehicles':'All vehicles';
 const listLink=<NavigationLink key="list" className="button secondary small" href={href({layout:'list',mapVehicle:undefined})} aria-current={layout==='list'?'page':undefined}><List aria-hidden="true"/><Text message={listLabel}/></NavigationLink>;
 const filterButton=rosterFilter?<WorkspaceTaskDialog key={JSON.stringify(roster)+layout} closeOnFilterSubmit title="Filter fleet vehicles" triggerLabel="Filter" icon={<Search aria-hidden="true"/>}>{rosterFilter}</WorkspaceTaskDialog>:null;
 return <div className={['page',styles.page,showMap?styles.mapPage:''].join(' ')}>
  {!embedded?<PageHeader icon={Truck} title={<Text message="Manage vehicles"/>} action={actions}/>:!compactHeader?actions:null}
  <Flash error={query.error} success={query.success}/>
  <div className={styles.fleetNavigation} data-navigation-tabs="" data-personal={singleVehicle||undefined}>
  {singleVehicle?<Localized as="nav" copy={['aria-label']} className={styles.personalNavigation} aria-label="Manage vehicles">
   {singleTruckOccupied?<h2><Truck aria-hidden="true"/><Text message="Vehicle"/></h2>:null}
   <WorkspaceTaskDialog title="Drivers & GPS" triggerLabel="Drivers & GPS" icon={<Settings2 aria-hidden="true"/>}>
    <div className={styles.personalTools}>
     <NavigationLink href={href({view:'drivers'})}><UserRound aria-hidden="true"/><Text message="Drivers"/><ArrowRight aria-hidden="true"/></NavigationLink>
     <NavigationLink href={href({view:'devices',vehicle:undefined})}><Satellite aria-hidden="true"/><Text message="GPS devices"/><ArrowRight aria-hidden="true"/></NavigationLink>
    </div>
   </WorkspaceTaskDialog>
  </Localized>:<Localized as="nav" copy={['aria-label']} className={[styles.tabs,styles.vehicleTabs].join(' ')} aria-label="Manage vehicles">
   <NavigationLink href={href({view:'trucks',vehicle:undefined})} aria-current={view==='trucks'?'page':undefined}><Truck aria-hidden="true"/><span className={styles.tabLabel}><Text message="Vehicles"/><span className={styles.tabCount}>{activeTotal}</span></span></NavigationLink>
   <NavigationLink href={href({view:'drivers'})} aria-current={view==='drivers'?'page':undefined}><UserRound aria-hidden="true"/><span className={styles.tabLabel}><Text message="Drivers"/><span className={styles.tabCount}>{driverResult.total}</span></span></NavigationLink>
   <NavigationLink href={href({view:'devices',vehicle:undefined})} aria-current={view==='devices'?'page':undefined}>
    <Satellite aria-hidden="true"/>
    <span className={styles.tabLabel}>
     <span className={styles.gpsFull}><Text message="GPS devices"/></span>
     <span className={styles.gpsShort} aria-hidden="true"><Text message="GPS"/></span>
    </span>
   </NavigationLink>
  </Localized>}
  {compactHeader?actions:null}
  </div>
  {view==='trucks'?<>
   {singleTruckOccupied&&archived?<p className="permission-note"><Text message="Retire your active vehicle before adding or restoring another one."/></p>:null}
   {retired.total>0?<div className={styles.scope}><NavigationLink href={href({view:'trucks',scope:undefined})} aria-current={!archived?'page':undefined}><Text message="Active"/> · {activeTotal}</NavigationLink><NavigationLink href={href({view:'trucks',scope:'retired'})} aria-current={archived?'page':undefined}><Text message="Retired vehicles"/> · {retired.total}</NavigationLink></div>:null}
   <Localized as="section" copy={['aria-label']} className={[styles.surface,showMap?styles.mapSurface:''].join(' ')} aria-label={archived?'Retired vehicles':'Vehicles'}>
    {!archived&&!showMap&&activeTotal>0?<div className={styles.layoutToolbar}>
     <Localized as="nav" copy={['aria-label']} aria-label="View">
      <NavigationLink className="button secondary small" href={href({layout:'map'})}><MapIcon aria-hidden="true"/><Text message="Map"/></NavigationLink>
      {listLink}
     </Localized>
     {filterButton}
     {filteredByRoster?<NavigationLink href={href({vehicleQuery:undefined,publication:undefined,space:undefined,truckPage:undefined})} className="button secondary small"><Text message="Clear filters"/></NavigationLink>:null}
    </div>:null}
    {showMap?<FleetDispatchMap key={user.id} initial={fleetMap} filters={roster} actorId={user.id} basePath={basePath}
      initialSelected={query.mapVehicle} listLink={listLink} filterButton={filterButton}/>:<>
    {archived?<div className={styles.rows}>{retired.items.map((truck:any)=><article className={styles.archiveRow} key={truck.id}><div><strong>{truck.make} {truck.model}</strong><span className="meta">{truck.platform_number}</span></div>{!singleTruckOccupied?<VehicleLifecycleControl id={truck.id} retired returnTo={href({view:'trucks',scope:'retired',retiredPage:String(retired.page)})}/>:null}</article>)}</div>:
     vehicles.length?<div className={styles.rows}>{vehicles.map(vehicle=>{
      const cap:any=latest.get(vehicle.id),location=selectedCapacityLocation({selection:vehicle.location_selection,published:cap?.location_updated_at?{area:cap.location_area,updatedAt:cap.location_updated_at}:null,phone:vehicle.driver_location});
      const source=capacityLocationSource(vehicle.location_selection);
      const SourceIcon=source==='GPS'?Satellite:Smartphone;
      const stale=locationOutOfDate(location?.updatedAt);
      return <article className={styles.truckRow} key={vehicle.id}>
       <Image className={styles.thumbnail} src={vehicleConfigurationImage(vehicle.cargo_configuration||vehicle.category)} alt="" width={88} height={72}/>
       <div className={styles.identity}><strong>{vehicle.make} {vehicle.model}</strong><span>{vehicle.platform_number||vehicle.plate} · <Text message={vehicle.cargo_configuration||vehicle.category}/></span><span className={styles.driver}><UserRound aria-hidden="true"/>{vehicle.assigned_driver?.name||<Text message="No driver assigned"/>}</span>
        {source?<span className={styles.driver}><SourceIcon aria-hidden="true"/><span><Text message="Selected source"/> · <Text message={locationSourceLabel(source)}/></span></span>:null}
       </div>
       <div className={styles.location}>{stale?<span className={styles.stale}><Clock3 aria-hidden="true"/><Text message="Location out of date"/></span>:null}<strong>{location?.area||<Text message="Location not updated"/>}</strong><span>{location?.updatedAt?<DisplayDate value={location.updatedAt} time/>:<Text message="No location timestamp"/>}</span></div>
       <div className={styles.states}><span className={'status '+(vehicle.publication_status==='LIVE'?'verified':'expired')}><Text message={vehicle.publication_status==='LIVE'?'Published':'Draft'}/></span>{cap?<StatusPill status={cap.status}/>:null}{vehicle.publication_status==='LIVE'&&vehicle.authority?.externallyShareable===false?<span className="meta"><Text message="Private vehicle"/></span>:null}</div>
       <Link href={vehicleHref(vehicle.id)} className="button secondary small"><Eye aria-hidden="true"/><Text message="View vehicle"/></Link>
      </article>;
     })}</div>:<div className={styles.empty}><Truck aria-hidden="true"/><h2><Text message={activeTotal?'No vehicles match your filters.':'No vehicles added yet.'}/></h2>{!activeTotal?<p><Text message="Add the first vehicle before publishing capacity or starting Tracking."/></p>:null}</div>}
    {(archived?retired:vehicleResult).pageCount>1?<Pagination path={basePath} query={{...baseQuery,view:'trucks',scope:archived?'retired':undefined}} page={(archived?retired:vehicleResult).page} pageCount={(archived?retired:vehicleResult).pageCount} total={(archived?retired:vehicleResult).total} pageParam={archived?'retiredPage':'truckPage'}/>:null}
    </>}
   </Localized>
  </>:null}
  {view==='devices'?<section className={styles.surface}><FleetDevices/></section>:null}
  {view==='drivers'?<section className={styles.surface} id="driver-access">
   {targetVehicle?<Link className={styles.back} href={vehicleHref(targetVehicle.id,'details')}>
    <ArrowLeft aria-hidden="true"/><span><Text message="Vehicle details"/> · {[targetVehicle.platform_number||targetVehicle.plate,targetVehicle.make,targetVehicle.model].filter(Boolean).join(' ')}</span>
   </Link>:null}
   {selectedDriver?<>
    {!targetVehicle?<Link className={styles.back} href={href({view:'drivers',driver:undefined})}><ArrowLeft aria-hidden="true"/><Text message="Drivers"/></Link>:null}
    <header className={styles.entityHeading}><span className={styles.entityIcon}><UserRound aria-hidden="true"/></span><div><h2>{selectedDriver.name}{selectedDriver.is_owner?<small> · <Text message="You"/></small>:null}</h2><p>{selectedDriver.phone||<Text message="Phone not added"/>}</p></div></header>
    <Localized as="nav" copy={['aria-label']} className={`${styles.tabs} ${styles.driverTabs}`} aria-label="Driver"><NavigationLink href={href({view:'drivers',driver:selectedDriver.id})} aria-current={driverTask==='assignment'?'page':undefined}><Text message="Assigned vehicle"/></NavigationLink><NavigationLink href={href({view:'drivers',driver:selectedDriver.id,task:'documents'})} aria-current={driverTask==='documents'?'page':undefined}><Text message="Driver documents"/></NavigationLink>{!selectedDriver.is_owner?<NavigationLink href={href({view:'drivers',driver:selectedDriver.id,task:'contact'})} aria-current={driverTask==='contact'?'page':undefined}><Text message="Contact"/></NavigationLink>:null}</Localized>
    {driverTask==='documents'?verification?<SubjectDocuments accountId={user.id} center={verification} kind="DRIVER" id={selectedDriver.id} returnTo={returnTo} readOnly/>:null:driverTask==='contact'?!selectedDriver.is_owner?<FleetDriverContact id={selectedDriver.id} name={selectedDriver.name} phone={selectedDriver.phone} returnTo={returnTo}/>:null:<>
     <div className={styles.sectionHeading}><h3><Text message="Assigned vehicle"/></h3><WorkspaceTaskDialog title="Assigned vehicle" triggerLabel="Edit assignment"><form action={'/api/fleet/drivers/'+selectedDriver.id+'/permissions'} method="post" className="stack">
      <input type="hidden" name="returnTo" value={returnVehicle}/>
     {choicePage&&<FleetVehicleChoices key={selectedDriver.id+':'+assignVehicleId} id={'driver-truck-'+selectedDriver.id} initial={choicePage} selected={assignedChoice??null}/>}
      {selectedDriver.is_owner?<><input type="hidden" name="canManageCapacity" value="on"/><input type="hidden" name="canManageTracking" value="on"/></>:<fieldset className={styles.permissions}><legend><Text message="Allowed work"/></legend><label><input type="checkbox" name="canManageCapacity" defaultChecked={Boolean(selectedDriver.can_manage_capacity)}/><Text message="Capacity updates"/></label><label><input type="checkbox" name="canManageTracking" defaultChecked={Boolean(selectedDriver.can_manage_tracking)}/><Text message="Tracking updates"/></label><p className="meta"><Text message="Duty control remains available for an assigned vehicle."/></p></fieldset>}
      <button className="button success"><Save aria-hidden="true"/><Text message="Save driver"/></button>
     </form></WorkspaceTaskDialog></div>
     <div className={styles.assignment}><Truck aria-hidden="true"/><strong>{selectedDriver.assigned_vehicles||<Text message="No vehicle assigned"/>}</strong>{selectedDriver.assigned_vehicle_id&&selectedDriver.assigned_vehicle_id!==targetVehicle?.id?<Link className="button secondary small" href={vehicleHref(selectedDriver.assigned_vehicle_id,'details')}><Eye aria-hidden="true"/><Text message="View vehicle"/></Link>:null}</div>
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
