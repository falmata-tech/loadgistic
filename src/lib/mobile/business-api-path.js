import {cargoPhotoScopeAllowed} from './cargo-space-photo-path.js';
// The native HTTP adapter and loopback Metro proxy share this exact allowlist.
// A customer workspace path is not permission; the authenticated server repeats it.
const uuid='[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const business=new RegExp(`^/api/business-workspaces(?:/search|/invitations/${uuid}/accept|/${uuid}(?:/documents|/network-visibility|/capacity(?:/(?:search|discovery))?|/tracking(?:/${uuid}(?:/(?:attach|sharing|actions|proof/${uuid}))?)?)?)?$`);
const capacityPhoto=new RegExp(`^/api/business-workspaces/${uuid}/capacity/(?:photos(?:/${uuid})?|photo-requests)$`);
const capacityProviders=new RegExp(`^/api/business-workspaces/${uuid}/capacity/providers$`);
const savedLanes=new RegExp(`^/api/business-workspaces/${uuid}/saved-lanes$`);
const publicProfile=new RegExp(`^/api/business-workspaces/${uuid}/public-profile$`);
const vehicleWork=new RegExp(`^/api/business-workspaces/${uuid}/dispatch-groups/vehicles/${uuid}$`);
const groups=new RegExp(`^/api/business-workspaces/${uuid}/dispatch-groups$`);
const shiftPath=new RegExp(`^/api/fleet-shifts[?](?:workspaceId|vehicleId)=${uuid}$`);
const dedicated=new RegExp(`^/api/vehicle-agreements[?]connectionId=${uuid}&page=[1-9][0-9]{0,3}(?:&workspaceId=${uuid}&membershipRevision=[1-9][0-9]{0,15})?$`);
export function businessApiPathAllowed(path,method){
 if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//')||/[\u0000-\u001f\u007f\\#]/.test(path))return false;
 try{
  const pathname=decodeURIComponent(path.split('?')[0]);
  if(pathname.includes('\\')||pathname.split('/').some(part=>part==='.'||part==='..'))return false;
  if(vehicleWork.test(pathname)){
   return (method===undefined||method==='GET')&&
    (path===pathname||path.startsWith(pathname)&&/^\?page=[1-9][0-9]{0,3}$/.test(path.slice(pathname.length)));
  }
  if(groups.test(pathname)){
   if(path===pathname)return method===undefined||method==='POST';
   if(method!==undefined&&method!=='GET'||!path.startsWith(pathname+'?'))return false;
   const params=new URLSearchParams(path.slice(pathname.length+1));
   const q=params.get('q');
   return params.size===(q===null?1:2)&&/^[1-9][0-9]{0,3}$/.test(params.get('page')||'')&&
    (q===null||q.length<=80&&!/[\u0000-\u001f\u007f]/.test(q));
  }
  if(pathname==='/api/fleet-shifts')return (method===undefined||method==='GET'||method==='POST')&&shiftPath.test(path);
  if(pathname==='/api/vehicle-agreements')return (method===undefined||method==='GET'||method==='POST')&&dedicated.test(path);
  if(publicProfile.test(pathname))return path===pathname||path===pathname+"?structured=1";
  if(savedLanes.test(pathname)||capacityProviders.test(pathname)||pathname==='/api/account/example-visibility')return !path.includes('?');
  if(capacityPhoto.test(pathname)){
   const query=path.includes('?')?new URLSearchParams(path.slice(path.indexOf('?')+1)):new URLSearchParams();
   const keys=[...query.keys()];
   if(pathname.endsWith('/photos'))return cargoPhotoScopeAllowed(query);
   if(pathname.endsWith('/photo-requests'))return keys.length===0;
   return keys.length===0||keys.length===1&&keys[0]==='format'&&query.get('format')==='base64';
  }
  if(pathname==='/api/partner-invites'){
   if(path===pathname)return true;
   const params=new URLSearchParams(path.slice(pathname.length+1));
   return params.size===2&&new RegExp(`^${uuid}$`).test(params.get('workspaceId')||'')&&/^[1-9][0-9]{0,15}$/.test(params.get('membershipRevision')||'');
  }
  return business.test(pathname)||pathname==='/api/business-capacity-shares'||pathname==='/api/business-directory'||pathname==='/api/account-directory'||pathname==='/api/account-connections'||pathname==='/api/account-vehicle-shares';
 }catch{return false;}
}
export function businessApiArrayResponse(path){
 return businessApiPathAllowed(path)&&(path.split('?')[0]==='/api/business-workspaces/search'||savedLanes.test(path));
}
