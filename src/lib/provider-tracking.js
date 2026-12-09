import {
  addSupabaseProviderTrackingRecipient,createSupabaseProviderShipment,disputeSupabaseProviderReview,getSupabaseProviderGuestTracking,
  getSupabaseProviderShipment,getSupabaseProviderTrackingWorkspace,getSupabaseProviderTrackingHistory,listSupabasePendingProviderTrackingEmails,
  listSupabaseProviderReviewModeration,listSupabaseProviderShipments,purgeExpiredSupabaseProviderShipmentGuests,
  purgeExpiredSupabaseProviderTrackingOtps,requestSupabaseProviderTrackingOtp,revokeSupabaseProviderTrackingRecipient,
  recordSupabaseProviderTrackingEmailAttempt,resolveSupabaseProviderReview,submitSupabaseProviderReview,
  unlockSupabaseProviderReview,updateSupabaseProviderShipmentLocation,
  verifySupabaseProviderTrackingOtp,
  beginSupabaseTrackingProofCapture,
  readSupabaseProviderTrackingProof,
  updateSupabaseProviderShipmentStatus
} from './provider-tracking/supabase.js';

export {beginSupabaseTrackingProofCapture as beginTrackingProofCapture};

export function readProviderTrackingProof(user,shipmentId,eventId,recipientDigest=/** @type {string|null} */(null)){
  return readSupabaseProviderTrackingProof(user,shipmentId,eventId,recipientDigest);
}

export async function getProviderTrackingWorkspace(user,options={}){
  return getSupabaseProviderTrackingWorkspace(user,options);
}

export async function getProviderTrackingHistory(user,options={}){
  return getSupabaseProviderTrackingHistory(user,options);
}

export async function createProviderShipment(user,input){
  return createSupabaseProviderShipment(user,input);
}

export async function listProviderShipments(user,options={}){
  return listSupabaseProviderShipments(user,options);
}

export async function getProviderShipment(user,id){
  return getSupabaseProviderShipment(user,id);
}

export async function updateProviderShipmentStatus(
  user,id,nextStatus,note='',
  proof=/** @type {null|{path:string,originalName:string,mimeType:string}} */(null),
  locationInput=/** @type {any} */(null),
  captureId=/** @type {string|null} */(null)
){
  return updateSupabaseProviderShipmentStatus(user,id,nextStatus,note,proof,locationInput,captureId);
}

export async function updateProviderShipmentLocation(user,id,input){
  return updateSupabaseProviderShipmentLocation(user,id,input);
}

export async function requestProviderTrackingOtp(email,code){
  return requestSupabaseProviderTrackingOtp(email,code);
}

export async function verifyProviderTrackingOtp(email,code,challengeId,otp){
  return verifySupabaseProviderTrackingOtp(email,code,challengeId,otp);
}

export async function unlockProviderReview(shipmentId,code){
  return unlockSupabaseProviderReview(shipmentId,code);
}

export async function getProviderGuestTracking(id,recipientDigest){
  return getSupabaseProviderGuestTracking(id,recipientDigest);
}

export async function addProviderTrackingRecipient(user,shipmentId,email){
  return addSupabaseProviderTrackingRecipient(user,shipmentId,email);
}

export async function revokeProviderTrackingRecipient(user,shipmentId,recipientId){
  return revokeSupabaseProviderTrackingRecipient(user,shipmentId,recipientId);
}

export async function purgeExpiredProviderShipmentGuests(limit=100){
  return purgeExpiredSupabaseProviderShipmentGuests(limit);
}

export async function purgeExpiredProviderTrackingOtps(limit=100){
  return purgeExpiredSupabaseProviderTrackingOtps(limit);
}

export async function listPendingEmailDeliveries(limit=20){
  return listSupabasePendingProviderTrackingEmails(limit);
}

export async function recordEmailDeliveryAttempt(id,result={}){
  return recordSupabaseProviderTrackingEmailAttempt(id,result);
}

export async function submitProviderReview(shipmentId,partyRole,rating,note=''){
  return submitSupabaseProviderReview(shipmentId,partyRole,rating,note);
}

export async function disputeProviderReview(user,reviewId,reason){
  return disputeSupabaseProviderReview(user,reviewId,reason);
}

export async function listProviderReviewModeration(user,status='PENDING',options={}){
  return listSupabaseProviderReviewModeration(user,status,options);
}

export async function resolveProviderReview(user,reviewId,status,note=''){
  return resolveSupabaseProviderReview(user,reviewId,status,note);
}

export {requestTrackingEmailSession,verifyTrackingEmailSession,listTrackingEmailShipments,submitTrackingEmailReview} from './provider-tracking/supabase.js';

export {approveSupabaseProviderHandover as approveProviderHandover,
 submitSupabaseProviderTrackingAppeal as submitProviderTrackingAppeal,
 listSupabaseProviderTrackingAppeals as listProviderTrackingAppeals,
 resolveSupabaseProviderTrackingAppeal as resolveProviderTrackingAppeal} from './provider-tracking/supabase.js';
