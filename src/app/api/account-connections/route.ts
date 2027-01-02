import {businessActor,businessBody,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import type {AccountConnection} from '@/lib/account-connection-contract';
import {accountDirectoryPort,AccountDirectoryError,partnerScope} from '@/lib/account-directory';
export const runtime='nodejs';
function failure(error:unknown){
 if(error instanceof BusinessHttpError)return businessJson({error:{code:error.code,message:error.message}},error.status);
 const code=error instanceof AccountDirectoryError?error.code:'DIRECTORY_UNAVAILABLE';
 const stale=code==='DIRECTORY_WORKSPACE_REQUIRED'||code==='DIRECTORY_REVISION_CONFLICT';
 const status=stale?409:code==='DIRECTORY_FORBIDDEN'?403:code==='DIRECTORY_INVALID_INPUT'||code==='DIRECTORY_INVALID_TARGET'?400:code==='DIRECTORY_NOT_FOUND'?404:503;
 return businessJson({error:{code,message:code==='DIRECTORY_WORKSPACE_REQUIRED'?'Refresh this page or update the app to continue.':stale?'Reopen your private network to refresh workspace access.':code==='DIRECTORY_FORBIDDEN'?'This account cannot manage that request.':code==='DIRECTORY_INVALID_INPUT'||code==='DIRECTORY_INVALID_TARGET'?'Choose an available account and try again.':code==='DIRECTORY_NOT_FOUND'?'That request is no longer available.':'Connections are temporarily unavailable. Try again.'}},status);
}
function forClient(entry:AccountConnection,includeModel:boolean):AccountConnection{
 if(includeModel||!('operatingModel' in entry.account))return entry;
 const {operatingModel:_,...account}=entry.account;
 return {...entry,account};
}
export async function GET(request:Request){
 try{const actorId=await businessActor(request);await businessLimit(actorId,'account-connections',120);
  const params=new URL(request.url).searchParams;
  const scope=partnerScope(params,['view','page','transporterModel','agreements']);
  const model=params.get('transporterModel');
  if(model!==null&&model!=='1')throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  const directory=accountDirectoryPort(undefined,{scope});
  const view=params.get('view'),page=params.get('page');
  const agreements=params.get('agreements');
  if(agreements!==null&&(agreements!=='1'||view!==null||page===null))throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  if(view==='discovery'&&scope&&page===null)return businessJson(await directory.discoveryRelationships(actorId));
  if(page!==null&&(view===null||view==='accepted')){
   if(!/^[1-9]\d{0,4}$/.test(page))throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
   const result=await directory.connectionPage(actorId,Number(page),view==='accepted',agreements==='1');
   return businessJson({...result,items:result.items.map(entry=>forClient(entry,model==='1'))});
  }
  if(view!==null)throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  return businessJson({items:(await directory.connections(actorId)).map(entry=>forClient(entry,model==='1'))});
 }catch(error){return failure(error);}
}
export async function POST(request:Request){
 try{const actorId=await businessActor(request);await businessLimit(actorId,'account-request',20);
  const scope=partnerScope(new URL(request.url).searchParams);
  const body=await businessBody(request);
  if(Object.keys(body).sort().join(',')==='action,decision,id'&&body.action==='DECIDE')return businessJson(await accountDirectoryPort(undefined,{scope}).decide(actorId,body.id,body.decision));
  if(Object.keys(body).sort().join(',')!=='kind,targetId')throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  return businessJson(await accountDirectoryPort(undefined,{scope}).request(actorId,body.kind,body.targetId));
 }catch(error){return failure(error);}
}
export async function PATCH(request:Request){
 try{const actorId=await businessActor(request);await businessLimit(actorId,'account-decision',30);
  const scope=partnerScope(new URL(request.url).searchParams);
  const body=await businessBody(request);if(Object.keys(body).sort().join(',')!=='decision,id')throw new AccountDirectoryError('DIRECTORY_INVALID_INPUT');
  return businessJson(await accountDirectoryPort(undefined,{scope}).decide(actorId,body.id,body.decision));
 }catch(error){return failure(error);}
}
