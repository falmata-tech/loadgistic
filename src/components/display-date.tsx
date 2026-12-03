'use client';
import React from 'react';
import {formatWeekdayDate,type WeekdayDateOptions} from '@/lib/date-calendar.js';
import {useTranslation} from './localization';

const subscribe=()=>()=>{};
const browserZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const serverZone=()=>'UTC';
export function useViewerTimeZone(){return React.useSyncExternalStore(subscribe,browserZone,serverZone);}

// Render the same initial text during hydration, then use the viewer's clock.
// Freight times that specify EAT pass that zone explicitly.
export function DisplayDate({value,...options}:{value:string|Date|null|undefined}&WeekdayDateOptions){
 const {locale}=useTranslation();
 const zone=useViewerTimeZone();
 return formatWeekdayDate(value,locale,{...options,timeZone:options.timeZone||zone});
}
