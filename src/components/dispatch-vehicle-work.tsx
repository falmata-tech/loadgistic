'use client';

import React from 'react';
import {ChevronLeft,ChevronRight,Package,RefreshCw} from 'lucide-react';
import {browserRequest} from '@/lib/browser-request';
import {
  assignmentGroupCheck, assignmentWorkCheck, dispatchCheck, dispatchWorkPageSize,
  lastDispatchWorkPage, operationForSelection, scopedDispatchWork,
  type DispatchFacts, type DispatchWork,
} from '@/lib/business-workspaces/dispatch-groups';
import {displayStatus} from '@/lib/ui';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';
import {SurfaceSkeleton} from './loading-state';
import {dispatchSignal} from '@/lib/dispatch-signals.js';
import {assignmentShift,type FleetShift} from '@/lib/fleet-shifts';
import {useFleetShifts} from './use-fleet-shifts';
import {shiftOperations,shiftStatus} from '@/lib/fleet-shift-model';
import {DispatchReadiness} from './dispatch-readiness';
import {Text,useTranslation} from './localization';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import styles from './dispatch-vehicle-work.module.css';

type Props = {
  workspaceId: string;
  vehicleId: string;
  vehicleNumber?: string;
  groupId?: string;
  shiftId?: string;
  facts?: DispatchFacts;
  inDraft?: boolean;
  onStop?:(mode:'pin'|'depot')=>void;
  vehicleUse?: 'EXCLUSIVE'|'SHARED';
};

// Store only a short-lived page hint. Tracking and Dispatch are separate
// documents, and a return must fetch a new, authorized set of rows.
const returnKey='loadgistic.dispatch-work-return.v1';
function returnPage(scope:string) {
  try {
    const hint=JSON.parse(sessionStorage.getItem(returnKey)||'null');
    sessionStorage.removeItem(returnKey);
    if(hint?.scope!==scope||!Number.isInteger(hint.page)||hint.page<1||hint.page>9999
      ||!Number.isFinite(hint.until)||hint.until<Date.now())return 0;
    const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
    if(document.referrer.startsWith(location.origin+'/app/tracking/')||navigation?.type==='back_forward')return hint.page;
  } catch { /* Browsers can disable tab storage. */ }
  return 0;
}

// Key the whole reader, including its open sheet, by the selected vehicle.
export function DispatchVehicleWork(props:Props) {
  if(props.inDraft&&props.shiftId)return <ShiftWork key={[props.workspaceId,props.vehicleId,props.shiftId].join('/')}
    {...props} shiftId={props.shiftId}/>;
  return <Reader key={props.workspaceId+'/'+props.vehicleId} {...props}/>;
}

function ShiftWork(props:Props&{shiftId:string}){
  const {board,loading,error,request}=useFleetShifts({workspaceId:props.workspaceId},true,false);
  const shift=assignmentShift(board,props.workspaceId,props.vehicleId,props.shiftId);
  return <>
    {shift?<p className={styles.shift}>
      <strong><Text message={shiftOperations[shift.operation]}/> · {shift.point}</strong>
      <span><Text message={shiftStatus[shift.status]}/>{shift.status==='ISSUE'&&' · '+shift.reply}</span>
    </p>:error||board?<button type="button" className={styles.row} disabled={loading} onClick={()=>void request()}>
      <RefreshCw size={16} aria-hidden="true"/>
      <span role="status"><Text message={error||'This shift is no longer available. Check Fleet shifts before assigning.'}/></span>
      <strong><Text message="Refresh"/></strong>
    </button>:<SurfaceSkeleton compact label="Fleet shifts"/>}
    <Reader {...props} groupId={undefined} shiftOperation={shift?.operation}/>
  </>;
}

