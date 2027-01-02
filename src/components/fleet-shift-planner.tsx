'use client';

import React from 'react';
import {Check,ChevronLeft,ChevronRight,MapPin,Send,Truck} from 'lucide-react';
import {formatWeekdayDate} from '@/lib/date-calendar.js';
import type {FleetVehicle,FleetShift} from '@/lib/fleet-shifts';
import type {DispatchGroup} from '@/lib/business-workspaces/dispatch-groups';
import {DateTimePicker} from './date-picker';
import {Text,useTranslation} from './localization';
import {groupReservations,shiftOperations,type PlanDraft} from '@/lib/fleet-shift-model';
import styles from './fleet-shifts.module.css';

type DraftProps={draft:PlanDraft;update:(patch:Partial<PlanDraft>)=>void;vehicles:FleetVehicle[];busy:boolean};

export function ShiftPages({page,pages,choose}:{page:number;pages:number;choose:(value:number)=>void}){
 const {t}=useTranslation();
 if(pages<2)return null;
 return <div className={styles.pager}>
   <button type="button" className="button secondary icon-button" aria-label={t('Previous page')} disabled={page===1} onClick={()=>choose(page-1)}><ChevronLeft aria-hidden="true"/></button>
   <small aria-live="polite"><Text message="Page {page} of {pages}" values={{page,pages}}/></small>
   <button type="button" className="button secondary icon-button" aria-label={t('Next page')} disabled={page===pages} onClick={()=>choose(page+1)}><ChevronRight aria-hidden="true"/></button>
 </div>;
}

function ReservationDeadline({until}:{until:string}){
 const {locale}=useTranslation();
 return <time dateTime={until}><Text message="Reservation ends {date}" values={{
   date:formatWeekdayDate(until,locale,{time:true,timeZone:'Africa/Addis_Ababa'})+' EAT',
 }}/></time>;
}

export function ReservationPicker({vehicles,draft,update,groups,loadingGroups,busy,next}:DraftProps&{
 groups:DispatchGroup[];loadingGroups:boolean;next:()=>void;
}){
 const [query,setQuery]=React.useState('');
 const [requested,setPage]=React.useState(1);
 const chosen=new Set(draft.agreements);
 const matches=vehicles.filter(vehicle=>(vehicle.number+' '+vehicle.transporter).toLowerCase().includes(query.trim().toLowerCase()));
 const pages=Math.ceil(matches.length/8)||1,page=Math.min(pages,requested);
 const shortcuts=groups.map(group=>({group,ids:groupReservations(vehicles,group)})).filter(item=>item.ids.length);
 const showSearch=vehicles.length>5||Boolean(query);
 const showGroups=loadingGroups||shortcuts.length>0;
 function toggle(id:string){
   if(chosen.has(id))chosen.delete(id);
   else if(chosen.size<50)chosen.add(id);
   update({agreements:[...chosen]});
 }
 function chooseGroup(id:string){
   const row=shortcuts.find(item=>item.group.id===id);
   if(!row)return;
   const operation=row.group.operation;
   update({agreements:row.ids,operation:operation==='LOCAL'||operation==='TERMINAL'?operation:'GENERAL',target:''});
   setQuery('');setPage(1);
 }
 return <div className={styles.stack}>
  {(showGroups||showSearch)&&<div className={styles.columns}>
   {showGroups&&<label><Text message="Select group"/>
    <select value="" onChange={event=>chooseGroup(event.target.value)} disabled={busy||loadingGroups} aria-busy={loadingGroups}>
     <option value="">{loadingGroups?<Text message="Loading dispatch groups…"/>:'—'}</option>
     {shortcuts.map(({group,ids})=><option key={group.id} value={group.id}>{group.name} ({ids.length})</option>)}
    </select>
   </label>}
   {showSearch&&<label><Text message="Search vehicles"/>
    <input type="search" value={query} onChange={event=>{setPage(1);setQuery(event.target.value);}}/>
   </label>}
  </div>}
  <div className={styles.toolbar}>
    <strong aria-live="polite"><Text message="{count} selected" values={{count:chosen.size}}/></strong>
    {chosen.size>0?<button type="button" className={styles.textAction} onClick={()=>update({agreements:[]})}><Text message="Clear selection"/></button>
      :<small><Text message="Select up to 50 vehicles."/></small>}
  </div>
  <div className={styles.rows}>
   {matches.slice((page-1)*8,page*8).map(row=>{
    const selected=chosen.has(row.agreementId);
    return <button key={row.agreementId} type="button" className={styles.row} aria-pressed={selected}
      disabled={busy||(!selected&&chosen.size>=50)} onClick={()=>toggle(row.agreementId)}>
      <span className={styles.info}><strong>{row.number} · {row.transporter}</strong>
        <small><ReservationDeadline until={row.until}/></small>
      </span>
      <span className={styles.check} aria-hidden="true">{selected&&<Check size={16}/>}</span>
    </button>;
   })}
   {!matches.length&&<p role="status"><Text message="No matching vehicles."/></p>}
  </div>
  <ShiftPages page={page} pages={pages} choose={setPage}/>
  <footer className={styles.footer}><button type="button" className="button" disabled={busy||!chosen.size} onClick={next}>
    <Text message="Next"/><ChevronRight size={18} aria-hidden="true"/>
  </button></footer>
 </div>;
}

