import {createHash,randomBytes} from 'node:crypto';
import {z} from 'zod';
import {AccountDirectoryError,partnerScope} from '@/lib/account-directory';
import {businessActor,businessBody,businessFailure,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import {partnerInviteHref,partnerInviteToken} from '@/lib/partner-invite.js';
import {checkRateLimit,requestKey} from '@/lib/rate-limit.js';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';

export const runtime='nodejs';
const token=z.string().refine(value=>partnerInviteToken(value)!=='');
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('CREATE'),email:z.string().trim().toLowerCase().email().max(254)}).strict(),
 z.object({action:z.literal('REVOKE'),id:z.string().uuid()}).strict(),
 z.object({action:z.literal('PREVIEW'),token}).strict(),
 z.object({action:z.literal('PREPARE'),token}).strict(),
 z.object({action:z.literal('CLAIM'),token}).strict()
]);
const messages:Record<string,[number,string]>={
 PARTNER_INVITE_INVALID:[400,'Check the invitation details.'],
 PARTNER_INVITE_UNAVAILABLE:[409,'This invitation has expired, been revoked, or already been used.'],
 PARTNER_INVITE_ACCOUNT_REQUIRED:[403,'Choose an eligible account to continue.'],
 PARTNER_INVITE_RECIPIENT:[403,'Sign in with the email address the sender invited.'],
 PARTNER_INVITE_LIMIT:[409,'Revoke an unused invitation before creating another.'],
 DIRECTORY_REVISION_CONFLICT:[409,'Reopen your workspace to refresh your access.'],
 DIRECTORY_WORKSPACE_REQUIRED:[403,'Choose an eligible account to continue.'],
 DIRECTORY_FORBIDDEN:[403,'Choose an eligible account to continue.'],
 DIRECTORY_INVALID_TARGET:[409,'This partner is no longer available.'],
 DIRECTORY_INVALID_INPUT:[400,'Check the invitation details.']
};

class InviteError extends Error{constructor(public code:string){super(code);}}
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
function failure(error:unknown){
 if(error instanceof InviteError||error instanceof AccountDirectoryError){
  const [status,message]=messages[error.code]||[503,'Partner invitations are temporarily unavailable. Try again.'];
  return businessJson({error:{code:error.code,message}},status);
 }
 return businessFailure(error);
}
async function rpc(name:string,args:Record<string,unknown>){
 const {data,error}=await createSupabaseAdminClient().rpc(name,args);
 if(error)throw new InviteError(Object.keys(messages).find(code=>error.message===code)||'PARTNER_INVITE_UNAVAILABLE_NOW');
 return data;
}
function scope(request:Request){
 const given=partnerScope(new URL(request.url).searchParams);
 return {workspace_id:given?.id??null,member_revision:given?.membershipRevision??null};
}

export async function GET(request:Request){
 try{
  const actor=await businessActor(request);
  await businessLimit(actor,'partner-invite-list',50);
  return businessJson(await rpc('manage_partner_invite',{actor_user_id:actor,...scope(request),command:{action:'LIST'}}));
 }catch(error){return failure(error);}
}

export async function POST(request:Request){
 try{
  const parsed=input.safeParse(await businessBody(request));
  if(!parsed.success)throw new InviteError('PARTNER_INVITE_INVALID');
  const value=parsed.data,binding=scope(request);
  if(value.action==='PREVIEW'){
   if(binding.workspace_id)throw new InviteError('PARTNER_INVITE_INVALID');
   if(!(await checkRateLimit(requestKey(request,'partner-invite-preview'),30,60_000)).allowed)throw new BusinessHttpError(429,'RATE_LIMITED');
   return businessJson(await rpc('preview_partner_invite',{requested_token_digest:digest(value.token)}));
  }
  const actor=await businessActor(request);
  await businessLimit(actor,'partner-invite-action',20);
  const identity={actor_user_id:actor,...binding};
  if(value.action==='CREATE'){
   const shareToken=Buffer.from(randomBytes(32)).toString('base64url');
   const [name,domain]=value.email.split('@');
   const invite=await rpc('manage_partner_invite',{...identity,command:{action:'CREATE',tokenDigest:digest(shareToken),
    recipientDigest:digest(value.email),recipientHint:`${name.slice(0,1)}•••@${domain}`.slice(0,120)}});
   return businessJson({invite,href:partnerInviteHref(shareToken)},201);
  }
  if(value.action==='REVOKE')return businessJson({invite:await rpc('manage_partner_invite',{...identity,command:value})});
  return businessJson(await rpc('claim_partner_invite',{...identity,requested_token_digest:digest(value.token),confirmed:value.action==='CLAIM'}));
 }catch(error){return failure(error);}
}
