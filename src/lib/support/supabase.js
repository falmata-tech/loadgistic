import {isTransportSupportMember,canSendSupportMessage} from '../support-policy.js';
import {removePrivateUpload,readPrivateUpload,storePrivateUpload} from '../private-storage.js';
import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {requireTeamCreator} from './team-authorization.js';
import {supportHistoryCursor,supportMessageWindow} from '../support-history.js';
import {readWindowedPage} from '../pagination.js';
import {commitPrivateUpload} from '../private-upload-commit.js';
import {readAuthorizedPrivateFile} from '../authorized-private-file.js';

const ERRORS=['PUBLIC_SUPPORT_CLOSED','FORBIDDEN','NOT_FOUND','INVALID_SUPPORT_CATEGORY','INVALID_SUPPORT_MESSAGE','SUPPORT_CONVERSATION_ALREADY_OPEN',
  'SUPPORT_MESSAGE_RATE_LIMITED','SUPPORT_CONVERSATION_CLOSED','SUPPORT_AGENT_UNAVAILABLE','SUPPORT_AGENT_AT_CAPACITY',
  'SUPPORT_CONVERSATION_NOT_WAITING','INVALID_SUPPORT_VIEW','CALLBACK_PHONE_REQUIRED','GUEST_CONVERSATION_ALREADY_OPEN',
  'GUEST_SUPPORT_ACCESS_DENIED','INVALID_SUPPORT_AGENT_LIMIT','MISSING_REQUIRED_FIELDS','EMAIL_ALREADY_EXISTS',
  'MANAGED_IDENTITY_NOT_FOUND','INVALID_PRIVATE_STORAGE_REFERENCE','INVALID_SUPPORT_CURSOR','INVALID_SUPPORT_RESOLUTION'];

function managedError(fallback,error){
  const message=String(error?.message||'');
  return new Error(ERRORS.find(code=>message.includes(code))||fallback,{cause:error});
}

function bounds(options={},defaultSize=12){
  const requestedSize=Number(options.pageSize),requestedPage=Number(options.page);
  const pageSize=Number.isSafeInteger(requestedSize)&&requestedSize>0?Math.min(50,requestedSize):defaultSize;
  const page=Number.isSafeInteger(requestedPage)&&requestedPage>0&&requestedPage<=1_000_000?requestedPage:1;
  return {page,pageSize,offset:(page-1)*pageSize};
}

function pageFromRows(rows,options={},defaultSize=12){
  const {page,pageSize}=bounds(options,defaultSize);
  const items=(rows||[]).map(row=>row?.payload||row);
  const total=Number(rows?.[0]?.total_count||0);
  return {items,total,page,pageSize,pageCount:Math.max(1,Math.ceil(total/pageSize))};
}

function pageFromJson(data,options={},defaultSize=15){
  const {page,pageSize}=bounds(options,defaultSize);const total=Number(data?.total||0);
  return {...data,items:data?.items||[],total,page,pageSize,pageCount:Math.max(1,Math.ceil(total/pageSize))};
}

function uploadCommand(stored){
  return stored?{storage_path:stored.path,original_name:stored.originalName,mime_type:stored.mimeType,size_bytes:stored.size}:{};
}

export async function createSupportConversation(user,input){
  if(!isTransportSupportMember(user))throw new Error('FORBIDDEN');
  const client=createSupabaseAdminClient();
  const command={category:String(input.category||''),body:String(input.body||'')};
  const context=input.trackingContext;
  const {data,error}=context?.trackingCase
    ? await client.rpc('create_managed_tracking_interruption_support_conversation',{actor_id:user.id,command,session_id:context.trackingSession,case_id:context.trackingCase})
    : context
    ? await client.rpc('create_managed_tracking_support_conversation',{actor_id:user.id,command,session_id:context.trackingSession||null,shipment_id:context.trackingShipment||null})
    : await client.rpc('create_managed_support_conversation',{actor_user_id:user.id,command});
  if(error)throw managedError('SUPABASE_SUPPORT_CREATE_FAILED',error);return data;
}

export async function getSupportTrackingPreview(user,input){
  if(!isTransportSupportMember(user))throw new Error('FORBIDDEN');
  const client=createSupabaseAdminClient();
  const {data,error}=input.trackingCase
    ? await client.rpc('support_tracking_interruption_preview',{actor_id:user.id,session_id:input.trackingSession,case_id:input.trackingCase})
    : await client.rpc('support_tracking_preview',{actor_id:user.id,session_id:input.trackingSession||null,shipment_id:input.trackingShipment||null});
  if(error)throw managedError('SUPABASE_SUPPORT_TRACKING_FAILED',error);
  return data;
}

export async function listMemberSupportConversations(user,options={}){
  const client=createSupabaseAdminClient();
  return readWindowedPage(async(offset,limit)=>{
    const {data,error}=await client.rpc('managed_member_support_page',{actor_user_id:user.id,requested_offset:offset,requested_limit:limit});
    if(error)throw managedError('SUPABASE_SUPPORT_HISTORY_FAILED',error);
    return data||[];
  },{page:options.page,pageSize:options.pageSize||10});
}

