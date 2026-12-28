import { commitPrivateUpload } from '@/lib/private-upload-commit.js';
import { after, NextRequest, NextResponse } from 'next/server.js';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth';
import { getProviderShipment, updateProviderShipmentStatus } from '@/lib/provider-tracking.js';
import { deliverPendingShipmentEmails } from '@/lib/email-delivery';
import { removePrivateUpload, storePrivateUpload } from '@/lib/private-storage.js';
import { errorMessage } from '@/lib/errors';
import { redirectWith, text } from '@/lib/redirects';
import { statusLocationOrNull } from '@/lib/provider-tracking/status-location.js';
import { mutationOriginAllowed } from '@/lib/origin.js';
import { prepareTrackingProof } from '@/lib/provider-tracking/proof-photo';
import { providerWorkspaceCapabilities } from '@/lib/provider-workspace.js';

export const runtime='nodejs';

const proofErrors:Record<string,number>={
  TRACKING_PROOF_CAPTURE_REQUIRED:409,TRACKING_PROOF_CAPTURE_EXPIRED:409,TRACKING_PROOF_CAPTURE_CHANGED:409,
  TRACKING_PROOF_CAPTURE_FORBIDDEN:403,FORBIDDEN:403,SUBSCRIPTION_ACCESS_REQUIRED:403,NOT_FOUND:404,
  INVALID_STATUS_TRANSITION:409,TRACKING_CHANGED:409,PHOTO_IMAGE_INVALID:400,
  FILE_TOO_LARGE:413,UNSUPPORTED_FILE_TYPE:400,PROOF_NOT_ALLOWED_FOR_STATUS:400
};
const statusJson=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

// The driver's retry needs only the saved stage and whether this driver can
// still take its photo. Keep coordinates, proof and party data off this reply.
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return statusJson({ok:false},401);
  if(!['TRANSPORTER','DRIVER'].includes(user.role))return statusJson({ok:false},404);
  try{
    const shipment=await getProviderShipment(user,(await params).id);
    if(!shipment)return statusJson({ok:false},404);
    const driver=providerWorkspaceCapabilities(user);
    const canCaptureProof=driver.drivesTruck&&shipment.assigned_driver_user_id===user.id&&driver.currentDrivenVehicleId===shipment.assigned_vehicle_id;
    return statusJson({ok:true,status:shipment.operational_status,canCaptureProof});
  }catch(error){
    const missing=error instanceof Error&&['FORBIDDEN','NOT_FOUND','SUBSCRIPTION_ACCESS_REQUIRED'].includes(error.message);
    return statusJson({ok:false},missing?404:503);
  }
}

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  if(!mutationOriginAllowed(request.headers,request.url))return new NextResponse(null,{status:403});
  const wantsJson=request.headers.get('accept')?.includes('application/json');
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return wantsJson?statusJson({ok:false,code:'SIGN_IN_REQUIRED'},401):NextResponse.redirect(new URL('/login',request.url),303);
  const {id}=await params;
  const form=await request.formData();
  let upload:null|{path:string;originalName:string;mimeType:string}=null;
  try{
    const nextStatus=text(form,'nextStatus');
    const returnTo=text(form,'returnTo')==='/app/home'?'/app/home':`/app/provider-shipments/${id}`;
    const proofEntry=form.get('proof');
    const captureId=text(form,'proofCaptureId')||null;
    const file=proofEntry&&typeof proofEntry!=='string'&&proofEntry.size?proofEntry:null;
    if(file){
      if(!['LOADING','UNLOADING','ISSUE'].includes(nextStatus))throw new Error('PROOF_NOT_ALLOWED_FOR_STATUS');
      if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('UNSUPPORTED_FILE_TYPE');
    }
    const prepared=await prepareTrackingProof(file,nextStatus,captureId);
    if(prepared)upload=await storePrivateUpload(prepared,'tracking-proof');
    const proof=upload?{path:upload.path,originalName:upload.originalName,mimeType:upload.mimeType}:null;
    const location=statusLocationOrNull({
      locationArea:text(form,'locationArea'),approximateLat:text(form,'approximateLat'),approximateLng:text(form,'approximateLng'),
      locationPrecisionKm:text(form,'locationPrecisionKm'),locationSource:text(form,'locationSource')
    });
    const result=await commitPrivateUpload(upload,()=>updateProviderShipmentStatus(user,id,nextStatus,text(form,'note'),proof,location,captureId),removePrivateUpload);
    if(result.status==='COMPLETED')after(async()=>{
      try{await deliverPendingShipmentEmails(2);}catch{/* The existing outbox retries independently. */}
    });
    revalidatePath('/app/provider-shipments');
    revalidatePath(`/app/provider-shipments/${id}`);
    revalidatePath('/app/home');
    const saved=redirectWith(request,returnTo,'success',result.status==='COMPLETED'?'Tracking complete':'Tracking status updated.');
    return wantsJson?statusJson({ok:true,next:saved.headers.get('location')}):saved;
  }catch(error){
    if(wantsJson){
      const code=error instanceof Error?error.message:'';
      if(Object.hasOwn(proofErrors,code))return statusJson({ok:false,code,error:errorMessage(error)},proofErrors[code]);
      return statusJson({ok:false},503);
    }
    const returnTo=text(form,'returnTo')==='/app/home'?'/app/home':`/app/provider-shipments/${id}`;
    return redirectWith(request,returnTo,'error',errorMessage(error));
  }
}
