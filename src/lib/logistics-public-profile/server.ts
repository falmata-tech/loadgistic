import {z} from 'zod';
import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {logisticsConnection,logisticsDirectoryInput,logisticsHandle,logisticsProfileSettings,logisticsPublicProfile,saveLogisticsProfile,saveStructuredLogisticsProfile,hasLogisticsCriteria,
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

export async function readLogisticsDirectory(viewerId:string|null,input:LogisticsDirectoryInput={},client:RpcPort=createSupabaseAdminClient()):Promise<LogisticsDirectoryPage>{
 const {query,after,handle,hideExamples,includeBasic,structured,...criteria}=checked(logisticsDirectoryInput,input,'LOGISTICS_PROFILE_INVALID_INPUT');
 const raw=await rpc(client,'logistics_directory_page',{
  search_text:query||'',after_handle:after||'',only_handle:handle||'',hide_examples:hideExamples===true,viewer_id:viewerId,
  ...(structured?{include_basic:!!viewerId&&!!includeBasic,service_types:criteria.services??[],vehicle_types:criteria.vehicles??[],
   area_ref:criteria.area??null,pickup_ref:criteria.from??null,delivery_ref:criteria.to??null
  }:viewerId&&includeBasic?{include_basic:true}:{})
 });
 const rows=checked(z.array(logisticsPublicProfile).max(pageSize+1),raw);
 if(rows.some((row,index)=>row.handle<=(rows[index-1]?.handle||after||'')||Boolean(handle&&row.handle!==handle)||Boolean(hideExamples&&row.example)||(!viewerId&&!row.example)||
   (!row.city&&(!(viewerId&&includeBasic)||hasLogisticsCriteria(criteria)))||
   (!!row.city&&!!structured!==(row.services!==undefined))))
  throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_UNAVAILABLE');
 // Suppress demo callback numbers in the response, including for older clients.
 const items=rows.slice(0,pageSize).map(row=>row.example?{...row,phone:null}:row);
 return {items,next:rows.length>pageSize?items[items.length-1].handle:null};
}

export async function readLogisticsProfileSettings(actorId:string,workspaceId:string,client:RpcPort=createSupabaseAdminClient(),structured=false){
 const id=checked(uuid,workspaceId,'LOGISTICS_PROFILE_INVALID_INPUT');
 return profileSettings(await rpc(client,'logistics_public_profile_settings',{
  actor_user_id:actorId,target_workspace_id:id,...(structured?{structured:true}:{})
 }),structured);
}

function profileSettings(raw:unknown,structured:boolean){
 const settings=checked(logisticsProfileSettings,raw);
 if(structured!==(settings.services!==undefined))throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_UNAVAILABLE');
 return settings;
}

export async function updateLogisticsProfileSettings(actorId:string,workspaceId:string,data:unknown,client:RpcPort=createSupabaseAdminClient(),structured=false){
 const id=checked(uuid,workspaceId,'LOGISTICS_PROFILE_INVALID_INPUT');
 const fields=structured?checked(saveStructuredLogisticsProfile,data,'LOGISTICS_PROFILE_INVALID_INPUT'):null;
 const {expectedRevision,published,bio,coverage,phone}=fields??checked(saveLogisticsProfile,data,'LOGISTICS_PROFILE_INVALID_INPUT');
 return profileSettings(await rpc(client,'save_logistics_public_profile',{
  actor_user_id:actorId,target_workspace_id:id,expected_revision:expectedRevision,published,bio,coverage,phone,
  ...(fields?{service_types:fields.services,vehicle_types:fields.vehicles,area_refs:fields.areas.map(p=>p.placeRef),
    pickup_refs:fields.lanes.map(row=>row.from.placeRef),delivery_refs:fields.lanes.map(row=>row.to.placeRef)}:{})
 }),structured);
}

export async function publicLogisticsConnection(actorId:string,handle:string,requestConnection:boolean,client:RpcPort=createSupabaseAdminClient()){
 const targetHandle=checked(logisticsHandle,handle,'LOGISTICS_PROFILE_INVALID_INPUT');
 return checked(logisticsConnection,await rpc(client,'logistics_directory_connection',{
  actor_user_id:actorId,target_handle:targetHandle,request_connection:requestConnection
 }));
}