export function ShiftPlan({vehicles,draft,update,busy,submit,error,back}:DraftProps&{
 submit:()=>void;error:string;back:()=>void;
}){
 const selected=vehicles.filter(row=>draft.agreements.includes(row.agreementId));
 const first=selected.reduce((until:string,row)=>!until||Date.parse(row.until)<Date.parse(until)?row.until:until,'');
 return <form className={styles.stack} onSubmit={event=>{event.preventDefault();submit();}}>
  <button type="button" className={styles.selection} disabled={busy} onClick={back}>
    <Truck size={18} aria-hidden="true"/>
    <span className={styles.info}><strong>{selected.length===1?selected[0].number:<Text message="{count} selected" values={{count:selected.length}}/>}</strong>
      {first&&<small><ReservationDeadline until={first}/></small>}
    </span>
    <ChevronRight size={16} aria-hidden="true"/>
  </button>
  <fieldset className={styles.fields} disabled={busy}>
    <div className={styles.columns}>
      <label><Text message="Dispatch guidance"/>
        <select value={draft.operation} onChange={event=>update({operation:event.target.value as FleetShift['operation'],target:''})}>
          {Object.entries(shiftOperations).map(([value,label])=><option value={value} key={value}><Text message={label}/></option>)}
        </select>
      </label>
      <label><Text message="Priority"/>
        <select value={draft.urgent?'URGENT':'NORMAL'} onChange={event=>update({urgent:event.target.value==='URGENT'})}>
          <option value="NORMAL"><Text message="Normal"/></option><option value="URGENT"><Text message="Urgent"/></option>
        </select>
      </label>
    </div>
    <label><span><MapPin size={16} aria-hidden="true"/><Text message="Reporting point or area"/></span>
      <input required minLength={2} maxLength={100} value={draft.point} onChange={event=>update({point:event.target.value})}/>
    </label>
    <div className={styles.times}>
      <DateTimePicker label="Start" value={draft.starts} onChange={starts=>update({starts})}/>
      <DateTimePicker label="End" value={draft.ends} onChange={ends=>update({ends})}/>
    </div>
    <small><Text message="Times use UTC+3."/></small>
    {draft.operation==='LOCAL'&&<label><span><Text message="Pickup goal per vehicle"/> <small><Text message="(optional)"/></small></span>
      <input type="text" inputMode="numeric" maxLength={2} value={draft.target} onChange={event=>update({target:event.target.value})}/>
    </label>}
    <label><span><Text message="Driver instructions"/> <small><Text message="(optional)"/></small></span>
      <input maxLength={200} value={draft.note} onChange={event=>update({note:event.target.value})}/>
    </label>
  </fieldset>
  <footer className={styles.footer}>{error&&<p role="alert"><Text message={error}/></p>}
   <button type="submit" className="button" disabled={busy||!selected.length}>
    <Send size={17} aria-hidden="true"/><Text message="Send shift"/>
   </button>
  </footer>
 </form>;
}
