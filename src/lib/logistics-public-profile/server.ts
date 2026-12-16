import {z} from 'zod';
import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {logisticsConnection,logisticsDirectoryInput,logisticsHandle,logisticsProfileSettings,logisticsPublicProfile,saveLogisticsProfile,
 type LogisticsDirectoryInput,type LogisticsDirectoryPage} from './contract';

const pageSize=12;
const uuid=z.string().uuid();
const errors=['LOGISTICS_PROFILE_INVALID_INPUT','LOGISTICS_PROFILE_FORBIDDEN','LOGISTICS_PROFILE_INELIGIBLE',
 'LOGISTICS_PROFILE_REVISION_CONFLICT','LOGISTICS_PROFILE_NOT_FOUND'] as const;
type ProfileCode=typeof errors[number]|'LOGISTICS_PROFILE_UNAVAILABLE';
export class LogisticsPublicProfileError extends Error {constructor(public code:ProfileCode){super(code);}}

type RpcPort={rpc(name:string,args:Record<string,unknown>):PromiseLike<{data:unknown;error:{message:string}|null}>};
async function rpc(client:RpcPort,name:string,args:Record<string,unknown>){
 const {data,error}=await client.rpc(name,args);
 if(error)throw new LogisticsPublicProfileError(errors.find(code=>error.message.includes(code))||'LOGISTICS_PROFILE_UNAVAILABLE');
 return data;
}
function checked<T>(schema:z.ZodType<T>,value:unknown,code:ProfileCode='LOGISTICS_PROFILE_UNAVAILABLE'){
 const parsed=schema.safeParse(value);
 if(!parsed.success)throw new LogisticsPublicProfileError(code);
 return parsed.data;
}

export async function readLogisticsDirectory(input:LogisticsDirectoryInput={},client:RpcPort=createSupabaseAdminClient()):Promise<LogisticsDirectoryPage>{
 const {query,after,handle,hideExamples}=checked(logisticsDirectoryInput,input,'LOGISTICS_PROFILE_INVALID_INPUT');
 const raw=await rpc(client,'logistics_directory_page',{search_text:query||'',after_handle:after||'',only_handle:handle||'',hide_examples:hideExamples===true});
 const rows=checked(z.array(logisticsPublicProfile).max(pageSize+1),raw);
 if(rows.some((row,index)=>row.handle<=(rows[index-1]?.handle||after||'')||Boolean(handle&&row.handle!==handle)||Boolean(hideExamples&&row.example)))
  throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_UNAVAILABLE');
 const items=rows.slice(0,pageSize);
 return {items,next:rows.length>pageSize?items[items.length-1].handle:null};
}

export async function readLogisticsProfileSettings(actorId:string,workspaceId:string,client:RpcPort=createSupabaseAdminClient()){
 const id=checked(uuid,workspaceId,'LOGISTICS_PROFILE_INVALID_INPUT');
 return checked(logisticsProfileSettings,await rpc(client,'logistics_public_profile_settings',{actor_user_id:actorId,target_workspace_id:id}));
}

export async function updateLogisticsProfileSettings(actorId:string,workspaceId:string,data:unknown,client:RpcPort=createSupabaseAdminClient()){
 const id=checked(uuid,workspaceId,'LOGISTICS_PROFILE_INVALID_INPUT');
 const {expectedRevision,...settings}=checked(saveLogisticsProfile,data,'LOGISTICS_PROFILE_INVALID_INPUT');
 return checked(logisticsProfileSettings,await rpc(client,'save_logistics_public_profile',{
  actor_user_id:actorId,target_workspace_id:id,expected_revision:expectedRevision,...settings
 }));
}

export async function publicLogisticsConnection(actorId:string,handle:string,requestConnection:boolean,client:RpcPort=createSupabaseAdminClient()){
 const targetHandle=checked(logisticsHandle,handle,'LOGISTICS_PROFILE_INVALID_INPUT');
 return checked(logisticsConnection,await rpc(client,'logistics_directory_connection',{
  actor_user_id:actorId,target_handle:targetHandle,request_connection:requestConnection
 }));
}
