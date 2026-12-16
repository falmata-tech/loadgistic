'use client';
import React from 'react';
import {ArrowLeft,ArrowRight,Network,Search,Truck} from 'lucide-react';
import {Localized,Text} from './localization';
import {WorkspaceTaskDialog} from './workspace-task-dialog';
import {RemoveBusinessCapacityShare} from './capacity-business-share';
import {CapacityAccountShare,EditAccountShareExclusivity,RemoveAccountCapacityShare,type AccountVehicleGrant} from './capacity-account-share';
import {canonicalVehicleNumber} from '@/lib/vehicle-number.js';
import {capacitySharingLabel} from '@/lib/capacity-sharing';
import type {AccountConnection} from '@/lib/account-directory';
import styles from './vehicle-sharing-board.module.css';

type BusinessGrant={id:string;name:string;handle:string;city:string|null;revision:number;revoked_at:string|null};
export type SharingVehicle={id:string;platform_number:string;make:string;model:string;cargo_configuration:string;driver_name:string|null;sharing_mode:string;external_sharing_permitted?:boolean;business_grants?:BusinessGrant[];account_grants?:AccountVehicleGrant[]};
export function VehicleSharingBoard({vehicles,connections,initialVehicleId}:{vehicles:SharingVehicle[];connections:AccountConnection[];initialVehicleId?:string}){
 const [selectedId,setSelectedId]=React.useState(initialVehicleId||vehicles[0]?.id||''),[query,setQuery]=React.useState('');
 const [inspecting,setInspecting]=React.useState(Boolean(initialVehicleId&&vehicles.some(vehicle=>vehicle.id===initialVehicleId)));
 const [ready,setReady]=React.useState(false);
 const back=React.useRef(null as HTMLButtonElement|null),picker=React.useRef(null as HTMLElement|null);
 const restoreFocus=React.useRef(false);
 React.useEffect(()=>{setReady(true);},[]);
 React.useEffect(()=>{
  if(!ready)return;
  if(inspecting){if(back.current?.getClientRects().length)back.current.focus();return;}
  if(!restoreFocus.current)return;
  restoreFocus.current=false;
  const rows=picker.current?.querySelectorAll('button[data-vehicle-sharing]') as NodeListOf<HTMLButtonElement>|undefined;
  const previous=Array.from(rows||[]).find(button=>button.dataset.vehicleSharing===selectedId);
  (previous||picker.current?.querySelector('input'))?.focus();
 },[ready,inspecting,selectedId]);
 const search=canonicalVehicleNumber(query).toLowerCase();
 const matches=vehicles.filter(vehicle=>`${canonicalVehicleNumber(vehicle.platform_number)} ${vehicle.make} ${vehicle.model} ${vehicle.driver_name||''}`.toLowerCase().includes(search));
 const selected=matches.find(vehicle=>vehicle.id===selectedId)||matches[0];
 const businessGrants=selected?.business_grants?.filter(grant=>!grant.revoked_at)||[];
 const sharingPaused=selected?.external_sharing_permitted===false;
 const accountGrants=selected?.account_grants?.filter(grant=>grant.effective||!grant.revoked_at&&grant.connection_accepted===true&&(sharingPaused||grant.exclusive===true))||[];
 const exclusiveGrant=accountGrants.find(grant=>grant.exclusive===true);
 return <div className={styles.board} data-inspecting={inspecting&&Boolean(selected)}>
  <aside ref={picker} className={styles.picker}><h2><Text message="Choose a vehicle"/></h2><label className={styles.search}><Search aria-hidden="true"/><span className="sr-only"><Text message="Find a vehicle"/></span><Localized as="input" copy={["aria-label","placeholder"]} aria-label="Find a vehicle" value={query} disabled={!ready} onChange={(event:React.ChangeEvent<HTMLInputElement>)=>setQuery(event.target.value)} placeholder="Number, model or driver" maxLength={80}/></label>
   <div className={styles.list}>{matches.map(vehicle=><button className={styles.choice} type="button" key={vehicle.id} data-vehicle-sharing={vehicle.id} aria-pressed={selected?.id===vehicle.id} disabled={!ready} onClick={()=>{setSelectedId(vehicle.id);setInspecting(true);}}><div><strong>{vehicle.platform_number}</strong><span>{vehicle.make} {vehicle.model}</span></div><ArrowRight size={17} aria-hidden="true"/></button>)}{!matches.length?<p className={styles.empty}><Text message="No vehicles match this search."/></p>:null}</div>
  </aside>
  {selected?<article className={styles.detail}>
   <button ref={back} type="button" className={`button secondary small ${styles.back}`} disabled={!ready} onClick={()=>{restoreFocus.current=true;setInspecting(false);}}><ArrowLeft size={16} aria-hidden="true"/><Text message="Back to vehicles"/></button>
   <header className={styles.head}><Truck aria-hidden="true"/><div><h2>{selected.make} {selected.model}</h2><p>{selected.platform_number}{selected.driver_name?` · ${selected.driver_name}`:''}</p><p><Text message={selected.cargo_configuration}/> · <Text message={capacitySharingLabel(selected.sharing_mode)}/></p></div></header>
   {sharingPaused?<p className="permission-note"><Text message="Sharing is paused until this vehicle is live and its required documents are verified."/></p>:exclusiveGrant?null:<div className={styles.actions}><WorkspaceTaskDialog title="Share vehicle" triggerLabel="Share with connection" triggerClassName="button small" icon={<Network aria-hidden="true"/>}><CapacityAccountShare vehicleId={selected.id} connections={connections} grants={selected.account_grants||[]}/></WorkspaceTaskDialog></div>}
   <section className={styles.section}><h3><Text message="Who can see this vehicle"/></h3>{!businessGrants.length&&!accountGrants.length?<p className={styles.empty}><Text message="No private access is active for this vehicle."/></p>:null}
    {accountGrants.map(grant=><div className={styles.grant} key={grant.id}><div><strong>{grant.recipient_name}</strong><span><Text message={grant.exclusive===true?(grant.effective?'Exclusive share':'Exclusive share paused'):'Network connection'}/></span></div><div className={styles.grantActions}>{grant.exclusive===true||!sharingPaused&&grant.effective?<EditAccountShareExclusivity grant={grant} vehicleId={selected.id} sharingPaused={sharingPaused}/>:null}<RemoveAccountCapacityShare grant={grant} vehicleId={selected.id}/></div></div>)}
    {businessGrants.map(grant=><div className={styles.grant} key={grant.id}><div><strong>{grant.name}</strong><span>@{grant.handle}{grant.city?` · ${grant.city}`:''}</span></div><RemoveBusinessCapacityShare grantId={grant.id} revision={grant.revision} vehicleId={selected.id}/></div>)}
   </section>
  </article>:null}
 </div>;
}
