import {notFound,redirect} from 'next/navigation';
import {profileVehicleNumber} from '@/lib/vehicle-number.js';

export default async function PublicHandlePage({params,searchParams}:{params:Promise<{publicHandle:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const {publicHandle}=await params,query=await searchParams;
  // A router can deliver either a literal @ or its single encoded form.
  const match=/^(?:@|%40)([a-z0-9][a-z0-9_-]{1,63})$/i.exec(publicHandle);
  if(!match)notFound();
  const reference=new URLSearchParams();
  const vehicle=profileVehicleNumber(query.vehicle);
  if(query.vehicle&&query.truck)notFound();
  if(query.vehicle){if(!vehicle)notFound();reference.set('vehicle',vehicle);}
  if(query.truck){
    if(typeof query.truck!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.truck))notFound();
    reference.set('truck',query.truck);
  }
  if(reference.size&&query.example==='1')reference.set('example','1');
  redirect('/@'+match[1].toLowerCase()+(reference.size?'?'+reference+'#vehicle':''));
}
