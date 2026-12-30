import {formatClockTime,formatWeekdayDate} from './date-calendar.js';
import {plannedSpaceSummary} from './capacity-space-estimate.js';
// Current trips report free space; future trips carry the transporter's estimate.
export function capacityTripSummary({current,points,starts,ends,space,locale,t}){
 const endpoints=routeEndpoints(points);
 const timeZone='Africa/Addis_Ababa';
 const format=value=>formatWeekdayDate(value,locale,{time:true,timeZone});
 const start=format(starts),end=format(ends);
 let when=t('Dates not provided');
 if(start&&end){
  const calendarDate=new Intl.DateTimeFormat(locale,{calendar:'gregory',timeZone,year:'numeric',month:'numeric',day:'numeric'});
  const sameDay=calendarDate.format(new Date(starts))===calendarDate.format(new Date(ends));
  const arrival=sameDay?formatClockTime(ends,locale,timeZone):end;
  when=t('{start} → {end} EAT',{start,end:arrival});
 }
 else if(start)when=t('Departs {time} EAT',{time:start});
 else if(end)when=t('Arrives {time} EAT',{time:end});

 const known=typeof space==='number'&&Number.isInteger(space)&&space>=0&&space<=100;
 const estimate=current?(known?t('Available space: {percent}%',{percent:space}):t('Available space not reported')):plannedSpaceSummary(space,t);
 return {title:current?t('Current route'):t('Planned route'),endpoints,when,space:estimate};
}

export function routeEndpoints(points,bidirectional=false){
 const labels=points.map(point=>point?.label||'');
 if(!labels[0]?.trim()||!labels.at(-1)?.trim())return '';
 const parts=labels.map(label=>label.split(',').map(part=>part.trim()));
 const sharedRegion=parts.every(place=>place.length>1&&place.slice(1).join(',')===parts[0].slice(1).join(','));
 return labels.length>1?[0,labels.length-1].map(index=>sharedRegion?parts[index][0]:labels[index]).join(bidirectional?' ↔ ':' → '):'';
}
