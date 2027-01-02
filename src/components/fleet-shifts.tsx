'use client';

import React from 'react';
import {createPortal} from 'react-dom';
import Link from 'next/link';
import {ArrowLeft,CalendarDays,Check,ChevronRight,CircleAlert,ClipboardCheck,Clock,MapPin,Plus,RefreshCw} from 'lucide-react';
import {formatClockTime,formatWeekdayDate} from '@/lib/date-calendar.js';
import {fleetCommand,type FleetCommand,type FleetBoard,type FleetShift} from '@/lib/fleet-shifts';
import {managePartnersHref} from '@/lib/partner-workspace.js';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {SurfaceSkeleton} from './loading-state';
import {Text,useTranslation} from './localization';
import {
  assignmentHref,initialPlan,planCommand,shiftConflict,shiftOperations,shiftStatus,
  type PlanDraft,type ShiftScope,
} from '@/lib/fleet-shift-model';
import {ReservationPicker,ShiftPages,ShiftPlan} from './fleet-shift-planner';
import {useFleetShifts} from './use-fleet-shifts';
import styles from './fleet-shifts.module.css';

type Props=({workspaceId:string;groupId?:string;position:'dispatch';reservation?:{vehicleId:string;label:string;operation?:string}}
 |{vehicleId:string;position:'driver'|'fleet'});
type View='list'|'vehicles'|'plan'|'detail'|'cancel';
const titles={list:'Fleet shifts',vehicles:'Select vehicles',plan:'Plan shift',detail:'Shift details',cancel:'Cancel shift'};

function Window({item}:{item:FleetShift}){
 const {locale}=useTranslation();
 const options={timeZone:'Africa/Addis_Ababa'};
 const day=formatWeekdayDate(item.startsAt,locale,options);
 const last=formatWeekdayDate(item.endsAt,locale,options);
 return <span className={styles.window}>
   <time dateTime={item.startsAt}>{day} · {formatClockTime(item.startsAt,locale)}</time>
   {' – '}<time dateTime={item.endsAt}>{last!==day&&last+' · '}{formatClockTime(item.endsAt,locale)} EAT</time>
 </span>;
}

function State({item}:{item:FleetShift}){
 const Icon=item.status==='READY'?Check:item.status==='ISSUE'?CircleAlert:Clock;
 return <span className={styles.state} data-status={item.status}>
  <Icon aria-hidden="true" size={15}/><Text message={shiftStatus[item.status]}/>
 </span>;
}

function DriverAnswer({item,busy,submit}:{item:FleetShift;busy:boolean;submit:(action:FleetCommand)=>void}){
 const [issue,setIssue]=React.useState(item.status==='ISSUE');
 const [readyNote,setReadyNote]=React.useState(item.status==='READY'?item.reply:'');
 const [issueNote,setIssueNote]=React.useState(item.status==='ISSUE'?item.reply:'');
 const reply=issue?issueNote:readyNote;
 const [error,setError]=React.useState('');
 // Retain the revision the driver actually read, even when a poll updates the board.
 const [revision]=React.useState(item.revision);
 const stale=revision!==item.revision;
 function send(){
   if(stale||!item.canReply||busy)return;
   const parsed=fleetCommand.safeParse({action:'REPLY',shiftId:item.id,revision,status:issue?'ISSUE':'READY',reply});
   if(!parsed.success){setError('Describe the issue.');return;}
   submit(parsed.data);
 }
 return <form className={styles.stack} onSubmit={event=>{event.preventDefault();send();}}>
   <fieldset className={styles.fields} disabled={stale||busy}>
     <legend><Text message="Reply"/></legend>
     <div className={styles.pair}>
       <button type="button" aria-pressed={!issue} onClick={()=>{setIssue(false);setError('');}}><Check size={16} aria-hidden="true"/><Text message="Ready"/></button>
       <button type="button" aria-pressed={issue} onClick={()=>{setIssue(true);setError('');}}><CircleAlert size={16} aria-hidden="true"/><Text message="Report an issue"/></button>
     </div>
     <label><span><Text message="Message to dispatcher"/>{!issue&&<small><Text message="(optional)"/></small>}</span>
      <input value={reply} maxLength={140} required={issue} minLength={issue?2:undefined}
        onChange={event=>{(issue?setIssueNote:setReadyNote)(event.target.value);setError('');}}/>
     </label>
   </fieldset>
   {(error||stale)&&<p role="alert"><Text message={stale?shiftConflict:error}/></p>}
   <button type="submit" className="button" disabled={stale||busy||(issue?'ISSUE':'READY')===item.status&&reply.trim()===item.reply}>
     <Text message="Send reply"/>
   </button>
 </form>;
}

