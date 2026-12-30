// A back link describes only a bounded lookup. Never accept an arbitrary return URL.
export function knownAccountPage(value){
  return typeof value==='string'&&/^[1-9]\d{0,3}$/.test(value)?Number(value):null;
}
export function knownAccountResults({knownPage,knownQuery}){
  const page=knownAccountPage(knownPage);
  if(!page||knownQuery!==undefined&&(typeof knownQuery!=='string'||knownQuery.length>120||/[\u0000-\u001f\u007f]/.test(knownQuery)))return null;
  const params=new URLSearchParams({partners:'find'});
  if(knownQuery)params.set('partnerQuery',knownQuery);
  if(page>1)params.set('knownPage',String(page));
  return '/app/network?'+params;
}
export function knownProfileHref(handle,page,query){
  if(!/^[a-z0-9][a-z0-9_-]{2,59}$/.test(handle))return null;
  const params=new URLSearchParams({knownPage:String(page)});
  if(query)params.set('knownQuery',query);
  return '/for-transporters/logistics-providers/'+handle+'?'+params;
}
