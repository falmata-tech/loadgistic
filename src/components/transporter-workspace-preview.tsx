'use client';

import {ExampleBadge} from '@/components/example-badge';
import React, {type ReactNode} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Gauge, List, Satellite, Settings2, Shield, Smartphone, UserRound, X} from 'lucide-react';
import mapCard from './dispatch-vehicle-card.module.css';
import {CapacityEditDialog} from './capacity-edit-dialog';
import {CapacityTrial,DriverWorkspacePreview} from './driver-workspace-preview';
import {PreviewVehicleSharing,TransporterPartnerPreview} from './preview-vehicle-sharing';
import type {VehicleCardActions} from './public-capacity-map-leaflet';
import {PublicCapacityMap} from './public-capacity-map';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {capacityUpdatePresentation} from '@/lib/domain.js';
import {TransporterPreviewHeader} from './transporter-public-views';
import {Text, useTranslation} from './localization';
import {transporterPreviewRoles, transporterPreviewVehicles, previewRole, previewCoverage, previewSchedule, previewSpaceStatus, previewReservedPercent, type PreviewVehicle} from '@/lib/transporter-preview';
import styles from './transporter-workspace-preview.module.css';

function Action({label, primary=false}: {label:string;primary?:boolean}) {
  return <Link className={primary?'button small':'button secondary small'} href="/login">
    <Text message={label}/><ArrowRight aria-hidden="true"/>
  </Link>;
}

function DetailRows({rows}: {rows:{label:string;value:ReactNode}[]}) {
  return <dl className={styles.factList}>{rows.map(({label,value})=><div key={label}>
    <dt><Text message={label}/></dt><dd>{value}</dd>
  </div>)}</dl>;
}

function LocationSource({source}: {source:PreviewVehicle['source']}) {
  const Icon = source === 'GPS' ? Satellite : Smartphone;
  return <span className={styles.inline}><Icon aria-hidden="true"/><Text message={source === 'GPS' ? 'GPS device' : 'Driver’s phone'}/></span>;
}

// Keep preview records separate from the authenticated fleet feed. The map
// consumes the same route geometry and space estimates in both workspaces.
function previewSignals(now:number) {
  return transporterPreviewVehicles.fleet.map((vehicle,index)=>{
    const {location,radius,route,planned,preferred} = previewCoverage('fleet',index);
    const {starts,ends,plannedStarts,plannedEnds,updated}=previewSchedule(now,index);
    return {
      id:vehicle.number, vehicle_id:vehicle.number, platform_number:vehicle.number,
      provider_name:vehicle.model, cargo_configuration:vehicle.configuration,
      status:previewSpaceStatus(vehicle.space), account_is_demo:true,
      available_percent:vehicle.space, available_percent_reported_at:updated,
      capacity_updated_label:capacityUpdatePresentation(updated).label,
      location_lat:location.lat, location_lng:location.lng, location_area:location.label,
      location_source:vehicle.source, location_precision_km:radius, location_updated_at:updated,
      location_updated_label:capacityUpdatePresentation(updated,{kind:'location'}).label,
      availability_geometry:'ROUTE', current_route_id:vehicle.number+'-current',
      current_route_points:route, journey_start_at:starts, journey_end_at:ends,
      planned_legs:[{route_id:vehicle.number+'-planned',route_points:planned,inquiries:true,
        starts:plannedStarts,ends:plannedEnds,reserved:previewReservedPercent,space_updated_at:updated}],
      recurring_corridors:[{id:'route',geometry:'ROUTE',route_points:preferred}],
    };
  });
}

function VehicleSummary({vehicle,details=false}:{vehicle:PreviewVehicle;details?:boolean}) {
  return <>
    <img className={styles.vehicleArt} src={vehicleConfigurationImage(vehicle.configuration)} alt=""/>
    <span className={styles.summary}>
      <strong>{vehicle.model}<ExampleBadge kind="vehicle"/></strong>
      <small>{vehicle.number} · {details?<Text message={vehicle.configuration}/>:vehicle.driver}</small>
      {!details&&<LocationSource source={vehicle.source}/>}
    </span>
  </>;
}

function FleetRoster({onSelect}:{onSelect:(id:string)=>void}) {
  const {t}=useTranslation();
  return <div className={styles.roster}>
    {transporterPreviewVehicles.fleet.map(item=><button type="button" key={item.number} className={styles.record} onClick={()=>onSelect(item.number)}>
      <VehicleSummary vehicle={item}/>
      <span className={styles.space} aria-label={t('Available space: {percent}%',{percent:item.space})}>{item.space}%</span>
    </button>)}
  </div>;
}

