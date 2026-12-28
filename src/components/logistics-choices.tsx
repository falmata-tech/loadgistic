'use client';

import React from 'react';
import {createPortal,flushSync} from 'react-dom';
import {Check,ChevronDown,ChevronRight,MapPin,Network,Plus,Route,SlidersHorizontal,Truck,X} from 'lucide-react';
import {LOGISTICS_SERVICES,LOGISTICS_VEHICLES,type LogisticsOffering} from '@/lib/logistics-public-profile/contract';
import {choiceCount,directoryParams,offering} from '@/lib/logistics-directory-links';
import {useLogisticsChoices,type ChoiceProps} from '@/lib/use-logistics-choices';
import {EthiopiaPlaceInput} from './ethiopia-place-input';
import {Text,useTranslation} from './localization';
import styles from './logistics-choices.module.css';

export function OfferingSummary({value}:{value:Partial<LogisticsOffering>}){
 const {t}=useTranslation();
 const {services,vehicles,areas,lanes}=offering(value);
 if(!services.length&&!vehicles.length&&!areas.length&&!lanes.length)return null;
 return <dl className={styles.overview}>
  {!!services.length&&<div><dt><Network aria-hidden="true"/>{t('Services')}</dt><dd>{services.map(item=>t(item)).join(' · ')}</dd></div>}
  {!!vehicles.length&&<div><dt><Truck aria-hidden="true"/>{t('Vehicle types needed')}</dt><dd>{vehicles.map(item=>t(item)).join(' · ')}</dd></div>}
  {!!areas.length&&<div><dt><MapPin aria-hidden="true"/>{t('Service areas')}</dt><dd>{areas.map(area=>area.label).join(' · ')}</dd></div>}
  {!!lanes.length&&<div><dt><Route aria-hidden="true"/>{t('Routes served')}</dt>{lanes.map(lane=><dd key={JSON.stringify([lane.from.placeRef,lane.to.placeRef])}>{lane.from.label} → {lane.to.label}</dd>)}</div>}
 </dl>;
}

export function OfferingEditor({value,onChange}:{value:LogisticsOffering;onChange:(next:LogisticsOffering)=>void}){
 const [open,setOpen]=React.useState(false);
 const count=choiceCount(value);
 return <>
  <button className={styles.editor} type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
   <Network aria-hidden="true"/><Text message="Services and coverage"/>
   {!!count&&<span className={styles.count}>{count}</span>}<ChevronRight aria-hidden="true"/>
  </button>
  {open&&<ChoiceDialog initial={value} owner close={()=>setOpen(false)} apply={next=>{onChange(next);setOpen(false);}}/>}
 </>;
}

export function LogisticsFilterButton({initial}:{initial:LogisticsOffering}){
 const {t}=useTranslation();
 const [selection,setSelection]:[LogisticsOffering,(next:LogisticsOffering)=>void]=React.useState(initial);
 // Plain GET search works before hydration. The interactive picker needs its event handlers.
 const [ready,setReady]=React.useState(false);
 React.useEffect(()=>setReady(true),[]);
 const [open,setOpen]=React.useState(false);
 const button=React.useRef(null as HTMLButtonElement|null),count=choiceCount(selection);
 const labels=selection.services.map(item=>t(item));
 if(selection.vehicles.length>1)labels.push(t('{count} vehicle types',{count:selection.vehicles.length}));
 else if(selection.vehicles[0])labels.push(t(selection.vehicles[0]));
 if(selection.areas[0])labels.push(selection.areas[0].label);
 if(selection.lanes[0])labels.push(selection.lanes[0].from.label+' → '+selection.lanes[0].to.label);
 function apply(next:LogisticsOffering){
  // Submit through the existing results transition, including any unsubmitted search text.
  flushSync(()=>{setSelection(next);setOpen(false);});
  button.current?.form?.requestSubmit();
 }
 return <>
  {Array.from(directoryParams(selection,true),([key,value])=><input key={key} type="hidden" name={key} value={value}/>)}
  <button ref={button} className={styles.filters} type="button" disabled={!ready} aria-haspopup="dialog" aria-label={t('Filters')} onClick={()=>setOpen(true)}>
   <SlidersHorizontal aria-hidden="true"/><span>{t('Filters')}</span>{!!count&&<b className={styles.count}>{count}</b>}
  </button>
  {!!count&&<div className={styles.active}>
    <p>{labels.join(' · ')}</p>
    <button type="button" onClick={()=>apply(offering())}>{t('Clear filters')}</button>
  </div>}
  {open&&<ChoiceDialog initial={selection} close={()=>setOpen(false)} apply={apply}/>}
 </>;
}