export async function getOpenMemberSupportConversation(user){
  const client=createSupabaseAdminClient();const {data,error}=await client.rpc('managed_open_member_support',{actor_user_id:user.id});
  if(error)throw managedError('SUPABASE_SUPPORT_OPEN_FAILED',error);return data||null;
}

export async function getSupportConversation(user,conversationId,options={}){
  const before=supportHistoryCursor(options.beforeMessageId);
  const client=createSupabaseAdminClient();const {data,error}=await client.rpc('managed_support_thread_with_interruption',{
    actor_id:user.id,target_conversation:conversationId,message_limit:Math.max(1,Math.min(50,Number(options.messageLimit)||50)),before_message:before,
  });
  if(error)throw managedError('SUPABASE_SUPPORT_CONVERSATION_FAILED',error);return supportMessageWindow(data);
}

export async function listSupportInbox(user,view='ASSIGNED',options={}){
  const client=createSupabaseAdminClient();
  async function read(paging){
    const {data,error}=await client.rpc('managed_support_inbox',{
      actor_user_id:user.id,requested_view:String(view||'ASSIGNED'),requested_offset:paging.offset,requested_limit:paging.pageSize
    });
    if(error)throw managedError('SUPABASE_SUPPORT_INBOX_FAILED',error);
    return pageFromJson(data,paging,15);
  }
  const paging=bounds(options,15),first=await read(paging);
  return first.page>first.pageCount?read({...paging,page:1,offset:0}):first;
}

export async function sendSupportMessage(user,conversationId,body){
  if(!canSendSupportMessage(user))throw new Error('FORBIDDEN');
  const client=createSupabaseAdminClient();const {error}=await client.rpc('send_managed_support_message',{actor_user_id:user.id,conversation_id:conversationId,message_body:String(body||'')});
  if(error)throw managedError('SUPABASE_SUPPORT_MESSAGE_FAILED',error);
}

export async function claimSupportConversation(user,conversationId){
  const client=createSupabaseAdminClient();const {error}=await client.rpc('claim_managed_support_conversation',{actor_user_id:user.id,conversation_id:conversationId});
  if(error)throw managedError('SUPABASE_SUPPORT_CLAIM_FAILED',error);
}

export async function closeSupportConversation(user,conversationId,resolution=''){
  const client=createSupabaseAdminClient();
  const {error}=['ADMIN','SUPPORT'].includes(user.role)
    ? await client.rpc('close_managed_support_with_resolution',{actor_id:user.id,target_conversation:conversationId,resolution_note:resolution})
    : await client.rpc('close_managed_support_conversation',{actor_user_id:user.id,conversation_id:conversationId});
  if(error)throw managedError('SUPABASE_SUPPORT_CLOSE_FAILED',error);
}

export async function updateSupportAvailability(user,available){
  const client=createSupabaseAdminClient();const {error}=await client.rpc('update_managed_support_availability',{actor_user_id:user.id,requested_available:Boolean(available)});
  if(error)throw managedError('SUPABASE_SUPPORT_AVAILABILITY_FAILED',error);
}

export async function getAssistedMatchingAvailability(){
  const client=createSupabaseAdminClient();const {data,error}=await client.rpc('managed_assisted_matching_availability');
  if(error)throw managedError('SUPABASE_ASSISTED_AVAILABILITY_FAILED',error);return data||{available:false,availableTeamMembers:0};
}

export async function createGuestSupportConversation(input,file=/** @type {File|null} */(null)){
  throw new Error('PUBLIC_SUPPORT_CLOSED');
}

async function getGuestConversation(actor,conversationId,emailDigest,options={}){
  const before=supportHistoryCursor(options.beforeMessageId);
  const client=createSupabaseAdminClient();const {data,error}=await client.rpc(before?'managed_guest_support_history':'managed_guest_support_conversation',{
    actor_user_id:actor?.id||null,conversation_id:conversationId,requested_email_digest:emailDigest||null,
    requested_limit:Math.max(1,Math.min(50,Number(options.messageLimit)||50)),
    ...(before?{requested_before:before}:{mark_read:options.markRead!==false})
  });
  if(error)throw managedError('SUPABASE_GUEST_SUPPORT_CONVERSATION_FAILED',error);return supportMessageWindow(data);
}

export function getGuestSupportConversationForTeam(user,conversationId,options={}){return getGuestConversation(user,conversationId,null,options);}

export async function listGuestSupportInbox(user,view='ASSIGNED',options={}){
  const paging=bounds(options,15);const client=createSupabaseAdminClient();const {data,error}=await client.rpc('managed_guest_support_inbox',{
    actor_user_id:user.id,requested_view:String(view||'ASSIGNED'),requested_offset:paging.offset,requested_limit:paging.pageSize
  });
  if(error)throw managedError('SUPABASE_GUEST_SUPPORT_INBOX_FAILED',error);return pageFromRows(data,options,15);
}

