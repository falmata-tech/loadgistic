export function visibleFeaturedProgramme(schedule,providerKeys,sponsors,featureDate,now=Date.now()){
  const allowedKeys=new Set(providerKeys);
  const sponsorNames=new Set(sponsors.map(sponsor=>sponsor.name));
  const entries=schedule.entries.filter(entry=>entry.type!=='PROVIDER'||allowedKeys.has(entry.provider_key)).map(entry=>{
    if(!entry.sponsor_name||sponsorNames.has(entry.sponsor_name))return entry;
    const {sponsor_name:unusedSponsor,...pause}=entry;
    return {...pause,label:'Programme pause'};
  });
  const active=entries.find(entry=>now>=Date.parse(entry.starts_at)&&now<Date.parse(entry.ends_at))||null;
  const {dayStart,dayEnd}=schedule.config;
  const start=Date.parse(`${featureDate}T${dayStart}:00+03:00`);
  const end=Date.parse(`${featureDate}T${dayEnd}:00+03:00`);
  const phase=now<start?'scheduled':now>=end?'ended':active?.type==='PROVIDER'?'live':'break';
  return {...schedule,entries,active_entry:active,phase,
    walkthroughs:schedule.walkthroughs.filter(item=>allowedKeys.has(item.provider_key)).map(item=>({...item,current:active?.provider_key===item.provider_key})),
    sessions:schedule.sessions.map(session=>({...session,provider_count:providerKeys.length}))};
}
