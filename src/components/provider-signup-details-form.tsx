'use client';

import React from 'react';
import {Text} from '@/components/localization';
import {AtSign,Check,Phone,Truck,UserRound} from 'lucide-react';
import {TRANSPORTER_KINDS,transporterKindLabel} from '@/lib/transporter-kind.js';
import {TRANSPORTER_SIGNUP_GUIDANCE} from '@/lib/transporter-signup-choices.js';
import {PublicHandleInput} from './public-handle-input';

export function ProviderSignupDetailsForm({username=''}:{username?:string}={}){
  const [ready,setReady]=React.useState(false);
  const [transporterType,setTransporterType]=React.useState('');
  const handles=React.useRef({personal:username,fleet:''});
  React.useEffect(()=>setReady(true),[]);
  return <form action="/api/applications" method="post" className="form-card stack provider-setup-form" data-testid="provider-details-form">
    <input type="hidden" name="applicationType" value="TRANSPORT_PROVIDER"/>
    <fieldset className="transporter-type-picker">
      <legend><Text message="Choose your transporter type."/></legend>
      {TRANSPORTER_KINDS.map(type=><label className="transporter-type-option" key={type}>
        <input type="radio" name="transporterType" value={type} checked={transporterType===type} onChange={event=>{
          const handle=event.currentTarget.form?.elements.namedItem('handle');
          if(handle&&handle instanceof HTMLInputElement){
            // Keep the fleet identity separate when someone compares the account types.
            const previous=transporterType==='FLEET_TRANSPORTER'?'fleet':'personal';
            const next=type==='FLEET_TRANSPORTER'?'fleet':'personal';
            if(!transporterType&&next==='fleet'&&handle.value!==username)handles.current.fleet=handle.value;
            else handles.current[previous]=handle.value;
            handle.value=handles.current[next];
          }
          setTransporterType(type);
        }} required disabled={!ready}/>
        <span className="transporter-type-choice" aria-hidden="true"><Check/></span>
        <span><strong><Text message={transporterKindLabel(type)}/></strong><small><Text message={TRANSPORTER_SIGNUP_GUIDANCE[type as keyof typeof TRANSPORTER_SIGNUP_GUIDANCE]}/></small></span>
      </label>)}
    </fieldset>
    <div className="form-grid">
      <div className="form-group full"><label htmlFor="provider-account-name"><UserRound aria-hidden="true"/><Text message="Account name"/></label><input id="provider-account-name" name="accountName" autoComplete="nickname" minLength={1} maxLength={140} required/><small><Text message="Use your name or a name for your transport work."/></small></div>
      <div className="form-group full"><label htmlFor="provider-handle"><AtSign aria-hidden="true"/><Text message="Transporter profile username"/></label><PublicHandleInput id="provider-handle" name="handle" defaultValue={username} aria-describedby="provider-handle-help" required/><small id="provider-handle-help"><Text message={transporterType==='FLEET_TRANSPORTER'?'Choose a separate username for your fleet.':'Use letters, numbers, underscores or hyphens.'}/></small></div>
      <div className="form-group full"><h3><Text message="Account manager"/></h3><small><Text message="Only your first name is shown as Account manager."/></small></div>
      <div className="form-group"><label htmlFor="applicant-first-name"><UserRound aria-hidden="true"/><Text message="First name"/></label><input id="applicant-first-name" name="firstName" autoComplete="given-name" minLength={1} maxLength={100} required/></div>
      <div className="form-group"><label htmlFor="applicant-last-name"><Text message="Last / father name"/></label><input id="applicant-last-name" name="lastName" autoComplete="family-name" maxLength={100}/><small><Text message="Your last or father’s name stays private."/></small></div>
      <div className="form-group"><label htmlFor="application-phone"><Phone aria-hidden="true"/><Text message="Account phone"/></label><input id="application-phone" name="phone" type="tel" autoComplete="tel" aria-describedby="application-phone-help" required/><small id="application-phone-help"><Text message="Private. You can add a contact number to your profile later."/></small></div>
      <div className="form-group full"><label htmlFor="application-note"><Truck aria-hidden="true"/><Text message="About your transport work "/><span className="meta"><Text message="(optional)"/></span></label><textarea id="application-note" name="notes" maxLength={1000} aria-describedby="application-note-help"/><small id="application-note-help"><Text message="Briefly describe the transport services you plan to offer."/></small></div>
    </div>
    {transporterType==='FLEET_TRANSPORTER'?<label className="rich-toggle"><input type="checkbox" name="drivesTruck" disabled={!ready}/><span className="toggle-track"/><Truck aria-hidden="true"/><span><strong><Text message="I drive a vehicle"/></strong><small><Text message="Keep my driving controls on Home."/></small></span></label>:null}
    <button className="button auth-primary-action" type="submit" disabled={!ready}><Truck aria-hidden="true"/><Text message="Create transporter workspace"/></button>
  </form>;
}
