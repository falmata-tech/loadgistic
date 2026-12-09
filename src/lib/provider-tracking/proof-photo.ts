import {z} from 'zod';
import {prepareCameraPhoto} from '../cargo-space-photo/image.js';

export const cameraProofStatus=z.enum(['LOADING','UNLOADING']);
const cameraProofCaptureId=z.string().uuid();

export async function prepareTrackingProof(file:File|null,status:string,captureId:string|null){
  if(!cameraProofStatus.safeParse(status).success){
    if(captureId)throw new Error('PROOF_NOT_ALLOWED_FOR_STATUS');
    return file;
  }
  if(!file||!cameraProofCaptureId.safeParse(captureId).success)throw new Error('TRACKING_PROOF_CAPTURE_REQUIRED');
  return prepareCameraPhoto(file,'shipment-proof.jpg');
}
