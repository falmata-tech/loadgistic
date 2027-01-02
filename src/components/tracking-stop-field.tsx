'use client';

import React from 'react';
import {Bookmark,Check,Clock3,MapPin,MapPinPlus,Trash2} from 'lucide-react';
import {z} from 'zod';
import {browserRequest} from '@/lib/browser-request';
import {isValidCoordinate} from '@/lib/location-privacy.js';
import {distanceKm} from '@/lib/pstl.js';
import {savedTrackingStop,trackingStopInput} from '@/lib/tracking-sessions/contracts';
import {ClockInput} from './date-picker';
import {EthiopiaPlaceInput} from './ethiopia-place-input';
import {Text,useTranslation} from './localization';
import {LoadingIndicator} from './loading-state';
import {formatWindow} from './private-tracking-stops';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import {StopPlaceholder,TrackingStopMap,type StopPoint} from './tracking-stop-map';
import styles from './tracking-stops.module.css';

type StopInput=z.infer<typeof trackingStopInput>;
type SavedStop=z.infer<typeof savedTrackingStop>;
type StopType=SavedStop['saveAs'];
type Mode='city'|'pin'|'saved';
type State<T>=[T,React.Dispatch<React.SetStateAction<T>>];
export type StopDraft={input:StopInput;placeLabel:string;center?:StopPoint;saved?:SavedStop};
type StopFieldProps={name:string;label:string;optional?:boolean;value:StopDraft;onChange:(value:StopDraft)=>void;onEdit:()=>void;onPinHandover?:()=>void};
type EditorProps={workspaceId:string;label:string;value:StopDraft;defaultType:StopType;startWithPin?:boolean;startSaved?:boolean;allowRemove?:boolean;onApply:(value:StopDraft)=>void;onRemove:(id:string)=>void;onClose:()=>void};
const stopTypes={PICKUP:'Pickup',CONSOLIDATION:'Consolidation',DELIVERY:'Delivery',OTHER:'Other'} as const;
const savedList=z.object({ok:z.literal(true),data:z.object({stops:z.array(savedTrackingStop).max(100)}).strict()}).strict();
const choices={city:'City',pin:'Drop a pin',saved:'Saved stops'} as const;

function CityInput({value,onChange,id,name,required}:{value:StopDraft;onChange:(stop:StopDraft)=>void;id:string;name?:string;required:boolean}){
  return <EthiopiaPlaceInput id={id} required={required} title={value.input.placeRef?value.placeLabel:undefined} value={value.placeLabel} defaultPlaceRef={value.input.placeRef}
    name={name==='passing'?'passingText':undefined} placeRefName={name?name+'Place':undefined}
    onChange={event=>onChange({input:{placeRef:''},placeLabel:event.target.value})}
    onPlaceSelect={place=>onChange({input:{placeRef:place.id},placeLabel:place.display_name,center:{lat:place.lat,lng:place.lng}})}/>;
}

export function TrackingStopField({name,label,optional,value,onChange,onEdit,onPinHandover}:StopFieldProps){
  const {t}=useTranslation();
  const {pin,savedStopId,instructions,windowStart,windowEnd}=value.input;
  const showSummary=Boolean(pin||savedStopId||instructions||windowStart);
  const labelId='session-'+name;
  return <div className={styles.endpoint}>
    <label id={labelId+'-label'} htmlFor={labelId}><Text message={label}/>{optional&&<small> <Text message="(optional)"/></small>}</label>
    {showSummary?<button type="button" id={labelId} aria-labelledby={labelId+'-label '+labelId+'-summary '+labelId+'-change'}
      className={styles.selected} onClick={onEdit} aria-haspopup="dialog">
      {value.saved?<Bookmark size={17} aria-hidden="true"/>:<MapPin size={17} aria-hidden="true"/>}
      <span id={labelId+'-summary'}><strong>{value.saved?.label||pin?.label||value.placeLabel}</strong>
        {(pin||value.saved)&&<small>{value.placeLabel}</small>}
        {windowStart&&windowEnd&&<small>{formatWindow(windowStart,windowEnd)}</small>}
        {instructions&&<small>{instructions}</small>}
      </span>
      <span className={styles.change} id={labelId+'-change'}><Text message="Change"/></span>
    </button>:<div className={styles.city}>
      <CityInput id={labelId} name={name} required={!optional} value={value} onChange={onChange}/>
      <button type="button" className="button secondary small" aria-haspopup="dialog"
        aria-label={t('Stop details')+' · '+t(label)} title={t('Stop details')} onClick={onEdit}>
        <MapPinPlus aria-hidden="true" size={17}/><Text message="Details"/>
      </button>
    </div>}
    {name==='delivery'&&onPinHandover&&value.input.placeRef&&!pin&&!savedStopId&&
      <button type="button" className={styles.inlineAction} aria-haspopup="dialog" onClick={onPinHandover}>
        <MapPin size={16} aria-hidden="true"/><Text message="Local handover next? Pin this stop"/>
      </button>}
    {name==='passing'&&value.input.placeRef&&<small role="status">
      <Text message="Changing vehicles here? Set this as the delivery city, then add a handover."/>
    </small>}
  </div>;
}

