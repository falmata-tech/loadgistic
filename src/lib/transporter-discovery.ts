import {partnerApiPath,type PartnerWorkspace} from './partner-workspace.js';
import {readDirectory,type DirectoryPage} from './transporter-directory';

export type DiscoveryWorkspace=Pick<PartnerWorkspace,'id'|'membershipRevision'>;

export class DiscoveryReadError extends Error{
 readonly status:number;
 constructor(status:number){super('Directory request failed');this.status=status;}
}

export function canKeepDiscoveryResults(error:unknown){
 const failure=error as {status?:unknown;code?:unknown}|null;
 if(failure?.code==='INVALID_RESPONSE')return false;
 if(typeof failure?.status==='number')return failure.status===0||failure.status===408||failure.status===429||failure.status>=500;
 return error instanceof TypeError;
}

/** The entire paginated read gets one deadline, including workspace lookup. */
export async function boundedDiscoveryRead<T>(controller:AbortController,read:()=>Promise<T>,timeoutMs=30000):Promise<T>{
 if(controller.signal.aborted)throw new DiscoveryReadError(0);
 let timer:ReturnType<typeof setTimeout>|undefined;
 let cancel=()=>{};
 const deadline=new Promise<never>((_,reject)=>{
  cancel=()=>reject(new DiscoveryReadError(0));
  timer=setTimeout(()=>{
   reject(new DiscoveryReadError(408));
   controller.abort();
  },timeoutMs);
 });
 controller.signal.addEventListener('abort',cancel,{once:true});
 try{return await Promise.race([deadline,read()]);}
 catch(error){controller.abort();throw error;}
 finally{clearTimeout(timer);controller.signal.removeEventListener('abort',cancel);}
}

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
  const handlesFor=(status:string)=>legacy.items!.flatMap(item=>item.status===status&&
   (item.account?.kind==='ORGANIZATION'||item.account?.kind==='PROVIDER_PROFILE')&&typeof item.account.handle==='string'
    ?[item.account.handle]:[]);
  return {handles:handlesFor('ACCEPTED'),pendingHandles:handlesFor('PENDING')};
 }
}

export async function readTransporterDiscovery(
 handle:string,
 readPublic:(path:string)=>Promise<DirectoryPage>,
 workspace?:DiscoveryWorkspace,
 readPrivate?:(path:string)=>Promise<unknown>,
 signal?:AbortSignal
){
 // A transient gateway error shouldn't strand the visitor on a blank map.
 // Retry one public GET in the whole walk, preserving the same cursor and
 // overall deadline. Never replay a workspace or permissions request.
 let retried=false;
 async function page(path:string){
  try{return await readPublic(path);}
  catch(error){
   if(retried||!signal||signal.aborted||!(error instanceof DiscoveryReadError)
      ||![502,503,504].includes(error.status))throw error;
   retried=true;
   await new Promise(resolve=>setTimeout(resolve,300+Math.floor(Math.random()*300)));
   if(signal.aborted)throw error;
   return readPublic(path);
  }
 }
 if(handle||!workspace)return readDirectory(handle,page);
 if(!readPrivate)throw Error('Workspace connection lookup required');
 // A failed public read must not hide a denial of the workspace scope. Start
 // the reads together, then verify access before using the directory result.
 const publicRead=readDirectory('',page).then(
  items=>({items} as const),error=>({error} as const)
 );
 const connections=await readPrivate(partnerApiPath('/api/account-connections?view=discovery',workspace));
 const handles=(connections as {handles?:unknown}|null)?.handles;
 if(!Array.isArray(handles)||handles.some(handle=>typeof handle!=='string'))throw Error('Invalid workspace connections');
 const result=await publicRead;
 if('error' in result)throw result.error;
 const pendingHandles=(connections as {pendingHandles?:unknown}).pendingHandles;
 if(pendingHandles!==undefined&&(!Array.isArray(pendingHandles)||pendingHandles.some(handle=>typeof handle!=='string')))throw Error('Invalid pending connections');
 const pending=new Set<string>(pendingHandles as string[]|undefined);
 const connected=new Set<string>(handles);
 return result.items.filter(item=>!connected.has(item.handle)).map(item=>
  pending.has(item.handle)?{...item,pendingConnection:true}:item
 );
}
