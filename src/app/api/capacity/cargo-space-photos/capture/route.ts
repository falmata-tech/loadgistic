import {businessJson,photoActor,photoFailure,photoRequestInput,photoService} from '@/lib/cargo-space-photo/http';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(request:Request){
 try{
  const actor=await photoActor(request,'cargo-photo-capture',20);
  return businessJson(await photoService().beginCapture(actor,await photoRequestInput(request)),201);
 }catch(error){return photoFailure(error);}
}
