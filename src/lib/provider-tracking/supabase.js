import {readWindowedPage} from '../pagination.js';
import {phoneLocationCommand} from '../phone-location-command.js';
import {providerShipmentHistoryQuery} from '../provider-shipment-history.js';
import {randomUUID} from 'node:crypto';
import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {normalizePrivateContactEmail} from '../domain.js';
import {readPrivateUpload} from '../private-storage.js';
import {trackingLogisticsContact} from '../tracking-sessions/logistics-contact.js';
import {
  hashProviderTrackingCode,
  hashTrackingAccessCode,
  providerTrackingOtpCode,
  providerTrackingRecipientDigest,
  randomCode,
  reviewAccessCode,
  trackingAccessCode
} from '../security.js';

const TRACKING_ERRORS=[
  'TRACKING_PROOF_CAPTURE_REQUIRED','TRACKING_PROOF_CAPTURE_EXPIRED','TRACKING_PROOF_CAPTURE_CHANGED','TRACKING_PROOF_CAPTURE_FORBIDDEN',
  'TRACKING_USE_CONFLICT','VEHICLE_DEDICATED','VEHICLE_TRACKING_REVIEW_HOLD',
  'TRACKING_REGISTERED_OWNER_REQUIRED','TRACKING_EMAIL_SHARING_RETIRED','TRACKING_LINK_REQUIRED',
  'TRACKING_GPS_LOCATION_AUTOMATIC','TRACKING_CHANGED','PHONE_LOCATION_UNAVAILABLE','INVALID_PHONE_LOCATION','TRACKING_OWNER_SHARES_ACCESS',
  'TRACKING_MODE_LOCKED','TRACKING_OWNER_APPROVAL_REQUIRED','TRACKING_HANDOVER_PROOF_REQUIRED','TRACKING_LOADING_PROOF_REQUIRED','TRACKING_SESSION_EXPIRED','TRACKING_APPROVAL_FORBIDDEN','TRACKING_NOT_READY_FOR_APPROVAL','TRACKING_APPEAL_NOT_READY','TRACKING_APPEAL_REASON_REQUIRED','TRACKING_INVESTIGATION_REQUIRED','TRACKING_APPEAL_CLOSED','TRACKING_STAFF_RELEASE_REQUIRED','TRACKING_DELIVERY_DATE_REQUIRED','TRACKING_DELIVERY_DATE_LOCKED',

  'FORBIDDEN','SUBSCRIPTION_ACCESS_REQUIRED','NOT_FOUND','INVALID_TRACKING_INPUT',
  'INVALID_EMAIL','INVALID_CARGO_SUMMARY','INVALID_TRACKING_MODE','LOCALITY_REQUIRED',
  'ROUTE_LOCATIONS_MUST_DIFFER','INVALID_DELIVERY_DATE','INVALID_VEHICLE',
  'DRIVER_REQUIRED_FOR_SHIPMENT','TRACKING_ALREADY_EXISTS','INVALID_STATUS_TRANSITION',
  'ISSUE_NOTE_REQUIRED','PROOF_NOT_ALLOWED_FOR_STATUS','INVALID_PRIVATE_PROOF',
  'ASSIGNED_DRIVER_LOCATION_REQUIRED','TRACKING_DEVICE_LOCATION_REQUIRED',
  'TRACKING_LOCATION_NOT_ENABLED','INVALID_TRACKING_CODE','REVIEW_NOT_ALLOWED',
  'INVALID_RATING','REVIEW_ALREADY_SUBMITTED','REVIEW_DISPUTE_NOT_ALLOWED',
  'REVIEW_ALREADY_DISPUTED','REVIEW_DISPUTE_REASON_REQUIRED',
  'INVALID_RATING_REVIEW_STATUS','RATING_REVIEW_NOTE_REQUIRED','RATING_ALREADY_REVIEWED',
  'INVALID_TRACKING_RECIPIENTS','TRACKING_RECIPIENTS_CLOSED','TRACKING_RECIPIENT_EXISTS',
  'TRACKING_RECIPIENT_LIMIT','TRACKING_OWNER_RECIPIENT_REQUIRED','TRACKING_ACCESS_DENIED'
];

