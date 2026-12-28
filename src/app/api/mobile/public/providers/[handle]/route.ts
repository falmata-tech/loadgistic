import {directoryViewer} from '@/lib/directory-viewer';
import {BusinessHttpError} from '@/lib/business-workspaces/http';
import { getPublicProvider } from '@/lib/public-provider.js';
import { nativePublicProvider } from '@/lib/mobile/public-contract.js';
import { vehicleConfigurationImage } from '@/lib/vehicle-configurations';
import { mobileFailure, mobileJson, MobileError } from '@/lib/mobile/server';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{handle:string}>}){try{
 const {handle}=await params, query=new URL(request.url).searchParams, page=query.get('page')||'1';
 if(!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(handle)||!/^[1-9]\d{0,5}$/.test(page))throw new MobileError(400,'INVALID_INPUT','Check the transporter address or page.');
 const viewerId=await directoryViewer(request);
 const provider=nativePublicProvider(await getPublicProvider(handle,{viewerId,truckPage:Number(page),includeVehicleDetails:query.get('view')!=='map'}));
 if(!provider)throw new MobileError(404,'NOT_FOUND','This transporter profile is not available.');
 const response=mobileJson({...provider,trucks:provider.trucks.map(truck=>({...truck,image:vehicleConfigurationImage(truck.configuration)}))});
 response.headers.set('Vary','Cookie, Authorization');
 return response;
}catch(error){
 if(error instanceof BusinessHttpError&&[401,403].includes(error.status))return mobileFailure(new MobileError(error.status,error.code,'Sign in to view this profile.'));
 return mobileFailure(error);
}}
