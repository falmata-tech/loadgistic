import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {checkRateLimit} from '../rate-limit';
import {normalizeUsername} from '../account-username.js';
import {mobileBody,mobileFailure,mobileJson,MobileError} from '../mobile/server';

export async function usernameResponse(request:Request,actor:()=>Promise<string>){
 try{
  const actorId=await actor();
  const rate=await checkRateLimit('username-claim:'+actorId,12,10*60_000);
  if(!rate.allowed)throw new MobileError(429,'PLEASE_WAIT','Please wait before trying another username.');
  const body=await mobileBody(request);
  if(Object.keys(body).length!==1||!Object.hasOwn(body,'username'))throw new MobileError(400,'INVALID_USERNAME','Enter a username.');
  let username:string;
  try{username=normalizeUsername(body.username);}catch{throw new MobileError(400,'INVALID_USERNAME','Use 2–64 English letters, numbers, underscores or hyphens. Start with a letter or number.');}
  const {data,error}=await createSupabaseAdminClient().rpc('claim_user_username',{actor_user_id:actorId,requested_username:username});
  if(error){
   if(error.message==='USERNAME_UNAVAILABLE')throw new MobileError(409,'USERNAME_UNAVAILABLE','That username is unavailable. Choose another.');
   if(error.message==='USERNAME_ALREADY_CHOSEN')throw new MobileError(409,'USERNAME_ALREADY_CHOSEN','This account already has a username.');
   if(error.message==='USERNAME_IDENTITY_REQUIRED')throw new MobileError(403,'USERNAME_IDENTITY_REQUIRED','Please sign in again.');
   if(error.message==='INVALID_USERNAME')throw new MobileError(400,'INVALID_USERNAME','Choose a different username.');
   throw error;
  }
  if(data!==username)throw Error('Username claim could not be confirmed.');
  return mobileJson({username});
 }catch(error){return mobileFailure(error);}
}
