import type {BusinessWorkspaceSummary} from '../business-workspaces/contracts';
import {trackingSessionService} from './supabase';

// Do not turn a temporary failure of the optional staff-grant read into
// a failure of the existing map or the shipment reader.
export async function dispatchAuthority(actorId:string,workspace:Pick<BusinessWorkspaceSummary,'id'|'permissions'>){
 const {tracking,capacity,team}=workspace.permissions;
 if(!tracking)return {allowed:false,unavailable:false};
 if(team)return {allowed:true,unavailable:false};
 if(!capacity)return {allowed:false,unavailable:false};
 try{
  const result=await trackingSessionService().dispatchAccess(actorId,workspace.id);
  return {allowed:result.canDispatch,unavailable:false};
 }catch{
  return {allowed:false,unavailable:true};
 }
}
