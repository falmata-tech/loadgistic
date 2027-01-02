import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,FlatList,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {router,useFocusEffect,type Href} from 'expo-router';
import {fleetCommand,type FleetBoard,type FleetCommand,type FleetShift} from '../../../../src/lib/fleet-shifts';
import {formatClockTime,formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {TRACKING_REFRESH_INTERVAL_MS,TRACKING_SESSION_REFRESH_INTERVAL_MS} from '../../../../src/lib/tracking-refresh-policy.js';
import {assignmentHref,liveShiftBoard,newShift,readShiftBoard,shiftOperations,shiftPath,planCommand,shiftSessionKey,shiftStatuses,
 type ShiftDraft,type ShiftScope} from '../api/fleet-shifts';
import {ApiError} from '../api/response';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {AppIcon} from './app-icon';
import {Choices} from './choices';
import {ShiftEditor,ShiftGroupPicker,ShiftVehiclePicker} from './fleet-shift-planner';
import {MapFilterSheet} from './map-filter-sheet';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';

type Props={scope:ShiftScope;groupId?:string;guidance?:FleetShift['operation'];preselect?:string;compact?:boolean;reservation?:string};
type Stage='board'|'vehicles'|'groups'|'details'|'shift'|'cancel';
const delayUntil=(deadline:number)=>Math.max(0,Math.min(deadline-Date.now(),2147483647));
const stale='This shift changed. Refresh and try again.';
const timing={time:true,timeZone:'Africa/Addis_Ababa'};

// A vehicle sheet is attached to the selected driver/vehicle, never the guest
// fleet. On return, recheck today's assignment before showing any private note.
export function FleetShifts(props:Props){
 const {session}=useAccount(),key=shiftSessionKey(session,props.scope);
 const [visible,setVisible]=useState(false);
 useFocusEffect(useCallback(()=>{
  const activate=()=>setVisible(AppState.currentState==='active');
  activate();
  const listener=AppState.addEventListener('change',state=>setVisible(state==='active'));
  return ()=>{listener.remove();setVisible(false);};
 },[]));
 if(!key||!visible)return null;
 return <ShiftAccess key={[key,props.groupId,props.preselect].join(':')} {...props}/>;
}

function ShiftAccess(props:Props){
 const {scope,reservation,compact}=props;
 const {t,locale}=useLanguage();
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const path=shiftPath(scope);
 const query=useAccountQuery<unknown>(open||scope.vehicleId?path:null);
 const board=useMemo(()=>readShiftBoard(query.data,scope),[query.data,scope]);
 const [tick,wake]=useState(0);
 const view=board?liveShiftBoard(board):null;
 const deadline=view?.deadline;
 useEffect(()=>{
  if(!deadline||!Number.isFinite(deadline))return;
  const timer=setTimeout(()=>wake(value=>value+1),delayUntil(deadline));
  return()=>clearTimeout(timer);
 },[deadline,tick]);
 useForegroundRefresh(query.refresh,!busy&&!!(scope.vehicleId||open),open?TRACKING_SESSION_REFRESH_INTERVAL_MS:TRACKING_REFRESH_INTERVAL_MS);
 const first=!query.error&&view?.shifts[0];
 const change=()=>setOpen(true);
 const label=reservation?'Plan shift':'Fleet shifts';
 return <>
  {scope.workspaceId?<Pressable accessibilityRole="button" accessibilityLabel={t(label)}
   style={({pressed})=>[reservation?s.reserved:s.action,pressed&&s.pressed]} onPress={change}>
   <AppIcon name="calendar" size={18} color={palette.blue}/>
   {reservation?<View style={s.grow}><Text style={s.info}>{reservation}</Text><Text style={s.link}>{t('Plan shift')}</Text></View>:
    !compact&&<Text style={s.link}>{t('Fleet shifts')}</Text>}
   {!!reservation&&<AppIcon name="next" color={palette.blue} size={15}/>}
  </Pressable>:first?<Pressable accessibilityRole="button" style={s.alert} onPress={change}>
   <AppIcon name="calendar" size={17} color={palette.blue}/>
   <View style={s.grow}>
    <Text style={s.title} numberOfLines={1}>{t('Fleet shifts')} · {first.priority==='URGENT'?t('Urgent'):t(shiftStatuses[first.status])}</Text>
    <Text style={s.info} numberOfLines={1}>{first.point} · {formatWeekdayDate(first.startsAt,locale,timing)} EAT</Text>
   </View>
   <AppIcon name="next" color={palette.blue} size={15}/>
  </Pressable>:null}
  {open&&(query.error||!board||!view?<MapFilterSheet title="Fleet shifts" closeLabel="Close" onMap={false}
    testID="fleet-shifts" onClose={()=>{if(!busy)setOpen(false);}}>
   <View style={s.body}>{query.loading?<LoadingSkeleton layout="list"/>:<>
    <ErrorText message="Could not load shifts."/><Button message="Retry" busy={query.refreshing} onPress={()=>void query.reload()}/>
   </>}</View>
  </MapFilterSheet>:<ShiftSheet {...props} board={board} view={view} busy={busy} setBusy={setBusy}
    refreshing={query.refreshing} close={()=>{if(scope.workspaceId)query.replaceConfirmed(null);setOpen(false);}} refresh={query.refresh} replace={query.replaceConfirmed}/>)}
 </>;
}

type SheetProps=Props&{board:FleetBoard;view:ReturnType<typeof liveShiftBoard>;close:()=>void;refresh:()=>Promise<void>;
 replace:(value:unknown)=>void;busy:boolean;setBusy:(value:boolean)=>void;refreshing:boolean};

function ShiftSheet({scope,board,view,groupId,guidance,preselect,close,refresh,replace,busy,setBusy,refreshing}:SheetProps){
 const {t,locale}=useLanguage(),{request}=useAccount(),lock=useRef(false);
 const {vehicles,shifts}=view;
 const initial=preselect?vehicles.find(row=>row.vehicleId===preselect):null;
 const [stage,setStage]=useState<Stage>(initial&&board.canPlan?'vehicles':'board');
 const [draft,setDraft]=useState<ShiftDraft>(()=>{
  const plan=newShift(initial?[initial.agreementId]:[]);
  if(initial&&groupId&&guidance)plan.operation=guidance;
  return plan;
 });
 const [search,setSearch]=useState(''),[issuesOnly,setIssuesOnly]=useState(false);
 const [opened,setOpened]=useState<{id:string;revision:number}|null>(null);
 const [readyNote,setReadyNote]=useState(''),[issueNote,setIssueNote]=useState('');
 const [status,setStatus]=useState<'READY'|'ISSUE'>('READY');
 const reply=status==='ISSUE'?issueNote:readyNote;
 const [error,setError]=useState(''),[notice,setNotice]=useState(preselect&&!initial?stale:'');
 const current=opened&&shifts.find(row=>row.id===opened.id&&row.revision===opened.revision);
 const selected=vehicles.filter(row=>draft.agreements.includes(row.agreementId));
 const roster=new Map(vehicles.map(row=>[row.vehicleId,row.transporter]));
 const term=search.trim().toLowerCase();
 const issues=shifts.filter(row=>row.status==='ISSUE').length;
 const canFilterIssues=issues>0&&issues<shifts.length;
 const visible=shifts.filter(row=>(!canFilterIssues||!issuesOnly||row.status==='ISSUE')&&
  (!term||[row.number,row.point,row.team,roster.get(row.vehicleId)].some(value=>value?.toLowerCase().includes(term))));
 const planning=stage==='groups'||stage==='vehicles'||stage==='details';
 const missing=planning?!board.canPlan:stage!=='board'&&!current;
 const disabled=busy||refreshing;
 const title={board:'Fleet shifts',vehicles:'Select vehicles',groups:'Select group',details:'Shift details',shift:'Shift details',cancel:'Cancel shift'}[stage];
 const update=(patch:Partial<ShiftDraft>)=>{setError('');setDraft(previous=>({...previous,...patch}));};
 function exit(){if(!lock.current)close();}
 function move(target:Stage){
  if(lock.current)return;
  setError('');setNotice('');setStage(target);
 }
 function back(){
  if(missing)move('board');
  else if(stage==='cancel')move('shift');
  else if(stage==='groups'||stage==='details')move('vehicles');
  else move('board');
 }
 function inspect(shift:FleetShift){
  setOpened({id:shift.id,revision:shift.revision});
  setStatus(shift.status==='ISSUE'?'ISSUE':'READY');
  setReadyNote(shift.status==='READY'?shift.reply:'');setIssueNote(shift.status==='ISSUE'?shift.reply:'');
  move('shift');
 }
 async function save(command:FleetCommand){
  if(lock.current||disabled)return;
  const checked=fleetCommand.safeParse(command);
  if(!checked.success){setError('Could not save this shift.');return;}
  if(command.action==='REPLY'?!current?.canReply:!board.canPlan)return;
  if(command.action!=='PLAN'&&(!current||current.id!==command.shiftId||current.revision!==command.revision))return;
  lock.current=true;setBusy(true);setError('');
  try{
   const response=await request(shiftPath(scope),checked.data);
   if(!readShiftBoard(response,scope))throw Error();
   replace(response);
   setNotice(command.action==='REPLY'?'Reply sent.':command.action==='PLAN'?'Shift sent.':'Shift cancelled.');
   setStage('board');setOpened(null);setReadyNote('');setIssueNote('');setSearch('');setIssuesOnly(false);
  }catch(problem){
   // A lost response may already have committed. Check again before
   // offering a retry and never silently advance an editor's revision.
   if(problem instanceof ApiError&&[401,403,404].includes(problem.status))replace(null);
   setError(problem instanceof ApiError&&problem.status===409?stale:'Could not save this shift.');
   await refresh();
  }finally{lock.current=false;setBusy(false);}
 }
 function send(){
  const validation=planCommand(board,draft,Date.now());
  if('command' in validation)void save(validation.command);else setError(validation.error);
 }
 const day=(iso:string)=>formatWeekdayDate(iso,locale,{timeZone:timing.timeZone});
 const text=(row:FleetShift)=>scope.workspaceId?row.number:row.team;
 const schedule=(row:FleetShift)=>{
  const first=day(row.startsAt),last=day(row.endsAt);
  return first+' · '+formatClockTime(row.startsAt,locale)+' – '+(first===last?'':last+' · ')+formatClockTime(row.endsAt,locale)+' EAT';
 };
 const item=(row:FleetShift)=><View style={s.grow}>
  <View style={s.line}>
   <Text style={[s.title,s.grow]}>{text(row)}</Text>
   {row.priority==='URGENT'&&<Text style={s.urgent}>{t('Urgent')}</Text>}
  </View>
  <Text style={s.title}>{row.point}</Text>
  <Text style={s.meta}>{schedule(row)}</Text>
  <Text style={s.info}>{t(shiftOperations[row.operation])} · {t(shiftStatuses[row.status])}</Text>
 </View>;
 return <MapFilterSheet title={title} closeLabel="Close" testID="fleet-shifts" icon="route" onMap={false} onClose={exit} onBack={stage==='board'?undefined:back}>
  {missing?<View style={s.body}><ErrorText message={planning?'Your team cannot plan shifts.':stale}/><Button message="Fleet shifts" secondary onPress={()=>move('board')}/></View>:
   stage==='board'?<>
    <View style={s.controls}>
     <View style={s.line}>
      {board.canPlan&&!!vehicles.length&&<View style={s.grow}><Button message="Plan shift" compact disabled={disabled}
       onPress={()=>{setDraft(newShift());move('vehicles');}}/></View>}
      <Button message="Refresh" compact secondary busy={refreshing} disabled={busy} onPress={()=>void refresh()}/>
     </View>
     {(shifts.length>8||!!search)&&<Field message="Search" value={search} onChangeText={setSearch} maxLength={80}/>}
     {canFilterIssues&&<Pressable accessibilityRole="checkbox" accessibilityState={{checked:issuesOnly}} onPress={()=>setIssuesOnly(!issuesOnly)}
      style={[s.card,issuesOnly&&s.pressed]}>
      <AppIcon name={issuesOnly?'check':'filters'} size={18} color={palette.blue}/>
      <Text style={s.link}>{t('Issue reported')} · {issues}</Text>
     </Pressable>}
     {!!notice&&<Text accessibilityLiveRegion="polite" style={s.link}>{t(notice)}</Text>}
     {scope.workspaceId&&!board.canPlan?<Copy message="Your team cannot plan shifts."/>:null}
    </View>
    <FlatList data={visible} keyboardShouldPersistTaps="handled" keyExtractor={row=>row.id} style={s.scroll} contentContainerStyle={s.rows}
     ListEmptyComponent={<Copy message={shifts.length?'No matching vehicles.':board.canPlan&&!vehicles.length?'Reserve a vehicle with a partner to plan a shift.':'No shifts scheduled.'}/>}
     renderItem={({item:row})=><Pressable accessibilityRole="button" style={s.card} onPress={()=>inspect(row)}>
      {item(row)}<AppIcon name="next" size={18} color={palette.blue}/>
     </Pressable>}/>
   </>:stage==='vehicles'?<ShiftVehiclePicker vehicles={vehicles} draft={draft} change={update} groups={()=>move('groups')} next={()=>move('details')}/>:
   stage==='groups'&&board.workspaceId?<ShiftGroupPicker workspaceId={board.workspaceId} groupId={groupId} vehicles={vehicles}
    choose={(group,ids)=>{
     update({agreements:ids,operation:group.operation==='LOCAL'||group.operation==='TERMINAL'?group.operation:'GENERAL',target:''});move('vehicles');
    }}/>:stage==='details'?<ShiftEditor draft={draft} change={update} selected={selected} busy={busy} disabled={disabled} send={send} problem={error}/>:
   current?<ScrollView style={s.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
    <View style={s.summary}>
     {item(current)}
     {!!scope.workspaceId&&<Text style={s.meta}>{roster.get(current.vehicleId)}</Text>}
     {current.target!==null&&<Text style={s.title}>{t('Pickup goal per vehicle')} · {current.target}</Text>}
     {!!current.note&&<Text style={s.title}>{current.note}</Text>}
    </View>
    <ErrorText message={error}/>
    {stage==='cancel'?<>
     <Text style={s.title}>{t('Cancel shift for {number}?',{number:current.number})}</Text>
     <Button compact message="Cancel shift" disabled={disabled} busy={busy}
      onPress={()=>void save({action:'CANCEL',shiftId:current.id,revision:current.revision})}/>
    </>:<>
     {!!current.reply&&<View style={s.reply}><Text style={s.meta}>{t('Message to dispatcher')}</Text><Text style={s.title}>{current.reply}</Text></View>}
     {board.canPlan&&!!scope.workspaceId&&<Button compact message="Assign shipment" disabled={disabled} onPress={()=>{
      const href=assignmentHref(board,current.vehicleId,current.id,true);
      if(!href){setError(stale);return;}
      exit();router.push(href as Href);
     }}/>}
     {board.canPlan&&<Button compact secondary message="Cancel shift" onPress={()=>move('cancel')}/>}
     {current.canReply?<>
      <Choices compact value={status} disabled={busy}
       options={[{id:'READY',label:t('Ready')},{id:'ISSUE',label:t('Report an issue')}]}
       onChange={id=>{if(id===status)return;setStatus(id==='ISSUE'?'ISSUE':'READY');setError('');}}/>
      <Field message="Message to dispatcher" editable={!busy} value={reply} onChangeText={status==='ISSUE'?setIssueNote:setReadyNote} maxLength={140}/>
      {status==='ISSUE'&&reply.trim().length<2&&<Copy message="Describe the issue."/>}
      <Button message="Send reply" compact busy={busy} disabled={disabled||status==='ISSUE'&&reply.trim().length<2||current.status===status&&current.reply===reply.trim()}
       onPress={()=>void save({action:'REPLY',shiftId:current.id,revision:current.revision,status,reply:reply.trim()})}/>
     </>:scope.vehicleId?<Copy message="Only the assigned driver can reply."/>:null}
    </>}
   </ScrollView>:null}
 </MapFilterSheet>;
}

const s=StyleSheet.create({
 scroll:{flexShrink:1,minHeight:0},body:{padding:12,gap:10},rows:{paddingHorizontal:12,paddingBottom:12,gap:8},
 controls:{padding:12,gap:8},line:{flexDirection:'row',gap:8,alignItems:'center'},
 grow:{flex:1,minWidth:0,gap:3},action:{alignItems:'center',justifyContent:'center',minWidth:44,minHeight:44,paddingHorizontal:7,gap:5,
  flexDirection:'row',backgroundColor:palette.surface,borderWidth:1,borderColor:palette.controlBorder,borderRadius:8},
 reserved:{alignItems:'center',paddingHorizontal:10,paddingVertical:5,gap:10,minHeight:44,flexDirection:'row',backgroundColor:palette.blueSoft,borderRadius:9},
 alert:{minHeight:46,flexDirection:'row',alignItems:'center',paddingHorizontal:9,paddingVertical:5,gap:6,backgroundColor:palette.surface,
  borderRadius:10,borderWidth:1,borderColor:palette.controlBorder},
 pressed:{backgroundColor:palette.blueSoft},title:{fontSize:14,lineHeight:19,color:palette.ink,fontWeight:'700',flexShrink:1},
 meta:{fontSize:13,lineHeight:18,color:palette.muted},info:{fontSize:12,lineHeight:17,color:palette.bluePressed,fontWeight:'600'},
 link:{fontSize:14,lineHeight:18,color:palette.bluePressed,fontWeight:'700',flexShrink:1},
 urgent:{color:palette.bluePressed,fontSize:12,fontWeight:'800',flexShrink:1},
 card:{flexDirection:'row',alignItems:'center',gap:8,padding:10,borderWidth:1,borderRadius:10,borderColor:palette.border},
 summary:{backgroundColor:palette.canvas,borderRadius:10,gap:7,padding:12},reply:{gap:3},
});
