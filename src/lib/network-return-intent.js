import {profileVehicleNumber} from './vehicle-number.js';

const handle=/^[a-z0-9][a-z0-9_-]{1,63}$/i;
const report=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const partnerQuery=/^@?[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'-]{0,99}$/u;

/** The returned path describes a task. Its destination must resolve the active membership and grant. */
export function networkVehicleIntent(provider,vehicle,truck){
 if(!handle.test(typeof provider==='string'?provider:'')||Boolean(vehicle)===Boolean(truck))return '';
 const number=profileVehicleNumber(vehicle);
 if(!number&&!(typeof truck==='string'&&report.test(truck)))return '';
 return '/@'+provider.toLowerCase()+'?'+(number?'vehicle='+encodeURIComponent(number):'truck='+truck.toLowerCase());
}

export function networkPartnersIntent(view,partners,query,workspace){
 if(view!=='private'||!['connections','find'].includes(partners))return '';
 const params=new URLSearchParams({view,partners});
 if(workspace){if(typeof workspace!=='string'||!report.test(workspace))return '';params.set('workspace',workspace.toLowerCase());}
 if(query){
  if(partners!=='find'||typeof query!=='string'||!partnerQuery.test(query.trim()))return '';
  params.set('partnerQuery',query.trim());
 }
 return '/?'+params.toString();
}

export function networkProviderIntent(provider,workspace=''){
 if(provider==null)return networkPartnersIntent('private','find','',workspace);
 return typeof provider==='string'&&handle.test(provider)?networkPartnersIntent('private','find','@'+provider.toLowerCase(),workspace):'';
}

export function networkReturnIntent(value){
 if(typeof value!=='string'||value.length>640||!value.startsWith('/')||value.startsWith('//')||/[\\#\x00-\x1f\x7f]/.test(value))return '';
 // A member profile link cannot carry arbitrary parameters or a vehicle
 // selection. The profile itself will resolve the viewer after sign-in.
 if(value.startsWith('/@')&&handle.test(value.slice(2)))return value.toLowerCase();
 const [path,query,...rest]=value.split('?');
 if(!query||rest.length)return '';
 const params=new URLSearchParams(query),keys=[...params.keys()];
 if(new Set(keys).size!==keys.length)return '';
 if(path.startsWith('/@')&&keys.length===1&&['truck','vehicle'].includes(keys[0]))return networkVehicleIntent(path.slice(2),params.get('vehicle'),params.get('truck'));
 if(path==='/'&&keys.every(key=>['view','partners','partnerQuery','workspace'].includes(key)))return networkPartnersIntent(params.get('view'),params.get('partners'),params.get('partnerQuery'),params.get('workspace'));
 return '';
}

export function networkLoginHref(value,entry='shared-capacity'){
 const from=entry==='partner-discovery'?'partner-discovery':'shared-capacity';
 const target=networkAuthContinuation('EXISTING',from,value),params=new URLSearchParams({from});
 if(target)params.set('continue',target);
 return '/login?'+params.toString();
}

export function networkPartnerSignupHref(provider){
 const target=typeof provider==='string'&&handle.test(provider)?networkPartnersIntent('private','find','@'+provider.toLowerCase()):'';
 return networkBusinessSignupHref(target);
}

export function networkBusinessSignupHref(value){
 const params=new URLSearchParams({audience:'BUSINESS'});
 const target=networkAuthContinuation('BUSINESS','shared-capacity',value);
 if(target){
  params.set('from','shared-capacity');
  params.set('continue',target);
 }
 return '/signup?'+params.toString();
}

export function networkAuthContinuation(audience,from,value){
 const target=networkReturnIntent(value);
 if(from==='partner-discovery')return audience==='EXISTING'&&logisticsPartnerQuery(target)?target:'';
 if(from!=='shared-capacity')return '';
 if(audience==='EXISTING')return target;
 return audience==='BUSINESS'&&target.startsWith('/?')?target:'';
}

export function networkWorkspaceHref(value,startBusiness=false){
 const target=networkReturnIntent(value);
 const params=new URLSearchParams();
 if(startBusiness)params.set('start','business');
 if(target)params.set('continue',target);
 const search=params.toString();
 return '/workspaces'+(search?'?'+search:'');
}

function logisticsPartnerQuery(target){
 if(!target.startsWith('/?'))return '';
 const params=new URLSearchParams(target.slice(2));
 const query=params.get('partnerQuery');
 return !params.has('workspace')&&params.get('partners')==='find'&&query?.startsWith('@')&&handle.test(query.slice(1))?query:'';
}

export function networkPostLoginTarget(user,from,requested){
 if(!user?.active||['ADMIN','SUPPORT'].includes(user.platform_role||user.role))return '';
 const target=networkAuthContinuation('EXISTING',from,requested);
 if(from==='partner-discovery'){
  if(!requested&&['TRANSPORTER','DRIVER'].includes(user.role))return '/for-transporters/logistics-providers';
  const query=logisticsPartnerQuery(target);
  return query&&['TRANSPORTER','DRIVER'].includes(user.role)?'/for-transporters/logistics-providers/'+query.slice(1).toLowerCase():'';
 }
 if(from!=='shared-capacity')return '';
 if(!target)return '';
 if(target.startsWith('/@')&&!target.includes('?'))return target;
 if(target.startsWith('/?')&&['TRANSPORTER','DRIVER'].includes(user.role)){
  const query=new URLSearchParams(target.slice(2)).get('partnerQuery');
  return query?'/app/network?'+new URLSearchParams({q:query}):'/app/network';
 }
 if(user.role==='CUSTOMER')return target;
 if(['SHIPPER','RECEIVER'].includes(user.role)||user.business_workspace_eligible||user.business_workspaces?.length)return networkWorkspaceHref(target);
 return '';
}
