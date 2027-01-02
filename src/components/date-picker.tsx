'use client';
import React from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,X} from 'lucide-react';
import {clockTime24,clockTimeParts,formatClockTime,formatWeekdayDate,calendarDates,calendarDay,calendarPeriod,dateAllowed,dateOnly,shiftCalendar,todayDate,type CalendarView} from '@/lib/date-calendar';
import {useTranslation} from './localization';
import {useViewerTimeZone} from './display-date';

type Props={id?:string;name?:string;defaultValue?:string;value?:string;onChange?:(value:string)=>void;min?:string;max?:string;required?:boolean;disabled?:boolean;label?:string;timeZone?:string;keepLabel?:boolean};
export function DatePicker({id,name,defaultValue='',value,onChange,min='',max='',required=false,disabled=false,label='Choose date',timeZone,keepLabel=false}:Props){
 const {locale,t}=useTranslation(),autoId=React.useId(),inputId=id||autoId;
 const [saved,setSaved]=React.useState(defaultValue),[anchor,setAnchor]=React.useState(''),[view,setView]=React.useState('week' as CalendarView);
 const selected=value??saved,dialog=React.useRef(null as HTMLDialogElement|null),button=React.useRef(null as HTMLButtonElement|null),input=React.useRef(null as HTMLInputElement|null);
 const viewerZone=useViewerTimeZone(),calendarZone=timeZone||viewerZone;
 const selectedLabel=dateOnly(selected)?formatWeekdayDate(selected,locale,{timeZone:calendarZone}):'';
 const calendarOpen=Boolean(anchor);
 React.useEffect(()=>{if(calendarOpen&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[calendarOpen]);
 React.useEffect(()=>{if(input.current)input.current.setCustomValidity(required&&!dateOnly(selected)?t('Choose a date.'):selected&&!dateAllowed(selected,min,max)?t('Choose an allowed date.'):'');},[required,selected,min,max,t]);
 function close(){dialog.current?.close();button.current?.focus();}
 function choose(day:string){if(!dateAllowed(day,min,max))return;setSaved(day);onChange?.(day);close();}
 function open(){
  const day=dateOnly(selected)?selected:todayDate(new Date(),calendarZone);
  setAnchor(min&&day<min?min:max&&day>max?max:day);setView('week');
 }
 return <div className="date-picker">
  <input ref={input} className="date-picker-validation" tabIndex={-1} aria-hidden="true" name={name} value={selected} required={required} disabled={disabled} onChange={()=>{}} onInvalid={event=>{event.preventDefault();open();}}/>
  <button id={inputId} ref={button} type="button" className="date-picker-trigger" onClick={open} disabled={disabled} aria-haspopup="dialog" aria-describedby={selectedLabel?`${autoId}-value`:undefined}><CalendarDays aria-hidden="true"/><span id={`${autoId}-value`}>{keepLabel&&selectedLabel&&<small className="date-picker-caption">{t(label)}</small>}{selectedLabel||t(label)}</span></button>
  <dialog ref={dialog} className="date-picker-dialog" aria-label={t(label)} onClose={event=>{event.stopPropagation();setAnchor('');button.current?.focus();}} onCancel={event=>event.stopPropagation()} onClick={event=>{if(event.target===dialog.current)close();}}>
   {anchor&&<>
   <div className="date-picker-header"><strong>{t(label)}</strong><button type="button" className="icon-button" aria-label={t('Close')} onClick={close}><X/></button></div>
   {selectedLabel&&<p className="date-picker-selection">{selectedLabel}</p>}
   <div className="date-picker-views">{(['week','month'] as const).map(mode=><button key={mode} type="button" aria-pressed={view===mode} onClick={()=>setView(mode)}>{t(mode==='week'?'Week':'Month')}</button>)}</div>
   <div className="date-picker-period"><button type="button" aria-label={t(view==='week'?'Previous week':'Previous month')} onClick={()=>setAnchor(shiftCalendar(anchor,view,-1))}><ChevronLeft/></button><strong aria-live="polite">{calendarPeriod(anchor,view,locale,{timeZone:calendarZone})}</strong><button type="button" aria-label={t(view==='week'?'Next week':'Next month')} onClick={()=>setAnchor(shiftCalendar(anchor,view,1))}><ChevronRight/></button></div>
   <div className="date-picker-grid">{calendarDates(anchor,view).map(day=>{const info=calendarDay(day,locale,{timeZone:calendarZone});return <button key={day} type="button" disabled={!dateAllowed(day,min,max)} className={selected===day?'selected':''} aria-pressed={selected===day} aria-label={`${info.label}${info.ethiopian?`, ${t('Ethiopian calendar')}: ${info.ethiopian.label}`:''}`} onClick={()=>choose(day)}><small>{info.weekday}</small><strong>{info.day}</strong>{info.ethiopian&&<span>{info.ethiopian.day}</span>}</button>;})}</div>
   {calendarDay(anchor,locale).ethiopian&&<p className="date-picker-legend">{t('Gregorian date above · Ethiopian date below')}</p>}
   <div className="date-picker-footer"><button type="button" onClick={()=>setAnchor(todayDate(new Date(),calendarZone))}>{t('Today')}</button>{!required&&<button type="button" onClick={()=>{setSaved('');onChange?.('');close();}}>{t('Clear date')}</button>}</div>
   </>}
  </dialog>
 </div>;
}

type ClockProps={label:string;value:string;onChange:(value:string)=>void;min?:string;max?:string;required?:boolean};
const clockHours=Array.from({length:12},(_,i)=>String(i+1));
const clockMinutes=Array.from({length:60},(_,i)=>String(i).padStart(2,'0'));

export function ClockInput({label,value,onChange,min,max,required=false}:ClockProps){
 const {t}=useTranslation();
 const time=clockTimeParts(value);
 const hourField=React.useRef(null as HTMLSelectElement|null);
 React.useEffect(()=>{
  const outside=value&&((min&&value<min)||(max&&value>max));
  hourField.current?.setCustomValidity(outside?t('Keep the transporter slots in order within {time}.',{time:[min,max].filter(Boolean).map(v=>formatClockTime(v)).join(' – ')}):'');
 },[value,min,max,t]);
 function update(part:'hour'|'minute'|'period',next:string){
  if(part==='hour'&&!next){onChange('');return;}
  const selection={hour:time?.hour||'12',minute:time?.minute||'00',period:time?.period||'AM',[part]:next};
  onChange(clockTime24(selection.hour,selection.minute,selection.period));
 }
 return <fieldset className="clock-input">
  <legend>{t(label)}</legend>
  <div className="clock-input-fields">
   <select ref={hourField} aria-label={t('Hour')} value={time?.hour||''} required={required} onChange={event=>update('hour',event.target.value)}>
    <option value="">—</option>{clockHours.map(hour=><option key={hour} value={hour}>{hour}</option>)}
   </select>
   <span aria-hidden="true">:</span>
   <select aria-label={t('Minute')} value={time?.minute||'00'} onChange={event=>update('minute',event.target.value)}>
    {clockMinutes.map(minute=><option key={minute} value={minute}>{minute}</option>)}
   </select>
   <select aria-label="AM/PM" value={time?.period||'AM'} onChange={event=>update('period',event.target.value)}>
    {(['AM','PM'] as const).map(period=><option key={period} value={period}>{period}</option>)}
   </select>
  </div>
 </fieldset>;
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
  <ClockInput label="Time" value={time} required={Boolean(day)} onChange={next=>change(day,next)}/>
  {name&&<input type="hidden" name={name} value={day&&time?`${day}T${time}`:''}/>}
 </fieldset>;
}
