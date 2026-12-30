import {isContinuityTestEndpoint} from '../../scripts/local-scenario-user.mjs';
import {randomUUID} from 'node:crypto';
import {createProviderShipment} from '../../src/lib/provider-tracking.js';
import {createAuditUser,checked,localAuditService} from './audit-helpers';
import {cleanupBroker} from './tracking-local-database';
import {approveLocalBusinessDocuments} from './business-verification-helper';
import {expect} from './browser-test';

// This is fixture setup, never an application fallback or a hosted seed path.
const createdOwners=new Map<string,string>();
const createdTeams=new Map<string,{id:string;handle:string}>();
function local(service:any){
 const endpoint=new URL(service.supabaseUrl);
 if(!['127.0.0.1','localhost'].includes(endpoint.hostname)||(endpoint.port!=='55321'&&!isContinuityTestEndpoint(endpoint)))throw Error('LOCAL_TRACKING_FIXTURE_REQUIRED');
}
export async function connectTrackingVehicle(service:any,ownerId:string,provider:{id:string;provider_profile_id:string},vehicleId:string){
 local(service);
 const connection=checked(await service.rpc('request_account_connection',{
  actor_user_id:ownerId,target_kind:'PROVIDER_PROFILE',target_id:provider.provider_profile_id
 }));
 expect(connection.status).toBe('PENDING');
 checked(await service.rpc('decide_account_connection',{actor_user_id:provider.id,target_connection_id:connection.id,decision:'ACCEPT'}));
 const grant=checked(await service.rpc('grant_account_capacity_access',{actor_user_id:provider.id,target_connection_id:connection.id,target_vehicle_id:vehicleId}));
 return {connectionId:connection.id,grantId:grant.id};
}
export async function registeredTrackingOwner(service:any,emailValue:string){
 local(service);const email=String(emailValue||'').trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9._+-]{1,120}@(?:example\.test|loadgistic\.local)$/.test(email))throw Error('SYNTHETIC_TRACKING_OWNER_REQUIRED');
 const existing=checked(await service.from('profiles').select('id,role,active').eq('email',email).maybeSingle());
 if(existing){
  const user=checked(await service.auth.admin.getUserById(existing.id)).user;
  if(!['SHIPPER','RECEIVER'].includes(existing.role)||existing.active!==true||!user.email_confirmed_at||user.email?.trim().toLowerCase()!==email)throw Error('REGISTERED_CUSTOMER_FIXTURE_REQUIRED');
  return{id:existing.id,email,created:false};
 }
 const marker='tracking-owner-'+randomUUID(),id=checked(await createAuditUser(service,{email,email_confirm:true,
  app_metadata:{fixture_source:'loadgistic',fixture_key:marker,is_demo:true}})).user.id;
 createdOwners.set(email,id);
 // The database retains SHIPPER/RECEIVER; CUSTOMER is a selected business
 // workspace presentation role, never a value in public.user_role.
 checked(await service.from('profiles').update({role:'SHIPPER',active:true,full_name:'Synthetic Tracking owner'}).eq('id',id));
 const saved=checked(await service.from('profiles').select('id,role,active').eq('id',id).single());
 if(saved.role!=='SHIPPER'||saved.active!==true)throw Error('REGISTERED_CUSTOMER_FIXTURE_NOT_SAVED');
 // Existing-content fixtures model a consented account; dedicated consent
 // workflows continue to exercise the actual checkbox separately.
 checked(await service.rpc('accept_content_policy',{actor_user_id:id,policy_version:'2026-10-09'}));
 return{id,email,created:true};
}

// New partner shipments are addressed to a logistics team. Tests exercising
// onboarding or an existing workspace retain the independent identity helper.
export async function registeredLogisticsOwner(service:any,email:string){
 const actor=await registeredTrackingOwner(service,email);
 if(!actor.created)return actor;
 const suffix=randomUUID().slice(0,8),handle='tracking-link-'+suffix;
 const workspace=checked(await service.rpc('business_workspace_create',{
  actor_user_id:actor.id,command:{kind:'BROKER',name:'Tracking link '+suffix,handle}
 }));
 createdTeams.set(actor.id,{id:workspace.id,handle});
 checked(await service.from('profiles').update({first_name:'Tracking test owner'}).eq('id',actor.id));
 await approveLocalBusinessDocuments(service,actor.id,workspace.id);
 return actor;
}
export async function createRegisteredTrackingShipment(actor:any,input:any){
 const service=localAuditService();await registeredLogisticsOwner(service,input.customerEmail);
 return createProviderShipment(actor,input);
}

