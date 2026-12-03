export const metadata={"title":"Review vehicle capacity","description":"Review available space after a shipment update and keep partners informed.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {notFound,redirect} from 'next/navigation';
import {z} from 'zod';
import {requireUser} from '@/lib/auth';
import {readCapacityReviews} from '@/lib/capacity-reviews';

export default async function CapacityReviewLink({params}:{params:Promise<{vehicleId:string}>}){
 const actor=await requireUser(['DRIVER','TRANSPORTER'],{allowLimited:true});
 const vehicle=z.string().uuid().safeParse((await params).vehicleId);
 if(!vehicle.success)notFound();
 const review=(await readCapacityReviews(actor.id)).find(item=>item.vehicleId===vehicle.data);
 if(!review)notFound();
 redirect(review.ownsVehicle?'/app/fleet/'+review.vehicleId:'/app/home');
}
