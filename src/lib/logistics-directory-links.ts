export const logisticsDirectoryPath = '/for-transporters/logistics-providers';
export const logisticsDirectoryHandle = /^[a-z0-9][a-z0-9_-]{2,59}$/;

export function logisticsDirectoryHref(path:string, {query='', after='', examples=''}:{query?:string;after?:string;examples?:string}={}) {
  const params=new URLSearchParams();
  if(query)params.set('q',query);
  if(after)params.set('after',after);
  if(examples==='1'||examples==='0')params.set('examples',examples);
  return path+(params.size?'?'+params:'');
}

export function logisticsDirectoryFilters(search:Record<string,string|string[]|undefined>) {
  const query=typeof search.q==='string'?search.q.trim().slice(0,100):'';
  const after=typeof search.after==='string'&&logisticsDirectoryHandle.test(search.after)?search.after:'';
  const examples=search.examples==='1'||search.examples==='0'?search.examples:'';
  return {query,after,examples};
}