function ChoiceDialog(props:ChoiceProps){
 const {owner,close}=props,{t}=useTranslation();
 const state=useLogisticsChoices(props);
 const {draft,pending,route,expanded}=state;
 const coverage=route?'lanes':'areas';
 const title=React.useId(),dialog=React.useRef(null as HTMLDialogElement|null);
 const content=React.useRef(null as HTMLDivElement|null);
 React.useLayoutEffect(()=>{
  const element=dialog.current!;
  const opener=document.activeElement;
  const overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';element.showModal();
  // Only scroll the task body. The search field and at least the first
  // suggestion must remain reachable when a phone keyboard resizes it.
  const body=content.current!;
  function keepCityVisible(){
   const input=document.activeElement;
   if(!(input instanceof HTMLInputElement)||!body.contains(input))return;
   const field=input.getBoundingClientRect(),frame=body.getBoundingClientRect();
   const first=input.parentElement?.querySelector('.place-results')?.firstElementChild;
   const bottom=Math.min(first?.getBoundingClientRect().bottom??field.bottom,field.top+frame.height-12);
   if(field.top<frame.top+6)body.scrollTop+=field.top-frame.top-6;
   else if(bottom>frame.bottom-6)body.scrollTop+=bottom-frame.bottom+6;
  }
  const watch=new ResizeObserver(keepCityVisible);
  watch.observe(body);
  if(body.lastElementChild)watch.observe(body.lastElementChild);
  body.addEventListener('focusin',keepCityVisible);
  return()=>{
   watch.disconnect();body.removeEventListener('focusin',keepCityVisible);
   element.close();document.body.style.overflow=overflow;
   if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true});
  };
 },[]);
 function choices(field:'services'|'vehicles',options:readonly string[]){
  return <div className={styles.options}>{options.map(choice=>{
   const checked=draft[field].includes(choice);
   return <button type="button" role="checkbox" aria-checked={checked} key={choice} onClick={()=>state.toggle(field,choice)}>
    <span>{checked&&<Check size={14} aria-hidden="true"/>}</span>{t(choice)}
   </button>;
  })}</div>;
 }
 function location(field:'from'|'to',name:string){
  return <div className={styles.place}>
   <label htmlFor={title+field}>{t(name)}</label>
   <EthiopiaPlaceInput id={title+field} scope="city" value={pending[field].label} placeholder="Choose a city"
    onChange={event=>state.choose(field,{placeRef:'',label:event.target.value})}
    onPlaceSelect={place=>state.choose(field,{placeRef:place.id,label:place.display_name})}/>
  </div>;
 }
 return createPortal(<dialog className={`task-surface ${styles.dialog}`} ref={dialog} aria-labelledby={title}
  onCancel={event=>{event.preventDefault();event.stopPropagation();close();}}>
  <header className={`filter-task-heading ${styles.bar}`}>
   <span aria-hidden="true"><SlidersHorizontal size={18}/></span>
   <h2 id={title}>{t(owner?'Services and coverage':'Filters')}</h2>
   <button type="button" onClick={close} aria-label={t('Close')}><X aria-hidden="true"/></button>
  </header>
  <div ref={content} className={styles.body}>
   <section>
    <h3><Network aria-hidden="true"/>{t('Services')}</h3>
    {choices('services',LOGISTICS_SERVICES)}
   </section>
   <section>
    <button type="button" aria-expanded={expanded} className={styles.reveal} onClick={()=>state.setExpanded(!expanded)}>
     <Truck aria-hidden="true"/>{t('Vehicle types needed')}
     {!!draft.vehicles.length&&<span className={styles.count}>{draft.vehicles.length}</span>}
     <ChevronDown aria-hidden="true"/>
    </button>
    {expanded?choices('vehicles',LOGISTICS_VEHICLES):draft.vehicles.length?<p>{draft.vehicles.map(v=>t(v)).join(' · ')}</p>:null}
   </section>
   <section>
    <div className={styles.segment}>
     <button type="button" aria-label={t('Service area')} aria-pressed={!route} onClick={()=>state.switchMode(false)}><MapPin aria-hidden="true"/>{t('Service area')}{owner&&draft.areas.length>0?' · '+draft.areas.length:''}</button>
     <button type="button" aria-label={t('Route')} aria-pressed={route} onClick={()=>state.switchMode(true)}><Route aria-hidden="true"/>{t('Route')}{owner&&draft.lanes.length>0?' · '+draft.lanes.length:''}</button>
    </div>
    {owner&&draft[coverage].map((entry,index)=>{
     const text='from' in entry?entry.from.label+' → '+entry.to.label:entry.label;
     return <button type="button" className={styles.remove} key={coverage+index} onClick={()=>state.remove(coverage,index)} aria-label={t('Remove')+' '+text}>{text}<X aria-hidden="true"/></button>;
    })}
    {!state.full&&<div className={styles.coordinates}>
     {location('from',route?'Origin':'City')}
     {route&&location('to','Destination')}
    </div>}
    {state.full&&<p>{t('Remove an entry to add another.')}</p>}
    {state.started&&<div className={styles.inline}>
     <button type="button" onClick={state.clearPlace}>{t(route?'Clear route':'Clear city')}</button>
     {owner&&<button type="button" onClick={state.add}><Plus aria-hidden="true"/>{t('Add another')}</button>}
    </div>}
   </section>
  </div>
  {state.error&&<p className={styles.warning} role="alert">{t(state.error)}</p>}
  <footer className={`filter-task-actions ${styles.bar}`}>
   <button type="button" className="button secondary" onClick={owner?close:state.reset}>{t(owner?'Cancel':'Clear filters')}</button>
   <button type="button" className="button" onClick={state.finish}>{t(owner?'Done':'Apply filters')}</button>
  </footer>
 </dialog>,document.body);
}
