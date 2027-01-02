import type {z} from 'zod';
import {dispatchAccessChange,dispatchAccessView} from '../../../../src/lib/tracking-sessions/contracts.ts';
import type {BusinessWorkspaceIdentity} from '../session/contract';
import type {BusinessMember} from './business-workspaces';

export type DispatchWorkspace=Pick<BusinessWorkspaceIdentity,'id'|'permissions'|'membershipRole'>;
export type DispatchMember=z.output<typeof dispatchAccessView>['members'][number];

export function dispatchEligibility(workspace?:DispatchWorkspace|null){
 if(!workspace?.permissions.tracking)return 'none';
 if(workspace.permissions.team)return 'manager';
 return workspace.membershipRole==='STAFF'&&workspace.permissions.capacity?'staff':'none';
}

export function staffCanDispatch(value:unknown){
 const response=value as {ok?:unknown;data?:unknown}|null;
 if(response?.ok!==true)return false;
 const result=dispatchAccessView.safeParse(response.data);
 return result.success&&result.data.canDispatch&&result.data.members.length===0;
}

export function staffGrantInput(workspace:Pick<DispatchWorkspace,'id'|'permissions'>,member:BusinessMember,access:DispatchMember){
 const permissions=workspace.permissions;
 if(!permissions.team||member.role!=='STAFF'||!member.active||member.erased||!member.capacity||!member.tracking||
  member.userId!==access.userId||member.revision!==access.revision)return null;
 // Revocation remains available if the manager's workspace loses network access.
 if(!access.enabled&&(!permissions.capacity||!permissions.tracking))return null;
 const input=dispatchAccessChange.safeParse({
  workspaceId:workspace.id,userId:member.userId,revision:member.revision,enabled:!access.enabled,expectedEnabled:access.enabled
 });
 return input.success?input.data:null;
}
