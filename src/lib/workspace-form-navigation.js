import {fleetReturnPath} from './fleet-navigation.js';

const verificationPath='/app/verification';
const vehicleIdPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const pagePattern=/^[1-9][0-9]{0,4}$/;

export function verificationWorkspaceLocation(query={}){
 const view=query.view==='history'?'history':query.view==='submit'||query.truck&&query.view!=='status'?'submit':'status';
 return {
  view,
  truck:view==='submit'&&typeof query.truck==='string'&&vehicleIdPattern.test(query.truck)?query.truck.toLowerCase():undefined,
  subjectPage:typeof query.subjectPage==='string'&&pagePattern.test(query.subjectPage)?query.subjectPage:undefined,
  requestPage:typeof query.requestPage==='string'&&pagePattern.test(query.requestPage)?query.requestPage:undefined,
 };
}

export function verificationWorkspacePath(query={}){
 const {view,truck,subjectPage,requestPage}=verificationWorkspaceLocation(query);
 const params=new URLSearchParams();
 if(view!=='status')params.set('view',view);
 if(truck)params.set('truck',truck);
 if(subjectPage)params.set('subjectPage',subjectPage);
 if(requestPage)params.set('requestPage',requestPage);
 return verificationPath+(params.size?'?'+params:'');
}

// Presentation context is never authority. Accept only known provider workspaces.
export function workspaceFormReturnPath(value,fallback='/app/verification'){
 if(typeof value!=='string'||/[\u0000-\u0020\u007f\\]/.test(value))return fallback;
 if(['/app/more#business','/app/more#documents','/app/more?tab=profile#business','/app/more?tab=documents#documents','/app/company-page#documents'].includes(value))return value;
 if(value.startsWith(verificationPath+'?')){
  const url=new URL(value,'https://workspace.invalid');
  if(url.pathname!==verificationPath||url.hash)return fallback;
  return verificationWorkspacePath(Object.fromEntries(url.searchParams));
 }
 return fleetReturnPath(value,'')||fallback;
}
