import {capacityUpdatePresentation} from './domain.js';

export function offerNeedsConfirmation(status, offerTime, reportedTime, now=Date.now()){
  return capacityUpdatePresentation(offerTime,{now}).confirmAvailability ||
    (status==='PARTIAL' && capacityUpdatePresentation(reportedTime,{now}).confirmAvailability);
}

export function capacityMatchMessages(sources) {
  if (!Array.isArray(sources)) return [];
  return [...new Set(sources)].flatMap(source=>{
    if (source==='Local availability') return ['Matched by Local availability'];
    if (source==='Current route') return ['Matched by Current route'];
    if (source==='Planned route') return ['Matched by Planned route'];
    if (source==='Preferred route') return ['Matched by Preferred route'];
    if (source==='Preferred area') return ['Matched by Preferred area'];
    return [];
  });
}
