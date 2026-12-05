import {capacityProviderHandles} from './capacity-filter-values.js';

export type DispatchProviderOption={handle:string;name:string};
export function dispatchProviderOptions(value:unknown):DispatchProviderOption[]{
 if(!value||typeof value!=='object'||!('items' in value)||!Array.isArray(value.items))throw Error('INVALID_DISPATCH_PROVIDERS');
 const found=new Set<string>();
 return value.items.map(item=>{
  if(!item||typeof item!=='object'||typeof item.handle!=='string'||typeof item.name!=='string'||!item.name.trim())throw Error('INVALID_DISPATCH_PROVIDERS');
  const [handle]=capacityProviderHandles([item.handle]);
  if(found.has(handle))throw Error('INVALID_DISPATCH_PROVIDERS');
  found.add(handle);
  return {handle,name:item.name};
 });
}
