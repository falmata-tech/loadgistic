import {networkPartnersIntent,networkProviderIntent,networkReturnIntent} from '../../../../src/lib/network-return-intent.js';
import type {AccountSession} from '../session/contract';
import {normalizeNativeLink} from './native-link.ts';

/** Only a validated task can survive a sign-in, sign-up or workspace selection. */
export function withNetworkReturn(path:string,value:unknown):string{
 const target=networkReturnIntent(value);
 return target?path+(path.includes('?')?'&':'?')+new URLSearchParams({continue:target}):path;
}

export function nativePartnersHref(view:'find'|'connections'='connections',query='',workspace=''):string{
 const target=networkPartnersIntent('private',view,query,workspace)||networkPartnersIntent('private','connections','',workspace);
 return target?'/network?'+target.slice('/?view=private&'.length):'/network';
}

export function nativeNetworkDestination(session:AccountSession,value:unknown):string{
 const target=networkReturnIntent(value);
 if(!target)return '';
 if(session.state!=='ACTIVE')return withNetworkReturn('/workspaces?start=business',target);
 if(target.startsWith('/@'))return normalizeNativeLink(target);
 if(session.user.role==='CUSTOMER'&&session.user.selectedBusinessWorkspace){
  const params=new URL(target,'https://loadgistic.com').searchParams;
  return nativePartnersHref(params.get('partners')==='find'?'find':'connections',params.get('partnerQuery')||'',params.get('workspace')||'');
 }
 if(['TRANSPORTER','DRIVER'].includes(session.user.role)){
  const query=new URL(target,'https://loadgistic.com').searchParams.get('partnerQuery');
  return query?'/network?'+new URLSearchParams({q:query}):'/network';
 }
 return withNetworkReturn('/workspaces',target);
}

/** Example profiles never send a synthetic handle through sign-in or into a real request. */
export function addTransporterToNetworkHref(session:AccountSession|null,provider:string|null,example?:boolean):string{
 if(!session){
  const intent=networkProviderIntent(example?null:provider);
  return intent?withNetworkReturn('/account?from=capacity',intent):'';
 }
 if(!provider||session.state!=='ACTIVE'||session.user.role!=='CUSTOMER')return '';
 const workspace=session.user.selectedBusinessWorkspace;
 if(!workspace?.permissions.capacity||!workspace.permissions.team||workspace.kind==='RECEIVER')return '';
 // Older sessions have no workspace scope. Wait for an authenticated refresh
 // and never infer it from the user's email or their example visibility setting.
 if(typeof example!=='boolean'||workspace.example!==example||example&&session.user.hideExamples)return '';
 return nativeNetworkDestination(session,networkProviderIntent(provider,workspace.id));
}
