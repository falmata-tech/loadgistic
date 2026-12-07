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
   await publishProviderCapacity(user,{vehicleId,...(form.has('expectedReportId')?{expectedReportId:text(form,'expectedReportId')||null}:{}),status:text(form,'status'),confirmSpace:checked(form,'confirmSpace'),capacityReviewEvent:text(form,'capacityReviewEvent'),...(form.has('availablePercent')?{availablePercent:text(form,'availablePercent')}:{}),acceptedLoads:text(form,'acceptedLoads'),availabilityGeometry:text(form,'availabilityGeometry'),...(form.has('journeyStartAt')?{journeyStartAt:text(form,'journeyStartAt')}:{}),...(form.has('journeyEndAt')?{journeyEndAt:text(form,'journeyEndAt')}:{}),movementScope:'BOTH',locationArea:text(form,'locationArea'),approximateLat:text(form,'approximateLat'),approximateLng:text(form,'approximateLng'),locationPrecisionKm:text(form,'locationPrecisionKm'),locationSource:text(form,'locationSource'),currentRoutePlaces:placeValues(form,'currentRoutePlace','currentRoutePlaceRef'),capacityAreaCenter:text(form,'capacityAreaCenter'),capacityAreaCenterPlaceRef:text(form,'capacityAreaCenterPlaceRef'),capacityAreaBoundaryPlaces:placeValues(form,'capacityAreaBoundary','capacityAreaBoundaryPlaceRef'),exclusiveEmail:text(form,'exclusiveEmail'),exclusiveName:form.has('exclusiveName')?text(form,'exclusiveName'):undefined,acceptsMultiPick:checked(form,'acceptsMultiPick'),acceptsMultiDrop:checked(form,'acceptsMultiDrop')});
   return wantsJson?json({ok:true}):redirectWith(request,returnTo,'success','Capacity updated.');
 }catch(error){return wantsJson?json({error:errorMessage(error)},error instanceof Error&&['CAPACITY_REVIEW_CHANGED','CAPACITY_REPORT_CHANGED','CARGO_PHOTO_CAPTURE_REQUIRED'].includes(error.message)?409:400):redirectWith(request,returnTo,'error',errorMessage(error));}
}
