import {z} from 'zod';
import {createSupabaseAdminClient} from './supabase-adapter.js';
import {directoryIdentity,directorySearch} from './business-directory/domain.js';
import {accountKind,accountConnectionAccount as baseAccount,accountConnectionSchema as connection,accountConnectionPageSchema,
 type AccountConnection,type AccountConnectionPage} from './account-connection-contract';
export {accountKind} from './account-connection-contract';
export type {AccountConnection,AccountConnectionPage} from './account-connection-contract';

export class AccountDirectoryError extends Error {constructor(public code:string){super(code);}}
export const accountStatus=z.enum(['TRANSPORT_PROVIDER','FLEET_PROVIDER','OWNER_OPERATED','LICENSED_OPERATOR','SELF_MANAGED','ACCOUNT_MANAGED','FLEET_DRIVER']);
const account=baseAccount.extend({statusBadge:accountStatus.nullable(),networkSize:z.number().int().nonnegative().nullable(),connectionStatus:z.enum(['PENDING','ACCEPTED']).nullable(),connectionDirection:z.enum(['INCOMING','OUTGOING']).nullable()}).strict();
const pageAccount=baseAccount.extend({connectionStatus:z.enum(['PENDING','ACCEPTED']).nullable(),connectionDirection:z.enum(['INCOMING','OUTGOING']).nullable()}).strict();
const vehicleGrant=z.object({id:z.string().uuid(),vehicleId:z.string().uuid(),connectionId:z.string().uuid(),revision:z.number().int().positive(),created:z.boolean(),exclusive:z.boolean().optional()}).strict();
const vehicleRevocation=z.object({id:z.string().uuid(),revision:z.number().int().positive(),revoked:z.literal(true)}).strict();
export type DirectoryAccount=z.infer<typeof account>;
export type AccountDirectoryPage={items:DirectoryAccount[];total:number;page:number;pageSize:number;pageCount:number};
type RpcClient={rpc(name:string,args:Record<string,unknown>):PromiseLike<{data:unknown;error:{message:string}|null}>};
const dbErrors=['DIRECTORY_FORBIDDEN','DIRECTORY_WORKSPACE_REQUIRED','DIRECTORY_INVALID_INPUT','DIRECTORY_INVALID_TARGET','DIRECTORY_NOT_FOUND','DIRECTORY_REVISION_CONFLICT','NETWORK_FORBIDDEN','NETWORK_INVALID_INPUT','NETWORK_REVISION_CONFLICT','EXCLUSIVE_RECIPIENT_ONLY','CAPACITY_EXCLUSIVE_CONFLICT','PROVIDER_VERIFICATION_REQUIRED'];
async function rpc(client:RpcClient,name:string,args:Record<string,unknown>){
 const {data,error}=await client.rpc(name,args);
 if(error)throw new AccountDirectoryError(dbErrors.find(code=>error.message.includes(code))||'DIRECTORY_UNAVAILABLE');
 return data;
}
type PartnerScope={id:string;membershipRevision:number};
export function partnerScope(params:URLSearchParams,allowed:string[]=[]):PartnerScope|null{
 const keys=new Set([...allowed,'workspaceId','membershipRevision']);
 for(const key of params.keys())if(!keys.has(key)||params.getAll(key).length!==1)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
 if(!params.has('workspaceId')&&!params.has('membershipRevision'))return null;
 const id=z.string().uuid().safeParse(params.get('workspaceId')),raw=params.get('membershipRevision')||'';
 const membershipRevision=Number(raw);
 if(!id.success||!/^[1-9][0-9]{0,15}$/.test(raw)||!Number.isSafeInteger(membershipRevision))throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
 return {id:id.data,membershipRevision};
}
export function accountDirectoryPort(client:RpcClient=createSupabaseAdminClient(),http?:{scope:PartnerScope|null}){
 function partnerRpc(name:string,args:Record<string,unknown>){
  if(!http)return rpc(client,name,args);
  return rpc(client,'workspace_'+name,{...args,requested_workspace_id:http.scope?.id??null,required_membership_revision:http.scope?.membershipRevision??null});
 }
 async function connectionPage(actorId:string,page=1,acceptedOnly=false,agreements=false):Promise<AccountConnectionPage>{
  directoryIdentity(actorId);
  if(!Number.isSafeInteger(page)||page<1||page>10000)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  const raw=await rpc(client,agreements?'workspace_partner_agreements_page':'workspace_account_connection_page',{
   actor_user_id:actorId,requested_workspace_id:http?.scope?.id??null,
   required_membership_revision:http?.scope?.membershipRevision??null,requested_page:page,accepted_only:acceptedOnly
  });
  const parsed=accountConnectionPageSchema.safeParse(raw);
  if(!parsed.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
  const value=parsed.data,size=acceptedOnly?100:8;
  if(value.pageSize!==size||value.page!==Math.min(page,value.pageCount))throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
  return value;
 }
 return {
  // The directory ranks exact handles first. Never use a fuzzy match
  // for the action on a specific profile. No badge or size queries here.
  async transporterRelationship(actorId:string,handle:string){
   directoryIdentity(actorId);
   if(!http?.scope||!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(handle))throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
   const raw=await partnerRpc('account_directory_page',{actor_user_id:actorId,search_text:handle,requested_offset:0,requested_limit:1});
   const rows=z.array(z.object({payload:pageAccount})).max(1).safeParse(raw);
   if(!rows.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
   const account=rows.data[0]?.payload;
   if(account?.handle!==handle||!['ORGANIZATION','PROVIDER_PROFILE'].includes(account.kind))return 'UNAVAILABLE';
   return account.connectionStatus??'NEW';
  },
  async search(actorId:string,q='',page=1):Promise<AccountDirectoryPage>{
   directoryIdentity(actorId);const input=directorySearch(q,String(page)),pageSize=8;
   const searchText=input.query.replace(/^@(?=[a-z0-9][a-z0-9_-]{1,63}$)/i,'');
   const schema=z.array(z.object({payload:pageAccount,total_count:z.union([z.number().int().nonnegative(),z.string().regex(/^\d+$/)])}).strict()).max(pageSize);
   const load=async(offset:number)=>{const parsed=schema.safeParse(await partnerRpc('account_directory_page',{actor_user_id:actorId,search_text:searchText,requested_offset:offset,requested_limit:pageSize}));if(!parsed.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');return parsed.data;};
   let actualPage=input.page,rows=await load((actualPage-1)*pageSize);
   if(actualPage>1&&!rows.length){actualPage=1;rows=await load(0);}
   const total=Number(rows[0]?.total_count||0);
   if(!Number.isSafeInteger(total)||rows.some(row=>Number(row.total_count)!==total))throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
   const identities=rows.map(row=>row.payload);
   const statusRows=z.array(z.object({kind:accountKind,id:z.string().uuid(),status:accountStatus.nullable()}).strict()).max(pageSize).safeParse(
    identities.length?await partnerRpc('account_directory_statuses',{actor_user_id:actorId,account_kinds:identities.map(item=>item.kind),account_ids:identities.map(item=>item.id)}):[]);
   if(!statusRows.success||statusRows.data.length!==identities.length)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
   const networkRows=z.array(z.object({kind:accountKind,id:z.string().uuid(),network_size:z.union([z.number().int().nonnegative(),z.string().regex(/^\d+$/)]).nullable()}).strict()).max(pageSize).safeParse(
    identities.length?await partnerRpc('account_directory_network_sizes',{actor_user_id:actorId,account_kinds:identities.map(item=>item.kind),account_ids:identities.map(item=>item.id)}):[]);
   if(!networkRows.success||networkRows.data.length!==identities.length)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
   const items=identities.map((item,index)=>{
    const badge=statusRows.data[index],network=networkRows.data[index];
    if(badge.kind!==item.kind||badge.id!==item.id||network.kind!==item.kind||network.id!==item.id||item.kind!=='BUSINESS'&&network.network_size!==null)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
    const networkSize=network.network_size===null?null:Number(network.network_size);
    if(networkSize!==null&&!Number.isSafeInteger(networkSize))throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
    return account.parse({...item,statusBadge:badge.status,networkSize});
   });
   return {items,total,page:actualPage,pageSize,pageCount:Math.max(1,Math.ceil(total/pageSize))};
  },
  async networkPreference(actorId:string,workspaceId:unknown){
   directoryIdentity(actorId);const id=z.string().uuid().safeParse(workspaceId);
   if(!id.success)throw new AccountDirectoryError('NETWORK_INVALID_INPUT');
   const value=z.object({visible:z.boolean(),version:z.number().int().positive()}).strict().safeParse(await rpc(client,'business_network_preference',{actor_user_id:actorId,target_workspace_id:id.data}));
   if(!value.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');return value.data;
  },
  async setNetworkPreference(actorId:string,workspaceId:unknown,visible:unknown,expectedVersion:unknown){
   directoryIdentity(actorId);const id=z.string().uuid().safeParse(workspaceId),flag=z.boolean().safeParse(visible),version=z.number().int().positive().safeParse(expectedVersion);
   if(!id.success||!flag.success||!version.success)throw new AccountDirectoryError('NETWORK_INVALID_INPUT');
   const value=z.object({visible:z.boolean(),version:z.number().int().positive()}).strict().safeParse(await rpc(client,'set_business_network_visibility',{actor_user_id:actorId,target_workspace_id:id.data,visible:flag.data,expected_version:version.data}));
   if(!value.success||value.data.visible!==flag.data)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');return value.data;
  },
  async connections(actorId:string):Promise<AccountConnection[]>{
   directoryIdentity(actorId);const parsed=z.array(z.object({payload:connection}).strict()).max(100).safeParse(await partnerRpc('account_connection_list',{actor_user_id:actorId}));
   if(!parsed.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');return parsed.data.map(row=>row.payload);
  },
  connectionPage,
  async acceptedConnections(actorId:string):Promise<AccountConnection[]>{
   let selected=await connectionPage(actorId,1,true);
   const accepted=new Map(selected.items.map(item=>[item.id,item]));
   for(let next=2;next<=selected.pageCount;next++){
    selected=await connectionPage(actorId,next,true);
    for(const item of selected.items)accepted.set(item.id,item);
    if(selected.page!==next)break;
   }
   return [...accepted.values()];
  },
  async discoveryRelationships(actorId:string){
   directoryIdentity(actorId);
   if(!http?.scope)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
   const {id,membershipRevision}=http.scope;
   const result=await rpc(client,'workspace_discovery_relationships',{
    actor_user_id:actorId,requested_workspace_id:id,required_membership_revision:membershipRevision
   });
   const list=z.array(z.string().regex(/^[a-z0-9][a-z0-9_-]{1,63}$/));
   const handles=z.object({handles:list,pendingHandles:list}).strict().safeParse(result);
   if(!handles.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
   return handles.data;
  },
  async request(actorId:string,kind:unknown,id:unknown){
   directoryIdentity(actorId);const selectedKind=accountKind.safeParse(kind),selectedId=z.string().uuid().safeParse(id);
   if(!selectedKind.success||!selectedId.success)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
   const parsed=z.object({id:z.string().uuid(),status:z.literal('PENDING').or(z.literal('ACCEPTED')),created:z.boolean()}).strict().safeParse(await partnerRpc('request_account_connection',{actor_user_id:actorId,target_kind:selectedKind.data,target_id:selectedId.data}));
   if(!parsed.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');return parsed.data;
  },
  async decide(actorId:string,id:unknown,decision:unknown){
   directoryIdentity(actorId);const selectedId=z.string().uuid().safeParse(id),selectedDecision=z.enum(['ACCEPT','DECLINE','CANCEL','REVOKE']).safeParse(decision);
   if(!selectedId.success||!selectedDecision.success)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
   const parsed=z.object({id:z.string().uuid(),status:z.enum(['ACCEPTED','DECLINED','CANCELLED','REVOKED'])}).strict().safeParse(await partnerRpc('decide_account_connection',{actor_user_id:actorId,target_connection_id:selectedId.data,decision:selectedDecision.data}));
   if(!parsed.success)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');return parsed.data;
  },
  async grantVehicle(actorId:string,connectionId:unknown,vehicleId:unknown,exclusive?:unknown,revision?:unknown){
   directoryIdentity(actorId);const relation=z.string().uuid().safeParse(connectionId),vehicle=z.string().uuid().safeParse(vehicleId);
   const requested=z.boolean().optional().safeParse(exclusive),version=z.number().int().positive().max(2147483647).optional().safeParse(revision);
   if(!relation.success||!vehicle.success||!requested.success||!version.success||version.data!==undefined&&requested.data===undefined)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
   const parsed=vehicleGrant.safeParse(await rpc(client,'grant_account_capacity_access',{
    actor_user_id:actorId,target_connection_id:relation.data,target_vehicle_id:vehicle.data,
    ...(requested.data===undefined?{}:{requested_exclusive:requested.data,expected_revision:version.data??null})
   }));
   if(!parsed.success||parsed.data.connectionId!==relation.data||parsed.data.vehicleId!==vehicle.data
    ||requested.data!==undefined&&parsed.data.exclusive!==requested.data)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
   return parsed.data;
  },
  async revokeVehicle(actorId:string,grantId:unknown,revision:unknown){
   directoryIdentity(actorId);const grant=z.string().uuid().safeParse(grantId),version=z.number().int().positive().safeParse(revision);
   if(!grant.success||!version.success)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
   const parsed=vehicleRevocation.safeParse(await rpc(client,'revoke_account_capacity_access',{actor_user_id:actorId,target_grant_id:grant.data,expected_revision:version.data}));
   if(!parsed.success||parsed.data.id!==grant.data)throw new AccountDirectoryError('DIRECTORY_UNAVAILABLE');
   return parsed.data;
  }
 };
}
