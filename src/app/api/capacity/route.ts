import { NextRequest, NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { publishProviderCapacity } from '@/lib/provider-capacity.js';
import { errorMessage } from '@/lib/errors';
import { redirectWith, text, checked } from '@/lib/redirects';

export const runtime='nodejs';
function placeValues(form:FormData,labelName:string,refName:string){const labels=form.getAll(labelName).map(String),refs=form.getAll(refName).map(String);return labels.map((label,index)=>({label,placeRef:refs[index]||''}));}
export async function POST(request:NextRequest){
 const wantsJson=request.headers.get('accept')?.includes('application/json');
 const json=(body:{ok?:boolean;error?:string},status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
 const user=await getCurrentUser(); if(!user) return wantsJson?json({error:'Sign in again to save this vehicle.'},401):NextResponse.redirect(new URL('/login',request.url),303);
 const form=await request.formData().catch(()=>null);
 if(!form){
   const message='Changes could not be saved. Please try again.';
   return wantsJson?json({error:message},400):redirectWith(request,'/app/home','error',message);
 }

 const vehicleId=text(form,'vehicleId');
 const returnTo=user.role==='TRANSPORTER'&&vehicleId?`/app/fleet/${vehicleId}`:'/app/home';
 try{
   if(form.getAll('photo').some(value=>typeof value==='string'?value.trim()!=='':value.size>0))throw new Error('CARGO_PHOTO_CAPTURE_REQUIRED');
   const readiness: {pickupSlots?:string;depotStage?:string} = {};
   for(const field of ['pickupSlots','depotStage'] as const){
     const values=form.getAll(field);
     if(!values.length)continue;
     if(values.length!==1||typeof values[0]!=='string')throw new Error('INVALID_CAPACITY_INPUT');
     const value=values[0].trim();
     if(value)readiness[field]=value;
   }
   await publishProviderCapacity(user,{vehicleId,...readiness,...(form.has('expectedReportId')?{expectedReportId:text(form,'expectedReportId')||null}:{}),status:text(form,'status'),confirmSpace:checked(form,'confirmSpace'),capacityReviewEvent:text(form,'capacityReviewEvent'),...(form.has('availablePercent')?{availablePercent:text(form,'availablePercent')}:{}),acceptedLoads:text(form,'acceptedLoads'),availabilityGeometry:text(form,'availabilityGeometry'),...(form.has('journeyStartAt')?{journeyStartAt:text(form,'journeyStartAt')}:{}),...(form.has('journeyEndAt')?{journeyEndAt:text(form,'journeyEndAt')}:{}),movementScope:'BOTH',locationArea:text(form,'locationArea'),approximateLat:text(form,'approximateLat'),approximateLng:text(form,'approximateLng'),locationPrecisionKm:text(form,'locationPrecisionKm'),locationSource:text(form,'locationSource'),currentRoutePlaces:placeValues(form,'currentRoutePlace','currentRoutePlaceRef'),capacityAreaCenter:text(form,'capacityAreaCenter'),capacityAreaCenterPlaceRef:text(form,'capacityAreaCenterPlaceRef'),capacityAreaHours:text(form,'capacityAreaHours'),workRadiusKm:text(form,'workRadiusKm'),capacityAreaBoundaryPlaces:placeValues(form,'capacityAreaBoundary','capacityAreaBoundaryPlaceRef'),exclusiveEmail:text(form,'exclusiveEmail'),exclusiveName:form.has('exclusiveName')?text(form,'exclusiveName'):undefined,acceptsMultiPick:checked(form,'acceptsMultiPick'),acceptsMultiDrop:checked(form,'acceptsMultiDrop')});
   return wantsJson?json({ok:true}):redirectWith(request,returnTo,'success','Capacity updated.');
 }catch(error){
   const code=error instanceof Error?error.message:'';
   // A former driver must refresh access. An older draft must be checked
   // against the latest saved report. Only validation errors allow resubmit.
   const status=['FORBIDDEN','INVALID_VEHICLE','NOT_FOUND'].includes(code)?403
    :['CAPACITY_REVIEW_CHANGED','CAPACITY_REPORT_CHANGED','CARGO_PHOTO_CAPTURE_REQUIRED','TRUCK_DRIVER_CHANGED','TRUCK_NOT_LIVE','DRIVER_REQUIRED_FOR_CAPACITY'].includes(code)?409
    :code==='SUPABASE_PROVIDER_CAPACITY_PUBLISH_FAILED'?503:400;
   return wantsJson?json({error:errorMessage(error)},status):redirectWith(request,returnTo,'error',errorMessage(error));
 }
}