function ShiftRecord({board,item}:{board:FleetBoard;item:FleetShift}){
 const vehicle=board.vehicles.find(row=>row.vehicleId===item.vehicleId);
 return <section className={styles.record}>
   <div className={styles.info}><strong>{item.number} · {vehicle?.transporter||item.team}</strong>
    <small>{item.priority==='URGENT'&&<b><Text message="Urgent"/> · </b>}<Text message={shiftOperations[item.operation]}/></small>
   </div>
   <strong className={styles.point}><MapPin size={16} aria-hidden="true"/>{item.point}</strong>
   <Window item={item}/>
   {item.target!==null&&<span><Text message="Pickup goal per vehicle"/> · <strong>{item.target}</strong></span>}
   {item.note&&<p>{item.note}</p>}
   <State item={item}/>
   {item.reply&&<p>{item.reply}</p>}
 </section>;
}

export function FleetShifts(props:Props){
 const {t}=useTranslation();
 const team=props.position==='dispatch';
 const reservation=props.position==='dispatch'?props.reservation:undefined;
 const [preselect,setPreselect]=React.useState(false);
 const scope:ShiftScope=props.position==='dispatch'?{workspaceId:props.workspaceId}:{vehicleId:props.vehicleId};
 const [open,setOpen]=React.useState(false);
 const [view,show]:[View,(value:View)=>void]=React.useState('list' as View);
 const [selected,select]=React.useState('');
 const [cancelRevision,setCancelRevision]=React.useState(0);
 const [requested,setPage]=React.useState(1);
 const [search,setSearch]=React.useState('');
 const [issuesOnly,setIssuesOnly]=React.useState(false);
 const [draft,setDraft]:[PlanDraft,(value:PlanDraft)=>void]=React.useState(()=>initialPlan(Date.now()));
 const [notice,setNotice]=React.useState('');
 const [validation,setValidation]=React.useState('');
 const opener=React.useRef(null as HTMLButtonElement|null);
 const body=React.useRef(null as HTMLDivElement|null);
 const previous=React.useRef(null as HTMLElement|null);
 const focused=React.useRef(false);
 const {board,groups,loadingGroups,request,clear,saving,loading,error,denied}=useFleetShifts(scope,open);
 const shifts=board?.shifts||[];
 const current=shifts.find(row=>row.id===selected);
 const issues=shifts.filter(row=>row.status==='ISSUE').length;
 const canFilterIssues=issues>0&&issues<shifts.length;
 const roster=new Map(board?.vehicles.map(row=>[row.vehicleId,row.transporter]));
 const visible=shifts.filter(row=>(!issuesOnly||!canFilterIssues||row.status==='ISSUE')&&
  [row.point,row.team,row.number,roster.get(row.vehicleId)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const pages=Math.ceil(visible.length/8)||1,page=Math.min(pages,requested);
 const selectedGroup=props.position==='dispatch'?groups.find(row=>row.id===props.groupId):undefined;
 const groupShortcuts=selectedGroup?[selectedGroup,...groups.filter(row=>row!==selectedGroup)]:groups;
 const assign=board&&current?assignmentHref(board,current.vehicleId,current.id):'';

 // The visible badge links to an existing reservation, never a second booking.
 // Only the current authenticated roster can preselect an agreement for it.
 React.useEffect(()=>{
   if(!open||!preselect||!board||!reservation)return;
   setPreselect(false);
   const vehicle=board.vehicles.find(row=>row.vehicleId===reservation.vehicleId);
   if(!board.canPlan)return;
   if(!vehicle){setValidation(shiftConflict);return;}
   const operation=props.position==='dispatch'&&props.groupId?reservation.operation:undefined;
   setDraft({...initialPlan(Date.now()),agreements:[vehicle.agreementId],
    operation:operation==='LOCAL'||operation==='TERMINAL'?operation:'GENERAL'});
   show('vehicles');
 },[open,preselect,board,reservation,props]);

 function reset(){
   setNotice('');setValidation('');show('list');select('');setPage(1);setSearch('');setIssuesOnly(false);
   setDraft(initialPlan(Date.now()));setPreselect(false);previous.current=null;
 }
 function close(){
   // TrackingDetailDialog already blocks manual dismissal during a save.
   // Its browser-background close must also reset our open flag, even then.
   clear();reset();setOpen(false);
 }
 function back(){
   setNotice('');setValidation('');
   if(view==='vehicles'||view==='detail'){show('list');return;}
   if(view==='plan'){show('vehicles');return;}
   if(view==='cancel'){show('detail');return;}
   close();
 }
 React.useEffect(()=>{
   if(!open){focused.current=false;return;}
   if(!focused.current){focused.current=true;return;}
   const node=body.current;
   if(!node)return;
   const dialog=node.closest('dialog');
   if(view==='list'&&previous.current){
     const row=node.querySelector('[data-shift-id="'+selected+'"]')||node.querySelector('[data-plan]');
     if(row instanceof HTMLElement){row.focus();return;}
   }
   if(dialog)dialog.scrollTop=0;
   node.focus({preventScroll:true});
 },[open,view]);
 React.useEffect(()=>{if(denied)reset();},[denied]);
 React.useEffect(()=>{if(!canFilterIssues)setIssuesOnly(false);},[canFilterIssues]);
 function changeView(next:View){
   previous.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   setNotice('');setValidation('');show(next);
 }
 async function send(command:FleetCommand){
   if(saving||!board)return;
   setNotice('');setValidation('');
   if(!await request(command))return;
   const result=command.action==='PLAN'?'Shift sent.':command.action==='CANCEL'?'Shift cancelled.':'Reply sent.';
   reset();setNotice(result);
 }
 function plan(){
   if(!board)return;
   const checked=planCommand(board,draft,Date.now());
   if('error' in checked){setValidation(checked.error);return;}
   void send(checked.command);
 }
 function update(patch:Partial<PlanDraft>){
   setValidation('');setDraft({...draft,...patch});
 }
 const missingSelection=Boolean(board&&draft.agreements.some(id=>!board.vehicles.some(row=>row.agreementId===id)));
 const planning=view==='plan'||view==='vehicles';
 const list=view==='list';
 const disabled=saving||loading;
 const count=team?issues:shifts.length;
 const triggerVisible=team||shifts.length>0;
 return <>
  {reservation?<button type="button" ref={opener} className={styles.trigger} data-dispatch-status="" data-fleet-shifts="reservation"
    aria-label={t('Plan shift')} aria-description={reservation.label} aria-haspopup="dialog" aria-expanded={open}
    onClick={()=>{setPreselect(true);setOpen(true);}}>
     <CalendarDays size={16} aria-hidden="true"/><span>{reservation.label}</span>
     <strong><Text message="Plan shift"/></strong><ChevronRight size={15} aria-hidden="true"/>
  </button>:triggerVisible&&<button ref={opener} type="button" className={styles.trigger}
    data-fleet-shifts={props.position} title={t('Fleet shifts')} aria-label={t('Fleet shifts')}
    aria-haspopup="dialog" aria-expanded={open}
    onClick={()=>setOpen(true)}>
    <CalendarDays size={18} aria-hidden="true"/><strong><Text message="Fleet shifts"/></strong>
    {count>0&&<b>{count}</b>}
  </button>}
  {open&&createPortal(<TrackingDetailDialog title={titles[view]} closeLabel="Close" className={styles.dialog}
    onClose={close} busy={saving} returnFocusRef={opener}
    leadingAction={!list&&<button type="button" className="icon-button" aria-label={t('Back')} disabled={saving} onClick={back}><ArrowLeft aria-hidden="true"/></button>}>
   <div ref={body} tabIndex={-1} className={styles.stack}>
    {error&&<div className={styles.toolbar}><p role="alert"><Text message={error}/></p>
      <button type="button" className="button secondary" disabled={disabled} onClick={()=>void request()}><RefreshCw size={16} aria-hidden="true"/><Text message="Refresh"/></button>
    </div>}
    {notice&&<p role="status" className={styles.notice}><Check size={16} aria-hidden="true"/><Text message={notice}/></p>}
    {list&&validation&&<p role="alert"><Text message={validation}/></p>}
    {!board&&!error&&<SurfaceSkeleton compact/>}
    {board&&list&&<>
      <div className={styles.toolbar}>
       {team&&board.canPlan&&board.vehicles.length>0?<button type="button" data-plan="" className="button small" onClick={()=>{
        setDraft(initialPlan(Date.now()));changeView('vehicles');
       }}><Plus size={17} aria-hidden="true"/><Text message="Plan shift"/></button>:<strong>{shifts.length?<Text message="Shift details"/>:null}</strong>}
       <button type="button" className="button secondary small" disabled={disabled} onClick={()=>{setNotice('');void request();}}>
         <RefreshCw size={16} aria-hidden="true"/><Text message="Refresh"/>
       </button>
      </div>
      {team&&!board.canPlan&&<p><Text message="Your team cannot plan shifts."/></p>}
      {team&&board.canPlan&&!board.vehicles.length?<div className={styles.empty}>
       <CalendarDays size={28} aria-hidden="true"/><p><Text message="Reserve a vehicle with a partner to plan a shift."/></p>
       <Link className="button secondary small" href={managePartnersHref('connections','',board.workspaceId!)}><Text message="Manage partners"/></Link>
      </div>:!shifts.length?<p className={styles.empty}><Text message="No shifts scheduled."/></p>:<>
       {(shifts.length>8||search||canFilterIssues)&&<div className={styles.filters}>
        {(shifts.length>8||search)&&<input type="search" value={search} aria-label={t('Search')} placeholder={t('Search')} onChange={event=>{setSearch(event.target.value);setPage(1);}}/>}
        {canFilterIssues&&<button type="button" aria-pressed={issuesOnly} onClick={()=>{setIssuesOnly(!issuesOnly);setPage(1);}}>
          <CircleAlert size={16} aria-hidden="true"/><Text message="Issue reported"/> · {issues}
        </button>}
       </div>}
       <div className={styles.rows}>
       {visible.slice((page-1)*8,page*8).map(item=><button type="button" className={styles.row} data-shift-id={item.id} key={item.id}
        onClick={()=>{select(item.id);changeView('detail');}}>
        <span className={styles.info}><strong>{team?item.number+' · '+roster.get(item.vehicleId):item.team}</strong>
          <span>{item.priority==='URGENT'&&<b><Text message="Urgent"/> · </b>}{item.point}</span>
          <Window item={item}/><State item={item}/>
        </span><ChevronRight size={17} aria-hidden="true"/>
       </button>)}
       {!visible.length&&<p role="status"><Text message="No matching vehicles."/></p>}
       </div>
       <ShiftPages page={page} pages={pages} choose={setPage}/>
      </>}
    </>}
    {board&&planning&&(!board.canPlan?<p role="alert"><Text message="Your team cannot plan shifts."/></p>:
     view==='vehicles'?<>
      {missingSelection&&<p role="alert"><Text message={shiftConflict}/></p>}
      <ReservationPicker vehicles={board.vehicles} groups={groupShortcuts} loadingGroups={loadingGroups} draft={draft} update={update} busy={saving}
        next={()=>changeView('plan')}/>
     </>:<ShiftPlan vehicles={board.vehicles} draft={draft} update={update} busy={saving||missingSelection}
       error={missingSelection?shiftConflict:validation} back={back} submit={plan}/>)}
    {board&&!list&&!planning&&(!current?<p role="alert"><Text message="This selection is no longer available in this workspace."/></p>:<>
      <ShiftRecord board={board} item={current}/>
      {view==='cancel'&&board.canPlan?current.revision!==cancelRevision?<p role="alert"><Text message={shiftConflict}/></p>:<>
        <strong><Text message="Cancel shift for {number}?" values={{number:current.number}}/></strong>
        <div className={styles.pair}>
         <button type="button" disabled={saving} onClick={back}><Text message="Back"/></button>
         <button type="button" className="button" disabled={saving} onClick={()=>void send({action:'CANCEL',shiftId:current.id,revision:cancelRevision})}>
           <Text message="Cancel shift"/>
         </button>
        </div>
      </>:team&&board.canPlan?<div className={styles.pair}>
         <button type="button" onClick={()=>{setCancelRevision(current.revision);changeView('cancel');}}><Text message="Cancel shift"/></button>
         {assign&&<Link className="button" href={assign}><ClipboardCheck size={16} aria-hidden="true"/><Text message="Assign shipment"/></Link>}
      </div>:current.canReply?<DriverAnswer key={current.id} item={current} busy={saving} submit={send}/>:
       !team&&<small><Text message="Only the assigned driver can reply."/></small>}
    </>)}
   </div>
  </TrackingDetailDialog>,document.body)}
 </>;
}
