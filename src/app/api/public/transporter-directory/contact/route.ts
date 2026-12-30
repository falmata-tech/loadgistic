import {directoryViewer} from '@/lib/directory-viewer';
import {businessFailure,businessJson} from '@/lib/business-workspaces/http';
import {getDirectoryContact} from '@/lib/directory-contact-reader';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';

export async function GET(request:Request){
 const handle=new URL(request.url).searchParams.get('handle')||'';
 if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(handle))return businessJson({error:'Invalid transporter handle.'},400);
 let viewerId;
 try{viewerId=await directoryViewer(request);}catch(error){return businessFailure(error);}
 if(!viewerId)return businessJson({phone:null,whatsapp:null});
 try{
  const contact=await getDirectoryContact(createSupabaseAdminClient(),handle,viewerId);
  return businessJson(contact);
 }catch{
  return businessJson({error:'Could not load transporter contacts.'},503);
 }
}
