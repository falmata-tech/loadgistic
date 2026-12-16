import {businessActor,businessBody,businessJson,businessLimit} from '@/lib/business-workspaces/http';
import {logisticsProfileFailure,logisticsProfileParams} from '@/lib/logistics-public-profile/http';
import {LogisticsPublicProfileError,publicLogisticsConnection} from '@/lib/logistics-public-profile/server';

export const runtime='nodejs';

async function connection(request:Request,send:boolean){
 try{
  const actorId=await businessActor(request);
  await businessLimit(actorId,send?'account-request':'public-logistics-connection',send?20:120);
  const params=logisticsProfileParams(request,['handle']);
  if(send&&request.body&&Object.keys(await businessBody(request)).length)
   throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_INVALID_INPUT');
  return businessJson(await publicLogisticsConnection(actorId,params.get('handle')||'',send));
 }catch(error){return logisticsProfileFailure(error);}
}

export const GET=(request:Request)=>connection(request,false);
export const POST=(request:Request)=>connection(request,true);
