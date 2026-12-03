import {isPublicSearchEnvironment,publicSitemap} from '@/lib/seo.js';
import {providerSitemap} from '@/lib/provider-sitemap.js';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
export const revalidate=300;
export default async function sitemap():Promise<Array<{url:string}>>{
 if(!isPublicSearchEnvironment())return [];
 const client=createSupabaseAdminClient();
 const providers=await providerSitemap((after:string)=>client.rpc('public_transporter_sitemap',{after_handle:after}));
 return [...publicSitemap(),...providers];
}