// Route handoffs contain catalog IDs and labels only. Resolve the exact ID,
// never the first search hit, and only when the user requests a map.
function useCityCenter(value:StopDraft,enabled:boolean){
  const [center,setCenter]:State<StopPoint|undefined>=React.useState();
  const [failed,setFailed]=React.useState(false);
  const [attempt,setAttempt]=React.useState(0);
  const {placeRef}=value.input;
  React.useEffect(()=>{
    setCenter(undefined);setFailed(false);
    if(!enabled||!placeRef||value.center)return;
    const controller=new AbortController();
    const {signal}=controller;
    void browserRequest<{results:{id:string;lat:number;lng:number}[]}>('/api/places?placeRef='+encodeURIComponent(placeRef),{signal}).then(({response,data})=>{
      if(signal.aborted)return;
      const place=response.ok&&data.results.find(row=>row.id===placeRef);
      if(!place||!isValidCoordinate(place.lat,place.lng))throw Error();
      setCenter({lat:place.lat,lng:place.lng});
    }).catch(()=>{if(!signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[enabled,value.center,placeRef,attempt]);
  return {center:value.center||center,failed,retry:()=>setAttempt((n:number)=>n+1)};
}

function SavedStops({workspaceId,selected,choose,allowRemove,onReady,setRemoving,onRemove}:{
  workspaceId:string;selected?:SavedStop;choose:(stop?:SavedStop)=>void;allowRemove:boolean;onReady:(ready:boolean)=>void;
  setRemoving:(busy:boolean)=>void;onRemove:(id:string)=>void;
}){
  const {t}=useTranslation();
  const [items,setItems]:State<SavedStop[]|undefined>=React.useState();
  const [attempt,setAttempt]=React.useState(0);
  const [error,setError]=React.useState('');
  const [confirm,setConfirm]=React.useState(false);
  const preview=React.useRef(null as HTMLDivElement|null);
  const lock=React.useRef(false);
  React.useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    setError('');setItems(undefined);
    // Skip the network read if the editor closes or remounts immediately.
    const load=async()=>{
      if(signal.aborted)return;
      try{
        const {response,data}=await browserRequest('/api/tracking/stops?workspaceId='+encodeURIComponent(workspaceId),{cache:'no-store',signal});
        if(!response.ok)throw Error();
        if(!signal.aborted)setItems(savedList.parse(data).data.stops);
      }catch{if(!signal.aborted)setError('Could not load stops.');}
    };
    void Promise.resolve().then(load);
    return ()=>controller.abort();
  },[workspaceId,attempt]);
  const stop=items?.find(item=>item.id===selected?.id);
  React.useEffect(()=>{
    if(stop&&!confirm)preview.current?.scrollIntoView({block:'nearest'});
  },[stop,confirm]);
  React.useEffect(()=>{
    onReady(Boolean(stop&&!confirm&&!error));
    return ()=>onReady(false);
  },[stop,confirm,error,onReady]);
  async function remove(){
    if(lock.current||!allowRemove||!stop)return;
    lock.current=true;setRemoving(true);setError('');
    try{
      const {response,data}=await browserRequest<{ok:boolean;data:{removed:boolean}}>('/api/tracking/stops',{
        method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({workspaceId,stopId:stop.id})
      });
      if(!response.ok||data.ok!==true||data.data.removed!==true)throw Error();
      setItems(rows=>rows?.filter(row=>row.id!==stop.id));
      choose(undefined);onRemove(stop.id);
    }catch{
      setError('Could not remove this stop.');
    }finally{
      setRemoving(false);setConfirm(false);lock.current=false;
    }
  }
  if(error)return <div role="alert" className={styles.feedback}>
    <Text message={error}/><button type="button" className="button secondary small" onClick={()=>setAttempt((n:number)=>n+1)}><Text message="Try again"/></button>
  </div>;
  if(!items)return <StopPlaceholder count={1}/>;
  if(!items.length)return <p role={selected?'alert':undefined} className="meta">
    <Text message={selected?'This saved stop is no longer available.':'Saved stops will appear here.'}/>
  </p>;
  const point=stop&&{lat:stop.latitude,lng:stop.longitude};
  return <>
    <div className={styles.city}>
      <select aria-label={t('Saved stops')} value={stop?.id||''} onChange={event=>{setConfirm(false);choose(items.find(item=>item.id===event.target.value));}}>
        <option value="">—</option>
        {items.map(item=><option key={item.id} value={item.id}>{item.label} · {item.placeLabel} · {t(stopTypes[item.saveAs])}</option>)}
      </select>
      {allowRemove&&stop&&<button type="button" className="button secondary icon-button" aria-label={t('Remove saved stop?')} title={t('Remove saved stop?')} onClick={()=>setConfirm(true)}>
        <Trash2 size={18} aria-hidden="true"/>
      </button>}
    </div>
    {selected&&!stop&&<p role="alert"><Text message="This saved stop is no longer available."/></p>}
    {allowRemove&&confirm&&stop?<div className={styles.confirm}>
      <strong><Text message="Remove saved stop?"/> {stop.label}</strong>
      <p className="meta"><Text message="Existing shipments will keep this stop."/></p>
      <div className={styles.actions}>
        <button type="button" className="button secondary small" onClick={()=>setConfirm(false)}><Text message="Cancel"/></button>
        <button type="button" className="button small" onClick={()=>void remove()}><Text message="Remove"/></button>
      </div>
    </div>:point&&stop?<div ref={preview} className={styles.savedSite}>
      <p><strong>{stop.label}</strong> <span>{stop.placeLabel} · {t(stopTypes[stop.saveAs])}</span></p>
      <TrackingStopMap key={stop.id} center={point} pin={point}/>
    </div>:null}
  </>;
}

export function TrackingStopEditor({workspaceId,label,value,defaultType,startSaved=false,startWithPin=false,allowRemove=true,onApply,onRemove,onClose}:EditorProps){
  const {t}=useTranslation();
  const [mode,setMode]:State<Mode>=React.useState(value.saved||startSaved&&!value.input.pin?'saved':value.input.pin||startWithPin?'pin':'city');
  const [stop,setStop]=React.useState(value);
  const [saved,setSaved]=React.useState(value.saved);
  const [savedReady,setSavedReady]=React.useState(false);
  const [removing,setRemoving]=React.useState(false);
  const [pin,setPin]:State<StopPoint|undefined>=React.useState(value.input.pin?{lat:value.input.pin.latitude,lng:value.input.pin.longitude}:undefined);
  const [name,setName]=React.useState(value.input.pin?.label||'');
  const nameInput=React.useRef(null as HTMLInputElement|null);
  const [save,setSave]=React.useState(Boolean(value.input.pin?.saveAs));
  const [saveAs,setSaveAs]=React.useState(value.input.pin?.saveAs||defaultType);
  const [instructions,setInstructions]=React.useState(value.input.instructions||'');
  const [start,setStart]=React.useState(value.input.windowStart||'');
  const [end,setEnd]=React.useState(value.input.windowEnd||'');
  const [showTime,setShowTime]=React.useState(Boolean(start));
  const clocks=React.useRef(null as HTMLDivElement|null);
  const [error,setError]=React.useState('');
  const city=useCityCenter(stop,mode==='pin');
  const placeRef=mode==='saved'?saved?.placeRef:stop.input.placeRef;
  function apply(event:React.FormEvent){
    event.preventDefault();
    if(removing||mode==='saved'&&!savedReady)return;
    if(!placeRef){setError(mode==='saved'?'This saved stop is no longer available.':'Choose a city first.');return;}
    if(mode==='pin'&&(!pin||!city.center)){setError('Tap the map to place the pin.');return;}
    if(showTime&&(!start||!end||end<=start)){setError('Choose a later end time.');return;}
    const checked=trackingStopInput.safeParse({
      placeRef,
      ...(mode==='pin'&&pin?{pin:{label:name.trim(),latitude:pin.lat,longitude:pin.lng,...(save?{saveAs}:{})}}:{}),
      ...(mode==='saved'&&saved?{savedStopId:saved.id}:{}),
      ...(instructions.trim()?{instructions:instructions.trim()}:{}),
      ...(showTime?{windowStart:start,windowEnd:end}:{})
    });
    if(!checked.success){setError('Check the information and try again.');return;}
    const input=checked.data;
    onApply(mode==='saved'&&saved?{input,placeLabel:saved.placeLabel,saved}:{input,placeLabel:stop.placeLabel,center:city.center});
  }
  function pick(point:StopPoint){
    if(!city.center||distanceKm(city.center,point)>50){setPin(undefined);setError('Choose a point within 50 km of the selected city.');return;}
    setPin({lat:Number(point.lat.toFixed(6)),lng:Number(point.lng.toFixed(6))});setError('');
    if(!pin&&!name.trim())requestAnimationFrame(()=>nameInput.current?.scrollIntoView({block:'nearest'}));
  }
  return <TrackingDetailDialog title={label} closeLabel="Close" onClose={onClose} busy={removing} closeOnBackground={false}>
    <form className={styles.editor} onSubmit={apply}>
      <fieldset className={styles.body} disabled={removing}>
        <div role="group" aria-label={t('Stop details')} className={styles.modes}>
          {(Object.keys(choices) as Mode[]).map(choice=><button type="button" key={choice} aria-pressed={mode===choice}
            onClick={()=>{setMode(choice);setError('');}}>{t(choices[choice])}</button>)}
        </div>
        {mode==='saved'?<SavedStops workspaceId={workspaceId} selected={saved} choose={item=>{setSaved(item);setError('');}}
          allowRemove={allowRemove} onReady={setSavedReady} setRemoving={setRemoving} onRemove={onRemove}/>:<>
          <label><Text message="City"/>
            <CityInput id="edit-stop-city" required value={stop} onChange={next=>{setStop(next);setPin(undefined);setError('');}}/>
          </label>
          {mode==='pin'&&(city.center?<React.Fragment>
            <TrackingStopMap key={stop.input.placeRef} center={city.center} pin={pin} onPick={pick}/>
            <div className={styles.hint}>
              {pin?<button type="button" className={styles.inlineAction} onClick={()=>setPin(undefined)}><Text message="Remove pin"/></button>:<Text message="Tap the map to place the pin."/>}
              <span><Text message="Customers see the city only."/></span>
            </div>
            <label><Text message="Stop name"/><input ref={nameInput} required maxLength={120} value={name} onChange={event=>setName(event.target.value)}/></label>
            <div className={styles.saveAs}>
              <label className="check"><input type="checkbox" checked={save} onChange={event=>setSave(event.target.checked)}/><Text message="Save this stop"/></label>
              {save&&<label><Text message="Stop type"/><select value={saveAs} onChange={event=>setSaveAs(event.target.value as StopType)}>
                {(Object.keys(stopTypes) as StopType[]).map(key=><option key={key} value={key}>{t(stopTypes[key])}</option>)}
              </select></label>}
            </div>
          </React.Fragment>:!placeRef?<p className="meta"><Text message="Choose a city first."/></p>:city.failed?
            <div role="alert" className={styles.feedback}><Text message="Map unavailable. Try again."/><button className="button secondary small" type="button" onClick={city.retry}><Text message="Try again"/></button></div>:<LoadingIndicator/>)}
        </>}
        <label><Text message="Driver instructions (optional)"/>
          <input maxLength={300} value={instructions} onChange={event=>setInstructions(event.target.value)}/>
        </label>
        <div>
          <button type="button" className={styles.inlineAction} aria-expanded={showTime} onClick={()=>{
            setShowTime(!showTime);setError('');
            if(!showTime)requestAnimationFrame(()=>clocks.current?.scrollIntoView({block:'nearest'}));
          }}>
            <Clock3 size={16} aria-hidden="true"/><Text message="Time window (EAT)"/>
          </button>
          {showTime&&<div ref={clocks} className={styles.clock}>
            <ClockInput value={start} label="From" onChange={setStart} required/>
            <ClockInput value={end} label="Until" onChange={setEnd} required/>
          </div>}
        </div>
        {defaultType==='CONSOLIDATION'&&value.input.placeRef&&<button type="button" className={styles.inlineAction}
          onClick={()=>onApply({input:{placeRef:''},placeLabel:''})}>
          <Trash2 size={16} aria-hidden="true"/><Text message="Remove stop"/>
        </button>}
      </fieldset>
      <div className={styles.footer}>
        {error&&<p role="alert" className="alert error">{t(error)}</p>}
        <div className={styles.actions}>
          <button type="button" className="button secondary" onClick={onClose} disabled={removing}><Text message="Cancel"/></button>
          <button type="submit" className="button" disabled={removing||!placeRef||mode==='saved'&&!savedReady||mode==='pin'&&(!pin||!city.center||!name.trim())}>
            <Check size={16} aria-hidden="true"/><Text message="Use this stop"/>
          </button>
        </div>
      </div>
    </form>
  </TrackingDetailDialog>;
}
