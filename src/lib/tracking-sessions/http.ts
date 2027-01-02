import {z} from 'zod';
import {customerLinkGuide} from './customer-links';
import {randomUUID} from 'node:crypto';
import {businessActorIdentity,businessBody,businessLimit,BusinessHttpError} from '../business-workspaces/http';
import {mutationOriginAllowed} from '../origin.js';
import {checkOriginBeforeScopedLimit} from '../guest-rate-limit.js';
import {requestKey} from '../rate-limit';
import {createTrackingSessionCredentials,trackingSessionCredentialDigests} from '../security.js';
import {issueTrackingLinkGrant,parseTrackingLinkGrant,trackingBrowserGrantId,TRACKING_LINK_GRANT_COOKIE} from './grant.js';
import {trackingBrowserGrantHeader} from './client';
import {allowedTrackingFrameRequest} from './embed.js';
import {trackingSessionId,trackingLinkToken,trackingLinkCode,trackingSessionIssueInput,trackingSessionReferenceSearch,trackingActivityScopeSchema} from './contracts';
import {trackingSessionService,TrackingSessionError} from './supabase';
import {readPrivateUpload,privateDocumentHeaders} from '../private-storage.js';
import {privateFilePayload} from '../mobile/file-contract.js';

import {requestCommand} from './requests';

