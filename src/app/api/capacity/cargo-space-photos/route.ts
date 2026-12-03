import {photoActor,photoFailure,photoService,photoUploadInput,businessJson,photoScope} from '@/lib/cargo-space-photo/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:Request){
 try{
  const actor=await photoActor(request,'cargo-photo-provider-read',90);
  return businessJson(await photoService().providerState(actor,...photoScope(request)));
 }catch(error){return photoFailure(error);}
}

export async function POST(request:Request){
 try{
  const actor=await photoActor(request,'cargo-photo-upload',3);
  const {command,file}=await photoUploadInput(request);
  return businessJson({photo:await photoService().upload(actor,command,file)},201);
 }catch(error){return photoFailure(error);}
}
