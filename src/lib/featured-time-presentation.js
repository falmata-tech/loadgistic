import {formatClockTime} from './date-calendar.js';

// The scheduling service uses 24:00 for the end of a broadcast day.
export function featuredClock(value){
 return formatClockTime(value==='24:00'||value==='24:00:00'?'00:00':value);
}

export function featuredRange(start,end){
 const first=featuredClock(start),last=featuredClock(end);
 return first&&last?`${first}–${last} EAT`:'';
}

export function featuredRangeLabel(value){
 if(typeof value!=='string')return '';
 const match=/^((?:[01]\d|2[0-4]):[0-5]\d)–((?:[01]\d|2[0-4]):[0-5]\d)(?: EAT)?$/.exec(value);
 return match?featuredRange(match[1],match[2]):'';
}
