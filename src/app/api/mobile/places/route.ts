import { mobileCatalogPlace } from '@/lib/mobile/place-projection.js';
import { searchPlaces } from '@/lib/place-search.js';
import { mobileFailure, mobileJson } from '@/lib/mobile/server';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  try {
    const params=new URL(request.url).searchParams;
    const query = (params.get('q') || '').trim().slice(0, 120);
    const results = await searchPlaces(query,12,params.get('scope')==='city'?'city':undefined,params.get('placeRef'));
    return mobileJson({ results: results.map((row: { id: string; display_name: string; lat: number; lng: number; place_context?:string }) => ({...mobileCatalogPlace({place_ref:row.id,label:row.display_name,lat:row.lat,lng:row.lng}),...(row.place_context?{context:row.place_context}:{})})) });
  } catch (error) { return mobileFailure(error); }
}
