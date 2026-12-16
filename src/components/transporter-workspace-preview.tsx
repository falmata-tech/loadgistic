'use client';

import React, {type ReactNode} from 'react';
import Link from 'next/link';
import {ArrowLeft, ArrowRight, ChevronRight, EyeOff, MapPin, Network, Route, Satellite, ShieldCheck, Smartphone, Truck, UserRound, Users} from 'lucide-react';
import {CapacityLocationMap, type CapacityMapSignal} from './capacity-location-map';
import {RouteStops} from './route-stops';
import {TransporterPublicViews} from './transporter-public-views';
import {Text, useTranslation} from './localization';
import {transporterPreviewCopy, transporterPreviewRoles, transporterPreviewVehicles, previewCoverage, previewPartners, type PreviewRole, type PreviewVehicle} from '@/lib/transporter-preview';
import styles from './transporter-workspace-preview.module.css';

const views = [
  { id:'fleet', label:'Manage vehicles', icon:Truck },
  { id:'capacity', label:'My capacity', icon:Route },
  { id:'partners', label:'Manage partners', icon:Network },
] as const;
type View = typeof views[number]['id'];
type FleetView = 'vehicles' | 'drivers' | 'devices';

const fleetViews = [
  { id:'vehicles', label:'Vehicles', icon:Truck },
  { id:'drivers', label:'Drivers', icon:Users },
  { id:'devices', label:'GPS devices', icon:Satellite },
] as const;

const signals = [
  { id:'CAPACITY', label:'Current route', icon:Route },
  { id:'PLANNED', label:'Planned route', icon:Route },
  { id:'RECURRING', label:'Preferred coverage', icon:Route },
  { id:'LOCATION', label:'Current location', icon:MapPin },
] as const;
const signup = '/signup?audience=PROVIDER';

