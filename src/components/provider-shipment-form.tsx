"use client";
import {DatePicker} from '@/components/date-picker';



import {browserRequest} from '@/lib/browser-request';
import {Text,Localized,useTranslation} from '@/components/localization';
import React from 'react';
import Link from 'next/link';
import { CalendarDays, Check, KeyRound, LoaderCircle, LocateFixed, Mail, MapPin, PackageCheck, Route, Truck } from 'lucide-react';
import { EthiopiaPlaceInput } from './ethiopia-place-input';
import {TrackingShipmentLinks} from './tracking-session-manager';

type Vehicle={id:string;platform_number:string;make:string;model:string;cargo_configuration?:string;category?:string};
type Created={id:string;code:string};

export function ProviderShipmentForm({vehicles,lockVehicleSelection=false,initialVehicleId='',returnTo='',fleetOwner=false}:{vehicles:Vehicle[];lockVehicleSelection?:boolean;initialVehicleId?:string;returnTo?:string;fleetOwner?:boolean}){
  const {t}=useTranslation();const pending=React.useRef(false);
  const initialVehicle=vehicles.find(vehicle=>vehicle.id===initialVehicleId);
  const lockedVehicle=initialVehicle||vehicles[0];
  const [uncertain,setUncertain]=React.useState(false);
  const [created,setCreated]=React.useState(null as Created|null);
  const [error,setError]=React.useState('');
  const [submitting,setSubmitting]=React.useState(false);

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(pending.current||uncertain)return;pending.current=true;setError('');setSubmitting(true);
    try{
      const {response,data:body}=await browserRequest<Created&{error?:string}>('/api/provider-shipments',{method:'POST',body:new FormData(event.currentTarget)});
      if(!response.ok){if(response.status>=500)setUncertain(true);setError(body.error||'Could not start Tracking.');return;}
      if(!body||![body.id,body.code].every(value=>typeof value==='string'&&value.trim()))throw new Error('UNCERTAIN_TRACKING_RESPONSE');
      setCreated(body);
    }catch{setUncertain(true);setError('We could not confirm whether Tracking was created. Check your Tracking list before starting it again.');}
    finally{pending.current=false;setSubmitting(false);}
  }

  if(created)return <section className="tracking-code-reveal" aria-live="polite">
    <div className="tracking-code-reveal-heading"><span><Check aria-hidden="true"/></span><div><p className="eyebrow"><Text message="Tracking started"/></p><h1>{created.code}</h1></div></div>
    <TrackingShipmentLinks shipmentId={created.id} providerOnly/>
    {returnTo?<Link className="button secondary" href={returnTo}><Text message="Manage vehicles"/></Link>:null}
    <Link className="button" href={`/app/provider-shipments/${created.id}`}><Text message="Open Tracking"/></Link>
  </section>;

  return <form onSubmit={submit} className="form-card stack">
    {error?<div className="flash error" role="alert">{t(error)}</div>:null}
    {uncertain?<Link className="button secondary" href="/app/provider-shipments"><Text message="Check my Tracking list"/></Link>:null}
    <section><div className="section-heading-icon"><Truck aria-hidden="true"/><div><h2><Text message="Vehicle and tracking"/></h2><p className="meta"><Text message="Start Tracking once you and your customer have agreed the work."/></p></div></div><div className="form-grid">
      {lockVehicleSelection?<div className="form-group full"><span className="field-label"><Text message="My vehicle"/></span><strong>{lockedVehicle?.make} {lockedVehicle?.model} · {lockedVehicle?.platform_number}</strong><input type="hidden" name="vehicleId" value={lockedVehicle?.id||''}/></div>:<div className="form-group full"><label htmlFor="provider-shipment-vehicle"><Truck aria-hidden="true"/><Text message="Vehicle"/></label><select id="provider-shipment-vehicle" name="vehicleId" required defaultValue={initialVehicle?.id||''}><option value="" disabled><Text message="Choose a vehicle"/></option>{vehicles.map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.platform_number} · {vehicle.make} {vehicle.model} · {vehicle.cargo_configuration||vehicle.category}</option>)}</select></div>}
      <div className="form-group full"><label htmlFor="cargo-summary"><PackageCheck aria-hidden="true"/><Text message="Cargo summary"/></label><Localized as="input" copy={["placeholder"]} id="cargo-summary" name="cargoSummary" minLength={3} maxLength={500} required placeholder="Coffee bags · partial space"/></div>
    </div></section>
    <section><div className="section-heading-icon"><Route aria-hidden="true"/><div><h2><Text message="Route"/></h2><p className="meta"><Text message="Choose recognizable Ethiopian places. Exact loading details are coordinated offline."/></p></div></div><div className="form-grid">
      <div className="form-group"><label htmlFor="shipment-origin"><MapPin aria-hidden="true"/><Text message="Origin"/></label><EthiopiaPlaceInput id="shipment-origin" name="origin" placeRefName="originPlaceRef" required placeholder="Search origin"/></div>
      <div className="form-group"><label htmlFor="shipment-passing"><MapPin aria-hidden="true"/><Text message="Passing through city"/><span className="meta"> <Text message="(optional)"/></span></label><EthiopiaPlaceInput id="shipment-passing" name="passing" placeRefName="passingPlaceRef" placeholder="Search passing-through city"/></div>
      <div className="form-group"><label htmlFor="shipment-destination"><MapPin aria-hidden="true"/><Text message="Destination"/></label><EthiopiaPlaceInput id="shipment-destination" name="destination" placeRefName="destinationPlaceRef" required placeholder="Search destination"/></div>
      <div className="form-group"><label htmlFor="expected-pickup"><CalendarDays aria-hidden="true"/><Text message="Expected pickup"/><span className="meta"><Text message="(optional)"/></span></label><DatePicker id="expected-pickup" name="expectedPickupDate" /></div>
      <div className="form-group"><label htmlFor="expected-delivery"><CalendarDays aria-hidden="true"/><Text message="Expected delivery"/></label><DatePicker id="expected-delivery" name="expectedDeliveryDate" required label="Expected delivery"/></div>
    </div></section>
    <section><div className="section-heading-icon"><Mail aria-hidden="true"/><div><h2><Text message="Shipment owner"/></h2><p className="meta"><Text message={fleetOwner?'Enter the team’s registered email for this shipment only. Leave blank for a direct shipment.':'Add the team now or later for this shipment only. This does not share your vehicle for future work.'}/></p></div></div><div className="form-grid">
      <div className="form-group full"><label htmlFor="customer-email"><Mail aria-hidden="true"/><Text message="Logistics team email"/></label><input id="customer-email" name="customerEmail" type="email" autoComplete="off"/></div>
    </div></section>
    <fieldset className="tracking-mode-choice"><legend><LocateFixed aria-hidden="true"/><Text message="Updates shared with the customer"/></legend><label><input type="radio" name="trackingMode" value="STATUS_ONLY" defaultChecked/><span><strong><Text message="Status only"/></strong><small><Text message="Shares the shipment timeline without Driver location."/></small></span></label><label><input type="radio" name="trackingMode" value="LOCATION_AND_STATUS"/><span><strong><Text message="Status and approximate location"/></strong><small><Text message="The assigned driver shares an approximate location until unloading is approved. This choice stays with the shipment."/></small></span></label></fieldset>
    <button className="button" disabled={submitting||uncertain||!vehicles.length}>{submitting?<LoaderCircle className="spin" aria-hidden="true"/>:<KeyRound aria-hidden="true"/>}{submitting?<Text message="Starting Tracking…"/>:<Text message="Start Tracking"/>}</button>
  </form>;
}
