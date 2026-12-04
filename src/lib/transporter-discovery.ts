import {partnerApiPath,type PartnerWorkspace} from './partner-workspace.js';
import {readDirectory,type DirectoryPage} from './transporter-directory';

export type DiscoveryWorkspace=Pick<PartnerWorkspace,'id'|'membershipRevision'>;

export function discoveryWorkspaceKey(workspace?:DiscoveryWorkspace|null){
 return workspace?`${workspace.id}:${workspace.membershipRevision}`:'';
}

// Keep the installed app usable during a staggered web/Android rollout. The
// older endpoint caps its response at 100, so a full page cannot be trusted.
export async function readMobileDiscoveryConnections(path:string,request:(path:string)=>Promise<unknown>){
 try{return await request(path);}
 catch(error){
  const failure=error as {status?:number;code?:string}|null;
  if(failure?.status!==400||failure.code!=='DIRECTORY_INVALID_INPUT')throw error;
  const legacyPath=path.replace('?view=discovery&','?');
  const legacy=await request(legacyPath) as {items?:{status?:string;account?:{kind?:string;handle?:string|null}}[]}|null;
  if(!Array.isArray(legacy?.items)||legacy.items.length>=100)throw Error('Incomplete workspace connection list');
  return {handles:legacy.items.flatMap(item=>item.status==='ACCEPTED'&&
   (item.account?.kind==='ORGANIZATION'||item.account?.kind==='PROVIDER_PROFILE')&&typeof item.account.handle==='string'
    ?[item.account.handle]:[])};
 }
}

export async function readTransporterDiscovery(
 handle:string,
 readPublic:(path:string)=>Promise<DirectoryPage>,
 workspace?:DiscoveryWorkspace,
 readPrivate?:(path:string)=>Promise<unknown>
){
 if(handle||!workspace)return readDirectory(handle,readPublic);
 if(!readPrivate)throw Error('Workspace connection lookup required');
 const [items,connections]=await Promise.all([
  readDirectory('',readPublic),
  readPrivate(partnerApiPath('/api/account-connections?view=discovery',workspace))
 ]);
 const handles=(connections as {handles?:unknown}|null)?.handles;
 if(!Array.isArray(handles)||handles.some(handle=>typeof handle!=='string'))throw Error('Invalid workspace connections');
 const connected=new Set<string>(handles);
 return items.filter(item=>!connected.has(item.handle));
}
