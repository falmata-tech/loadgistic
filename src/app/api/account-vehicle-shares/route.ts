import {businessActor,businessBody,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import {accountDirectoryPort,AccountDirectoryError} from '@/lib/account-directory';
export const runtime='nodejs';
function failure(error:unknown){
 if(error instanceof BusinessHttpError)return businessJson({error:{code:error.code,message:error.message}},error.status);
 const code=error instanceof AccountDirectoryError?error.code:'DIRECTORY_UNAVAILABLE';
 const status=code==='DIRECTORY_FORBIDDEN'?403:code==='DIRECTORY_INVALID_INPUT'||code==='EXCLUSIVE_RECIPIENT_ONLY'?400:code==='DIRECTORY_REVISION_CONFLICT'||code==='CAPACITY_EXCLUSIVE_CONFLICT'||code==='PROVIDER_VERIFICATION_REQUIRED'?409:503;
 const message=code==='DIRECTORY_FORBIDDEN'?'You cannot share or remove access for this vehicle.':code==='EXCLUSIVE_RECIPIENT_ONLY'?'Update this vehicle’s sharing settings before sharing again.':code==='DIRECTORY_REVISION_CONFLICT'?'Sharing changed elsewhere. Refresh and try again.':code==='CAPACITY_EXCLUSIVE_CONFLICT'?'Review this vehicle’s sharing settings. Exclusive access allows one workspace.':code==='PROVIDER_VERIFICATION_REQUIRED'?'Verify ownership or permission to use this vehicle before sharing it.':code==='DIRECTORY_INVALID_INPUT'?'Check the vehicle sharing settings.':'Vehicle sharing is temporarily unavailable.';
 return businessJson({error:{code,message}},status);
}
export async function POST(request:Request){
 try{
  const actorId=await businessActor(request);await businessLimit(actorId,'account-vehicle-share',30);
  const body=await businessBody(request);
  if(Object.keys(body).sort().join(',')==='action,grantId,revision'&&body.action==='REVOKE')
   return businessJson(await accountDirectoryPort().revokeVehicle(actorId,body.grantId,body.revision));
  const allowed=new Set(['action','connectionId','vehicleId','exclusive','revision']);
  if(body.action!=='GRANT'||Object.keys(body).some(key=>!allowed.has(key)))throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  const sharing=accountDirectoryPort();
  return businessJson(await (body.exclusive===undefined&&body.revision===undefined
   ?sharing.grantVehicle(actorId,body.connectionId,body.vehicleId)
   :sharing.grantVehicle(actorId,body.connectionId,body.vehicleId,body.exclusive,body.revision)));
 }catch(error){return failure(error);}
}
export async function PATCH(request:Request){
 try{
  const actorId=await businessActor(request);await businessLimit(actorId,'account-vehicle-revoke',30);
  const body=await businessBody(request);if(Object.keys(body).sort().join(',')!=='action,grantId,revision'||body.action!=='REVOKE')throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  return businessJson(await accountDirectoryPort().revokeVehicle(actorId,body.grantId,body.revision));
 }catch(error){return failure(error);}
}
