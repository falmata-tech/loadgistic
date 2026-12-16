export const metadata={"title":"Add vehicle","description":"Register a vehicle you own or have permission to operate.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};


import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {ArrowLeft,ShieldCheck,Truck} from 'lucide-react';
import {requireUser} from '@/lib/auth';
import {canManageProviderVehicles} from '@/lib/fleet.js';
import {getProviderCapacityWorkspace} from '@/lib/provider-capacity.js';
import {PageHeader} from '@/components/page-header';
import {Flash} from '@/components/flash';
import {VehicleRegistrationFields} from '@/components/vehicle-registration-fields';
import {FleetRegistrationForm} from '@/components/fleet-registration-form';

export default async function AddFleetTruckPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser();
  if(!canManageProviderVehicles(user))redirect('/app/home');
  const query=await searchParams;
  const vehicles=user.provider_operating_model==='SELF_MANAGED_DRIVER'?(await getProviderCapacityWorkspace(user)).vehicles:[];
  const back=<Link className="button secondary small" href="/app/home/vehicles"><ArrowLeft aria-hidden="true"/><Text message="Manage vehicles"/></Link>;
  if(vehicles.length)return <div className="page vehicle-registration-page">
    <PageHeader icon={Truck} title={<Text message="Add vehicle"/>} action={back}/>
    <section className="card stack">
      <p><Text message="Retire your active vehicle before adding or restoring another one."/></p>
      {vehicles.length===1?<div><Link className="button secondary" href={`/app/fleet/${vehicles[0].id}?view=details`}><Text message="View vehicle"/></Link></div>:null}
    </section>
  </div>;
  const heading='Add vehicle';
  return <div className="page vehicle-registration-page">
    <PageHeader icon={Truck} title={<Text message={heading}/>} subtitle={<Text message="New vehicles start as drafts."/>} action={back}/>
    <Flash error={query.error} success={query.success}/>
    <FleetRegistrationForm kind="vehicle" returnTo="/app/home/vehicles">
      <header><span><Truck aria-hidden="true"/></span><div><h2><Text message="Vehicle details"/></h2><p><Text message="Its Loadgistic vehicle number is created automatically."/></p></div></header>
      <div className="form-grid">
        <fieldset className="form-group full"><legend><Text message="How do you use this vehicle?"/></legend><label className="checkbox-control"><input type="radio" name="useBasis" value="OWNED" required/><Text message="I own this vehicle"/></label><label className="checkbox-control"><input type="radio" name="useBasis" value="FINANCED" required/><Text message="I am buying this vehicle through financing"/></label><label className="checkbox-control"><input type="radio" name="useBasis" value="PERMISSION" required/><Text message="I rent it or have permission to use it"/></label></fieldset>
        <div className="form-group"><label htmlFor="vehicle-make"><Text message="Make"/></label><Localized as="input" copy={["placeholder"]} id="vehicle-make" name="make" minLength={2} maxLength={60} placeholder="Isuzu" autoComplete="off" required/></div>
        <div className="form-group"><label htmlFor="vehicle-model"><Text message="Model"/></label><Localized as="input" copy={["placeholder"]} id="vehicle-model" name="model" minLength={1} maxLength={60} placeholder="NPR" autoComplete="off" required/></div>
        <VehicleRegistrationFields/>
        <div className="form-group full"><label htmlFor="vehicle-plate"><Text message="Plate number"/></label><Localized as="input" copy={["placeholder"]} id="vehicle-plate" name="plate" minLength={2} maxLength={32} placeholder="Record the current plate" autoComplete="off" required/><small><Text message="Only your workspace and authorized Loadgistic staff can see the plate number."/></small></div>
      </div>
      <aside className="vehicle-registration-preview"><span><ShieldCheck aria-hidden="true"/><span><strong><Text message="Registration is not verification"/></strong><small><Text message="Add ownership or authorization documents from Verification after saving."/></small></span></span></aside>
      <p className="meta"><Text message="Take the vehicle live when ready. Assign a driver before publishing available capacity. Document review adds verified badges."/></p>
    </FleetRegistrationForm>
  </div>;
}