function Action({label, href='/login', primary=false}: {label:string;href?:string;primary?:boolean}) {
  return <Link className={primary?'button small':'button secondary small'} href={href}>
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

function FleetPreview({role,vehicles,vehicle,select,openCapacity,actionHref}: {
  role:PreviewRole; vehicles:PreviewVehicle[]; vehicle:PreviewVehicle;
  select:(index:number)=>void;openCapacity:()=>void;actionHref:string;
}) {
  const [tab,setTab]:[FleetView,(value:FleetView)=>void] = React.useState('vehicles');
  const [inspecting,setInspecting] = React.useState(false);
  const current = tab==='devices'&&vehicle.source!=='GPS' ? vehicles.find(item=>item.source==='GPS') : vehicle;
  const entries = tab === 'devices' ? vehicles.filter(item=>item.source === 'GPS') : vehicles;
  const title = tab === 'drivers' ? current?.driver : tab === 'devices' ? 'GPS device' : current?.model;
  const Icon = fleetViews.find(view=>view.id===tab)?.icon ?? Truck;
  const {t} = useTranslation();
  return <>
    {role === 'fleet'?<div className={styles.subnav} role="group" aria-label={t('Vehicle management views')}>
      {fleetViews.map(({id,label,icon:TabIcon})=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>{setTab(id);setInspecting(false);}}>
        <TabIcon aria-hidden="true"/><Text message={label}/>
      </button>)}
    </div>:null}
    <div className={styles.split} data-inspecting={inspecting}>
      <section className={styles.listPane} aria-label={t('Records')}>
        <div className={styles.paneHeading}>
          <h2><Text message={role==='fleet'?fleetViews.find(view=>view.id===tab)!.label:'Your vehicle'}/></h2>
          {(role==='fleet'||tab==='devices')&&<span className={styles.count}>{entries.length}</span>}
        </div>
        {entries.map(item=>{
          const itemIndex = vehicles.indexOf(item);
          return <button type="button" className={styles.record} aria-pressed={current?.number===item.number} key={item.number} onClick={()=>{select(itemIndex);setInspecting(true);}}>
            <span className={styles.iconChip}><Icon aria-hidden="true"/></span>
            <span><strong>{tab==='drivers'?item.driver:tab==='devices'?<Text message="GPS device"/>:item.model}</strong>
              <small>{tab==='drivers'?item.model:item.number}{tab==='vehicles'?<> · <Text message={item.configuration}/></>:null}</small></span>
            <ChevronRight aria-hidden="true"/>
          </button>;
        })}
        {tab==='vehicles'&&role==='fleet'?<Action href={actionHref} label="Add vehicle"/>:null}
        {tab==='drivers'?<Action href={actionHref} label="Add driver"/>:null}
      </section>
      {current&&<section className={styles.detailPane}>
        <button className={styles.back} type="button" onClick={()=>setInspecting(false)}>
          <ArrowLeft aria-hidden="true"/><Text message={fleetViews.find(view=>view.id===tab)!.label}/>
        </button>
        <div className={styles.recordTitle}>
          <span className={styles.iconChip}><Icon aria-hidden="true"/></span>
          <div><h2>{tab==='devices'?<Text message="GPS device"/>:title}</h2><p>{current.number} · {tab==='vehicles'?<Text message={current.configuration}/>:current.model}</p></div>
        </div>
        {tab==='vehicles'&&<>
          <DetailRows rows={[
            {label:'Assigned driver',value:current.driver},
            {label:'Location source',value:<LocationSource source={current.source}/>},
            ...(role!=='driver'?[{label:'Vehicle authority',value:<span className={styles.inline}><ShieldCheck aria-hidden="true"/><Text message="Verified ownership"/></span>}]:[]),
          ]}/>
          <div className={styles.actions}>
            <button className="button secondary small" type="button" onClick={openCapacity}><Text message="View capacity"/><ChevronRight aria-hidden="true"/></button>
            <Action href={actionHref} label="Edit vehicle"/>
          </div>
        </>}
        {tab==='drivers'&&<>
          <DetailRows rows={[
            {label:'Assigned vehicle',value:current.model},
            {label:'Capacity updates',value:<Text message={current.driverReports?'Driver can update':'Fleet manages updates'}/>},
            {label:'Tracking updates',value:<Text message="Driver can update"/>},
          ]}/>
          <Action href={actionHref} label="Edit assignment"/>
        </>}
        {tab==='devices'&&<>
          <DetailRows rows={[{label:'Assigned vehicle',value:current.model},{label:'Location source',value:<LocationSource source="GPS"/>}]}/>
          <p className={styles.note}><Text message="Support sets up the device. Your fleet assigns it to a vehicle."/></p>
          <Action href={actionHref} label="Manage GPS device"/>
        </>}
      </section>}
    </div>
  </>;
}

const PreviewCapacityMap = React.memo(function PreviewCapacityMap({role,vehicle,index,onSelect}: {role:PreviewRole;vehicle:PreviewVehicle;index:number;onSelect:(signal:CapacityMapSignal)=>void}) {
  const data = previewCoverage(role,index);
  const state = vehicle.space===100?'EMPTY':'PARTIAL';
  const usesArea = role==='driver';
  const preferred = [{
    id:'coverage',
    geometry: usesArea?'RADIUS' as const:'ROUTE' as const,
    route_points: usesArea?[]:data.preferred,
    area_boundary: usesArea?data.preferred:[],
    area_center_label: data.location.label,
  }];
  return <CapacityLocationMap center={data.location} radiusKm={data.radius} source={vehicle.source}
        routePoints={data.route} availabilityStatus={state} showLegend={false} showTruckLabel={false} controlsAboveMap
        additionalRoutes={[{id:'next',kind:'leg',route_points:data.planned}]} regularSignals={preferred}
        onSelectSignal={onSelect}/>;
});

