// LIVE permits reporting capacity. Only the authority decision determines
// whether the vehicle may be shared beyond its owner's workspace.
export function fleetPublicationLabel(state,externallyShareable){
  if(state!=='LIVE')return 'Draft';
  return externallyShareable===false?'Private vehicle':'Published';
}

export function fleetRosterFilters(values={}){
  const query=typeof values.query==='string'?values.query.trim().replace(/\s+/gu,' ').slice(0,80):'';
  const publication=['DRAFT','LIVE'].includes(values.publication)?values.publication:'';
  const space=values.space==='REPORTED'?'REPORTED':'';
  return {query,publication,space};
}

export function fleetRosterParams(filters,page,options={}){
  const params=new URLSearchParams();
  const pageValue=String(page||'');
  if(/^[1-9][0-9]{0,4}$/.test(pageValue)&&Number(pageValue)>1)params.set('truckPage',pageValue);
  if(filters.query)params.set('vehicleQuery',filters.query);
  if(filters.publication)params.set('publication',filters.publication);
  if(filters.space)params.set('space',filters.space);
  if(options.layout==='map'||options.layout==='list')params.set('layout',options.layout);
  if(/^[a-f0-9-]{36}$/.test(options.selected||''))params.set('mapVehicle',options.selected);
  return params;
}

export function fleetVehicleMatches(vehicle,filters){
  if(filters.publication&&vehicle.publication!==filters.publication)return false;
  if(filters.space&&!['EMPTY','PARTIAL'].includes(vehicle.capacityStatus))return false;
  if(!filters.query)return true;
  const searchable=[vehicle.number,vehicle.plate,vehicle.make,vehicle.model,vehicle.driver].filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
  const terms=filters.query.normalize('NFKC').toLowerCase().split(' ');
  return terms.every(term=>term.length===1?searchable.split(/[^\p{L}\p{N}]+/u).includes(term):searchable.includes(term));
}
