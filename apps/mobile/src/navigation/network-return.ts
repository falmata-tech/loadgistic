import {networkReturnIntent} from '../../../../src/lib/network-return-intent.js';
import type {AccountSession} from '../session/contract';
import {normalizeNativeLink} from './native-link.ts';

/** Only a validated task can survive a sign-in, sign-up or workspace selection. */
export function withNetworkReturn(path:string,value:unknown):string{
 const target=networkReturnIntent(value);
 return target?path+(path.includes('?')?'&':'?')+new URLSearchParams({continue:target}):path;
}

export function nativeNetworkDestination(session:AccountSession,value:unknown):string{
 const target=networkReturnIntent(value);
 if(!target)return '';
 if(session.state!=='ACTIVE')return withNetworkReturn('/workspaces?start=business',target);
 if(target.startsWith('/@'))return normalizeNativeLink(target);
 if(session.user.role==='CUSTOMER'&&session.user.selectedBusinessWorkspace)return normalizeNativeLink(target);
 if(['TRANSPORTER','DRIVER'].includes(session.user.role)){
  const query=new URL(target,'https://loadgistic.com').searchParams.get('partnerQuery');
  return query?'/network?'+new URLSearchParams({q:query}):'/network';
 }
 return withNetworkReturn('/workspaces',target);
}
