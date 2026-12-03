import {getDirectoryContact} from '@/lib/directory-contact-reader';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';

export async function GET(request:Request){
 const handle=new URL(request.url).searchParams.get('handle')||'';
 const headers={'Cache-Control':'private, no-store'};
 if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(handle))return Response.json({error:'Invalid transporter handle.'},{status:400,headers});
 try{
  const contact=await getDirectoryContact(createSupabaseAdminClient(),handle);
  return Response.json(contact,{headers});
 }catch{
  return Response.json({error:'Could not load transporter contacts.'},{status:503,headers});
 }
}
