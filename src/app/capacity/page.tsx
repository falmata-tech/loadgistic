import { redirect } from 'next/navigation';
import {capacityCompatibilityParams} from '@/lib/capacity-filter-values.js';

export const dynamic='force-dynamic';

export default async function CapacityCompatibilityPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  redirect(`/?${capacityCompatibilityParams(await searchParams)}`);
}