function CapacityPreview({role, vehicle, index, actionHref}: {role:PreviewRole;vehicle:PreviewVehicle;index:number;actionHref:string}) {
  const [signal,setSignal]:[CapacityMapSignal,(value:CapacityMapSignal)=>void] = React.useState('CAPACITY');
  const data = previewCoverage(role,index);
  const usesArea = role==='driver';
  const signalTitle = signals.find(item=>item.id===signal)?.label ?? 'Current route';
  const {t} = useTranslation();
  return <div className={styles.capacitySplit}>
    <div className={styles.mapPane}>
      <PreviewCapacityMap role={role} vehicle={vehicle} index={index} onSelect={setSignal}/>
    </div>
    <section className={styles.capacityPanel}>
      <div className={styles.recordTitle}>
        <span className={styles.iconChip}><Truck aria-hidden="true"/></span>
        <div><h2>{vehicle.model}</h2><p>{vehicle.number} · {vehicle.driver}</p>
          {role==='fleet'?<p><Text message={vehicle.driverReports?'Assigned driver can report space':'Fleet manages capacity for this vehicle'}/></p>:null}
        </div>
      </div>
      <div className={styles.signalChoices} role="group" aria-label={t('Capacity details')}>
        {signals.map(({id,label,icon:Icon})=><button type="button" key={id} data-signal={id} aria-pressed={signal===id} onClick={()=>setSignal(id)}>
          <Icon aria-hidden="true"/><Text message={label}/>
        </button>)}
      </div>
      <div className={styles.signalRecord} data-signal={signal} aria-live="polite">
        <h3 className="sr-only"><Text message={signalTitle}/></h3>
        {signal==='CAPACITY'&&<>
          <strong><Text message="{space}% space available" values={{space:vehicle.space}}/></strong>
          <RouteStops labels={data.route.map(point=>point.label)} kind="current" compact/>
        </>}
        {signal==='PLANNED'&&<>
          <strong><Text message="Tomorrow at 8:30 AM"/></strong>
          <p><Text message="60% estimated available"/></p>
          <RouteStops labels={data.planned.map(point=>point.label)} kind="leg" compact/>
        </>}
        {signal==='RECURRING'&&<>
          <strong><Text message={usesArea?'Preferred area':'Preferred route'}/></strong>
          {usesArea?<p>{data.preferred.map(point=>point.label).join(' · ')}</p>:<RouteStops labels={data.preferred.map(point=>point.label)} kind="regular" compact/>}
        </>}
        {signal==='LOCATION'&&<>
          <strong><Text message="Within {distance} km of {place}" values={{distance:data.radius,place:data.location.label}}/></strong>
          <p><LocationSource source={vehicle.source}/></p>
        </>}
      </div>
      <Action href={actionHref} label={signal==='LOCATION'?'Manage location':signal==='PLANNED'?'Edit planned route':signal==='RECURRING'?'Edit preferred coverage':(role==='fleet'?'Manage vehicle capacity':'Publish capacity')} primary/>
    </section>
  </div>;
}

function PartnersPreview({vehicle,actionHref}:{vehicle:PreviewVehicle;actionHref:string}) {
  const [view,setView]:['sharing'|'connections',(value:'sharing'|'connections')=>void] = React.useState('sharing');
  const {t} = useTranslation();
  const visibleCount = vehicle.sharing==='exclusive'?1:vehicle.sharing==='multiple'?2:0;
  return <>
    <div className={styles.subnav} role="group" aria-label={t('Partner management views')}>
      <button type="button" aria-pressed={view==='sharing'} onClick={()=>setView('sharing')}><ShieldCheck aria-hidden="true"/><Text message="Vehicle sharing"/></button>
      <button type="button" aria-pressed={view==='connections'} onClick={()=>setView('connections')}><Network aria-hidden="true"/><Text message="Connections"/></button>
    </div>
    <section className={styles.partners}>
      <div className={styles.recordTitle}>
        <span className={styles.iconChip}>{view==='sharing'?<Truck aria-hidden="true"/>:<Users aria-hidden="true"/>}</span>
        <div><h2>{view==='sharing'?vehicle.model:<Text message="Connected logistics providers"/>}</h2>
          {view==='sharing'?<p>{vehicle.number} · <Text message="Who can see this vehicle"/></p>:null}</div>
      </div>
      <ul className={styles.partnerList}>{previewPartners.map((name,index)=>{
        const shared=index<visibleCount;
        return <li key={name}><strong>{name}</strong><span className={styles.inline}>
          {view==='connections'?<><Network aria-hidden="true"/><Text message="Connected"/></>:shared?<><ShieldCheck aria-hidden="true"/><Text message={vehicle.sharing==='exclusive'?'Exclusive share':'Can see capacity'}/></>:<><EyeOff aria-hidden="true"/><Text message="Not shared"/></>}
        </span></li>;
      })}</ul>
      {view==='sharing'?<>
        <Action href={actionHref} label="Manage vehicle sharing" primary/>
      </>:<Action href={actionHref} label="Invite a logistics provider" primary/>}
    </section>
  </>;
}