export async function claimGuestSupportConversation(user,conversationId){
  const client=createSupabaseAdminClient();const {error}=await client.rpc('claim_managed_guest_support',{actor_user_id:user.id,conversation_id:conversationId});
  if(error)throw managedError('SUPABASE_GUEST_SUPPORT_CLAIM_FAILED',error);
}

export async function sendGuestSupportMessage(actor,conversationId,body,emailDigest=/** @type {string|null} */(null),file=/** @type {File|null} */(null)){
  if(!actor||emailDigest||!['ADMIN','SUPPORT'].includes(actor.role))throw new Error('PUBLIC_SUPPORT_CLOSED');
  const stored=file&&typeof file.arrayBuffer==='function'&&file.size?await storePrivateUpload(file,'guest-support'):null;
  const client=createSupabaseAdminClient();await commitPrivateUpload(stored,async()=>{const {error}=await client.rpc('send_managed_guest_support_message',{
    actor_user_id:actor?.id||null,conversation_id:conversationId,requested_email_digest:emailDigest||null,message_body:String(body||''),command:uploadCommand(stored)
  });
  if(error)throw managedError('SUPABASE_GUEST_SUPPORT_MESSAGE_FAILED',error);
  },removePrivateUpload);
}

export async function closeGuestSupportConversation(user,conversationId){
  const client=createSupabaseAdminClient();const {error}=await client.rpc('close_managed_guest_support',{actor_user_id:user.id,conversation_id:conversationId,requested_email_digest:null});
  if(error)throw managedError('SUPABASE_GUEST_SUPPORT_CLOSE_FAILED',error);
}

export async function readGuestSupportAttachment(actor,conversationId,attachmentId,emailDigest=/** @type {string|null} */(null)){
  const client=createSupabaseAdminClient();const file=await readAuthorizedPrivateFile(async()=>{const {data,error}=await client.rpc('managed_guest_support_attachment_file',{
    actor_user_id:actor?.id||null,conversation_id:conversationId,attachment_id:attachmentId,requested_email_digest:emailDigest||null
  });
  if(error||!data)throw managedError('NOT_FOUND',error);
  return {...data,file_path:data.storage_path};
  },{read:readPrivateUpload});
  if(!file)throw new Error('NOT_FOUND');
  return file;
}

export async function listSupportAgents(user,options={}){
  const client=createSupabaseAdminClient();
  return readWindowedPage(async(offset,limit)=>{
    const {data,error}=await client.rpc('managed_support_agent_page',{actor_user_id:user.id,requested_offset:offset,requested_limit:limit});
    if(error)throw managedError('SUPABASE_SUPPORT_AGENT_PAGE_FAILED',error);
    return data||[];
  },{page:options.page,pageSize:options.pageSize||10});
}

function agentCommand(input){if(input.canManageBrokerage)throw new Error('PLATFORM_BROKERAGE_RETIRED');return {
  name:String(input.name||''),email:String(input.email||'').trim().toLowerCase(),
  active:Boolean(input.active),available:Boolean(input.available),can_manage_customers:Boolean(input.canManageCustomers),
  can_manage_operations:Boolean(input.canManageOperations),can_manage_trust:Boolean(input.canManageTrust),
  can_manage_billing:Boolean(input.canManageBilling),can_manage_support:Boolean(input.canManageSupport??true),can_manage_brokerage:false,can_manage_featured:Boolean(input.canManageFeatured)
};}

export async function createSupportAgent(user,input){
  const client=createSupabaseAdminClient();
  await requireTeamCreator(client,user);
  const command=agentCommand({...input,active:true,available:true,canManageBilling:false});if(!command.name||!command.email)throw new Error('MISSING_REQUIRED_FIELDS');
  const {data:created,error:createError}=await client.auth.admin.createUser({
    email:command.email,email_confirm:true,user_metadata:{full_name:command.name},app_metadata:{role:'SUPPORT',provisioned_by:'loadgistic-admin'}
  });
  if(createError||!created.user)throw managedError('SUPABASE_SUPPORT_IDENTITY_CREATE_FAILED',createError);
  const {data,error}=await client.rpc('create_managed_support_agent',{actor_user_id:user.id,agent_auth_user_id:created.user.id,command});
  if(error){await client.auth.admin.deleteUser(created.user.id).catch(()=>undefined);throw managedError('SUPABASE_SUPPORT_AGENT_CREATE_FAILED',error);}return data;
}

export async function updateSupportAgent(user,agentUserId,input){
  const client=createSupabaseAdminClient();const {error}=await client.rpc('update_managed_support_agent',{actor_user_id:user.id,agent_user_id:agentUserId,command:agentCommand(input)});
  if(error)throw managedError('SUPABASE_SUPPORT_AGENT_UPDATE_FAILED',error);
}
