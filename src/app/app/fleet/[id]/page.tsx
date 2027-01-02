export const metadata={"title":"Manage vehicle","description":"Manage this vehicle, its assigned driver, documents, capacity and location source.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {Text,Localized} from '@/components/localization';
import {notFound,redirect} from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {ArrowLeft,ChevronRight,Clock3,FileCheck2,Gauge,MapPin,RefreshCw,Satellite,Smartphone,Truck,UserRound} from 'lucide-react';
import {requireUser} from '@/lib/auth';
import {capacityLocationSource,selectedCapacityLocation} from '@/lib/capacity-location-selection.js';
import {locationOutOfDate} from '@/lib/domain.js';
import {locationSourceLabel} from '@/lib/location-source.js';
import {readCapacityReviews} from '@/lib/capacity-reviews';
import {CapacityWorkspaceRetry} from '@/components/capacity-workspace-retry';
import {capacityReadUnavailable,getProviderCapacityWorkspace} from '@/lib/provider-capacity.js';
import {PageHeader} from '@/components/page-header';
import {Flash} from '@/components/flash';
import {CapacityForm} from '@/components/capacity-form';
import {canManageProviderVehicles} from '@/lib/fleet.js';
import {fleetRosterFilters,fleetRosterParams,fleetPublicationLabel} from '@/lib/fleet-roster.js';
import {VehicleLifecycleControl} from '@/components/lifecycle-controls';
import {getVerificationCenter} from '@/lib/verification.js';
import {SubjectDocuments} from '@/components/subject-documents';
import {TruckDetailsEditor} from '@/components/truck-details-editor';
import {TruckAuthorityBadges,TruckPublicationControl,VehicleSharingNotice} from '@/components/truck-authority';
import {TruckLocationSource} from '@/components/fleet-devices';
import {FleetShifts} from '@/components/fleet-shifts';
import {WorkspaceTaskDialog} from '@/components/workspace-task-dialog';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import styles from '@/components/provider-fleet-workspace.module.css';

export default async function FleetTruckPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|undefined>>}){
 const user=await requireUser();
 if(!canManageProviderVehicles(user))redirect('/app/home');
 const [{id},query]=await Promise.all([params,searchParams]);
 const snapshot=await Promise.all([getProviderCapacityWorkspace(user),readCapacityReviews(user.id)])
  .catch((error:unknown)=>capacityReadUnavailable(error));
 if(!snapshot)return <CapacityWorkspaceRetry/>;
 const [workspace,reviews]=snapshot;
 const vehicle:any=workspace.vehicles.find((item:any)=>item.id===id);
 if(!vehicle)notFound();
 const view=['details','documents','location'].includes(query.view||'')?query.view:'signals';
 const verification=view==='documents'?await getVerificationCenter(user):null;
 const sharingRestricted=vehicle.publication_status==='LIVE'&&vehicle.authority?.externallyShareable===false;
 const current:any=workspace.capacities.find((item:any)=>item.vehicle_id===id);
 const option={id:String(vehicle.id),label:String(vehicle.label),make:String(vehicle.make||''),model:String(vehicle.model||''),cargoConfiguration:String(vehicle.cargo_configuration||vehicle.category||''),plate:String(vehicle.plate||''),platformNumber:String(vehicle.platform_number||''),driver:vehicle.assigned_driver||null,driverLocation:vehicle.driver_location||null,locationSelection:vehicle.location_selection,dutyConfigured:vehicle.duty_configuration_available===true,current:current?JSON.parse(JSON.stringify(current)):null};
 const selfAssigned=vehicle.assigned_driver?.id===user.id;
 const source=capacityLocationSource(vehicle.location_selection);
 const SourceIcon=source==='GPS'?Satellite:source==='MOBILE'?Smartphone:MapPin;
 const latestLocation=selectedCapacityLocation({
  selection:vehicle.location_selection,phone:vehicle.driver_location,
  published:current?.location_updated_at?{updatedAt:current.location_updated_at}:null,
 });
 const stale=locationOutOfDate(latestLocation?.updatedAt);
 const roster=fleetRosterFilters({query:query.vehicleQuery,publication:query.publication,space:query.space});
 const context=fleetRosterParams(roster,query.truckPage,{layout:query.layout,selected:query.mapVehicle});
 const fleetPath='/app/home/vehicles'+(context.size?'?'+context:'');
 const vehicleHref=(target:string)=>{
  const params=new URLSearchParams(context);
  if(target!=='signals')params.set('view',target);
  return `/app/fleet/${id}${params.size?'?'+params:''}`;
 };
 const driverParams=new URLSearchParams(context);
 driverParams.set('view','drivers');
 driverParams.set('vehicle',id);
 if(vehicle.assigned_driver?.id)driverParams.set('driver',vehicle.assigned_driver.id);
 return <div className={'page fleet-truck-detail-page '+styles.page}>
  <div className={styles.vehicleTop}>
   <Localized as="link" copy={['aria-label']} className={styles.back} href={fleetPath} aria-label="Manage vehicles">
    <ArrowLeft aria-hidden="true"/><span><Text message="Manage vehicles"/></span>
   </Localized>
   <div className={styles.truckHeading}>
    <Image src={vehicleConfigurationImage(vehicle.cargo_configuration||vehicle.category)} alt="" width={104} height={78}/>
    <PageHeader title={vehicle.make+' '+vehicle.model} subtitle={<>{vehicle.plate||vehicle.platform_number} · <Text message={vehicle.cargo_configuration||vehicle.category}/></>}/>
    <span className={vehicle.publication_status==='LIVE'?'status':'status expired'}><Text message={fleetPublicationLabel(vehicle.publication_status,vehicle.authority?.externallyShareable)}/></span>
   </div>
  </div>
  <Flash error={query.error} success={sharingRestricted&&query.success==='Vehicle is live.'?'Changes saved.':query.success}/>
  <Localized as="nav" copy={['aria-label']} className={`${styles.tabs} ${styles.detailTabs}`} aria-label="Vehicle">
   <Link href={vehicleHref('signals')} aria-current={view==='signals'?'page':undefined}><Gauge aria-hidden="true"/><Text message="Capacity signals"/></Link>
   <Link href={vehicleHref('details')} aria-current={view==='details'?'page':undefined}><Truck aria-hidden="true"/><Text message="Vehicle details"/></Link>
   <Link href={vehicleHref('documents')} aria-current={view==='documents'?'page':undefined}><FileCheck2 aria-hidden="true"/><Text message="Documents"/></Link>
   <Link href={vehicleHref('location')} aria-current={view==='location'?'page':undefined}><MapPin aria-hidden="true"/><Text message="Location source"/></Link>
  </Localized>
  <VehicleSharingNotice hidden={sharingRestricted&&(view==='details'||view==='signals')} documentsHref={vehicleHref('documents')}/>
  {(view==='details'||view==='signals')&&vehicle.assigned_driver&&<FleetShifts key={id} position="fleet" vehicleId={id}/>}
  {view==='signals'?<>
   <section className={'capacity-home-page fleet-truck-capacity-workspace '+styles.signalMap}><CapacityForm ownsVehicle review={reviews.find(review=>review.vehicleId===id)} vehicles={[option]} initialVehicleId={id} allowDeviceLocation={selfAssigned} lockVehicleSelection showTruckIdentity={false} preferredCoverage={JSON.parse(JSON.stringify(workspace.preferredCoverage))} returnTo={vehicleHref('signals')} locationSourceHref={vehicleHref('location')} canManagePreferredCoverage canUploadPhoto={selfAssigned} canRemovePhoto renderedAt={Date.now()}/></section>
  </>:null}
  {view==='details'?<>
   <section className={styles.surface} aria-labelledby="vehicle-details-heading">
    <h2 id="vehicle-details-heading" className="sr-only"><Text message="Vehicle details"/></h2>
    <div className={styles.detailAction}><TruckDetailsEditor vehicle={vehicle} returnTo={vehicleHref('details')}/></div>
    <div className={styles.assignments}>
     <Localized as="section" copy={['aria-label']} aria-label="Vehicle driver">
      <UserRound aria-hidden="true"/>
      <div><strong>{vehicle.assigned_driver?.name||<Text message="No driver assigned"/>}</strong>
       <Link href={'/app/home/vehicles?'+driverParams}><Text message={vehicle.assigned_driver?'Manage driver':'Assign driver'}/><ChevronRight aria-hidden="true"/></Link>
      </div>
     </Localized>
     <Localized as="section" copy={['aria-label']} aria-label="Location source">
      <SourceIcon aria-hidden="true"/>
      <div><strong><Text message={source?locationSourceLabel(source):'Choose GPS or Phone'}/></strong>
       {stale?<span className={styles.stale}><Clock3 aria-hidden="true"/><Text message="Location out of date"/></span>:null}
       <Link href={vehicleHref('location')}><Text message="Manage location source"/><ChevronRight aria-hidden="true"/></Link>
      </div>
     </Localized>
    </div>
    <dl className={styles.detailFacts}><div><dt><Text message="Vehicle number"/></dt><dd>{vehicle.platform_number}</dd></div><div><dt><Text message="Plate number"/></dt><dd>{vehicle.plate||'—'}</dd></div><div><dt><Text message="Cargo configuration"/></dt><dd><Text message={vehicle.cargo_configuration||vehicle.category}/></dd></div><div><dt><Text message="How do you use this vehicle?"/></dt><dd><Text message={vehicle.use_basis==='OWNED'?'I own this vehicle':vehicle.use_basis==='FINANCED'?'I am buying this vehicle through financing':vehicle.use_basis==='PERMISSION'?'I rent it or have permission to use it':'Not set'}/></dd></div></dl>
    <TruckAuthorityBadges authority={vehicle.authority}/>
    {vehicle.trailer_interchangeable?<div className={styles.sectionHeading}><div><h3><Text message="Attached trailer"/></h3><p className="meta"><Text message={vehicle.cargo_configuration}/></p></div><WorkspaceTaskDialog title="Attached trailer" triggerLabel="Update trailer"><form className="stack" action={'/api/fleet/vehicles/'+id+'/trailer'} method="post"><input type="hidden" name="returnTo" value={vehicleHref('details')}/><label htmlFor="attached-trailer"><Text message="Currently attached trailer"/><select id="attached-trailer" name="cargoConfiguration" defaultValue={vehicle.cargo_configuration}>{(vehicle.supported_trailer_configurations||[]).map((configuration:string)=><option key={configuration} value={configuration}><Text message={configuration}/></option>)}</select></label><button className="button success"><RefreshCw aria-hidden="true"/><Text message="Update trailer"/></button></form></WorkspaceTaskDialog></div>:null}
   </section>
   <TruckPublicationControl vehicleId={id} state={vehicle.publication_status} externallyShareable={vehicle.authority?.externallyShareable} returnTo={vehicleHref('details')}/>
   <section className={styles.lifecycle}><div><h3><Text message="Retire vehicle"/></h3><p><Text message="Retirement removes this vehicle from discovery and ends its current Driver assignment. Resolve active Tracking first; history stays available."/></p></div><VehicleLifecycleControl id={id} returnTo={vehicleHref('details')}/></section>
  </>:null}
  {view==='documents'&&verification?<section className={styles.surface} id="truck-documents"><SubjectDocuments accountId={user.id} center={verification} kind="VEHICLE" id={id} returnTo={vehicleHref('documents')} readOnly/></section>:null}
  {view==='location'?<section className={styles.surface}><TruckLocationSource key={id} vehicleId={id} devicesHref={fleetPath+(context.size?'&':'?')+'view=devices'}/></section>:null}
 </div>;
}
