import {manifestQuery,manifestCommand,manifestView} from './manifests';
import {targetResult,incomingResult,acceptedResult,type RequestCommand} from './requests';
import {z} from 'zod';
import {createSupabaseAdminClient} from '../supabase-adapter.js';
import {trackingMapLocation} from '../tracking-map.js';
import {trackingLogisticsContact} from './logistics-contact.js';
import {dispatchDetail,handoverCommand,handoverResult,dispatchAccessChange,dispatchAccessView,privateTrackingStop,savedTrackingStop,trackingStopsQuery,removeTrackingStop,partialLoadOwnersSchema,brokerReference,continuityTermsView,trackingSessionId,trackingSessionView,trackingSessionLink,trackingSessionCreate,trackingSessionIssueInput,trackingSessionListSchema,trackingActivityViewSchema,trackingActivityScopeSchema,trackingCustomerAccessSchema,type TrackingActivityScope,type TrackingSessionView} from './contracts';

export class TrackingSessionError extends Error {constructor(public code:string){super(code);}}
export interface TrackingSessionRpc {rpc(name:string,args:Record<string,unknown>):PromiseLike<{data:unknown;error:{message:string}|null}>}
const rawRoute=z.array(z.object({placeRef:z.string(),label:z.string(),coordinate:z.tuple([z.number(),z.number()]).optional(),latitude:z.number().optional(),longitude:z.number().optional()})).min(2).max(3);
const projection=z.object({id:trackingSessionId,code:z.string(),operational_status:z.string(),updated_at:z.string(),tracking_mode:z.enum(['STATUS_ONLY','LOCATION_AND_STATUS']),
 can_view_location:z.boolean(),current_location:z.unknown().optional(),events:z.array(z.object({id:trackingSessionId,status:z.string(),note:z.string().nullable().optional(),created_at:z.string(),has_proof:z.boolean().optional(),proof_capture_verification:z.literal('CAMERA_ONLY').nullish()})).max(1000).default([]),review:z.object({rating:z.number().int().min(1).max(5),note:z.string(),createdAt:z.string().optional()}).nullable().optional()});
const base={reference:z.string(),state:z.enum(['PENDING_PROVIDER','CONNECTED','CANCELLED']),shipmentId:trackingSessionId.nullable(),route:rawRoute,cargoSummary:z.string(),pickupDate:z.string().nullable(),deliveryDate:z.string().nullable()};
const manager=z.object({...base,...dispatchDetail.shape,dispatchOperation:trackingSessionView.shape.dispatchOperation,partialLoadOwners:partialLoadOwnersSchema.nullish(),brokerReference:brokerReference.nullish(),requestExpired:z.boolean().optional(),id:trackingSessionId,revision:z.number().int().nonnegative(),workspaceId:trackingSessionId.nullable(),
 continuityTerms:continuityTermsView.optional(),directLinkRequirements:trackingSessionView.shape.capabilities.shape.directLinkRequirements.nullish(),
 teamLinkVerificationRequired:z.literal(true).optional(),
 capabilities:trackingSessionView.shape.capabilities.omit({directLinkRequirements:true,teamLinkVerificationRequired:true}),links:z.array(trackingSessionLink).max(100),shipment:projection.nullable().optional()});
