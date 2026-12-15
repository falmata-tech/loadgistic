import {networkTrackingOrigin} from '../../../../src/lib/tracking-sessions/network-origin.js';
import type {AccountSession} from '../session/contract';
import {hasPersonalTrackingAccount,hasWorkspace,workspaceCapabilities} from './destinations.ts';

export const customerLinkUnavailable='/link-unavailable';
export const customerLinkUuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fleetViews=new Set(['signals','details','documents','location']);
const originKeys=['connection','report','route','vehicle','vehicleId'];

export function customerFleetSelection(id:unknown,view:unknown){
 if(typeof id!=='string'||!customerLinkUuid.test(id)||view!==undefined&&(typeof view!=='string'||!fleetViews.has(view)))return null;
 return {id:id.toLowerCase(),view:typeof view==='string'?view:'signals'};
}

export function customerTrackingPage(value:unknown){
 if(typeof value!=='string'||!/^\d{1,5}$/.test(value))return 1;
 const page=Number(value);
 return page>=1&&page<=10000?page:1;
}

/** Revalidate a native task after every handoff. This accepts no arbitrary redirects. */
export function customerAppLinkTask(value:unknown){
 if(typeof value!=='string'||value.length>640||!value.startsWith('/')||value.startsWith('//')||/[\u0000-\u0020\u007f\\#]/.test(value))return '';
 const [path,query,...rest]=value.split('?');
 if(rest.length)return '';
 try{decodeURIComponent(value);}catch{return '';}
 const params=new URLSearchParams(query),keys=[...params.keys()];
 if(new Set(keys).size!==keys.length)return '';
 const only=(...allowed:string[])=>keys.every(key=>allowed.includes(key));
 const id=params.get('id'),workspace=params.get('workspace');
 if((id!==null&&!customerLinkUuid.test(id))||(workspace!==null&&!customerLinkUuid.test(workspace)))return '';
 if(id!==null)params.set('id',id.toLowerCase());
 if(workspace!==null)params.set('workspace',workspace.toLowerCase());

 if(path==='/business-tracking'||path==='/business-shipment'){
  if(!only('id','workspace','page',...originKeys)||(path==='/business-shipment')!==Boolean(id))return '';
  const page=params.get('page');
  if(page!==null&&(!/^\d{1,5}$/.test(page)||Number(page)<1||Number(page)>10000))return '';
  if(originKeys.some(key=>params.has(key))){
   const origin=networkTrackingOrigin(Object.fromEntries(params));
   if(!origin||origin.kind==='invalid')return '';
   for(const key of originKeys){
    const normalized=origin[key as keyof typeof origin];
    if(typeof normalized==='string')params.set(key,key==='vehicle'?normalized:normalized.toLowerCase());
   }
  }
 }else if(path==='/business-account'){
  if(!only('workspace','view')||params.has('view')&&params.get('view')!=='documents')return '';
 }else if(path==='/tracking-update'){
  const sessionId=params.get('sessionId');
  if(!only('sessionId')||!sessionId||!customerLinkUuid.test(sessionId))return '';
  params.set('sessionId',sessionId.toLowerCase());
 }else if(path==='/shipment-detail'||path==='/support-chat'){
  if(!id||!only('id'))return '';
 }else if(path==='/fleet'){
  if(!only('id','view')||keys.length&&!customerFleetSelection(id,params.get('view')??undefined))return '';
 }else if(path==='/support'){
  const category=params.get('category');
  if(category==='LOAD_TRACKING'){
   const session=params.get('trackingSession'),shipment=params.get('trackingShipment'),supportCase=params.get('trackingCase');
   if(!only('category','trackingSession','trackingShipment','trackingCase')||(session===null)===(shipment===null)
    ||!customerLinkUuid.test(session??shipment??'')||supportCase!==null&&(!session||!customerLinkUuid.test(supportCase)))return '';
   params.set(session?'trackingSession':'trackingShipment',(session??shipment??'').toLowerCase());
   if(supportCase)params.set('trackingCase',supportCase.toLowerCase());
  }else if(!only('category')||keys.length&&category!=='GPS_SETUP')return '';
 }else if(!['/shipments','/documents','/practice'].includes(path)||keys.length)return '';
 return path+(params.size?'?'+params:'');
}

export function customerAppLinkHref(path:'/account'|'/workspaces',value:unknown){
 const task=customerAppLinkTask(value);
 return task?path+'?'+new URLSearchParams({from:'app-link',continue:task}):customerLinkUnavailable;
}

/** The destination uses the selected workspace and rechecks record access in its API. */
export function customerAppLinkDestination(session:AccountSession,value:unknown,allowWorkspaceChoice=true){
 const task=customerAppLinkTask(value);
 if(!task)return customerLinkUnavailable;
 const user=session.user;
 if(['ADMIN','SUPPORT'].includes(user.platformRole||user.role))return customerLinkUnavailable;
 if(session.state!=='ACTIVE')return '';
 const url=new URL(task,'https://loadgistic.com'),path=url.pathname;
 const choose=()=>allowWorkspaceChoice?customerAppLinkHref('/workspaces',task):customerLinkUnavailable;
 if(path==='/practice'){
  if(!hasWorkspace(session))return customerLinkUnavailable;
  return ['DRIVER','TRANSPORTER'].includes(user.role)&&user.usernameChosen===false?'':task;
 }
 if(path==='/tracking-update'){
  if(hasPersonalTrackingAccount(session))return task;
  if(user.role==='CUSTOMER'){
   if(user.selectedBusinessWorkspace?.permissions.tracking)return task;
   return user.businessWorkspaces?.some(workspace=>workspace.permissions.tracking)?choose():customerLinkUnavailable;
  }
  if(['DRIVER','TRANSPORTER'].includes(user.role))return user.usernameChosen===false?'':task;
  return customerLinkUnavailable;
 }
 if(path.startsWith('/business-')){
  const requested=url.searchParams.get('workspace');
  const fromRoute=path==='/business-tracking'&&url.searchParams.has('route');
  const eligible=(workspace:NonNullable<AccountSession['user']['selectedBusinessWorkspace']>)=>
   (!requested||workspace.id===requested)&&(path==='/business-account'||workspace.permissions.tracking)&&(!fromRoute||workspace.permissions.capacity)
   &&(path!=='/business-account'||url.searchParams.get('view')!=='documents'||workspace.permissions.owner);
  if(user.role==='CUSTOMER'&&user.selectedBusinessWorkspace&&eligible(user.selectedBusinessWorkspace)){
   // A bare list can select a workspace without being interpreted as a route origin.
   if(path==='/business-tracking'&&!originKeys.some(key=>url.searchParams.has(key)))url.searchParams.delete('workspace');
   if(path==='/business-shipment'){
    url.searchParams.set('workspace',user.selectedBusinessWorkspace.id);
    if(url.searchParams.has('route')&&!user.selectedBusinessWorkspace.permissions.capacity){
     for(const key of originKeys)url.searchParams.delete(key);
    }
   }
   return path+url.search;
  }
  return user.businessWorkspaces?.some(eligible)?choose():customerLinkUnavailable;
 }
 if(path==='/support'||path==='/support-chat')return task;
 const provider=['DRIVER','TRANSPORTER'].includes(user.role);
 if(path==='/documents'&&['SHIPPER','RECEIVER'].includes(user.role))return task;
 if(!provider)return user.providerWorkspaceAvailable?choose():customerLinkUnavailable;
 if(user.usernameChosen===false)return '';
 if(path==='/fleet'&&!workspaceCapabilities(session).canManageFleet)return customerLinkUnavailable;
 return task;
}