function trackingError(fallback,error){
  const message=String(error?.message||'');
  const known=TRACKING_ERRORS.find(code=>message.includes(code));
  return new Error(known||fallback,{cause:error});
}

function payload(value){
  return value&&typeof value==='object'&&'payload' in value?value.payload:value;
}

export async function getSupabaseProviderTrackingWorkspace(user,options={}){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('provider_tracking_workspace',{
    actor_user_id:user.id,requested_limit:Math.max(1,Math.min(100,Number(options.limit)||50))
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_WORKSPACE_FAILED',error);
  return data||{vehicles:[],shipments:[],access:{can_manage_tracking:false}};
}

export async function getSupabaseProviderTrackingHistory(user,options={}){
  const {page,reference}=providerShipmentHistoryQuery(options);
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('provider_tracking_history',{
    actor_user_id:user.id,requested_page:page,requested_reference:reference
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_WORKSPACE_FAILED',error);
  return data||{vehicles:[],shipments:[],access:{can_manage_tracking:false},page:1,pageCount:1};
}

export async function createSupabaseProviderShipment(user,input){
  const id=randomUUID();
  const code=randomCode('LGX');
  const ownerCode=trackingAccessCode(id);
  const reviewCode=reviewAccessCode(id);
  const contactEmail=String(input.customerEmail??'').trim()?normalizePrivateContactEmail(input.customerEmail):null;
  const additionalEmails=[...new Set((Array.isArray(input.additionalRecipientEmails)?input.additionalRecipientEmails:[])
    .map(normalizePrivateContactEmail))].filter(email=>email!==contactEmail);
  if(additionalEmails.length)throw new Error('TRACKING_OWNER_SHARES_ACCESS');
  const client=createSupabaseAdminClient();
  let team=null;
  if(contactEmail){
    const contact=await client.rpc('resolve_tracking_logistics_partner',{actor_user_id:user.id,contact_email:contactEmail});
    if(contact.error)throw trackingError('SUPABASE_PROVIDER_TRACKING_CREATE_FAILED',contact.error);
    team=trackingLogisticsContact(contact.data);
    if(!team)throw new Error('SUPABASE_PROVIDER_TRACKING_CREATE_FAILED');
  }
  const {data,error}=await client.rpc(team?'create_provider_tracking_with_recipients':'start_tracking_without_partner',{
    actor_user_id:user.id,
    command:{
      id,code,vehicle_id:String(input.vehicleId||''),
      origin_place_ref:String(input.originPlaceRef||''),
      passing_place_ref:String(input.passingPlaceRef||''),
      destination_place_ref:String(input.destinationPlaceRef||''),
      cargo_summary:String(input.cargoSummary||''),

      expected_pickup_date:String(input.expectedPickupDate||''),
      expected_delivery_date:String(input.expectedDeliveryDate||''),
      tracking_mode:String(input.trackingMode||'STATUS_ONLY'),
      ...(team?{customer_email:team.ownerEmail,customer_email_digest:team.digest,
        contact_email:contactEmail,recipient_workspace_id:team.workspaceId,
        tracking_code_hash:hashProviderTrackingCode(ownerCode),review_code_hash:hashProviderTrackingCode(reviewCode)}:{})
    }
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_CREATE_FAILED',error);
  const created=payload(data)||{};
  return {id:created.id||id,code:created.code||code};
}

export async function listSupabaseProviderShipments(user,options={}){
  const workspace=await getSupabaseProviderTrackingWorkspace(user,options);
  return workspace.shipments||[];
}

export async function getSupabaseProviderShipment(user,id){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('provider_tracking_detail',{
    actor_user_id:user.id,shipment_lookup:String(id||'')
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_DETAIL_FAILED',error);
  if(!data)return null;
  const shipment=payload(data);
  const {data:recipientRows,error:recipientError}=await client.rpc('list_provider_tracking_recipients',{
    actor_user_id:user.id,target_shipment_id:String(shipment.id||'')
  });
  if(recipientError)throw trackingError('SUPABASE_PROVIDER_TRACKING_DETAIL_FAILED',recipientError);
  return {
    ...shipment,
    tracking_recipients:(recipientRows||[]).map(payload)
  };
}

export async function beginSupabaseTrackingProofCapture(userId,id,status){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('tracking_proof_begin_capture',{
    actor_user_id:userId,target_shipment_id:id,target_status:status
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_STATUS_FAILED',error);
  return {captureId:data};
}

export async function updateSupabaseProviderShipmentStatus(user,id,nextStatus,note='',proof=null,locationInput=null,captureId=null){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('update_provider_tracking_status_with_capture',{
    actor_user_id:user.id,target_shipment_id:String(id||''),
    command:{
      next_status:String(nextStatus||''),note:String(note||''),
      capture_id:captureId,
      proof:proof?{path:proof.path,original_name:proof.originalName,mime_type:proof.mimeType}:null,
      location:locationInput?{
        area:String(locationInput.locationArea||''),lat:String(locationInput.approximateLat??''),
        lng:String(locationInput.approximateLng??''),precision_km:String(locationInput.locationPrecisionKm||''),
        source:String(locationInput.locationSource||''),...(locationInput.phoneInstallation?{phone_installation:phoneLocationCommand(locationInput.phoneInstallation)}:{})
      }:null
    }
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_STATUS_FAILED',error);
  return payload(data);
}

export async function updateSupabaseProviderShipmentLocation(user,id,input){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('update_provider_tracking_location',{
    actor_user_id:user.id,target_shipment_id:String(id||''),
    command:{
      area:String(input.locationArea||''),lat:String(input.approximateLat??''),
      lng:String(input.approximateLng??''),precision_km:String(input.locationPrecisionKm||''),
      source:String(input.locationSource||''),...(input.phoneInstallation?{phone_installation:phoneLocationCommand(input.phoneInstallation)}:{})
    }
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_LOCATION_FAILED',error);
  return payload(data);
}

export async function requestSupabaseProviderTrackingOtp(emailValue,code){
  const email=normalizePrivateContactEmail(emailValue);
  const challengeId=randomUUID();
  const accessCode=providerTrackingOtpCode(challengeId);
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('request_provider_tracking_otp',{
    challenge_id:challengeId,
    normalized_recipient_email:email,
    recipient_digest:providerTrackingRecipientDigest(email),
    tracking_code_digest:hashProviderTrackingCode(code),
    challenge_code_digest:hashTrackingAccessCode(accessCode),
    challenge_expires_at:new Date(Date.now()+10*60*1000).toISOString()
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_OTP_REQUEST_FAILED',error);
  return data
    ?{accepted:true,deliveryQueued:true,challengeId,accessCode}
    :{accepted:true,deliveryQueued:false,challengeId};
}

export async function verifySupabaseProviderTrackingOtp(emailValue,code,challengeId,otp){
  const email=normalizePrivateContactEmail(emailValue);
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('consume_provider_tracking_otp',{
    challenge_id:String(challengeId||''),
    recipient_digest:providerTrackingRecipientDigest(email),
    tracking_code_digest:hashProviderTrackingCode(code),
    submitted_code_digest:hashTrackingAccessCode(String(otp||'').trim())
  });
  if(error||!data)throw trackingError('TRACKING_ACCESS_DENIED',error);
  return payload(data);
}

export async function unlockSupabaseProviderReview(shipmentId,code){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('unlock_provider_review',{
    target_shipment_id:String(shipmentId||''),supplied_code_hash:hashProviderTrackingCode(code)
  });
  if(error)throw trackingError('REVIEW_NOT_ALLOWED',error);
  return payload(data);
}

export async function getSupabaseProviderGuestTracking(id,recipientDigest){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('provider_guest_tracking_for_recipient',{
    target_shipment_id:String(id||''),requested_recipient_digest:String(recipientDigest||'')
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_GUEST_TRACKING_FAILED',error);
  return data?payload(data):null;
}

export async function readSupabaseProviderTrackingProof(user,shipmentId,eventId,recipientDigest=/** @type {string|null} */(null)){
  const client=createSupabaseAdminClient();
  const input={
    actor_user_id:user?.id||null,target_shipment_id:shipmentId,target_event_id:eventId,
    requested_recipient_digest:recipientDigest
  };
  const load=async()=>{
    const {data,error}=await client.rpc('provider_tracking_proof_file',input);
    if(error)throw trackingError('SUPABASE_TRACKING_PROOF_READ_FAILED',error);
    return data;
  };
  const file=await load();
  if(!file)return null;
  const bytes=await readPrivateUpload(file.storage_path);
  if(!bytes)return null;
  const current=await load();
  if(!current||current.storage_path!==file.storage_path||current.mime_type!==file.mime_type||current.original_name!==file.original_name)return null;
  return {bytes,mimeType:file.mime_type,originalName:file.original_name};
}

export async function addSupabaseProviderTrackingRecipient(user,shipmentId,emailValue){
  const email=normalizePrivateContactEmail(emailValue);
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('add_provider_tracking_recipient',{
    actor_user_id:user.id,target_shipment_id:String(shipmentId||''),
    normalized_recipient_email:email,recipient_digest:providerTrackingRecipientDigest(email)
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_RECIPIENT_ADD_FAILED',error);
  return payload(data);
}

export async function revokeSupabaseProviderTrackingRecipient(user,shipmentId,recipientId){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('revoke_provider_tracking_recipient',{
    actor_user_id:user.id,target_shipment_id:String(shipmentId||''),
    target_recipient_id:String(recipientId||'')
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_RECIPIENT_REVOKE_FAILED',error);
  return Boolean(data);
}

export async function purgeExpiredSupabaseProviderTrackingOtps(limit=100){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('tracking_email_otp_cleanup',{
    requested_limit:Math.max(1,Math.min(500,Number(limit)||100))
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_OTP_CLEANUP_FAILED',error);
  return payload(data)||{otpCount:0,deliveryCount:0};
}

export async function purgeExpiredSupabaseProviderShipmentGuests(limit=100){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('provider_tracking_guest_cleanup',{
    requested_limit:Math.max(1,Math.min(500,Number(limit)||100))
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_CLEANUP_FAILED',error);
  return payload(data)||{count:0,shipmentIds:[]};
}

export async function listSupabasePendingProviderTrackingEmails(limit=20){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('pending_provider_tracking_email_deliveries',{
    requested_limit:Math.max(1,Math.min(100,Number(limit)||20))
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_EMAIL_QUEUE_FAILED',error);
  return (data||[]).map(payload);
}

export async function recordSupabaseProviderTrackingEmailAttempt(id,{sent,error}={}){
  const client=createSupabaseAdminClient();
  const {error:rpcError}=await client.rpc('record_provider_tracking_email_attempt',{
    delivery_id:String(id||''),was_sent:Boolean(sent),failure_message:sent?null:String(error||'DELIVERY_FAILED')
  });
  if(rpcError)throw trackingError('SUPABASE_PROVIDER_TRACKING_EMAIL_RECORD_FAILED',rpcError);
}

export async function submitSupabaseProviderReview(shipmentId,partyRole,rating,note=''){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('submit_provider_tracking_review',{
    target_shipment_id:String(shipmentId||''),requested_party_role:String(partyRole||''),
    requested_rating:Number(rating),requested_note:String(note||'')
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_REVIEW_SUBMIT_FAILED',error);
  return data;
}

export async function disputeSupabaseProviderReview(user,reviewId,reason){
  const client=createSupabaseAdminClient();
  const {error}=await client.rpc('dispute_provider_tracking_review',{
    actor_user_id:user.id,target_review_id:String(reviewId||''),requested_reason:String(reason||'')
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_REVIEW_DISPUTE_FAILED',error);
}

export async function listSupabaseProviderReviewModeration(user,status='PENDING',options={}){
  const client=createSupabaseAdminClient();
  return readWindowedPage(async(offset,limit)=>{
    const {data,error}=await client.rpc('provider_review_moderation_queue',{
      actor_user_id:user.id,requested_status:String(status||'PENDING').toUpperCase(),
      requested_offset:offset,requested_limit:limit
    });
    if(error)throw trackingError('SUPABASE_PROVIDER_REVIEW_QUEUE_FAILED',error);
    return data||[];
  },options,100);
}

export async function resolveSupabaseProviderReview(user,reviewId,status,note=''){
  const client=createSupabaseAdminClient();
  const {error}=await client.rpc('resolve_provider_review_dispute',{
    actor_user_id:user.id,target_review_id:String(reviewId||''),
    requested_resolution:String(status||'').toUpperCase(),requested_note:String(note||'')
  });
  if(error)throw trackingError('SUPABASE_PROVIDER_REVIEW_RESOLUTION_FAILED',error);
}


export async function requestTrackingEmailSession(emailValue){
 const email=normalizePrivateContactEmail(emailValue),challengeId=randomUUID();
 const accessCode=providerTrackingOtpCode(challengeId);
 const {data,error}=await createSupabaseAdminClient().rpc('request_tracking_email_session',{
  challenge_id:challengeId,normalized_recipient_email:email,recipient_digest:providerTrackingRecipientDigest(email),
  challenge_code_digest:hashTrackingAccessCode(accessCode),challenge_expires_at:new Date(Date.now()+10*60*1000).toISOString()
 });
 if(error)throw trackingError('SUPABASE_PROVIDER_TRACKING_OTP_REQUEST_FAILED',error);
 return data?{deliveryQueued:true,challengeId,accessCode}:{deliveryQueued:false,challengeId};
}

export async function verifyTrackingEmailSession(emailValue,challengeId,otp){
 const {data,error}=await createSupabaseAdminClient().rpc('consume_tracking_email_session',{
  challenge_id:String(challengeId||''),recipient_digest:providerTrackingRecipientDigest(normalizePrivateContactEmail(emailValue)),
  submitted_code_digest:hashTrackingAccessCode(String(otp||'').trim())
 });
 if(error||!data)throw trackingError('TRACKING_ACCESS_DENIED',error);
 return data;
}

/** @returns {Promise<{total:number,items:Array<{id:string,code:string,origin:string,destination:string,operational_status:string,created_at:string}>}>} */
export async function listTrackingEmailShipments(recipientDigest,offset=0){
 const {data,error}=await createSupabaseAdminClient().rpc('list_tracking_email_shipments',{
  requested_recipient_digest:recipientDigest,requested_offset:offset
 });
 if(error)throw trackingError('SUPABASE_PROVIDER_GUEST_TRACKING_FAILED',error);
 return data;
}

export async function submitTrackingEmailReview(shipmentId,recipientDigest,rating,note){
 const {data,error}=await createSupabaseAdminClient().rpc('submit_tracking_email_review',{
  target_shipment_id:shipmentId,requested_recipient_digest:recipientDigest,requested_rating:rating,requested_note:note
 });
 if(error)throw trackingError('SUPABASE_PROVIDER_REVIEW_SUBMIT_FAILED',error);
 return data;
}

export async function approveSupabaseProviderHandover(id,recipientDigest,verifiedAt){
  if(!Number.isSafeInteger(verifiedAt))throw new Error('TRACKING_SESSION_EXPIRED');
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('approve_provider_handover',{target_shipment_id:id,requested_recipient_digest:recipientDigest,verified_at:new Date(verifiedAt).toISOString()});
  if(error)throw trackingError('SUPABASE_TRACKING_APPROVAL_FAILED',error);
  return data;
}
export async function submitSupabaseProviderTrackingAppeal(user,id,reason){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('submit_provider_tracking_appeal',{actor_user_id:user.id,target_shipment_id:id,explanation:reason});
  if(error)throw trackingError('SUPABASE_TRACKING_APPEAL_FAILED',error);
  return data;
}
export async function listSupabaseProviderTrackingAppeals(user,id=/** @type {string|null} */(null)){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('provider_tracking_appeals',{actor_user_id:user.id,target_shipment_id:id});
  if(error)throw trackingError('SUPABASE_TRACKING_APPEAL_FAILED',error);
  return (data||[]).map(payload);
}
export async function resolveSupabaseProviderTrackingAppeal(user,id,decision,note){
  const client=createSupabaseAdminClient();
  const {data,error}=await client.rpc('resolve_provider_tracking_appeal',{actor_user_id:user.id,target_appeal_id:id,decision,investigation_note:note});
  if(error)throw trackingError('SUPABASE_TRACKING_APPEAL_FAILED',error);
  return data;
}