// Match the live fleet's assignment and location source, without passing a
// preview vehicle number or a demo driver to an authenticated editor.
function VehicleDetails({vehicle,onDriver}:{vehicle:PreviewVehicle;onDriver:()=>void}) {
  const gps=vehicle.source==='GPS';
  const SourceIcon=gps?Satellite:Smartphone;
  const sourceAction=gps?'Manage GPS device':'Edit location source';
  return <>
    <div className={styles.vehicle}><VehicleSummary vehicle={vehicle} details/></div>
    <div className={styles.assignments}>
      <button type="button" onClick={onDriver}>
        <UserRound aria-hidden="true"/>
        <span><small><Text message="Assigned driver"/></small><strong>{vehicle.driver}</strong></span>
        <ChevronRight aria-hidden="true"/>
      </button>
      <Link href="/login">
        <SourceIcon aria-hidden="true"/>
        <span><small><Text message={sourceAction}/></small>
          <strong>{gps&&vehicle.gpsLabel?vehicle.gpsLabel:<Text message={gps?'GPS device':'Driver’s phone'}/>}</strong>
        </span>
        <ArrowRight aria-hidden="true"/>
      </Link>
    </div>
    <DetailRows rows={[{label:'Vehicle authority',value:<Text message="Verified ownership"/>}]}/>
    <div className={styles.actions}>
      <Action label="Documents"/>
      <Action label="Edit vehicle" primary/>
    </div>
  </>;
}

const titles = {estimate:'Current capacity',vehicle:'Manage vehicle',driver:'Driver',roster:'Vehicle list',sharing:'Vehicle sharing',capacity:'Capacity signals'};
type Panel = keyof typeof titles;

