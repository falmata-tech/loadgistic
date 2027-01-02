import {capacitySourceResponse} from '@/lib/capacity-source-response';
import { NextRequest, NextResponse } from 'next/server.js';
import { listPublicCapacityCursor } from '@/lib/capacity-market.js';
import {capacityFilterParams} from '@/lib/capacity-filter-values.js';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const noStoreHeaders={
  'Cache-Control':'private, no-store, max-age=0',
  'CDN-Cache-Control':'no-store',
  'Netlify-CDN-Cache-Control':'no-store'
};

export async function GET(request:NextRequest){
  const params=new URL(request.url).searchParams;
  let selections;try{selections=capacityFilterParams(params,{example:true});}catch{return NextResponse.json({error:'Check your search and vehicle filters.'},{status:400,headers:{'Cache-Control':'private, no-store'}});}
  const filters={
    exampleLocations:params.get('exampleLocations')==='1'?'1':'0',
    vehicle:params.get('vehicle')||'',truck:params.get('truck')||'',ownerDocs:params.get('ownerDocs')||'',driverDocs:params.get('driverDocs')||'',truckDocs:params.get('truckDocs')||'',viewport:params.get('viewport')||'',q:params.get('q')||'',provider:params.get('provider')||'',geometry:params.get('geometry')||'',
    truckCityPlaceRef:params.get('truckCityPlaceRef')||'',truckCity:params.get('truckCity')||'',truckLocationRadiusKm:params.get('truckLocationRadiusKm')||'',currentAreaPlaceRef:params.get('currentAreaPlaceRef')||'',currentArea:params.get('currentArea')||'',currentAreaRadiusKm:params.get('currentAreaRadiusKm')||'',
    originPlaceRef:params.get('originPlaceRef')||'',origin:params.get('origin')||'',originRadiusKm:params.get('originRadiusKm')||'',
    destinationPlaceRef:params.get('destinationPlaceRef')||'',destination:params.get('destination')||'',destinationRadiusKm:params.get('destinationRadiusKm')||'',directionMode:params.get('directionMode')||'',
    nearLat:params.get('nearLat')||'',nearLng:params.get('nearLng')||'',nearRadiusKm:params.get('nearRadiusKm')||'',...selections
  };
  try{
    const result=await listPublicCapacityCursor(filters,{cursor:params.get('cursor')||'',pageSize:14});
    return NextResponse.json(capacitySourceResponse(result,params),{headers:noStoreHeaders});
  }catch{
    return NextResponse.json({error:'Could not finish loading vehicles. Please try again.'},{status:503,headers:noStoreHeaders});
  }
}