const guest=z.object({...base,id:trackingSessionId,sessionId:trackingSessionId,expiresAt:z.string(),shipment:projection.nullable()});
function result<T>(schema:z.ZodType<T>,value:unknown,code='TRACKING_UNAVAILABLE'):T{const parsed=schema.safeParse(value);if(!parsed.success)throw new TrackingSessionError(code);return parsed.data;}
type CustomerLinkView='legacy'|'direct'|'team';
function view(raw:z.infer<typeof manager>|z.infer<typeof guest>,isGuest=false,includeProofCapture=false,includeActivity=false,linkView:CustomerLinkView='legacy',includeDispatch=false):TrackingSessionView{
 const sessionId='sessionId'in raw?raw.sessionId:raw.id,shipment=raw.shipment;
 if((raw.state==='PENDING_PROVIDER'&&(raw.shipmentId!==null||shipment))||(raw.state==='CONNECTED'&&raw.shipmentId===null)||(shipment&&shipment.id!==raw.shipmentId))throw new TrackingSessionError('TRACKING_UNAVAILABLE');
 const point=shipment&&raw.state==='CONNECTED'?trackingMapLocation(shipment):null;
 const canReadProof=!isGuest&&'capabilities'in raw&&raw.capabilities.canReadProof;
 const capabilities:TrackingSessionView['capabilities']={...(!isGuest&&'capabilities'in raw?raw.capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false})};
 if(!includeActivity)delete capabilities.canManageRequest;
 // Older clients parse capabilities strictly. Expose guidance only to the
 // matching manager screen. The database decides issue and revoke separately.
 const includeDirectLinks=linkView==='direct';
 const direct=!isGuest&&'directLinkRequirements'in raw?raw.directLinkRequirements:null;
 if(!isGuest&&'teamLinkVerificationRequired'in raw&&raw.teamLinkVerificationRequired){
  if(direct||capabilities.canIssueLink)throw new TrackingSessionError('TRACKING_UNAVAILABLE');
  if(linkView==='team')capabilities.teamLinkVerificationRequired=true;
 }
 if(direct){
  if(raw.state!=='CONNECTED'||!('workspaceId'in raw)||raw.workspaceId!==null||direct.length&&capabilities.canIssueLink)throw new TrackingSessionError('TRACKING_UNAVAILABLE');
  if(includeDirectLinks)capabilities.directLinkRequirements=direct;
  else {capabilities.canIssueLink=false;capabilities.canRevokeLink=false;}
 }
 return result(trackingSessionView,{
  ...(!isGuest&&'continuityTerms'in raw&&raw.continuityTerms?{continuityTerms:raw.continuityTerms}:{}),
  ...(includeDispatch&&!isGuest&&'workspaceId'in raw&&raw.workspaceId?result(dispatchDetail,raw):{}),
  ...(!isGuest&&'dispatchOperation'in raw&&raw.dispatchOperation?{dispatchOperation:raw.dispatchOperation}:{}),
  id:sessionId,reference:raw.reference,...(!isGuest&&'partialLoadOwners'in raw&&raw.partialLoadOwners?{partialLoadOwners:raw.partialLoadOwners}:{}),...(!isGuest&&'brokerReference'in raw&&raw.brokerReference?{brokerReference:raw.brokerReference}:{}),...(!isGuest&&'requestExpired'in raw&&raw.requestExpired?{requestExpired:true}:{}),state:raw.state,revision:'revision'in raw?raw.revision:1,workspaceId:'workspaceId'in raw?raw.workspaceId:null,shipmentId:raw.shipmentId,
  route:raw.route.map(p=>({placeRef:p.placeRef,label:p.label,coordinate:p.coordinate??[p.longitude,p.latitude]})),cargoSummary:raw.cargoSummary,pickupDate:raw.pickupDate??'',deliveryDate:raw.deliveryDate??'',
  capabilities,links:!isGuest&&(!direct||includeDirectLinks)&&'links'in raw?raw.links:[],
  tracking:shipment?{shipmentId:shipment.id,code:shipment.code,status:shipment.operational_status,updatedAt:shipment.updated_at,trackingMode:shipment.can_view_location?shipment.tracking_mode:'STATUS_ONLY',
   location:point&&(point.source==='GPS'||point.source==='MOBILE')?{coordinate:[point.longitude,point.latitude],radiusKm:point.radius,label:point.area,updatedAt:point.updatedAt,source:point.source,...(point.demo===true?{demo:true}:{})}:null,
   events:shipment.events.map(event=>({id:event.id,status:event.status,note:event.note??'',createdAt:event.created_at,
    ...(canReadProof?{hasProof:event.has_proof===true}:{}),
    ...(canReadProof&&includeProofCapture&&event.has_proof===true&&event.proof_capture_verification?{proofCaptureVerification:event.proof_capture_verification}:{})
   })),...(!isGuest?{review:shipment.review??null}:{})}:null
 });
}

