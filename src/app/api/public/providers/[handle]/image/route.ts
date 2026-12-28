import {directoryImage} from '@/lib/directory-image';
import {getPublicProviderProfileImage} from '@/lib/public-provider.js';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{handle:string}>}){
 const {handle}=await params;
 return directoryImage(request,viewerId=>getPublicProviderProfileImage(handle,viewerId));
}
