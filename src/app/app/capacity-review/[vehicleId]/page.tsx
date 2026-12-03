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
