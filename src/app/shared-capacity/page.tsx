export const metadata={"title":"Dispatch Vehicles","description":"Sign in to see the vehicle capacity your transport partners share with your business.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {redirect} from 'next/navigation';
import {getCurrentUser} from '@/lib/auth';
import {CAPACITY_FILTER_CHOICES,capacityCompatibilityParams} from '@/lib/capacity-filter-values.js';
import {networkLoginHref,networkPartnersIntent,networkVehicleIntent} from '@/lib/network-return-intent.js';
export const dynamic='force-dynamic';
const dispatchParameters=new Set([
  'q','workspace','provider','vehicle','truck','partners','partnerQuery','routeScope','geometry','minAvailablePercent',
  'departAfter','arriveBy','ownerDocs','driverDocs','truckDocs','currentArea','currentAreaPlaceRef','currentAreaRadiusKm',
  'origin','originPlaceRef','originRadiusKm','destination','destinationPlaceRef','destinationRadiusKm','directionMode',
  'truckCity','truckCityPlaceRef','truckLocationRadiusKm','nearLat','nearLng','nearRadiusKm','photoPresent','photoMaxAgeHours',
]);
// Old bookmarks now lead to an account workspace, never an email-only session.
export default async function SharedCapacityPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const user=await getCurrentUser({allowLimited:true});
  const raw=await searchParams;
  const query=capacityCompatibilityParams(Object.fromEntries(Object.entries(raw).filter(([key,value])=>
    key==='providers'||Object.hasOwn(CAPACITY_FILTER_CHOICES,key)||dispatchParameters.has(key)&&typeof value==='string'
  )));
  if(!user){
    const vehicleTarget=networkVehicleIntent(query.get('provider'),query.get('vehicle'),query.get('truck'));
    const partnerTarget=networkPartnersIntent('private',query.get('partners'),query.get('partnerQuery'),query.get('workspace'));
    redirect(networkLoginHref(vehicleTarget||partnerTarget));
  }
  if(!['TRANSPORTER','DRIVER','CUSTOMER'].includes(user.role))redirect('/app/home');
  redirect(`/?${query.toString()}`);
}