export function TransporterWorkspacePreview() {
  const {t}=useTranslation();
  const params=useSearchParams();
  const role=previewRole(params.get('role'));
  const partners=params.get('view')==='partners';
  const [selectedId,setSelectedId]=React.useState('');
  const [panel,setPanel]:[Panel|null,(next:Panel|null)=>void]=React.useState(null as Panel|null);
  const vehicles=transporterPreviewVehicles.fleet;
  const selected=vehicles.find(item=>item.number===selectedId);
  const signals=React.useMemo(()=>previewSignals(Date.now()),[]);
  function selectVehicle(number:string) {
    setSelectedId(number);
    setPanel(null);
  }
  function changeRole(value:string){
    const next=transporterPreviewRoles.find(item=>item.id===value);
    if(!next)return;
    const url=new URL(window.location.href);
    url.searchParams.set('role',next.id);
    window.history.replaceState(null,'',url.pathname+url.search+url.hash);
    setPanel(null);
    setSelectedId('');
  }
  // A phone gets a single action row. The same map controls live inside
  // Capacity signals until a specific route or location takes focus.
  function vehicleCard({compact,dismiss,signals,inspecting}:VehicleCardActions){
    if(!selected)return null;
    return <>
      <div className={styles.inspector}>
        <div className={styles.vehicle}>
          <VehicleSummary vehicle={selected}/>
          {compact&&<button type="button" className={mapCard.exit} aria-label={t('Back to map')} onClick={dismiss}><X size={19} aria-hidden="true"/></button>}
        </div>
        <div className={styles.vehicleActions}>
          <button className="button secondary small" type="button" aria-haspopup="dialog" onClick={()=>setPanel('vehicle')}><Settings2 aria-hidden="true"/><Text message="Manage vehicle"/></button>
          <button className="button small" type="button" aria-haspopup="dialog" onClick={()=>setPanel('capacity')}><Gauge aria-hidden="true"/><Text message="Capacity signals"/></button>
        </div>
      </div>
      {!compact&&signals}
      {panel==='capacity'&&!(compact&&inspecting)&&<TrackingDetailDialog title="Capacity signals" closeLabel="Close" onClose={()=>setPanel(null)} className={styles.dialog}>
        <div className={styles.details}>
          {compact?<div className={styles.capacityOverview}>
            <strong>{selected.model} · {selected.number}</strong>
            <span><Text message={selected.driverReports?'Driver can update':'Fleet manages updates'}/></span>
            <b><Text message="Available space: {percent}%" values={{percent:selected.space}}/></b>
          </div>:<>
            <div className={styles.vehicle}><VehicleSummary vehicle={selected}/></div>
            <DetailRows rows={[
              {label:'Available space',value:selected.space+'%'},
              {label:'Capacity updates',value:<Text message={selected.driverReports?'Driver can update':'Fleet manages updates'}/>},
            ]}/>
          </>}
          {compact&&<div className={styles.signalMenu}>{signals}</div>}
          <div className={styles.actions}>
            <button type="button" className="button secondary small" onClick={()=>setPanel('sharing')}><Shield aria-hidden="true"/><Text message="Vehicle sharing"/></button>
            <button type="button" className="button small" onClick={()=>setPanel('estimate')}><Text message="Manage vehicle capacity"/></button>
          </div>
        </div>
      </TrackingDetailDialog>}
    </>;
  }
  const roster=<FleetRoster onSelect={selectVehicle}/>;
  const rolePicker=<label className={styles.roleControl}>
          <span className="sr-only"><Text message="Account type"/></span>
          <span aria-hidden="true" className={styles.roleText}>{t(transporterPreviewRoles.find(item=>item.id===role)!.label)}<ChevronDown size={15}/></span>
          <select value={role} onChange={event=>changeRole(event.target.value)}>
            {transporterPreviewRoles.map(option=><option key={option.id} value={option.id}>{t(option.label)}</option>)}
          </select>
        </label>;
  return <div className={styles.page}>
    <TransporterPreviewHeader view={partners?'partners':'fleet'} role={role}/>
    {partners?<TransporterPartnerPreview role={role} picker={rolePicker} action={<Action label="Manage vehicle sharing" primary/>}/>:
    <section data-preview-map className={styles.workspace} data-solo={role!=='fleet'} aria-label={t('Transporter workspace preview')}>
      {role!=='fleet'?<DriverWorkspacePreview key={role} role={role} picker={rolePicker} sharingHref="/login"/>:<>
      <div data-map-toolbar className={styles.tools}>
        {rolePicker}
        {selected?<button type="button" className={styles.backToRoster} onClick={()=>selectVehicle('')}>
          <ArrowLeft aria-hidden="true"/><Text message="Back to vehicles"/>
        </button>:null}
        <button type="button" className={styles.listButton} aria-label={t('Vehicle list')} aria-haspopup="dialog" onClick={()=>setPanel('roster')}>
          <List aria-hidden="true"/>
          <span className={styles.fullLabel}><Text message="Vehicle list"/></span>
          <span className={styles.shortLabel}><Text message="List"/></span>
        </button>
      </div>
      <div className={styles.stage} data-roster={!selected}>
        <PublicCapacityMap key={role} items={signals} fleetWorkspace viewer={null}
          selectedId={selected?.number??null} onSelect={selectVehicle} onDeselect={()=>setSelectedId('')}
          keepItemsInView workspaceInspector
          signalAction={(kind:string)=><Action
            label={kind==='location'?'Manage location':kind==='leg'?'Edit planned route':kind==='regular'?'Edit preferred coverage':'Manage vehicle capacity'} primary/>}
          dialogMapKey renderVehicleCard={vehicleCard}/>
        {!selected&&<aside className={styles.side}>
          <div className={styles.rosterHeading}>
            <h2><Text message="Vehicles"/> · {vehicles.length}</h2>
            <Action label="Add vehicle"/>
          </div>
          {roster}
        </aside>}
      </div>
      {panel==='estimate'&&selected&&<CapacityEditDialog title="Current capacity"
        truck={selected.model+' · '+selected.number} busy={false} onClose={()=>setPanel('capacity')}>
        <CapacityTrial space={selected.space} href="/login" onCancel={()=>setPanel('capacity')}/>
      </CapacityEditDialog>}
      {panel&&panel!=='capacity'&&panel!=='estimate'&&<TrackingDetailDialog key={panel} title={titles[panel]} closeLabel="Close" onClose={()=>setPanel(null)} className={styles.dialog}>
        {panel==='roster'?<>{roster}<Action label="Add vehicle"/></>:selected&&<div className={styles.details}>
          {panel==='driver'&&<button type="button" className={styles.back} onClick={()=>setPanel('vehicle')}><ArrowLeft aria-hidden="true"/><Text message="Manage vehicle"/></button>}
          {panel==='sharing'&&<button type="button" className={styles.back} onClick={()=>setPanel('capacity')}><ArrowLeft aria-hidden="true"/><Text message="Capacity signals"/></button>}
          {panel==='vehicle'&&<VehicleDetails vehicle={selected} onDriver={()=>setPanel('driver')}/>}
          {panel==='driver'&&<>
            <h3>{selected.driver}<ExampleBadge/></h3>
            <DetailRows rows={[
              {label:'Assigned vehicle',value:selected.model+' · '+selected.number},
              {label:'Capacity updates',value:<Text message={selected.driverReports?'Driver can update':'Fleet manages updates'}/>},
              {label:'Tracking updates',value:<Text message="Driver can update"/>},
            ]}/>
            <Action label="Edit assignment and access" primary/>
          </>}
          {panel==='sharing'&&<>
            <div className={styles.vehicle}><VehicleSummary vehicle={selected}/></div>
            <PreviewVehicleSharing vehicle={selected}/>
            <Action label="Manage vehicle sharing" primary/>
          </>}
        </div>}
      </TrackingDetailDialog>}
      </>}
    </section>}
  </div>;
}
