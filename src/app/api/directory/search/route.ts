import { NextResponse } from 'next/server.js';

export const runtime='nodejs';

export function GET(){
  return NextResponse.json({
    results:[],
    error:{code:'DIRECTORY_RETIRED',message:'Use Discover Transporters to find providers or Dispatch Vehicles to search your network.'}
  },{status:410,headers:{'Cache-Control':'no-store'}});
}
