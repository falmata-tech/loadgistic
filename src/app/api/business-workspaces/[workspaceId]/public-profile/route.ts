import {businessActor,businessBody,businessJson,businessLimit} from '@/lib/business-workspaces/http';
import {logisticsProfileFailure,logisticsProfileParams} from '@/lib/logistics-public-profile/http';
import {readLogisticsProfileSettings,updateLogisticsProfileSettings} from '@/lib/logistics-public-profile/server';

export const runtime='nodejs';
type Context={params:Promise<{workspaceId:string}>};

export async function GET(request:Request,{params}:Context){
 try{
  const actorId=await businessActor(request);
  await businessLimit(actorId,'public-logistics-settings-read',120);
  const structured=logisticsProfileParams(request,['structured']).has('structured');
  return businessJson(await readLogisticsProfileSettings(actorId,(await params).workspaceId,undefined,structured));
 }catch(error){return logisticsProfileFailure(error);}
}

export async function PUT(request:Request,{params}:Context){
 try{
  const actorId=await businessActor(request);
  await businessLimit(actorId,'public-logistics-settings-write');
  const structured=logisticsProfileParams(request,['structured']).has('structured');
  return businessJson(await updateLogisticsProfileSettings(actorId,(await params).workspaceId,await businessBody(request),undefined,structured));
 }catch(error){return logisticsProfileFailure(error);}
}

// The installed app uses its shared authenticated POST command transport.
export const POST=PUT;