export function trackingFixtureLoopback(suffix:string){
 if(!/^[0-9a-f]{8}$/.test(suffix))throw Error('LOCAL_TRACKING_FIXTURE_SUFFIX_REQUIRED');
 // Each newly created shipment gets its own test-only origin rate bucket.
 const octets=[0,2,4].map(offset=>Number.parseInt(suffix.slice(offset,offset+2),16));
 return `127.${octets.join('.')}`;
}

export async function issueTrackingFixtureLink(page:any,sessionId:string,allowLocation=false){
 const response=await page.request.post(`/api/tracking/sessions/${sessionId}/links`,{data:{expiresInDays:1,allowLocation}});
 expect(response.status()).toBe(201);const result=await response.json();expect(result.ok).toBe(true);
 const link=result.data.link,url=new URL(link.url);
 if(url.protocol!=='http:'||!['127.0.0.1','localhost'].includes(url.hostname)||!(isContinuityTestEndpoint(process.env.NEXT_PUBLIC_SUPABASE_URL!)?url.origin==='http://127.0.0.1:3110':['3100','3101'].includes(url.port))
  ||url.search||url.hash||url.username||url.password||!/^\/track\/[A-Za-z0-9_-]{43}$/.test(url.pathname))throw Error('LOCAL_TRACKING_LINK_REQUIRED');
 expect(link.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
 return link;
}

export async function openTrackingFixtureLink(page:any,link:{url:string;code:string}){
 const url=new URL(link.url);
 if(url.protocol!=='http:'||!['127.0.0.1','localhost'].includes(url.hostname)||!(isContinuityTestEndpoint(process.env.NEXT_PUBLIC_SUPABASE_URL!)?url.origin==='http://127.0.0.1:3110':['3100','3101'].includes(url.port)))throw Error('LOCAL_TRACKING_LINK_REQUIRED');
 // Compile the POST-only route before timing the browser's actual unlock.
 const preflight=await page.request.get(new URL('/api/tracking/access',url).href,{timeout:45000});
 expect(preflight.status()).toBe(405);
 await page.goto(url.pathname,{waitUntil:'domcontentloaded'});
 await expect(page.getByLabel('Email',{exact:true})).toHaveCount(0);
 await expect(page.getByLabel('Tracking link',{exact:true})).toHaveCount(0);
 const id=page.getByLabel('Tracking ID',{exact:true});
 await expect(id).toHaveCount(0);
 await page.getByLabel('Tracking code',{exact:true}).fill(link.code);
 const opened=page.waitForResponse((response:any)=>new URL(response.url()).pathname==='/api/tracking/access'&&response.request().method()==='POST');
 await page.getByRole('button',{name:'Open tracking',exact:true}).click();const response=await opened;expect(response.status()).toBe(200);
 const value=await response.json();expect(value.ok).toBe(true);expect(value.data.session.workspaceId).toBeNull();expect(value.data.session.links).toEqual([]);
 expect(Object.values(value.data.session.capabilities).some(Boolean)).toBe(false);
 await expect(page.getByRole('button',{name:'Close Tracking',exact:true})).toBeVisible();
 await expect(page).toHaveURL(/\/track\/[A-Za-z0-9_-]{43}$/);
 return value.data.session;
}

export async function cleanupTrackingOwnerFixtures(){
 if(!createdOwners.size)return;
 const service=localAuditService();local(service);
 for(const [email,id]of createdOwners){
  const profile=checked(await service.from('profiles').select('id,role').eq('id',id).maybeSingle());
  if(!profile){createdOwners.delete(email);continue;}
  const user=checked(await service.auth.admin.getUserById(id)).user;
  if(profile.role!=='SHIPPER'||user.email?.trim().toLowerCase()!==email
   ||user.app_metadata?.fixture_source!=='loadgistic'||!String(user.app_metadata.fixture_key||'').startsWith('tracking-owner-'))throw Error('TRACKING_OWNER_CLEANUP_SCOPE_REQUIRED');
  // Existing shipment/proof finally blocks run first. Do not delete an owner
  // while any retained shipment still refers to this fixture's recipient.
  const retained=checked(await service.from('provider_tracking_recipients').select('id').eq('recipient_email',email));
  if(retained.length)throw Error('TRACKING_OWNER_CLEANUP_SHIPMENT_REMAINS');
  const team=createdTeams.get(id);
  if(team){cleanupBroker(team.id,id,team.handle,'','','');createdTeams.delete(id);}
  checked(await service.from('audit_logs').delete().eq('actor_user_id',id));
  checked(await service.auth.admin.deleteUser(id));createdOwners.delete(email);
 }
}
