import {getTelematicsWorkspace} from '@/lib/telematics.js';
import {mobileActor,mobileBody,mobileJson,mobileFailure} from '@/lib/mobile/server';
import {fleetDeviceQuery,mutateTelematics,telematicsFailure} from '@/lib/telematics-http';
export const runtime='nodejs';
export async function GET(request:Request){
 try{return mobileJson(await getTelematicsWorkspace(await mobileActor(request),fleetDeviceQuery(request)));}
 catch(error){return mobileFailure(telematicsFailure(error));}
}
export async function POST(request:Request){
 try{return mobileJson({ok:true,result:await mutateTelematics(await mobileActor(request),await mobileBody(request))});}
 catch(error){return mobileFailure(telematicsFailure(error));}
}
