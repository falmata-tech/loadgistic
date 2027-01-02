'use client';

import React from 'react';
import {browserRequest} from '@/lib/browser-request';
import {dispatchGroupData,type DispatchGroup} from '@/lib/business-workspaces/dispatch-groups';
import type {FleetBoard,FleetCommand} from '@/lib/fleet-shifts';
import {TRACKING_REFRESH_INTERVAL_MS} from '@/lib/tracking-refresh-policy.js';
import {liveBoard,readBoard,shiftConflict,type ShiftScope} from '@/lib/fleet-shift-model';

type Change<T>=(next:T)=>void;
export function useFleetShifts(scope:ShiftScope,open:boolean,includeGroups=true) {
  const {workspaceId,vehicleId}=scope;
  const url='/api/fleet-shifts?'+new URLSearchParams(workspaceId?{workspaceId}:{vehicleId:vehicleId!});
  const [current,setBoard]:[FleetBoard|null,Change<FleetBoard|null>]=React.useState(null as FleetBoard|null);
  const [groups,setGroups]:[DispatchGroup[]|null,Change<DispatchGroup[]|null>]=React.useState(null as DispatchGroup[]|null);
  const [loading,setLoading]=React.useState(false);
  const [saving,setSaving]=React.useState(false);
  const [error,setError]=React.useState('');
  const [denied,setDenied]=React.useState(false);
  const active=React.useRef(null as AbortController|null);
  const writing=React.useRef(false);

  const request=React.useCallback(async(command?:FleetCommand)=>{
    if(writing.current||(!command&&active.current)||document.visibilityState==='hidden')return false;
    active.current?.abort();
    const controller=new AbortController();
    active.current=controller;
    writing.current=Boolean(command);
    if(command)setSaving(true);else setLoading(true);
    try{
      const {response,data}=await browserRequest(url,command
        ?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command),signal:controller.signal}
        :{cache:'no-store',signal:controller.signal});
      if(controller.signal.aborted)return false;
      if([401,403,404].includes(response.status)){
        setBoard(null);setGroups(null);setDenied(true);
        setError('Your team access does not include that page. Contact your workspace admin.');
        return false;
      }
      if(response.status===409){
        setError(shiftConflict);
        setBoard(null);
        return false;
      }
      const board=response.ok&&readBoard(data,scope);
      if(!board)throw Error('INVALID_SHIFT_RESPONSE');
      setDenied(false);setError('');setBoard(board);
      return true;
    }catch{
      if(!controller.signal.aborted){
        // Do not replay a possibly committed POST. Refresh before offering another action.
        setBoard(null);
        setError(command?'Could not save this shift.':'Could not load shifts.');
      }
      return false;
    }finally{
      if(active.current===controller){
        active.current=null;writing.current=false;
        setLoading(false);setSaving(false);
      }
    }
  },[url]);

  React.useEffect(()=>{
    // Driver and fleet need the badge even before opening. A team doing spot
    // dispatch incurs no board requests until a dispatcher opens the planner.
    if(workspaceId&&!open)return;
    function hide(){
      active.current?.abort();active.current=null;writing.current=false;
      setBoard(null);setGroups(null);setError('');setSaving(false);setLoading(false);
    }
    function resume(){if(document.visibilityState==='hidden')hide();else void request();}
    const interval=window.setInterval(resume,open?20000:TRACKING_REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('pageshow',resume);window.addEventListener('pagehide',hide);
    window.addEventListener('online',resume);
    resume();
    return ()=>{
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('pageshow',resume);window.removeEventListener('pagehide',hide);
      window.removeEventListener('online',resume);
      active.current?.abort();active.current=null;writing.current=false;
    };
  },[request,open,workspaceId]);

  const canPlan=current?.canPlan===true;
  React.useEffect(()=>{
    if(!includeGroups||!open||!workspaceId||!canPlan)return;
    const controller=new AbortController();
    // Groups are shortcuts, not authority. Manual selection remains usable on failure.
    async function load(){
      let available:DispatchGroup[]=[];
      try{
        const {response,data}=await browserRequest('/api/business-workspaces/'+workspaceId+'/dispatch-groups',
          {cache:'no-store',signal:controller.signal});
        const result=dispatchGroupData.safeParse(data.data);
        if(response.ok&&data.ok&&result.success&&result.data.workspaceId===workspaceId)
          available=result.data.groups;
      }catch{/* The board still supplies every eligible reservation. */}
      if(!controller.signal.aborted)setGroups(available);
    }
    void load();
    return ()=>{controller.abort();setGroups(null);};
  },[workspaceId,open,canPlan,includeGroups]);

  React.useEffect(()=>{
    if(!current)return;
    const now=Date.now();
    const deadline=[...current.vehicles.map(item=>item.until),...current.shifts.map(item=>item.endsAt)]
      .reduce((earliest,when)=>Math.min(earliest,Date.parse(when)),Infinity);
    if(!Number.isFinite(deadline))return;
    const timer=setTimeout(()=>setBoard(liveBoard(current,Date.now())),Math.min(2147483647,Math.max(1,deadline-now+1)));
    return ()=>clearTimeout(timer);
  },[current]);

  function clear(){
    active.current?.abort();active.current=null;writing.current=false;
    setSaving(false);setLoading(false);setError('');
    if(workspaceId)setBoard(null);
  }
  const board=current&&current.workspaceId===(workspaceId??null)&&current.vehicleId===(vehicleId??null)
    ?liveBoard(current,Date.now()):null;
  return {board,groups:groups??[],loadingGroups:includeGroups&&canPlan&&groups===null,request,clear,saving,loading,error,denied};
}
