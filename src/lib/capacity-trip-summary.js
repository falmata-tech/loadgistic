// The current trip reports available space. Future trips report estimated reservations.
export function capacityTripSummary({current,number,points,starts,ends,space,locale,t}){
 const labels=points.map(point=>point.label||'');
 const parts=labels.map(label=>label.split(',').map(part=>part.trim()));
 const sharedRegion=parts.every(place=>place.length>1&&place.slice(1).join(',')===parts[0].slice(1).join(','));
 const endpoints=labels.length>1?[0,labels.length-1].map(index=>sharedRegion?parts[index][0]:labels[index]).join(' → '):'';
 const timeZone='Africa/Addis_Ababa';
 const clock=new Intl.DateTimeFormat(locale,{timeZone,month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const format=value=>value&&Number.isFinite(Date.parse(value))?clock.format(new Date(value)):'';
 const start=format(starts),end=format(ends);
 let when=t('Dates not provided');
 if(start&&end){
  const calendarDate=new Intl.DateTimeFormat(locale,{timeZone,year:'numeric',month:'numeric',day:'numeric'});
  const sameDay=calendarDate.format(new Date(starts))===calendarDate.format(new Date(ends));
  const arrival=sameDay?new Intl.DateTimeFormat(locale,{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ends)):end;
  when=t('{start} → {end} EAT',{start,end:arrival});
 }
 else if(start)when=t('Departs {time} EAT',{time:start});
 else if(end)when=t('Arrives {time} EAT',{time:end});

 const known=typeof space==='number'&&Number.isInteger(space)&&space>=0&&space<=100;
 let estimate=t(current?'Available space not reported':'Reserved space not reported');
 if(known){
  estimate=current?t('Available space: {percent}%',{percent:space})
   :t('About {reserved}% reserved · {free}% available',{reserved:space,free:100-space});
 }
 return {title:current?t('Current route'):t('Scheduled trip {number}',{number}),endpoints,when,space:estimate};
}
