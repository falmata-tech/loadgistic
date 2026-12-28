import {createSupabaseAdminClient} from '../supabase-adapter.js';

export const PLATFORM_PERMISSIONS=Object.freeze({
  CUSTOMERS:'CUSTOMERS',OPERATIONS:'OPERATIONS',TRUST:'TRUST',BILLING:'BILLING',SUPPORT:'SUPPORT'
});

const PERMISSION_FIELDS=Object.freeze({
  CUSTOMERS:'can_manage_customers',OPERATIONS:'can_manage_operations',TRUST:'can_manage_trust',
  BILLING:'can_manage_billing',SUPPORT:'can_manage_support'
});

const MANAGED_ERRORS=[
  'FORBIDDEN','NOT_FOUND','INVALID_ADMIN_OPERATIONS_VIEW','INVALID_ADMIN_RECORD_TYPE','INVALID_ADMIN_RECORD_COMMAND',
  'ADMIN_SELF_SUSPENSION_DENIED','SINGLE_TRUCK_LIMIT','SPONSORED_ACCESS_BUSINESS_ONLY'
];

function managedError(fallback,error){
  const message=String(error?.message||'');
  return new Error(MANAGED_ERRORS.find(code=>message.includes(code))||fallback,{cause:error});
}

export function hasPlatformPermission(user,permission){
  if(!Object.hasOwn(PERMISSION_FIELDS,permission))return false;
  if(user?.role==='ADMIN')return true;
  const field=PERMISSION_FIELDS[permission];
  return Boolean(field&&user?.role==='SUPPORT'&&user[field]);
}

function pageFromRows(rows,page,pageSize){
  const items=(rows||[]).map(row=>row?.payload||row);const total=Number(rows?.[0]?.total_count||0);
  return {items,total,page,pageSize,pageCount:Math.max(1,Math.ceil(total/pageSize))};
}

async function findAdminUsername(client,actorId,username,offset,limit){
  if(!/^@[a-z0-9][a-z0-9_-]{1,63}$/i.test(username))return {data:[],error:null};
  const response=await client.rpc('admin_account_handle_page',{actor_user_id:actorId,requested_username:username,requested_offset:offset,requested_limit:limit});
  if(response.error)throw managedError('SUPABASE_ADMIN_OPERATIONS_FAILED',response.error);
  const rows=response.data,handle=username.slice(1).toLowerCase();
  if(!Array.isArray(rows)||rows.length>limit)throw Error('SUPABASE_ADMIN_OPERATIONS_FAILED');
  for(const row of rows){
    const person=row?.payload;
    if(typeof row?.user_id!=='string'||person?.id!==row.user_id||!Number.isSafeInteger(Number(row.total_count))||Number(row.total_count)<rows.length)throw Error('SUPABASE_ADMIN_OPERATIONS_FAILED');
    const personal=person.username!==undefined,business=person.matched_business_handle!==undefined;
    if((!personal&&!business)||(personal&&person.username!==handle)||(business&&(person.matched_business_handle!==handle||!person.matched_business_name))){
      throw Error('SUPABASE_ADMIN_OPERATIONS_FAILED');
    }
  }
  const details=await Promise.all(rows.map(async({user_id,payload,total_count})=>{
    // Load account details through the same permission check and access audit as other exact lookups.
    const result=await client.rpc('managed_admin_operation_record',{actor_user_id:actorId,requested_view:'USERS',record_id:user_id,requested_kind:''});
    if(result.error)throw managedError('SUPABASE_ADMIN_OPERATIONS_FAILED',result.error);
    if(result.data?.id!==user_id)return null;
    const {username,matched_business_handle,matched_business_name}=payload;
    return {payload:{...result.data,...(username?{username}:{}),...(matched_business_handle?{matched_business_handle,matched_business_name}:{})},total_count};
  }));
  return {data:details.filter(Boolean),error:null};
}

export async function getAdminOperations(user,query='',options={}){
  const view=String(options.view||'WORKSPACES').toUpperCase();
  const requestedSize=Number(options.pageSize);const requestedPage=Number(options.page);
  const pageSize=Number.isSafeInteger(requestedSize)&&requestedSize>0?Math.min(50,requestedSize):20;
  let page=Number.isSafeInteger(requestedPage)&&requestedPage>0&&requestedPage<=1_000_000?requestedPage:1;const search=String(query||'').trim().slice(0,80);
  const client=createSupabaseAdminClient();
  const exactUsername=view==='USERS'&&search.startsWith('@');
  const readPage=offset=>exactUsername?findAdminUsername(client,user.id,search,offset,pageSize):client.rpc('managed_admin_operations_page',{actor_user_id:user.id,requested_view:view,search_text:search,requested_offset:offset,requested_limit:pageSize});
  const [countsResult,pageResult]=await Promise.all([
    client.rpc('managed_admin_operation_counts',{actor_user_id:user.id}),
    readPage((page-1)*pageSize)
  ]);
  if(countsResult.error||pageResult.error)throw managedError('SUPABASE_ADMIN_OPERATIONS_FAILED',countsResult.error||pageResult.error);
  // Window totals disappear with an empty offset page. Recover one bounded page
  // instead of presenting a false empty inventory after records are removed.
  let rows=pageResult.data;
  if(page>1&&!rows?.length){
    const recovered=await readPage(0);
    if(recovered.error)throw managedError('SUPABASE_ADMIN_OPERATIONS_FAILED',recovered.error);
    rows=recovered.data;page=1;
  }
  const pagination=pageFromRows(rows,page,pageSize);
  return {counts:countsResult.data||{},view,items:pagination.items,pagination,query:search};
}

export async function getAdminOperationRecord(user,view,id,kind=''){
  const selectedView=String(view||'').toUpperCase();
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('managed_admin_operation_record',{
    actor_user_id:user.id,requested_view:selectedView,record_id:String(id||''),requested_kind:String(kind||'').toUpperCase()
  });
  if(error)throw managedError('SUPABASE_ADMIN_OPERATION_RECORD_FAILED',error);
  return data||null;
}

async function adminCommand(user,type,id,command){
  if(['SUBSCRIPTION','SUBSCRIPTIONS','PLAN','PLANS','WORKSPACE_SPONSOR'].includes(type))throw new Error('BILLING_RETIRED');
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('managed_admin_record_command',{actor_user_id:user.id,record_type:type,record_id:id,command});
  if(error)throw managedError('SUPABASE_ADMIN_COMMAND_FAILED',error);return data;
}

export function updateFleetDriverPermissions(user,driverUserId,input){
  return adminCommand(user,'DRIVER_PERMISSIONS',driverUserId,{action:'UPDATE_PERMISSIONS',
    can_manage_capacity:Boolean(input.canManageCapacity),can_manage_tracking:Boolean(input.canManageTracking)});
}

export function setAdminRecordActive(user,recordType,recordId,active){
  return adminCommand(user,String(recordType||'').toUpperCase(),recordId,{action:'SET_ACTIVE',active:Boolean(active)});
}

export function moderateAdminRecord(user,recordType,recordId,command){
  return adminCommand(user,String(recordType||'').toUpperCase(),recordId,{action:String(command||'').toUpperCase()});
}

export function grantSponsoredBusinessAccess(user,organizationId){
  return adminCommand(user,'WORKSPACE_SPONSOR',organizationId,{action:'GRANT'});
}
