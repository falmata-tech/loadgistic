import {photoActor,photoFailure,photoService,businessJson,photoScope} from '@/lib/cargo-space-photo/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:Request,{params}:{params:Promise<{workspaceId:string}>}){
 try{
  const actor=await photoActor(request,'cargo-photo-business-read',120);
  return businessJson(await photoService().businessState(actor,(await params).workspaceId,...photoScope(request)));
 }catch(error){return photoFailure(error);}
}
