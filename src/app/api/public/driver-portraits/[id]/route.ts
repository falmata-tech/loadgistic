import {directoryImage} from '@/lib/directory-image';
import {getPublicDriverPortraitFile} from '@/lib/driver-portrait-storage.js';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return directoryImage(request,viewerId=>getPublicDriverPortraitFile(id,viewerId));
}