type Operation='HANDOVER'|'MANIFESTS'|'DISPATCH_ACCESS'|'STOPS'|'TERMS_AVAILABILITY'|'REQUEST'|'ACCESS'|'ACTIVITY'|'CUSTOMER_ACCESS'|'LOGOUT'|'LIST'|'REFERENCE_SEARCH'|'CREATE'|'DETAIL'|'ATTACH_PARTNER'|'FROM_SHIPMENT'|'ISSUE'|'REVOKE'|'CONNECT'|'APPROVE'|'REVIEW'|'PROOF';
type Params={sessionId?:string;eventId?:string};
// Installed clients through Android 21 parse GPS terms and receipts strictly.
// Keep their contract on all reads and mutations, including inbox entries.
function legacyReporting(data:unknown):unknown {
 if(Array.isArray(data))return data.map(legacyReporting);
 if(!data||typeof data!=='object')return data;
 if('sessions' in data && Array.isArray(data.sessions))return {...data,sessions:data.sessions.map(legacyReporting)};
 // Older manager screens use strict session parsing. Inbox projections
 // accept additive fields, and never include cargoSummary or precise pins.
 if('cargoSummary' in data&&'dispatchOperation' in data){
  const {dispatchOperation:_operation,...legacy}=data;
  return legacyReporting(legacy);
 }
 if(!('continuityTerms' in data)||!data.continuityTerms)return data;
 const {continuityTerms,...session}=data;
 const terms=continuityTerms as NonNullable<import('./contracts').TrackingSessionView['continuityTerms']>;
 if([terms.reportingSource,terms.proposed?.reportingSource,terms.accepted?.reportingSource].includes('PHONE'))return session;
 function receipt(item:typeof terms.accepted){
  if(!item)return item;
  const copy={...item};
  delete copy.reportingSource;
  return copy;
 }
 const {proposed,accepted,canPropose,canDecide,lastDecline,continuityAvailable}=terms;
 return {...session,continuityTerms:{proposed:receipt(proposed),accepted:receipt(accepted),canPropose,canDecide,lastDecline,continuityAvailable}};
}
export function trackingSessionJson(data:unknown,status=200):Response{
 return Response.json({ok:true,data},{status,headers:{'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Netlify-CDN-Cache-Control':'no-store',Vary:`Cookie, Authorization, x-loadgistic-tracking-grant, ${trackingBrowserGrantHeader}`,'X-Robots-Tag':'noindex, nofollow, nosnippet, noimageindex','Referrer-Policy':'no-referrer'}});
}
export function retiredTrackingAccess():Response{
 const response=trackingSessionJson(null,410);return failure(410,'TRACKING_LINK_REQUIRED','Open the shipment’s current tracking link and enter its code.',response.headers);
}
function failure(status:number,code:string,message:string,headers?:Headers):Response{
 const response=trackingSessionJson(null,status);
 if(headers)for(const [name,value]of headers)response.headers.set(name,value);
 return new Response(JSON.stringify({ok:false,error:{code,message}}),{status,headers:response.headers});
}
const frameCookie='__Host-lg_tracking_widget';
function browserCookie(request:Request,frame:boolean){
 const key=frame?frameCookie:TRACKING_LINK_GRANT_COOKIE;
 const match=(request.headers.get('cookie')||'').split(';').map(value=>value.trim()).find(value=>value.startsWith(key+'='));
 return match?.slice(key.length+1)??null;
}
function setCookie(response:Response,grant:string,maxAge:number,frame:boolean){
 const key=frame?frameCookie:TRACKING_LINK_GRANT_COOKIE;
 const attributes=frame?`SameSite=None; Secure; Partitioned; Max-Age=${maxAge}`:
  `SameSite=Lax; Max-Age=${maxAge}`+(process.env.NODE_ENV==='production'?'; Secure':'');
 response.headers.append('Set-Cookie',`${key}=${grant}; Path=/; HttpOnly; ${attributes}`);
}
function input<T>(schema:z.ZodType<T>,value:unknown):T{const parsed=schema.safeParse(value);if(!parsed.success)throw new TrackingSessionError('INVALID_TRACKING_SESSION');return parsed.data;}
function selectedWorkspace(params:URLSearchParams){
 const values=params.getAll('workspaceId');
 if(values.length>1)throw new TrackingSessionError('INVALID_TRACKING_INPUT');
 return values.length?input(trackingSessionId,values[0]).toLowerCase():null;
}
function applicationOrigin(){
 try{const url=new URL(process.env.APP_URL||'');if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||url.protocol!=='https:'&&!(process.env.NODE_ENV!=='production'&&url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))throw Error();return url.origin;}
 catch{throw new TrackingSessionError('TRACKING_UNAVAILABLE');}
}
/** Every guest read is exact-session scoped and revalidates the saved link. */
export async function trackingSessionHttp(request:Request,operation:Operation,params:Params={}){
 try{
  if(!['GET','HEAD'].includes(request.method)&&!mutationOriginAllowed(request.headers,request.url))throw new BusinessHttpError(403,'INVALID_ORIGIN');
  const frame=request.headers.has('x-loadgistic-tracking-widget');
  if(frame&&!allowedTrackingFrameRequest(request,operation,process.env))throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
  const browserGrant=request.headers.get(trackingBrowserGrantHeader);
  if(operation==='LOGOUT'){
   const cleared=browserGrant===null||browserGrant===trackingBrowserGrantId(browserCookie(request,frame));
   const response=trackingSessionJson({cleared});
   if(cleared)setCookie(response,'',0,frame);
   return response;
  }
  const service=trackingSessionService();
  if(operation==='ACCESS'){
   const rate=await checkOriginBeforeScopedLimit({originKey:requestKey(request,'tracking-unlock'),originLimit:12,windowMs:10*60_000,scopedLimit:5,
    readScope:async()=>{
     const parsed=z.object({linkToken:trackingLinkToken,code:trackingLinkCode,openId:trackingSessionId.optional()}).strict().safeParse(await businessBody(request));
     if(!parsed.success)throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
     const digests=trackingSessionCredentialDigests(parsed.data.linkToken,parsed.data.code);
     return {key:'tracking-unlock-link:'+digests.linkDigest,value:{...digests,openId:parsed.data.openId??randomUUID()}};
    }});
   if(!rate.allowed||!rate.scope)return failure(429,'RATE_LIMITED','Please wait before trying again.');
   // The frame must prove its HTTP-only cookie works before any shipment
   // data is displayed. Its first visible detail records the guest opening.
   const shared=await service.guest(rate.scope,undefined,frame?undefined:rate.scope.openId);
   const granted=issueTrackingLinkGrant(shared.session.id,rate.scope,shared.expiresAt),response=trackingSessionJson(frame?{id:shared.session.id,expiresAt:granted.expiresAt}:{...granted,session:shared.session});
   response.headers.set(trackingBrowserGrantHeader,trackingBrowserGrantId(granted.grant)!);
   setCookie(response,granted.grant,Math.max(1,Math.floor((Date.parse(granted.expiresAt)-Date.now())/1000)),frame);return response;
  }
  const sessionId=params.sessionId?input(trackingSessionId,params.sessionId):null;
  const url=new URL(request.url),cookieGrant=browserCookie(request,frame),nativeGrant=request.headers.get('x-loadgistic-tracking-grant');
  if(operation==='HANDOVER'){
   if(nativeGrant!==null||browserGrant!==null)throw new TrackingSessionError('FORBIDDEN');
   if(request.method!=='POST'||url.search)throw new TrackingSessionError('INVALID_TRACKING_INPUT');
   const actor=await businessActorIdentity(request);
   await businessLimit(actor.id,'tracking-handover-write',30);
   return trackingSessionJson(await service.handover(actor.id,await businessBody(request)));
  }
  if(operation==='MANIFESTS'){
   if(nativeGrant!==null||browserGrant!==null)throw new TrackingSessionError('FORBIDDEN');
   const actor=await businessActorIdentity(request);
   if(request.method==='POST'&&!url.search){
    await businessLimit(actor.id,'tracking-manifests-write',30);
    return trackingSessionJson(await service.changeManifest(actor.id,await businessBody(request)));
   }
   if(request.method==='GET'&&new Set(url.searchParams.keys()).size===url.searchParams.size){
    await businessLimit(actor.id,'tracking-manifests-read',120);
    return trackingSessionJson(await service.manifests(actor.id,Object.fromEntries(url.searchParams)));
   }
   throw new TrackingSessionError('INVALID_TRACKING_INPUT');
  }
  if(operation==='DISPATCH_ACCESS'){
   if(nativeGrant!==null||browserGrant!==null)throw new TrackingSessionError('FORBIDDEN');
   const actor=await businessActorIdentity(request);
   if(request.method==='POST'&&!url.search){
    await businessLimit(actor.id,'tracking-dispatch-access-write',20);
    return trackingSessionJson(await service.setDispatchAccess(actor.id,await businessBody(request)));
   }
   if(request.method==='GET'&&url.searchParams.size===1&&url.searchParams.has('workspaceId')){
    await businessLimit(actor.id,'tracking-dispatch-access-read',120);
    return trackingSessionJson(await service.dispatchAccess(actor.id,input(trackingSessionId,url.searchParams.get('workspaceId'))));
   }
   throw new TrackingSessionError('INVALID_TRACKING_INPUT');
  }
  if(operation==='STOPS'){
   if(nativeGrant!==null||browserGrant!==null)throw new TrackingSessionError('FORBIDDEN');
   if(!['GET','DELETE'].includes(request.method))return failure(405,'METHOD_NOT_ALLOWED','Use GET or DELETE for this request.');
   const actor=await businessActorIdentity(request);
   const remove=request.method==='DELETE';
   await businessLimit(actor.id,remove?'tracking-stop-remove':'tracking-stop-read',remove?20:120);
   if(remove){
    if(url.search)throw new TrackingSessionError('INVALID_TRACKING_INPUT');
    return trackingSessionJson(await service.removeStop(actor.id,await businessBody(request)));
   }
   if(new Set(url.searchParams.keys()).size!==url.searchParams.size)throw new TrackingSessionError('INVALID_TRACKING_INPUT');
   return trackingSessionJson(await service.stops(actor.id,Object.fromEntries(url.searchParams)));
  }
  if(operation==='CUSTOMER_ACCESS'){
   if(!['GET','POST'].includes(request.method))return failure(405,'METHOD_NOT_ALLOWED','Use GET or POST for this request.');
   const endAccess=request.method==='POST';
   if(nativeGrant!==null||browserGrant!==null)throw new TrackingSessionError('FORBIDDEN');
   if(url.searchParams.size!==(endAccess?0:1))throw new TrackingSessionError('INVALID_TRACKING_INPUT');
   const actor=await businessActorIdentity(request);
   const scope=input(trackingActivityScopeSchema,endAccess?await businessBody(request):Object.fromEntries(url.searchParams));
   await businessLimit(actor.id,endAccess?'tracking-customer-end':'tracking-customer-read',endAccess?20:120);
   return trackingSessionJson(await service.customerAccess(actor.id,scope,endAccess));
  }
  if(operation==='ACTIVITY'){
   if(request.method==='POST'){
    const body=input(z.union([
     z.object({action:z.literal('OPEN'),sessionId:trackingSessionId,openId:trackingSessionId}).strict(),
     z.object({action:z.literal('OPEN'),shipmentId:trackingSessionId,openId:trackingSessionId}).strict(),
     z.object({action:z.literal('SHARE'),sessionId:trackingSessionId,linkId:trackingSessionId,openId:trackingSessionId}).strict(),
     z.object({action:z.literal('GUEST_OPEN'),sessionId:trackingSessionId,openId:trackingSessionId}).strict()
    ]),await businessBody(request));
    if(frame&&body.action!=='GUEST_OPEN')throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
    if(body.action==='GUEST_OPEN'){
     if(browserGrant!==null&&browserGrant!==trackingBrowserGrantId(cookieGrant))throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
     const grant=parseTrackingLinkGrant(browserGrant!==null?cookieGrant:nativeGrant??cookieGrant);
     if(!grant||grant.sessionId!==body.sessionId)throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
     await businessLimit(requestKey(request,'tracking-guest-activity'),'tracking-guest-activity',60);
     await service.guest(grant,body.sessionId,body.openId);
     return trackingSessionJson({recorded:true});
    }
    const actor=await businessActorIdentity(request);await businessLimit(actor.id,'tracking-activity',60);
    const recorded=body.action==='SHARE'?await service.recordShare(actor.id,body.sessionId,body.linkId,body.openId):await service.recordOpen(actor.id,'sessionId'in body?{sessionId:body.sessionId}:{shipmentId:body.shipmentId},body.openId);
    return trackingSessionJson({recorded});
   }
   if(request.method!=='GET')return failure(405,'METHOD_NOT_ALLOWED','Use GET or POST for this request.');
   const values=Object.fromEntries(url.searchParams),cursor=values.cursor;delete values.cursor;
   // Reject duplicated scope/cursor values instead of silently picking one.
   for(const name of url.searchParams.keys())if(url.searchParams.getAll(name).length!==1)throw new TrackingSessionError('INVALID_TRACKING_INPUT');
   const scope=input(trackingActivityScopeSchema,values),actor=await businessActorIdentity(request);await businessLimit(actor.id,'tracking-activity-read',120);
   return trackingSessionJson(await service.activity(actor.id,scope,cursor===undefined?undefined:input(trackingSessionId,cursor)));
  }
  if(operation==='DETAIL'&&url.searchParams.get('view')!=='manager'&&(browserGrant!==null||nativeGrant!==null||cookieGrant&&!request.headers.has('authorization'))){
   if(browserGrant!==null&&browserGrant!==trackingBrowserGrantId(cookieGrant))throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
   const grant=parseTrackingLinkGrant(browserGrant!==null?cookieGrant:nativeGrant??cookieGrant);
   if(!grant||grant.sessionId!==sessionId)throw new TrackingSessionError('TRACKING_ACCESS_DENIED');
   const shared=await service.guest(grant,sessionId!);
   return trackingSessionJson(shared.session);
  }
  const actor=await businessActorIdentity(request);
  if(operation==='PROOF'){
   if(url.searchParams.has('format')&&url.searchParams.get('format')!=='base64')throw new TrackingSessionError('INVALID_TRACKING_INPUT');
   const eventId=input(trackingSessionId,params.eventId);
   const file=await service.proof(actor.id,sessionId!,eventId);
   if(!file)throw new TrackingSessionError('NOT_FOUND');
   const bytes=await readPrivateUpload(file.storage_path);if(!bytes)throw new TrackingSessionError('NOT_FOUND');
   // Assignment or ownership can change while private Storage is responding.
   const current=await service.proof(actor.id,sessionId!,eventId);
   if(!current||current.storage_path!==file.storage_path||current.mime_type!==file.mime_type||current.original_name!==file.original_name)
    throw new TrackingSessionError('NOT_FOUND');
   if(url.searchParams.get('format')==='base64')return trackingSessionJson(privateFilePayload(bytes,file.mime_type));
   return new Response(bytes,{headers:{...privateDocumentHeaders(file.mime_type,file.original_name),'Referrer-Policy':'no-referrer'}});
  }
  if(operation==='LIST'){
   const workspace=selectedWorkspace(url.searchParams),page=url.searchParams.get('page')||'1';
   if(!/^[1-9]\d{0,3}$/.test(page))throw new TrackingSessionError('INVALID_TRACKING_SESSION');
   return trackingSessionJson(legacyReporting(await service.list(actor.id,workspace,Number(page))));
  }
  if(operation==='TERMS_AVAILABILITY'){
   if(request.method!=='GET')return failure(405,'METHOD_NOT_ALLOWED','Use GET for this request.');
   if(url.search||request.headers.has('x-loadgistic-tracking-grant'))return failure(400,'INVALID_TRACKING_INPUT','Sign in and open Tracking to check availability.');
   return trackingSessionJson({available:service.termsAvailable});
  }
  const sourceAware=operation==='DETAIL'&&url.searchParams.get('terms')==='2';
  const includeTerms=sourceAware||url.searchParams.get('terms')==='1';
  if(operation==='DETAIL'){
   const workspace=selectedWorkspace(url.searchParams);
   // Existing app versions parse the event object strictly.
   const includeProofCapture=url.searchParams.get('view')==='manager'&&url.searchParams.get('proofCapture')==='1';
   const linkView=url.searchParams.get('view')!=='manager'?'legacy':
    url.searchParams.get('directLinks')==='1'?'direct':
    url.searchParams.get('teamLinks')==='1'?'team':'legacy';
   const dispatch=sourceAware&&url.searchParams.get('view')==='manager'&&url.searchParams.get('dispatch')==='1';
   const session=await service.detail(actor.id,sessionId!,includeTerms,includeProofCapture,url.searchParams.get('activity')==='1',linkView,dispatch);
   // An actor can belong to multiple teams. Never show a stale selection in another team's workspace.
   if(workspace!==null&&session.workspaceId!==workspace)throw new TrackingSessionError('TRACKING_SESSION_NOT_FOUND');
   return trackingSessionJson(sourceAware?session:legacyReporting(session));
  }
  await businessLimit(actor.id,'tracking-session:'+operation,operation==='CONNECT'?5:20);
  if(operation==='REFERENCE_SEARCH'){
   const inputValue=input(trackingSessionReferenceSearch,await businessBody(request));
   return trackingSessionJson(legacyReporting(await service.list(actor.id,inputValue.workspaceId,inputValue.page,inputValue.reference)));
  }
  if(operation==='REQUEST')return trackingSessionJson(legacyReporting(await service.request(actor.id,input(requestCommand,await businessBody(request)),includeTerms)));
  if(operation==='CREATE')return trackingSessionJson(legacyReporting(await service.create(actor.id,await businessBody(request))),201);
  if(operation==='ATTACH_PARTNER'){
   const body=input(z.object({shipmentId:trackingSessionId,email:z.string().trim().email().max(254)}).strict(),await businessBody(request));
   return trackingSessionJson(await service.attachPartner(actor.id,body.shipmentId,body.email));
  }
  if(operation==='FROM_SHIPMENT'){
   const body=input(z.object({shipmentId:trackingSessionId,workspaceId:trackingSessionId.optional()}).strict(),await businessBody(request));
   return trackingSessionJson(legacyReporting(await service.fromShipment(actor.id,body.shipmentId,body.workspaceId??null)));
  }
  if(operation==='ISSUE'){
   const workspace=selectedWorkspace(url.searchParams);
   const body=input(trackingSessionIssueInput,await businessBody(request));
   if(workspace&&body.workspaceId&&workspace!==body.workspaceId.toLowerCase())throw new TrackingSessionError('INVALID_TRACKING_INPUT');
   const origin=applicationOrigin(),credentials=createTrackingSessionCredentials();
   const link=await service.issue(actor.id,sessionId!,credentials,workspace?{...body,workspaceId:workspace}:body);
   return trackingSessionJson({link:{id:link.id,url:origin+'/track/'+credentials.linkToken,code:credentials.code,expiresAt:link.expiresAt,allowLocation:link.allowLocation}},201);
  }
  if(operation==='REVOKE')return trackingSessionJson(await service.revoke(actor.id,sessionId!,input(trackingSessionId,url.searchParams.get('linkId'))));
  if(operation==='CONNECT')return failure(410,'TRACKING_REQUEST_REQUIRED','Open Tracking requests in your transporter account.');
  if(operation==='APPROVE')return trackingSessionJson(legacyReporting(await service.approve(actor.id,sessionId!)));
  if(operation==='REVIEW')return trackingSessionJson(legacyReporting(await service.review(actor.id,sessionId!,await businessBody(request))));
  throw new BusinessHttpError(404,'NOT_FOUND');
 }catch(error){
  if(error instanceof BusinessHttpError)return failure(error.status,error.code,error.status===401?'Sign in to continue.':error.status===429?'Please wait before trying again.':'This action is not available for this account.');
  if(error instanceof TrackingSessionError){
   if(error.code==='BUSINESS_REVISION_CONFLICT')return failure(409,error.code,'This business changed. Refresh before saving.');
   if(error.code==='TRACKING_STOP_WINDOW_ORDER')return failure(400,error.code,'Choose a later time for the next stop.');
   if(error.code==='TRACKING_SAVED_STOP_LIMIT')return failure(409,error.code,'The list is full. Turn off “Save this stop” to continue.');
   if(error.code==='TRACKING_SAVED_STOP_NOT_FOUND')return failure(409,error.code,'This saved stop is no longer available.');
   if(error.code==='TRACKING_REQUEST_CONFLICT')return failure(409,error.code,'Check saved Tracking before starting again.');
   if(error.code==='ROUTE_LOCATIONS_MUST_DIFFER')return failure(400,error.code,'Choose different stops.');
   if(error.code==='TRACKING_TEAM_VERIFICATION_REQUIRED')return failure(403,error.code,customerLinkGuide.team);
   if(error.code==='TRACKING_TERMS_ACCEPTANCE_REQUIRED')return failure(409,error.code,'Review the current GPS reporting terms and accept that version to continue.');
   if(error.code==='TRACKING_TERMS_UNAVAILABLE')return failure(409,error.code,'Reporting agreements are temporarily unavailable. You can continue existing shipments or decline a pending proposal.');
   if(error.code==='TRACKING_USE_CONFLICT')return failure(409,error.code,'This vehicle is unavailable for these dates. Review the trip or choose another vehicle.');
   if(error.code==='TRACKING_USE_CONFIRMATION_REQUIRED')return failure(409,error.code,'Review the current vehicle use before accepting.');
   if(error.code==='TRACKING_RELATED_CHANGED')return failure(409,error.code,'Check the original vehicle, pickup and dates before adding another delivery.');
   if(error.code==='TRACKING_HANDOVER_REQUIRED')return failure(409,error.code,'Record receipt of the previous leg before assigning this shipment.');
   if(error.code==='TRACKING_HANDOVER_CHANGED')return failure(409,error.code,'Check the previous leg and handover before continuing.');
   if(error.code==='VEHICLE_DEDICATED')return failure(409,error.code,'This vehicle has a dedicated agreement. Choose another vehicle or review the agreement in Manage partners.');
   if(error.code==='VEHICLE_TRACKING_REVIEW_HOLD')return failure(409,error.code,'This vehicle is under review. You can continue active shipments. Contact Loadgistic Support before starting new work.');
   if(error.code==='TRACKING_PHONE_REQUIRED')return failure(409,error.code,'Phone reporting requires a recent update from the assigned driver’s phone.');
   if(error.code==='TRACKING_GPS_REQUIRED')return failure(409,error.code,'Use location tracking with an active physical GPS tracker assigned to this vehicle to accept these terms.');
   if(error.code==='TRACKING_ACCESS_DENIED')return failure(401,error.code,'That tracking link and code are unavailable or expired.');
   if(['FORBIDDEN','BUSINESS_FORBIDDEN','TRACKING_SESSION_FORBIDDEN','TRACKING_APPROVAL_FORBIDDEN','INVALID_VEHICLE','REVIEW_WORKSPACE_ONLY','REVIEW_NOT_ALLOWED','SUBSCRIPTION_ACCESS_REQUIRED','POLICY_REQUIRED'].includes(error.code))return failure(403,'TRACKING_SESSION_FORBIDDEN','This action is not available for this account and shipment.');
   if(error.code==='TRACKING_REGISTERED_OWNER_REQUIRED')return failure(400,error.code,'Use an email with Tracking access to one active logistics team.');
   if(error.code.startsWith('INVALID_')||['LOCALITY_REQUIRED','DRIVER_REQUIRED_FOR_SHIPMENT'].includes(error.code))return failure(400,'INVALID_TRACKING_SESSION','Check the shipment details and try again.');
   if(['NOT_FOUND','TRACKING_SESSION_NOT_FOUND'].includes(error.code))return failure(404,'TRACKING_SESSION_NOT_FOUND','This shipment is not available.');
   if(['TRACKING_SESSION_CHANGED','TRACKING_SESSION_CONNECTED','TRACKING_SESSION_ALREADY_CONNECTED','TRACKING_SHARING_CHANGED','TRACKING_RECIPIENT_LIMIT','TRACKING_ALREADY_EXISTS','REVIEW_ALREADY_SUBMITTED','TRACKING_HANDOVER_PROOF_REQUIRED','TRACKING_NOT_READY_FOR_APPROVAL'].includes(error.code))return failure(409,error.code,'This session changed or is not ready for this action. Reload its current details.');
  }
  return failure(503,'TRACKING_UNAVAILABLE','Tracking is temporarily unavailable. Please try again.');
 }
}