function Reader({workspaceId,vehicleId,vehicleNumber,groupId,facts,inDraft,vehicleUse,onStop,shiftOperation}:Props&{shiftOperation?:FleetShift['operation']}) {
  const {t}=useTranslation();
  const [work,setWork]:[DispatchWork|null,(value:DispatchWork|null)=>void]=React.useState(null);
  const [error,setError]=React.useState(false);
  const [open,setOpen]=React.useState(false);
  const areaEnded=useTripTimeReached(open?facts?.localArea?.until:undefined);
  useTripTimeReached(inDraft?work?.signals?.operations_until:undefined);
  const [paging,setPaging]=React.useState(false);
  const summary=React.useRef(null as HTMLButtonElement|null);
  const scope=workspaceId+'/'+vehicleId+'/'+(groupId||'');
  const returning=React.useRef(null as number|null);
  const [request,setRequest]=React.useState({page:0});
  React.useEffect(()=>{
    const controller=new AbortController();
    const url='/api/business-workspaces/'+encodeURIComponent(workspaceId)+'/dispatch-groups/vehicles/'+encodeURIComponent(vehicleId);
    if(!inDraft&&returning.current===null)returning.current=returnPage(scope);
    let page=request.page||returning.current||1;
    let busy=false;
    async function load(){
      if(busy||controller.signal.aborted||document.hidden)return;
      busy=true;
      try{
        const path=page===1?url:url+'?page='+page;
        const readPage=()=>browserRequest<{ok:boolean;data:unknown}>(path,{cache:'no-store',signal:controller.signal});
        const {response,data}=await readPage().catch(error=>{
          // Retry this read once on timeout while its vehicle is still selected.
          if(controller.signal.aborted||document.hidden||!(error instanceof Error)||error.message!=='REQUEST_TIMEOUT')throw error;
          return readPage();
        });
        if(controller.signal.aborted)return;
        const result=scopedDispatchWork.safeParse(data?.data);
        if(!response.ok||!data?.ok||!result.success||result.data.workspaceId!==workspaceId||result.data.vehicleId!==vehicleId
          ||(result.data.page??1)!==Math.min(page,lastDispatchWorkPage(result.data.activeCount))){
          throw Error('UNAVAILABLE');
        }
        // Completed jobs can shrink the last page between two reads.
        page=result.data.page??1;
        setWork(result.data);
        setError(false);
        if(returning.current&&result.data.shipments.length)setOpen(true);
      }catch{
        if(!controller.signal.aborted){setWork(null);setOpen(false);setError(true);}
      }finally{
        busy=false;
        if(!controller.signal.aborted){setPaging(false);returning.current=0;}
      }
    }
    // Avoid a fan-out on every marker or every search result.
    void load();
    const timer=setInterval(load,60000);
    document.addEventListener('visibilitychange',load);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',load);};
  },[workspaceId,vehicleId,scope,request,inDraft]);

  if(!work)return error
    ?<button type="button" className={styles.row} onClick={()=>{setError(false);setRequest({page:1});}}>
       <RefreshCw size={16} aria-hidden="true"/><Text message="Could not load shipments."/> <Text message="Try again"/>
     </button>
    :<div className={styles.loading} role="status" aria-label={t('Loading Tracking')}/>;

  const page=work.page??1;
  const pages=lastDispatchWorkPage(work.activeCount);
  const first=(page-1)*dispatchWorkPageSize+1;
  const last=first+work.shipments.length-1;
  function changePage(target:number) {
    if(paging||target<1||target>pages)return;
    setPaging(true);
    setRequest({page:target});
  }
  function rememberPage(event:React.MouseEvent<HTMLAnchorElement>) {
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    try{sessionStorage.setItem(returnKey,JSON.stringify({scope,page,until:Date.now()+900000}));}
    catch{/* The map and links work without a page hint. */}
  }
  // Record IDs only. The destination rechecks the team and vehicle before
  // constructing its own return link, including the current group's scope.
  const origin=new URLSearchParams({fromDispatch:workspaceId,vehicleId});
  if(groupId&&work.groups?.some(group=>group.id===groupId))origin.set('dispatchGroup',groupId);
  const pending=t('{count} pending',{count:work.pendingCount});
  const counts=t('{count} active',{count:work.activeCount})+' · '+pending;
  const operation=shiftOperation??operationForSelection(work,groupId);
  const report=inDraft?dispatchSignal({...work.signals,dispatch_operation:operation}):null;
  const groupCheck=inDraft?assignmentGroupCheck(operation,vehicleUse):'';
  const draftCheck=inDraft?assignmentWorkCheck(work.activeCount,vehicleUse):'';
  const details=<div className={styles.details}>
    {draftCheck&&draftCheck!==groupCheck&&<p className="meta"><Text message={draftCheck}/></p>}
    {!inDraft&&<div>
      <strong>{vehicleNumber||counts}{vehicleNumber&&work.pendingCount>0?' · '+pending:''}</strong>
      {facts&&<p>{t(dispatchCheck(operation,{...facts,stale:facts.stale||areaEnded,activeCount:work.activeCount}))}</p>}
    </div>}
    {pages>1&&<div className={styles.pager} aria-busy={paging}>
      <button type="button" className="button secondary icon-button" disabled={paging||page===1}
        aria-label={t('Previous page')} onClick={()=>changePage(page-1)}><ChevronLeft aria-hidden="true"/></button>
      <span role="status">{first===last
        ?<Text message="{shown} of {total} active shipments" values={{shown:first,total:work.activeCount}}/>
        :<Text message="{first}–{last} of {total} active shipments" values={{first,last,total:work.activeCount}}/>}
      </span>
      <button type="button" className="button secondary icon-button" disabled={paging||page===pages}
        aria-label={t('Next page')} onClick={()=>changePage(page+1)}><ChevronRight aria-hidden="true"/></button>
    </div>}
    {!work.activeCount&&<div><Text message="No active shipments."/></div>}
    {paging?<SurfaceSkeleton compact label="Loading Tracking"/>:work.shipments.map(item=>{
      const cities=[...new Set([item.origin,item.destination].filter(Boolean))].join(' → ');
      const text=<span><strong>{item.reference}</strong> · {t(displayStatus(item.status))}
        {cities&&<small>{cities}</small>}</span>;
      // An in-progress form should not navigate away and lose its draft.
      return inDraft?<div key={item.id}>{text}</div>:
        <a key={item.id} href={'/app/tracking/'+item.id+'?'+origin} onClick={rememberPage}>{text}<ChevronRight aria-hidden="true" size={18}/></a>;
    })}
    {!inDraft&&<a href="/app/business/tracking"><Text message="All team shipments"/><ChevronRight size={18} aria-hidden="true"/></a>}
  </div>;

  return <>
    <button ref={summary} type="button" className={styles.row} data-testid="dispatch-work" aria-haspopup={inDraft?undefined:'dialog'}
      aria-expanded={open} onClick={()=>setOpen(!open)}>
      <Package size={16} aria-hidden="true"/>
      <span>{t('Your team’s shipments')}</span><strong>{counts}</strong>
      <ChevronRight size={16} aria-hidden="true"/>
    </button>
    {report&&<div className={styles.task}>
      <DispatchReadiness reading={report}/>
      {onStop&&<button type="button" aria-haspopup="dialog" onClick={()=>onStop(report.kind==='pickup'?'pin':'depot')}>
        <Text message={report.kind==='pickup'?'Pin delivery stop':'Choose pickup depot'}/><ChevronRight size={16} aria-hidden="true"/>
      </button>}
    </div>}
    {groupCheck&&!report&&<p className="meta"><Text message={groupCheck}/></p>}
    {open&&(inDraft?details:<TrackingDetailDialog title="Your team’s shipments" closeLabel="Close" returnFocusRef={summary} onClose={()=>setOpen(false)}>
      {details}
    </TrackingDetailDialog>)}
  </>;
}
