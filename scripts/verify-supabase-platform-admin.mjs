import crypto from 'node:crypto';
import {createClient} from '@supabase/supabase-js';

const url=String(process.env.SUPABASE_SEED_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||'').trim();
const serviceRoleKey=String(process.env.SUPABASE_SEED_SERVICE_ROLE_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
const anonKey=String(process.env.SUPABASE_SEED_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||'').trim();
if(!url||!serviceRoleKey||!anonKey)throw new Error('SUPABASE_PLATFORM_ADMIN_VERIFY_CONFIG_MISSING');
if(!new Set(['127.0.0.1','localhost','::1']).has(new URL(url).hostname))throw new Error('REMOTE_PLATFORM_ADMIN_VERIFY_REFUSED');
const service=createClient(url,serviceRoleKey,{auth:{autoRefreshToken:false,persistSession:false}});
const anon=createClient(url,anonKey,{auth:{autoRefreshToken:false,persistSession:false}});

async function createIdentity(email){
  const {data,error}=await service.auth.admin.createUser({email,password:crypto.randomBytes(24).toString('base64url'),email_confirm:true});
  if(error||!data.user)throw new Error('PLATFORM_ADMIN_VERIFY_IDENTITY_CREATE_FAILED');return data.user.id;
}

async function expectError(call,code){
  const {error}=await call();if(!error||!String(error.message).includes(code))throw new Error(`EXPECTED_PLATFORM_ADMIN_REJECTION_MISSING:${code}`);
}

const suffix=crypto.randomUUID().slice(0,12);const startedAt=new Date().toISOString();
const customerEmail=`admin-customer-${suffix}@loadgistic.local`;const driverEmail=`admin-driver-${suffix}@loadgistic.local`;
const supportEmail=`admin-support-${suffix}@loadgistic.local`;const organizationId=crypto.randomUUID();
const vehicleId=crypto.randomUUID();const routeId=crypto.randomUUID();const subscriptionId=crypto.randomUUID();
const adminEmail=`admin-verify-${suffix}@loadgistic.local`;
let adminId;let customerId;let driverId;let supportId;
try{
  const {data:admin,error:adminError}=await service.from('profiles').select('id').eq('role','ADMIN').eq('active',true).limit(1).maybeSingle();
  if(adminError||!admin)throw new Error('PLATFORM_ADMIN_VERIFY_ADMIN_MISSING');
  const {data:plan,error:planError}=await service.from('plans').select('id').eq('audience','BUSINESS').eq('active',true).limit(1).maybeSingle();
  if(planError||!plan)throw new Error('PLATFORM_ADMIN_VERIFY_PLAN_MISSING');
  // Run even the rejected self-suspension against an isolated account.
  adminId=await createIdentity(adminEmail);
  customerId=await createIdentity(customerEmail);driverId=await createIdentity(driverEmail);supportId=await createIdentity(supportEmail);
  for(const [table,rows] of [
    ['profiles',[
      {id:adminId,email:adminEmail,full_name:'Managed Admin Verifier',role:'ADMIN',active:true},
      {id:customerId,email:customerEmail,full_name:'Managed Admin Customer',role:'SHIPPER',active:true},
      {id:driverId,email:driverEmail,full_name:'Managed Admin Driver',role:'DRIVER',active:true},
      {id:supportId,email:supportEmail,full_name:'Managed Customer Manager',role:'SUPPORT',active:true}
    ]],
    ['organizations',[{id:organizationId,name:'Managed Admin Test Business',handle:`managed-admin-${suffix}`,type:'ENTERPRISE_SHIPPER',city:'Addis Ababa'}]],
    ['organization_members',[{id:crypto.randomUUID(),user_id:customerId,organization_id:organizationId,membership_role:'OWNER'}]],
    ['drivers',[{id:crypto.randomUUID(),organization_id:organizationId,user_id:driverId,name:'Managed Admin Driver',active:true}]],
    ['support_agent_profiles',[{user_id:supportId,active:true,available:false,max_open_conversations:3,
      can_manage_customers:true,can_manage_operations:false,can_manage_trust:false,can_manage_billing:false,can_manage_support:false}]],
    ['vehicles',[{id:vehicleId,organization_id:organizationId,label:'Managed verifier truck',category:'LIGHT_TRUCK',
      make:'Isuzu',model:'NPR',cargo_configuration:'Light stake body truck',platform_number:`LG-VEH-VERIFY-${suffix}`,active:true}]],
    ['profile_routes',[{id:routeId,organization_id:organizationId,origin:'Addis Ababa, Ethiopia',destination:'Bishoftu, Ethiopia',
      created_by:customerId,geometry:'ROUTE',route_points_json:[
        {place_ref:'builtin:addis ababa',label:'Addis Ababa, Ethiopia',lat:9.03,lng:38.74},
        {place_ref:'builtin:bishoftu',label:'Bishoftu, Ethiopia',lat:8.75,lng:38.99}
      ]}]],
    ['subscriptions',[{id:subscriptionId,organization_id:organizationId,plan_id:plan.id,status:'TRIAL',billing_model:'FLAT_MONTHLY',
      starts_at:new Date().toISOString(),ends_at:new Date(Date.now()+7*86400000).toISOString()}]]
  ]){
    const operation=table==='profiles'?service.from(table).upsert(rows,{onConflict:'id'}):service.from(table).insert(rows);
    const {error}=await operation;if(error)throw new Error(`PLATFORM_ADMIN_VERIFY_FIXTURE_${table.toUpperCase()}_FAILED:${error.message}`);
  }

  const forbiddenProjectionKeys=['storage_path','code_hash','tracking_token','location_lat','location_lng','password'];
  for(const view of ['USERS','WORKSPACES','TRUCKS','DRIVERS','TRACKING','CAPACITY','ROUTES','SUBSCRIPTIONS']){
    const {data,error}=await service.rpc('managed_admin_operations_page',{actor_user_id:adminId,requested_view:view,search_text:'',requested_offset:0,requested_limit:2});
    if(error||data.length>2)throw new Error(`PLATFORM_ADMIN_VERIFY_VIEW_FAILED:${view}:${error?.message||'UNBOUNDED'}`);
    const serialized=JSON.stringify(data);for(const key of forbiddenProjectionKeys)if(serialized.includes(`\"${key}\"`))throw new Error(`PLATFORM_ADMIN_PRIVATE_FIELD_EXPOSED:${view}:${key}`);
  }
  for(const [view,id,kind] of [
    ['USERS',customerId,''],['WORKSPACES',organizationId,'ORGANIZATION'],['TRUCKS',vehicleId,''],
    ['DRIVERS',driverId,''],['ROUTES',routeId,'PROFILE_ROUTE'],['SUBSCRIPTIONS',subscriptionId,'']
  ]){
    const {data,error}=await service.rpc('managed_admin_operation_record',{
      actor_user_id:adminId,requested_view:view,record_id:id,requested_kind:kind
    });
    if(error||!data?.id||data.id!==id)throw new Error(`PLATFORM_ADMIN_VERIFY_DETAIL_FAILED:${view}:${error?.message||'EMPTY'}`);
    const serialized=JSON.stringify(data);for(const key of forbiddenProjectionKeys)if(serialized.includes(`\"${key}\"`))throw new Error(`PLATFORM_ADMIN_DETAIL_PRIVATE_FIELD_EXPOSED:${view}:${key}`);
  }
  const {error:customerViewError}=await service.rpc('managed_admin_operations_page',{actor_user_id:supportId,requested_view:'WORKSPACES',search_text:'Managed Admin',requested_offset:0,requested_limit:5});
  if(customerViewError)throw new Error(`PLATFORM_ADMIN_DELEGATED_CUSTOMER_DENIED:${customerViewError.message}`);
  await expectError(()=>service.rpc('managed_admin_operations_page',{actor_user_id:supportId,requested_view:'TRUCKS',search_text:'',requested_offset:0,requested_limit:5}),'FORBIDDEN');
  await expectError(()=>service.rpc('managed_admin_operations_page',{actor_user_id:customerId,requested_view:'WORKSPACES',search_text:'',requested_offset:0,requested_limit:5}),'FORBIDDEN');

  await service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:'USER',record_id:customerId,command:{action:'SET_ACTIVE',active:false}}).then(({error})=>{if(error)throw error;});
  await service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:'USER',record_id:customerId,command:{action:'SET_ACTIVE',active:true}}).then(({error})=>{if(error)throw error;});
  await expectError(()=>service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:'USER',record_id:adminId,command:{action:'SET_ACTIVE',active:false}}),'ADMIN_SELF_SUSPENSION_DENIED');
  await service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:'VEHICLE',record_id:vehicleId,command:{action:'SET_ACTIVE',active:false}}).then(({error})=>{if(error)throw error;});
  await service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:'VEHICLE',record_id:vehicleId,command:{action:'SET_ACTIVE',active:true}}).then(({error})=>{if(error)throw error;});
  await service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:'DRIVER_PERMISSIONS',record_id:driverId,
    command:{action:'UPDATE_PERMISSIONS',can_manage_capacity:true,can_manage_tracking:false}}).then(({error})=>{if(error)throw error;});
  const {data:permission,error:permissionError}=await service.from('driver_permissions').select('can_manage_capacity,can_manage_tracking').eq('user_id',driverId).single();
  if(permissionError||!permission.can_manage_capacity||permission.can_manage_tracking)throw new Error('PLATFORM_ADMIN_DRIVER_PERMISSION_NOT_PERSISTED');
  await service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:'PROFILE_ROUTE',record_id:routeId,command:{action:'REMOVE'}}).then(({error})=>{if(error)throw error;});
  const {data:subscriptionBefore,error:beforeError}=await service.from('subscriptions').select('*').eq('id',subscriptionId).single();
  if(beforeError)throw new Error('PLATFORM_ADMIN_HISTORY_READ_FAILED');
  for(const [type,action] of [['SUBSCRIPTION','PAID'],['SUBSCRIPTION','EXPIRE'],['WORKSPACE_SPONSOR','GRANT']]){
    await expectError(()=>service.rpc('managed_admin_record_command',{actor_user_id:adminId,record_type:type,record_id:type==='WORKSPACE_SPONSOR'?organizationId:subscriptionId,command:{action}}),'BILLING_RETIRED');
  }
  const {data:subscriptionAfter,error:afterError}=await service.from('subscriptions').select('*').eq('id',subscriptionId).single();
  if(afterError||JSON.stringify(subscriptionAfter)!==JSON.stringify(subscriptionBefore))throw new Error('PLATFORM_ADMIN_HISTORY_MUTATED');

  for(const [name,args] of [
    ['managed_admin_operation_counts',{actor_user_id:adminId}],
    ['managed_admin_operations_page',{actor_user_id:adminId,requested_view:'USERS',search_text:'',requested_offset:0,requested_limit:1}],
    ['managed_admin_operation_record',{actor_user_id:adminId,requested_view:'USERS',record_id:customerId,requested_kind:''}],
    ['managed_admin_record_command',{actor_user_id:adminId,record_type:'USER',record_id:customerId,command:{action:'SET_ACTIVE',active:true}}],
  ]){
    const {error}=await anon.rpc(name,args);if(!error)throw new Error(`PLATFORM_ADMIN_ANONYMOUS_RPC_ALLOWED:${name}`);
  }
}finally{
  // Do not delete unrelated concurrent local audit activity.
  for(const id of [adminId,customerId,driverId,supportId,organizationId,vehicleId,routeId,subscriptionId]){
    if(id)await service.from('audit_logs').delete().eq('entity_id',id).gte('created_at',startedAt);
  }
  for(const id of [adminId,customerId,driverId,supportId])if(id)await service.from('audit_logs').delete().eq('actor_user_id',id);
  await service.from('subscriptions').delete().eq('id',subscriptionId);
  await service.from('profile_routes').delete().eq('id',routeId);
  await service.from('vehicles').delete().eq('id',vehicleId);
  await service.from('organizations').delete().eq('id',organizationId);
  // The temporary admin is referenced by the records it modified, so delete it last.
  let cleanupFailed=false;
  for(const id of [customerId,driverId,supportId,adminId]){
    if(!id)continue;
    const {error}=await service.auth.admin.deleteUser(id);
    if(error)cleanupFailed=true;
  }
  if(cleanupFailed)throw new Error('PLATFORM_ADMIN_VERIFY_IDENTITY_CLEANUP_FAILED');
}
process.stdout.write('Supabase bounded platform inventory, delegated permission denial, reversible admin commands, safe projection, and browser denial checks passed.\n');
