import {useFocusEffect} from 'expo-router';
import {useCallback,useRef,useState} from 'react';
import {ScrollView,StyleSheet,Text,View} from 'react-native';
import type {ManifestCommand} from '../../../../src/lib/tracking-sessions/manifests';
import {TRACKING_SESSION_REFRESH_INTERVAL_MS} from '../../../../src/lib/tracking-refresh-policy.js';
import {readRuns,runPath} from '../api/delivery-runs';
import {ApiError} from '../api/response';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {DeliveryRunBuilder,type RunDraft} from './delivery-run-builder';
import {DeliveryRunDetail,RunPagination} from './delivery-run-detail';
import {MapFilterSheet} from './map-filter-sheet';
import {Button,Copy,ErrorText,LoadingSkeleton,palette} from './ui';
import {WorkspaceAction} from './workspace-task';

export function DeliveryRuns({workspaceId,onOpen,active}:{
 workspaceId:string;onOpen:(id:string)=>void;active:boolean;
}){
 const {t}=useLanguage(),{request}=useAccount();
 const [page,setPage]=useState(1),[candidatePage,setCandidatePage]=useState(1);
 const [draft,setDraft]=useState<RunDraft|null>(null);
 const [selected,setSelected]=useState<{id:string;shipmentId?:string}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const [focused,setFocused]=useState(false);
 useFocusEffect(useCallback(()=>{setFocused(true);return()=>setFocused(false);},[]));
 const query=useAccountQuery(runPath({workspaceId},page,candidatePage));
 useForegroundRefresh(query.refresh,active&&!busy&&!error,selected?TRACKING_SESSION_REFRESH_INTERVAL_MS:null);
 const data=!query.error?readRuns(query.data,{workspaceId}):null;
 const run=data?.manifests.find(item=>item.id===selected?.id);
 const retry=()=>{setError('');void query.reload();};
 const disabled=busy||!!error||query.refreshing;
 async function send(command:ManifestCommand){
  if(disabled||lock.current||!data?.canManage)return;
  lock.current=true;setBusy(true);
  try{
   const response=await request('/api/tracking/manifests',command);
   const saved=readRuns(response,{workspaceId});
   if(!saved)throw Error();
   setPage(1);setCandidatePage(1);
   query.replaceConfirmed(response);
   if(command.action==='CREATE'){
    setDraft(null);
    const created=saved.manifests.find(item=>item.stops.some(stop=>stop.sessionId===command.stops[0]?.sessionId));
    setSelected(created?{id:created.id}:null);
   }
   if(command.action==='DISSOLVE')setSelected(null);
  }catch(problem){
   if(problem instanceof ApiError&&[401,403,404].includes(problem.status)){setSelected(null);setDraft(null);void query.reload();}
   // A lost reply is ambiguous. Require an authoritative read before retry.
   setError(problem instanceof ApiError&&problem.status===409?'Run changed. Refresh and try again.':'Could not confirm the change. Refresh before retrying.');
  }finally{lock.current=false;setBusy(false);}
 }
 function dismiss(){if(!lock.current){setSelected(null);setDraft(null);}}
 const issue=<><ErrorText message={error||'Could not load delivery runs.'}/><Button secondary compact message="Refresh runs" onPress={retry}/></>;
 if(query.loading&&!draft)return <LoadingSkeleton layout="list"/>;
 if(!data&&!query.loading)return issue;
 const canEdit=data?.canManage&&run;
 const edit=run&&{workspaceId,manifestId:run.id,revision:run.revision};
 return <View style={s.body} testID="delivery-runs">
  <View style={s.toolbar}>
   {data?.canManage?<Button compact message="New run" disabled={disabled||!data.candidates.length}
    onPress={()=>setDraft({title:'',stops:[],review:false})}/>:null}
   <Button compact secondary message="Refresh runs" disabled={busy} busy={query.refreshing} onPress={retry}/>
  </View>
  {!!error&&!draft&&!run&&<ErrorText message={error}/>}
  {data?.canManage&&!data.candidates.length&&<Copy message="Select at least two shipments assigned to the same vehicle."/>}
  {data&&!data.manifests.length&&<View style={s.empty}>
    <Text style={s.heading}>{t('No delivery runs yet.')}</Text>
    <Copy message="Runs group shipments on one vehicle. Each delivery keeps its own proof and customer link."/>
  </View>}
  {data?.manifests.map(item=><WorkspaceAction key={item.id} icon="route" label={item.title}
    detail={item.stops[0].vehicleLabel+' · '+item.stops.filter(stop=>stop.status==='COMPLETED').length+' / '+item.stops.length+' '+t('Completed')}
    onPress={()=>setSelected({id:item.id})}/>)}
  {data&&<RunPagination page={data.page} more={data.hasMore} change={setPage}/>}
  {active&&focused&&(run||draft&&(query.loading||data?.canManage))?<MapFilterSheet
    title={run?'Delivery run':draft?.review?'Stop order':'Choose deliveries'}
    closeLabel="Close" onClose={dismiss} testID="run-task" onMap={false} icon="route"
    onBack={draft?.review?()=>{if(!lock.current)setDraft({...draft,review:false});}:undefined}>
    <ScrollView key={draft?(draft.review?'review':candidatePage):selected?.id} style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={s.sheet}>
     {error?issue:null}
     {draft&&data?.canManage?<DeliveryRunBuilder workspaceId={workspaceId} view={data} draft={draft} update={setDraft}
      changePage={setCandidatePage} save={cmd=>void send(cmd)} busy={disabled}/>
     :run?<>
      <Text style={s.heading}>{run.title} · {run.stops[0].vehicleLabel}</Text>
      <DeliveryRunDetail key={run.id} run={run} current={selected?.shipmentId} busy={disabled} onOpen={stop=>{
       // The sheet unmounts while a shipment is open. Restore by identity
       // even if the order of stops changed while the user was away.
       setSelected({id:run.id,shipmentId:stop.shipmentId});
       onOpen(stop.sessionId);
      }}
        onPlan={canEdit&&edit?(stop,plan)=>void send({...edit,action:'PLAN',sessionId:stop.sessionId,plan}):undefined}
        onDissolve={canEdit&&edit?()=>void send({...edit,action:'DISSOLVE'}):undefined}/>
     </>:<LoadingSkeleton/>}
    </ScrollView>
   </MapFilterSheet>:null}
 </View>;
}

const s=StyleSheet.create({
 body:{gap:8},sheet:{gap:10,padding:12},toolbar:{flexDirection:'row',flexWrap:'wrap',gap:8,justifyContent:'space-between'},
 empty:{marginTop:6,padding:14,borderWidth:1,borderColor:palette.borderSoft,borderRadius:12,backgroundColor:palette.surface,gap:5},
 heading:{fontSize:16,fontWeight:'700',color:palette.ink},
});
