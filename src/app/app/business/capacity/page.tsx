export const metadata={"title":"Private Capacity Network","description":"Plan freight using the vehicle space and routes your transport partners share with your business.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function BusinessCapacityPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const query=new URLSearchParams();
 for(const [key,value] of Object.entries(await searchParams)){
  if(key==='view')continue;
  for(const item of Array.isArray(value)?value:[value])if(typeof item==='string')query.append(key,item);
 }
 query.set('view','private');
 redirect(`/?${query.toString()}`);
}
