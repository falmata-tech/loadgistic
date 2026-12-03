'use client';
import React from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,X} from 'lucide-react';
import {calendarDates,calendarDay,calendarPeriod,dateAllowed,dateOnly,shiftCalendar,todayDate,type CalendarView} from '@/lib/date-calendar';
import {useTranslation} from './localization';

type Props={id?:string;name?:string;defaultValue?:string;value?:string;onChange?:(value:string)=>void;min?:string;max?:string;required?:boolean;disabled?:boolean;label?:string;timeZone?:string};
export function DatePicker({id,name,defaultValue='',value,onChange,min='',max='',required=false,disabled=false,label='Choose date',timeZone}:Props){
 const {locale,t}=useTranslation(),autoId=React.useId(),inputId=id||autoId;
 const [saved,setSaved]=React.useState(defaultValue),[anchor,setAnchor]=React.useState(defaultValue||min||'2000-01-03'),[view,setView]=React.useState('week' as CalendarView);
 const selected=value??saved,dialog=React.useRef(null as HTMLDialogElement|null),button=React.useRef(null as HTMLButtonElement|null),input=React.useRef(null as HTMLInputElement|null);
 const selectedLabel=dateOnly(selected)?calendarDay(selected,locale).label:'';
 React.useEffect(()=>{if(input.current)input.current.setCustomValidity(required&&!dateOnly(selected)?t('Choose a date.'):selected&&!dateAllowed(selected,min,max)?t('Choose an allowed date.'):'');},[required,selected,min,max,t]);
 function close(){dialog.current?.close();button.current?.focus();}
 function choose(day:string){if(!dateAllowed(day,min,max))return;setSaved(day);onChange?.(day);close();}
 function open(){
  const day=dateOnly(selected)?selected:todayDate(new Date(),timeZone);
  setAnchor(min&&day<min?min:max&&day>max?max:day);setView('week');dialog.current?.showModal();
 }
 return <div className="date-picker">
  <input ref={input} className="date-picker-validation" tabIndex={-1} aria-hidden="true" name={name} value={selected} required={required} disabled={disabled} onChange={()=>{}} onInvalid={event=>{event.preventDefault();open();}}/>
  <button id={inputId} ref={button} type="button" className="date-picker-trigger" onClick={open} disabled={disabled} aria-haspopup="dialog" aria-describedby={selectedLabel?`${autoId}-value`:undefined}><CalendarDays aria-hidden="true"/><span id={`${autoId}-value`}>{selectedLabel||t(label)}</span></button>
  <dialog ref={dialog} className="date-picker-dialog" aria-label={t(label)} onClose={event=>{event.stopPropagation();button.current?.focus();}} onCancel={event=>event.stopPropagation()} onClick={event=>{if(event.target===dialog.current)close();}}>
   <div className="date-picker-header"><strong>{t(label)}</strong><button type="button" className="icon-button" aria-label={t('Close')} onClick={close}><X/></button></div>
   {selectedLabel&&<p className="date-picker-selection">{selectedLabel}</p>}
   <div className="date-picker-views">{(['week','month'] as const).map(mode=><button key={mode} type="button" aria-pressed={view===mode} onClick={()=>setView(mode)}>{t(mode==='week'?'Week':'Month')}</button>)}</div>
   <div className="date-picker-period"><button type="button" aria-label={t(view==='week'?'Previous week':'Previous month')} onClick={()=>setAnchor(shiftCalendar(anchor,view,-1))}><ChevronLeft/></button><strong aria-live="polite">{calendarPeriod(anchor,view,locale)}</strong><button type="button" aria-label={t(view==='week'?'Next week':'Next month')} onClick={()=>setAnchor(shiftCalendar(anchor,view,1))}><ChevronRight/></button></div>
   <div className="date-picker-grid">{calendarDates(anchor,view).map(day=>{const info=calendarDay(day,locale);return <button key={day} type="button" disabled={!dateAllowed(day,min,max)} className={selected===day?'selected':''} aria-pressed={selected===day} aria-label={`${info.label}${info.ethiopian?`, ${t('Ethiopian calendar')}: ${info.ethiopian.label}`:''}`} onClick={()=>choose(day)}><small>{info.weekday}</small><strong>{info.day}</strong>{info.ethiopian&&<span>{info.ethiopian.day}</span>}</button>;})}</div>
   {calendarDay(anchor,locale).ethiopian&&<p className="date-picker-legend">{t('Gregorian date above · Ethiopian date below')}</p>}
   <div className="date-picker-footer"><button type="button" onClick={()=>setAnchor(todayDate(new Date(),timeZone))}>{t('Today')}</button>{!required&&<button type="button" onClick={()=>{setSaved('');onChange?.('');close();}}>{t('Clear date')}</button>}</div>
  </dialog>
 </div>;
}

type DateTimeProps={label:string;name?:string;defaultValue?:string;value?:string;onChange?:(value:string)=>void};
export function DateTimePicker({label,name,defaultValue='',value,onChange}:DateTimeProps){
 const {t}=useTranslation();
 const [draft,setDraft]=React.useState(defaultValue);
 const [day='',time='']=(value??draft).split('T');
 function change(nextDay:string,nextTime:string){
  const next=nextDay||nextTime?`${nextDay}T${nextTime}`:'';
  setDraft(next);onChange?.(next);
 }
 return <fieldset className="weekday-date-time">
  <legend>{t(label)}</legend>
  <DatePicker value={day} timeZone="Africa/Addis_Ababa" required={Boolean(time)&&!day} onChange={next=>change(next,next?time:'')}/>
  <label><span>{t('Time')}</span><input type="time" value={time} required={Boolean(day)} onChange={event=>change(day,event.target.value)}/></label>
  {name&&<input type="hidden" name={name} value={day&&time?`${day}T${time}`:''}/>}
 </fieldset>;
}
