import {randomUUID} from 'node:crypto';

// The separately booted continuity stack has its own Auth, PostgREST, database
// and web origin. Each fixture runner must explicitly select that local target.
export function isContinuityTestEndpoint(endpoint){
 if(process.env.LOADGISTIC_CONTINUITY_E2E_LOCAL_STACK!=='1'
  ||process.env.LOADGISTIC_LOCAL_DB_CONTAINER!=='supabase_db_loadgistic-continuity-local'
  ||process.env.NEXT_PUBLIC_SUPABASE_URL!=='http://127.0.0.1:58321')return false;
 try{
  const url=new URL(endpoint);
  return url.href==='http://127.0.0.1:58321/';
 }catch{return false;}
}

// Completed-role scenarios start with a chosen personal username. Signup tests
// use Auth directly and exercise the same choice through the application.
export async function createAuditUser(service,attributes){
 const endpoint=new URL(service.supabaseUrl);
 const localPort=endpoint.port==='55321'||isContinuityTestEndpoint(endpoint)||(endpoint.port==='56321'&&process.env.LOADGISTIC_REVIEW_E2E_LOCAL_STACK==='1');
 if(!['localhost','127.0.0.1'].includes(endpoint.hostname)||!localPort||!/@(?:example\.test|loadgistic\.local)$/.test(attributes.email)||!attributes.email_confirm)throw Error('LOCAL_SYNTHETIC_AUDIT_IDENTITY_REQUIRED');
 const result=await service.auth.admin.createUser(attributes);
 if(result.error||!result.data?.user)return result;
 const id=result.data.user.id,username='test-'+randomUUID().slice(0,18);
 try{
  const claim=await service.rpc('claim_user_username',{actor_user_id:id,requested_username:username});
  if(claim.error||claim.data!==username)throw Error('SYNTHETIC_USERNAME_NOT_CLAIMED');
 }catch(error){
  const cleanup=await service.auth.admin.deleteUser(id);
  if(cleanup.error)throw new AggregateError([error,Error('SYNTHETIC_IDENTITY_CLEANUP_FAILED')]);
  throw error;
 }
 return result;
}