export function trackingSessionService(client:TrackingSessionRpc=createSupabaseAdminClient(),termsAvailable=process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED==='true'){
 function withAvailability<T extends {continuityTerms?:z.infer<typeof continuityTermsView>}>(row:T):T{
  return row.continuityTerms?{...row,continuityTerms:{...row.continuityTerms,continuityAvailable:termsAvailable,canPropose:termsAvailable&&row.continuityTerms.canPropose}}:row;
 }
 function requireTermsAvailable(){if(!termsAvailable)throw new TrackingSessionError('TRACKING_TERMS_UNAVAILABLE');}
 async function rpc(name:string,args:Record<string,unknown>){
  const {data,error}=await client.rpc(name,args);
  if(error&&['TRACKING_USE_CONFLICT','TRACKING_USE_CONFIRMATION_REQUIRED','TRACKING_RELATED_CHANGED','TRACKING_HANDOVER_REQUIRED','TRACKING_HANDOVER_CHANGED','BUSINESS_REVISION_CONFLICT','INVALID_BUSINESS_INPUT','TRACKING_REQUEST_CONFLICT','TRACKING_STOP_WINDOW_ORDER','TRACKING_SAVED_STOP_LIMIT','TRACKING_SAVED_STOP_NOT_FOUND','TRACKING_TEAM_VERIFICATION_REQUIRED','TRACKING_TERMS_ACCEPTANCE_REQUIRED','TRACKING_GPS_REQUIRED','TRACKING_PHONE_REQUIRED','VEHICLE_DEDICATED','VEHICLE_TRACKING_REVIEW_HOLD'].includes(error.message))throw new TrackingSessionError(error.message);
  if(error){const code=['TRACKING_ACCESS_DENIED','TRACKING_SESSION_FORBIDDEN','TRACKING_SESSION_NOT_FOUND','TRACKING_SESSION_CHANGED','TRACKING_SESSION_ALREADY_CONNECTED','TRACKING_SESSION_CONNECTED','TRACKING_REGISTERED_OWNER_REQUIRED','TRACKING_SHARING_CHANGED','TRACKING_RECIPIENT_LIMIT','TRACKING_APPROVAL_FORBIDDEN','TRACKING_HANDOVER_PROOF_REQUIRED','TRACKING_NOT_READY_FOR_APPROVAL','BUSINESS_FORBIDDEN','REVIEW_WORKSPACE_ONLY','REVIEW_NOT_ALLOWED','REVIEW_ALREADY_SUBMITTED','INVALID_RATING','INVALID_TRACKING_INPUT','INVALID_TRACKING_MODE','INVALID_DELIVERY_DATE','INVALID_CARGO_SUMMARY','LOCALITY_REQUIRED','ROUTE_LOCATIONS_MUST_DIFFER','NOT_FOUND','FORBIDDEN','SUBSCRIPTION_ACCESS_REQUIRED','INVALID_VEHICLE','DRIVER_REQUIRED_FOR_SHIPMENT','TRACKING_ALREADY_EXISTS','POLICY_REQUIRED'].find(code=>error.message.includes(code));throw new TrackingSessionError(code??'TRACKING_UNAVAILABLE');}
  return data;
 }
 const actor=(value:string)=>result(trackingSessionId,value);
 async function managed(name:string,args:Record<string,unknown>,expectedId?:string,includeProofCapture=false,includeActivity=false,linkView:CustomerLinkView='legacy'){
  const parsed=result(manager,await rpc(name,args));
  if(expectedId&&parsed.id!==expectedId)throw new TrackingSessionError('TRACKING_UNAVAILABLE');
  return withAvailability(view(parsed,false,includeProofCapture,includeActivity,linkView,name==='tracking_session_dispatch_detail'));
 }
 function activityScope(actorId:string,scope:TrackingActivityScope){
  return {actor_user_id:actor(actorId),target_session_id:'sessionId'in scope?actor(scope.sessionId):null,target_shipment_id:'shipmentId'in scope?actor(scope.shipmentId):null};
 }
 return {
  termsAvailable,
  async handover(actorId:string,input:unknown){
   const {workspaceId,sessionId,...command}=result(handoverCommand,input,'INVALID_TRACKING_INPUT');
   return result(handoverResult,await rpc('record_dispatch_handover',{
    actor_user_id:actor(actorId),target_workspace_id:workspaceId,target_session_id:sessionId,command
   }));
  },
  async manifests(actorId:string,input:unknown){
   const scope=result(manifestQuery,input,'INVALID_TRACKING_INPUT');
   const data=result(manifestView,await rpc('tracking_manifests',{actor_user_id:actor(actorId),scope,command:{}}));
   if('shipmentId'in scope&&(data.canManage||data.candidates.length||data.manifests.length>1
    ||data.manifests.some(run=>!run.stops.some(item=>item.shipmentId===scope.shipmentId)||run.stops.some(item=>
      item.brokerReference!==''||item.status==='COMPLETED'||item.status==='CANCELLED'))))
    throw new TrackingSessionError('TRACKING_UNAVAILABLE');
   return data;
  },
  async changeManifest(actorId:string,input:unknown){
   const {workspaceId,...command}=result(manifestCommand,input,'INVALID_TRACKING_INPUT');
   return result(manifestView,await rpc('tracking_manifests',{actor_user_id:actor(actorId),scope:{workspaceId},command}));
  },
  async dispatchAccess(actorId:string,workspaceId:string){
   return result(dispatchAccessView,await rpc('tracking_dispatch_access',{
    actor_user_id:actor(actorId),target_workspace_id:actor(workspaceId),command:{}
   }));
  },
  async setDispatchAccess(actorId:string,input:unknown){
   const {workspaceId,...command}=result(dispatchAccessChange,input,'INVALID_TRACKING_INPUT');
   return result(dispatchAccessView,await rpc('tracking_dispatch_access',{
    actor_user_id:actor(actorId),target_workspace_id:workspaceId,command
   }));
  },
  async stops(actorId:string,input:unknown){
   const scope=result(trackingStopsQuery,input,'INVALID_TRACKING_INPUT');
   const actor_user_id=actor(actorId);
   if('shipmentId' in scope){
    const rows=await rpc('tracking_shipment_stops',{actor_user_id,target_shipment_id:scope.shipmentId});
    return {stops:result(z.array(privateTrackingStop).max(3),rows)};
   }
   const target_workspace_id=scope.workspaceId;
   if(scope.sessionId){
    const rows=await rpc('tracking_session_stops',{actor_user_id,target_workspace_id,target_session_id:scope.sessionId});
    return {stops:result(z.array(privateTrackingStop).max(3),rows)};
   }
   return {stops:result(z.array(savedTrackingStop).max(100),await rpc('tracking_saved_stops',{actor_user_id,target_workspace_id}))};
  },
  async removeStop(actorId:string,input:unknown){
   const scope=result(removeTrackingStop,input,'INVALID_TRACKING_INPUT');
   const removed=await rpc('remove_tracking_saved_stop',{
    actor_user_id:actor(actorId),target_workspace_id:scope.workspaceId,target_stop_id:scope.stopId
   });
   return {removed:result(z.literal(true),removed)};
  },
  create:(actorId:string,input:unknown)=>{
   const command=result(trackingSessionCreate,input,'INVALID_TRACKING_INPUT');
   if(command.continuityTerms)requireTermsAvailable();
   return managed(command.continuityTerms?'create_tracking_session_with_terms':'create_tracking_session',{actor_user_id:actor(actorId),command});
  },
  detail:(actorId:string,id:string,terms=false,includeProofCapture=false,includeActivity=false,linkView:CustomerLinkView='legacy',dispatch=false)=>
   managed(dispatch&&terms?'tracking_session_dispatch_detail':terms?'tracking_session_terms_detail':'tracking_session_detail',{actor_user_id:actor(actorId),target_session_id:actor(id)},id,includeProofCapture,includeActivity,linkView),
  async activity(actorId:string,scope:TrackingActivityScope,cursor?:string){
   return result(trackingActivityViewSchema,await rpc('tracking_access_activity',{...activityScope(actorId,scope),page_cursor:cursor===undefined?null:actor(cursor)}));
  },
  async customerAccess(actorId:string,scope:TrackingActivityScope,endAccess:boolean){
   const args=activityScope(actorId,result(trackingActivityScopeSchema,scope,'INVALID_TRACKING_INPUT'));
   const access=result(trackingCustomerAccessSchema,await rpc('tracking_customer_access',{...args,end_access:endAccess}));
   if(endAccess&&!access.ended)throw new TrackingSessionError('TRACKING_UNAVAILABLE');
   return access;
  },
  async recordOpen(actorId:string,scope:TrackingActivityScope,openId:string){
   return result(z.boolean(),await rpc('record_tracking_access_open',{...activityScope(actorId,scope),open_id:actor(openId)}));
  },
  async recordShare(actorId:string,id:string,linkId:string,openId:string){
   return result(z.boolean(),await rpc('record_tracking_customer_share',{actor_user_id:actor(actorId),target_session_id:actor(id),target_link_id:actor(linkId),open_id:actor(openId)}));
  },
  async list(actorId:string,workspaceId:string|null,page=1,reference?:string){
   if(!Number.isSafeInteger(page)||page<1||page>10000)throw new TrackingSessionError('INVALID_TRACKING_SESSION');
   const scope={actor_user_id:actor(actorId),target_workspace_id:workspaceId===null?null:actor(workspaceId),requested_page:page};
   const data=reference===undefined?await rpc('tracking_session_workspace',scope):
    await rpc('tracking_session_reference_search',{...scope,requested_reference:result(brokerReference,reference,'INVALID_TRACKING_INPUT')});
   const raw=result(z.object({workspaceId:trackingSessionId.nullable(),total:z.number().int().nonnegative(),page:z.number().int().positive(),pageCount:z.number().int().positive(),sessions:z.array(manager).max(50)}),data);
   // The personal RPC selects by captured owner. An owned shipment can also be shared with a workspace.
   const wrongScope=raw.sessions.some(session=>workspaceId===null
    ? session.shipmentId===null
    : session.workspaceId!==workspaceId);
   if(raw.workspaceId!==workspaceId||raw.page!==Math.min(page,raw.pageCount)||wrongScope)throw new TrackingSessionError('TRACKING_UNAVAILABLE');
   return result(trackingSessionListSchema,{...raw,sessions:raw.sessions.map(s=>view(s))});
  },
  async request(actorId:string,command:RequestCommand,terms=false){
   const user=actor(actorId);
   if(command.action==='INBOX')return result(incomingResult,await rpc(terms?'incoming_tracking_requests_with_terms':'incoming_tracking_requests',{actor:user})).map(withAvailability);
   if(command.action==='PROPOSE_TERMS'||command.action==='ACCEPT_TERMS'||command.action==='ACCEPT'&&command.termsRevision!==undefined)requireTermsAvailable();
   if(command.action==='PROPOSE_TERMS'||command.action==='ACCEPT_TERMS'||command.action==='DECLINE_TERMS'){
    const {sessionId,...fields}=command;
    return managed('manage_tracking_continuity_terms',{actor_user_id:user,target_session_id:sessionId,command:fields},sessionId);
   }
   if(command.action==='DECLINE')return result(z.literal(true),await rpc('decline_tracking_request',{actor_user_id:user,target_session_id:command.sessionId,requested_revision:command.revision}));
   if(command.action==='ACCEPT'){
    const record=await managed('accept_tracking_request',{actor_user_id:user,target_session_id:command.sessionId,requested_revision:command.revision,command:{trackingMode:command.trackingMode,...(command.vehicleUse?{vehicleUse:command.vehicleUse}:{}),...(command.termsRevision===undefined?{}:{termsRevision:command.termsRevision})}},command.sessionId);
    return result(acceptedResult,{shipmentId:record.shipmentId});
   }
   const {sessionId,...fields}=command;
   return result(targetResult,await rpc('manage_tracking_request',{actor:user,session_id:sessionId,command:fields}));
  },
  async attachPartner(actorId:string,shipmentId:string,email:string){
   const sender=actor(actorId),shipment=actor(shipmentId);
   const team=trackingLogisticsContact(await rpc('resolve_tracking_logistics_partner',{actor_user_id:sender,contact_email:email}));
   if(!team)throw new TrackingSessionError('TRACKING_UNAVAILABLE');
   return result(z.literal(true),await rpc('attach_tracking_partner',{actor_user_id:sender,target_shipment_id:shipment,
    partner_email:team.ownerEmail,recipient_digest:team.digest,contact_email:email,recipient_workspace_id:team.workspaceId}));
  },
  fromShipment:(actorId:string,shipmentId:string,workspaceId:string|null)=>managed('link_tracking_shipment',{actor_user_id:actor(actorId),target_shipment_id:actor(shipmentId),target_workspace_id:workspaceId===null?null:actor(workspaceId)}),
  async issue(actorId:string,id:string,digests:{linkDigest:string;codeDigest:string},input:unknown){
   const command=result(trackingSessionIssueInput,input,'INVALID_TRACKING_INPUT');
   const raw=result(trackingSessionLink.extend({sessionId:trackingSessionId}),await rpc('issue_tracking_session_link',{
    actor_user_id:actor(actorId),target_session_id:actor(id),
    link_digest:digests.linkDigest,code_digest:digests.codeDigest,command
   }));
   if(raw.sessionId!==id||raw.revokedAt!==null||raw.allowLocation!==command.allowLocation)throw new TrackingSessionError('TRACKING_UNAVAILABLE');return raw;
  },
  revoke:(actorId:string,id:string,linkId:string)=>managed('revoke_tracking_session_link',{actor_user_id:actor(actorId),target_session_id:actor(id),target_link_id:actor(linkId)},id),
  approve:(actorId:string,id:string)=>managed('approve_tracking_session_handover',{actor_user_id:actor(actorId),target_session_id:actor(id)},id),
  review:(actorId:string,id:string,command:unknown)=>managed('review_tracking_session_provider',{actor_user_id:actor(actorId),target_session_id:actor(id),command:result(z.object({rating:z.number().int().min(1).max(5),note:z.string().trim().max(1000),termsAccepted:z.literal(true)}).strict(),command,'INVALID_TRACKING_INPUT')},id),
  async proof(actorId:string,id:string,eventId:string){
   return result(z.object({storage_path:z.string().startsWith('supabase://shipment-proof/').max(500),mime_type:z.enum(['image/jpeg','image/png','image/webp']),original_name:z.string().max(160)}).strict().nullable(),await rpc('tracking_session_proof_file',{actor_user_id:actor(actorId),target_session_id:actor(id),target_event_id:actor(eventId)}));
  },
  async guest(digests:{linkDigest:string;codeDigest:string},expectedId?:string,openId?:string){
   const credentials={link_digest:digests.linkDigest,code_digest:digests.codeDigest};
   const data=openId===undefined?await rpc('read_tracking_session_link',credentials):await rpc('open_tracking_customer_link',{
    ...credentials,target_session_id:expectedId===undefined?null:actor(expectedId),open_id:actor(openId)
   });
   if(data===null)throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
   const parsed=result(guest,data);
   if(parsed.id!==parsed.sessionId||expectedId&&parsed.sessionId!==expectedId||!Number.isFinite(Date.parse(parsed.expiresAt))||Date.parse(parsed.expiresAt)<=Date.now())throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
   return {session:view(parsed,true),expiresAt:parsed.expiresAt};
  }
 };
}
