import {networkPartnersIntent,networkReturnIntent,networkVehicleIntent} from '../../../../src/lib/network-return-intent.js';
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

const dispatchAccountPath='/account?from=capacity';

function managingCapacityWorkspace(session:AccountSession){
 if(session.state!=='ACTIVE'||session.user.role!=='CUSTOMER')return null;
 const workspace=session.user.selectedBusinessWorkspace;
 return workspace?.permissions.capacity&&workspace.permissions.team?workspace:null;
}

export function addTransporterToNetworkHref(session:AccountSession|null,provider:string,example=false):string{
 const intent=example?'':networkPartnersIntent('private','find','@'+provider);
 if(!example&&!intent)return '';
 if(!session)return withNetworkReturn(dispatchAccountPath,intent);
 const workspace=managingCapacityWorkspace(session);
 if(!workspace)return '';
 return example?'/?view=private':nativePartnersHref('find','@'+provider,workspace.id);
}

export function dispatchDirectoryVehicleHref(session:AccountSession|null,provider:string,vehicle:string,example=false):string{
 const intent=example?'':networkVehicleIntent(provider,vehicle,'');
 if(!example&&!intent)return '';
 if(!session)return withNetworkReturn(dispatchAccountPath,intent);
 if(!managingCapacityWorkspace(session))return '';
 return example?'/?view=private':nativeNetworkDestination(session,intent)+'&origin=directory';
}
