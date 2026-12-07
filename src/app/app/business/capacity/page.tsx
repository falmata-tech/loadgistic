export const metadata={"title":"Dispatch Vehicles","description":"Plan freight using the vehicle space and routes your transport partners share with your business.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {redirect} from 'next/navigation';
import {capacityCompatibilityParams} from '@/lib/capacity-filter-values.js';
export const dynamic='force-dynamic';
export default async function BusinessCapacityPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 redirect(`/?${capacityCompatibilityParams(await searchParams)}`);
}
