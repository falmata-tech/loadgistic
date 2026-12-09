import {randomUUID} from 'node:crypto';
import {isContinuityTestEndpoint} from '../../scripts/local-scenario-user.mjs';
import {auditIdentity,checked,localAuditService} from './audit-helpers';

const types=['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'] as const;
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

async function ownedLocalBusiness(db:ReturnType<typeof localAuditService>,actorId:string,workspaceId:string){
 const endpoint=new URL(db.supabaseUrl);
 const isolatedReview=endpoint.protocol==='http:'&&endpoint.port==='56321'
  &&process.env.LOADGISTIC_REVIEW_E2E_LOCAL_STACK==='1';
 if(!['127.0.0.1','localhost'].includes(endpoint.hostname)||(endpoint.port!=='55321'&&!isContinuityTestEndpoint(endpoint)&&!isolatedReview)
  ||!uuid.test(actorId)||!uuid.test(workspaceId))throw Error('LOCAL_BUSINESS_VERIFICATION_FIXTURE_REQUIRED');
 const actor=checked(await db.auth.admin.getUserById(actorId)).user;
 if(!/@(?:loadgistic\.local|example\.test|example\.invalid)$/.test(actor.email||'')
  ||!actor.email_confirmed_at)throw Error('SYNTHETIC_BUSINESS_OWNER_REQUIRED');
 const view=checked(await db.rpc('business_verification_center',{actor_user_id:actorId,target_workspace_id:workspaceId}));
 if(view.workspaceId!==workspaceId||view.canManage!==true)throw Error('EXACT_BUSINESS_OWNER_REQUIRED');
 return view;
}

// Review only an exact request owned by this disposable business. The ordinary
// reviewer command still applies all current context and permission checks.
export async function reviewLocalBusinessDocument(db:ReturnType<typeof localAuditService>,actorId:string,workspaceId:string,requestId:string){
 if(!uuid.test(requestId))throw Error('EXACT_BUSINESS_REQUEST_REQUIRED');
 const view=await ownedLocalBusiness(db,actorId,workspaceId);
 if(!view.requests.some((row:{id:string;subject_id:string;status:string})=>row.id===requestId&&row.subject_id===workspaceId&&row.status==='PENDING'))
  throw Error('EXACT_PENDING_BUSINESS_REQUEST_REQUIRED');
 const reviewer=await auditIdentity(db,'admin@loadgistic.local');
 checked(await db.rpc('review_managed_verification',{actor_user_id:reviewer.id,request_id:requestId,
  review_status:'APPROVED',review_note:'Fictional local evidence reviewed for an isolated business workflow test.'}));
}

// Setup for an already verified positive fixture. This intentionally supplies
// fictional metadata, not an assertion that a real file upload was exercised.
// Upload journeys submit actual bytes first and call the exact-request helper.
export async function approveLocalBusinessDocuments(db:ReturnType<typeof localAuditService>,actorId:string,workspaceId:string){
 let view=await ownedLocalBusiness(db,actorId,workspaceId);
 if(!view.managerName?.trim())throw Error('SYNTHETIC_BUSINESS_OWNER_NAME_REQUIRED');
 for(const type of types){
  if(view.documents.some((row:{type:string;verified:boolean})=>row.type===type&&row.verified))continue;
  if(view.requests.some((row:{verification_type:string;status:string;stale:boolean})=>row.verification_type===type&&row.status==='PENDING'&&!row.stale))
   throw Error('BUSINESS_FIXTURE_ALREADY_HAS_PENDING_EVIDENCE');
  const id=checked(await db.rpc('submit_managed_verification',{actor_user_id:actorId,command:{
   subject_type:'BUSINESS_WORKSPACE',subject_id:workspaceId,verification_type:type,
   document_name:'Fictional local '+type,storage_path:`supabase://verification/verification/e2e-business/${workspaceId}/${randomUUID()}.pdf`,
   original_name:'fictional-local-evidence.pdf',mime_type:'application/pdf'
  }}));
  await reviewLocalBusinessDocument(db,actorId,workspaceId,id);
  view=await ownedLocalBusiness(db,actorId,workspaceId);
 }
 if(!types.every(type=>view.documents.some((row:{type:string;verified:boolean})=>row.type===type&&row.verified)))
  throw Error('BUSINESS_FIXTURE_VERIFICATION_NOT_SAVED');
}