export function TransporterWorkspacePreview({workspaceHref}: {workspaceHref?:string}) {
  const [role,setRole]:[PreviewRole,(value:PreviewRole)=>void] = React.useState('fleet');
  const [view,setView]:[View,(value:View)=>void] = React.useState('fleet');
  const [index,setIndex]:[number,(value:number)=>void] = React.useState(0);
  const roleLabel = React.useId();
  const {t} = useTranslation();
  const vehicles = transporterPreviewVehicles[role], vehicle = vehicles[index];
  const fleetHref = workspaceHref ? '/app/home/vehicles' : '/login';
  const capacityHref = workspaceHref ? (role==='fleet'?'/app/home/vehicles':'/app/home') : '/login';
  const partnersHref = workspaceHref ? '/app/network' : '/login';
  function selectRole(next:PreviewRole) {
    if(next===role)return;
    setRole(next);
    setIndex(0);
    setView(next==='fleet'?'fleet':'capacity');
  }
  return <div className={styles.page}>
    <TransporterPublicViews/>
    <header className={styles.intro}>
      <div><h1><Text message={transporterPreviewCopy.headline}/></h1><p><Text message={transporterPreviewCopy.introduction}/></p></div>
      <Action href={workspaceHref ?? signup} label={workspaceHref?'Open your workspace':'Create a transporter account'} primary/>
    </header>
    <section className={styles.workspace} aria-label={t('Transporter workspace preview')}>
      <header className={styles.previewHeader}>
        <div><h2><Text message="Explore the transporter workspace"/></h2><p><Text message="Example workspace · Sign in to make changes"/></p></div>
        <div className={styles.roleChoices} role="group" aria-label={t('Account type')}>
          {transporterPreviewRoles.map(option=><button type="button" key={option.id} aria-pressed={role===option.id} onClick={()=>selectRole(option.id)}>
            <Text message={option.label}/>
          </button>)}
        </div>
        <label className={styles.roleControl} htmlFor={roleLabel}><Text message="Account type"/>
          <select id={roleLabel} value={role} onChange={event=>{
            const next = transporterPreviewRoles.find(option=>option.id===event.target.value);
            if(next)selectRole(next.id);
          }}>
            {transporterPreviewRoles.map(option=><option key={option.id} value={option.id}>{t(option.label)}</option>)}
          </select>
        </label>
      </header>
      <div className={styles.viewNav} role="group" aria-label={t('Transporter workspace views')}>
        {views.map(({id,label,icon:Icon})=><button type="button" key={id} aria-pressed={view===id} onClick={()=>setView(id)}>
          <Icon aria-hidden="true"/><Text message={id==='fleet'&&role!=='fleet'?'Your vehicle':id==='capacity'&&role==='fleet'?'Vehicle capacity':label}/>
        </button>)}
      </div>
      {view==='fleet'&&<FleetPreview key={role} role={role} vehicles={vehicles} vehicle={vehicle} select={setIndex} openCapacity={()=>setView('capacity')} actionHref={fleetHref}/>}
      {view!=='fleet'&&vehicles.length>1?<label className={styles.vehicleControl}><Text message="Choose a vehicle"/>
        <select value={index} onChange={event=>setIndex(Number(event.target.value))}>
          {vehicles.map((item,itemIndex)=><option value={itemIndex} key={item.number}>{item.model} · {item.number}</option>)}
        </select>
      </label>:null}
      {view==='capacity'&&<CapacityPreview key={role} role={role} vehicle={vehicle} index={index} actionHref={capacityHref}/>}
      {view==='partners'&&<PartnersPreview vehicle={vehicle} actionHref={partnersHref}/>}
    </section>
  </div>;
}
