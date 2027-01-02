import {useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {z} from 'zod';
import {savedTrackingStop,trackingStopInput} from '../../../../src/lib/tracking-sessions/contracts';
import {apiRequest} from '../api/http';
import {formatStopWindow,readStopPin,stopInput,type Pin,type Point,type SavedStop,type TrackingStopDraft} from '../api/tracking-stop-draft';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {AppIcon} from './app-icon';
import {Switch} from './branded-switch';
import {Choices} from './choices';
import {JourneyClock} from './journey-clock';
import {MapFilterSheet} from './map-filter-sheet';
import {PlacePicker,type Place} from './place-picker';
import {TrackingStopMap} from './tracking-stop-map';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';
import {WorkspaceActionContent,WorkspaceTabs} from './workspace-task';

const stopTypes={PICKUP:'Pickup',CONSOLIDATION:'Consolidation',DELIVERY:'Delivery',OTHER:'Other'};
const savedList=z.object({ok:z.literal(true),data:z.object({stops:z.array(savedTrackingStop).max(100)}).strict()});
const removed=z.object({ok:z.literal(true),data:z.object({removed:z.literal(true)}).strict()});
type FieldProps={
 shortcut?:'pin'|'saved';workspaceId:string;value:TrackingStopDraft;message:string;kind:keyof typeof stopTypes;disabled:boolean;offerHandoverPin?:boolean;
 onChange:(value:TrackingStopDraft)=>void;onRemove:(id:string)=>void;
};

export function TrackingStopField(props:FieldProps){
 const {t}=useLanguage(),[open,setOpen]=useState<'details'|'pin'|null>(null);
 const {value,disabled,message,shortcut}=props;
 const stop=value.pin||value.saved;
 // A group may offer a shorter path to the existing editor. The same
 // stop validation, cancellation and save rules apply whichever opens it.
 if(shortcut){
  if(disabled||(shortcut==='pin'&&(props.kind!=='DELIVERY'||stop))||
    (shortcut==='saved'&&(props.kind!=='PICKUP'||stop)))return null;
  return <>
   <Button compact secondary message={shortcut==='pin'?'Pin delivery stop':'Choose pickup depot'} onPress={()=>setOpen('details')}/>
   {open&&<StopEditor {...props} startWithPin={shortcut==='pin'} close={()=>setOpen(null)}/>}
  </>;
 }
 const summary=[stop?.label,value.label,formatStopWindow(value)].filter(Boolean).join(' · ');
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={t(message)} accessibilityHint={summary} disabled={disabled}
    style={({pressed})=>[s.trigger,pressed&&s.pressed,disabled&&{opacity:0.6}]} onPress={()=>setOpen('details')}>
   <WorkspaceActionContent title={t(message)} detail={summary||undefined} icon={stop?'pin':'route'}/>
  </Pressable>
  {props.kind==='DELIVERY'&&props.offerHandoverPin&&!disabled&&!!value.placeRef&&!stop&&
   <Pressable accessibilityRole="button" onPress={()=>setOpen('pin')} style={({pressed})=>[s.pinAction,pressed&&s.pressed]}>
    <AppIcon name="pin" size={16} color={palette.blue}/>
    <Text style={s.pinLabel}>{t('Local handover next? Pin this stop')}</Text>
   </Pressable>}
  {open&&!disabled?<StopEditor {...props} startWithPin={open==='pin'} close={()=>setOpen(null)}/>:null}
 </>;
}

function StopEditor({workspaceId,value,message,kind,onRemove,onChange,startWithPin,close,shortcut}:FieldProps&{startWithPin:boolean;close:()=>void}){
 const [draft,setDraft]=useState(value),[saved,setSaved]=useState(shortcut==='saved');
 const [mapOpen,setMapOpen]=useState(Boolean(value.pin||startWithPin)),[error,setError]=useState('');
 const [windowOpen,setWindowOpen]=useState(Boolean(value.windowStart));
 const [pending,setPending]=useState(false);
 const scroll=useRef<ScrollView>(null);
 const pin=draft.pin;
 const update=(patch:Partial<TrackingStopDraft>)=>{setDraft(current=>({...current,...patch}));setError('');};
 function chooseCity(city:Place){
  update({...city,pin:undefined,saved:undefined});
 }
 function chooseSaved(stop:SavedStop){
  update({saved:stop,placeRef:stop.placeRef,label:stop.placeLabel,coordinate:undefined,pin:undefined});
  setSaved(false);setMapOpen(false);
 }
 function apply(){
  if(!draft.placeRef){setError('Choose a city first.');return;}
  if(mapOpen&&!pin){setError('Tap the map to place the pin.');return;}
  if(windowOpen&&(!draft.windowStart||!draft.windowEnd||draft.windowStart>=draft.windowEnd)){
   setError('Choose a later end time.');return;
  }
  if(!trackingStopInput.safeParse(stopInput(draft)).success){
   setError(pin&&!pin.label.trim()?'Stop name':'Check the cities, cargo and delivery date.');return;
  }
  onChange(draft);close();
 }
 return <MapFilterSheet onMap={false} icon="route" title={message} closeLabel="Close" testID="tracking-stop-editor"
   onClose={()=>{if(!pending)close();}}>
  <WorkspaceTabs balanced compact value={saved?'saved':'stop'}
    items={[{id:'stop',message:'Stop details'},{id:'saved',message:'Saved stops'}]}
    onChange={id=>{if(!pending){setSaved(id==='saved');scroll.current?.scrollTo({y:0,animated:false});}}}/>
  <ScrollView ref={scroll} style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
   {saved?<SavedStops workspaceId={workspaceId} onSelect={chooseSaved} onBusy={setPending} onRemove={id=>{
    if(draft.saved?.id===id)update({saved:undefined});
    onRemove(id);
   }}/>:<>
    {draft.saved?<View style={s.saved}>
     <View style={s.grow}><Text style={s.strong}>{draft.saved.label}</Text><Copy>{draft.label}</Copy></View>
     <Button compact secondary message="Change" onPress={()=>update({saved:undefined})}/>
    </View>:<PlacePicker label="City" value={draft} onChange={chooseCity}/>}
    {draft.placeRef&&!draft.saved?<View style={{gap:9}}>
     {mapOpen?<PinEditor draft={draft} kind={kind} onChange={next=>update({pin:next})}
       onRemove={()=>{setMapOpen(false);update({pin:undefined});}}/>:
      <Button secondary compact message="Drop a pin" onPress={()=>{setMapOpen(true);setError('');}}/>}
    </View>:null}
    <Field message="Driver instructions (optional)" value={draft.instructions||''} maxLength={300}
      onChangeText={instructions=>update({instructions})}/>
    <Toggle message="Time window (EAT)" value={windowOpen} onChange={enabled=>{
     setWindowOpen(enabled);if(!enabled)update({windowStart:undefined,windowEnd:undefined});
    }}/>
    {windowOpen?<View style={s.row}>
     <View style={s.clock}><JourneyClock message="From" value={draft.windowStart||''} onChange={windowStart=>update({windowStart})}/></View>
     <View style={s.clock}><JourneyClock message="Until" value={draft.windowEnd||''} onChange={windowEnd=>update({windowEnd})}/></View>
    </View>:null}
    {!pin&&<Copy message="Customers see the city only."/>}
   </>}
  </ScrollView>
  {!saved?<View style={s.footer}>
   <ErrorText message={error}/>
   <Button message="Use this stop" onPress={apply}/>
  </View>:null}
 </MapFilterSheet>;
}

function Toggle({message,value,onChange}:{message:string;value:boolean;onChange:(value:boolean)=>void}){
 const {t}=useLanguage();
 return <View style={s.row}><Text style={[s.strong,s.grow]}>{t(message)}</Text>
  <Switch accessibilityLabel={message} value={value} onValueChange={onChange}/>
 </View>;
}

function validCenter(value:unknown):value is Point{
 return Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&Math.abs(value[0])<=180&&Math.abs(value[1])<=90;
}

// A saved route can contain a translated label or the name of several towns.
// Resolve its catalog ID directly and never approximate a match by name.
function PinEditor({draft,kind,onChange,onRemove}:{
 draft:TrackingStopDraft;kind:keyof typeof stopTypes;onChange:(pin:Pin)=>void;onRemove:()=>void;
}){
 const {t}=useLanguage(),[lookup,setLookup]=useState<{id:string;center:Point|null}|null>(null);
 const {placeRef,coordinate,pin}=draft;
 const center=validCenter(coordinate)?coordinate:lookup?.id===placeRef?lookup.center:undefined;
 useEffect(()=>{
  if(center!==undefined||!placeRef)return;
  const controller=new AbortController();
  apiRequest('/api/mobile/places?placeRef='+encodeURIComponent(placeRef),{signal:controller.signal}).then(raw=>{
   const results=(raw as {results?:Place[]}).results;
   const city=Array.isArray(results)?results.find(item=>item?.placeRef===placeRef):undefined;
   if(!controller.signal.aborted)setLookup({id:placeRef,center:validCenter(city?.coordinate)?city.coordinate:null});
  }).catch(()=>{if(!controller.signal.aborted)setLookup({id:placeRef,center:null});});
  return ()=>controller.abort();
 },[center,placeRef]);
 return <>
  <View style={s.row}><View style={s.grow}><Copy message={pin?'Customers see the city only.':'Tap the map to place the pin.'}/></View>
   <Button compact secondary message={pin?'Remove pin':'Cancel'} onPress={onRemove}/>
  </View>
  {center?<TrackingStopMap key={placeRef} center={center} point={readStopPin(pin)}
   onPick={([longitude,latitude])=>onChange({label:'',...pin,longitude,latitude})}/>:
   !placeRef?<ErrorText message="Choose a city first."/>:
   center===null?<Button compact secondary message="Map unavailable. Try again." onPress={()=>setLookup(null)}/>:<LoadingSkeleton layout="map"/>}
  {pin?<><Field message="Stop name" value={pin.label} maxLength={120} onChangeText={name=>onChange({...pin,label:name})}/>
   <Toggle message="Save this stop" value={Boolean(pin.saveAs)} onChange={enabled=>onChange({...pin,saveAs:enabled?kind:undefined})}/>
   {pin.saveAs?<><Text style={s.strong}>{t('Stop type')}</Text>
    <Choices compact value={pin.saveAs} options={Object.entries(stopTypes).map(([id,text])=>({id,label:t(text)}))}
     onChange={saveAs=>onChange({...pin,saveAs:saveAs as Pin['saveAs']})}/></>:null}
  </>:null}
 </>;
}

function SavedStops({workspaceId,onSelect,onRemove,onBusy}:{
 workspaceId:string;onSelect:(stop:SavedStop)=>void;onRemove:(id:string)=>void;onBusy:(value:boolean)=>void;
}){
 const account=useAccount(),{t}=useLanguage(),query=useAccountQuery<unknown>('/api/tracking/stops?workspaceId='+workspaceId);
 const manager=account.session?.user.selectedBusinessWorkspace;
 const canRemove=manager?.id===workspaceId&&manager.permissions.team;
 const [confirm,setConfirm]=useState<SavedStop|null>(null),[error,setError]=useState(''),lock=useRef(false);
 const [search,setSearch]=useState(''),[busy,setBusy]=useState(false);
 const result=savedList.safeParse(query.data);
 async function remove(stop:SavedStop){
  if(!canRemove||lock.current)return;
  lock.current=true;onBusy(true);setBusy(true);setError('');
  try{
   const data=await account.request('/api/tracking/stops',{workspaceId,stopId:stop.id},{method:'DELETE'});
   removed.parse(data);onRemove(stop.id);setConfirm(null);
  }catch{setError('Could not remove this stop.');setConfirm(null);}
  finally{await query.reload();lock.current=false;onBusy(false);setBusy(false);}
 }
 if(query.loading||query.refreshing)return <LoadingSkeleton layout="list"/>;
 if(!result.success||query.error)return <><ErrorText message="Could not load stops."/><Button secondary message="Retry" onPress={()=>void query.reload()}/></>;
 const stops=result.data.data.stops;
 if(confirm&&canRemove)return <>
  <Text style={s.strong}>{t('Remove saved stop?')}</Text><Copy>{confirm.label} · {confirm.placeLabel}</Copy>
  <Copy message="Existing shipments will keep this stop."/>
  <Button message="Remove stop" busy={busy} onPress={()=>void remove(confirm)}/>
  <Button secondary message="Cancel" disabled={busy} onPress={()=>setConfirm(null)}/>
 </>;
 const matches=stops.filter(stop=>(stop.label+' '+stop.placeLabel).toLowerCase().includes(search.trim().toLowerCase()));
 return <>
  <ErrorText message={error}/>
  {stops.length>5?<Field message="Search" value={search} onChangeText={setSearch}/>:null}
  {!stops.length?<Copy message="Saved stops will appear here."/>:!matches.length?<Copy message="No results"/>:null}
  {matches.map(stop=><View key={stop.id} style={s.saved}>
   <Pressable style={s.grow} accessibilityRole="button" accessibilityLabel={stop.label+', '+stop.placeLabel} onPress={()=>onSelect(stop)}>
    <Text style={s.strong}>{stop.label}</Text><Copy>{t(stopTypes[stop.saveAs])} · {stop.placeLabel}</Copy>
   </Pressable>
   {canRemove?<Pressable accessibilityRole="button" accessibilityLabel={t('Remove stop')+' · '+stop.label}
    style={s.remove} onPress={()=>setConfirm(stop)}><AppIcon name="close" size={18}/></Pressable>:null}
  </View>)}
 </>;
}
const s=StyleSheet.create({
 trigger:{flexDirection:'row',alignItems:'center',gap:9,padding:9,minHeight:52,borderWidth:1,borderColor:palette.border,borderRadius:10},
 pinAction:{flexDirection:'row',gap:6,alignItems:'center',minHeight:44},
 pinLabel:{flexShrink:1,fontSize:14,lineHeight:19,color:palette.blue,fontWeight:'600'},
 pressed:{backgroundColor:palette.blueSoft},
 body:{padding:14,gap:12},
 row:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},
 grow:{flex:1,minWidth:0},
 clock:{flex:1,minWidth:124},
 strong:{fontWeight:'700',fontSize:15,lineHeight:20,color:palette.ink},
 footer:{padding:12,borderTopWidth:1,borderTopColor:palette.borderSoft,gap:5},
 saved:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:6,borderBottomWidth:1,borderBottomColor:palette.borderSoft},
 remove:{height:44,width:44,alignItems:'center',justifyContent:'center',backgroundColor:palette.canvas,borderRadius:9}
});
