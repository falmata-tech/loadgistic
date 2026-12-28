import {businessFailure,businessJson} from '@/lib/business-workspaces/http';
import {directoryViewer} from '@/lib/directory-viewer';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';

export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const after=params.get('after')||'',handle=params.get('handle')||'';
 if(['after','handle'].some(key=>params.getAll(key).length>1)||[after,handle].some(value=>value&&!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(value)))
  return businessJson({error:'Invalid transporter handle.'},400);
 let viewerId;
 try{viewerId=await directoryViewer(request);}catch(error){return businessFailure(error);}
 const pageSize=12;
 const {data,error}=await createSupabaseAdminClient().rpc('transporter_directory_page',{after_handle:after,only_handle:handle,page_size:pageSize,viewer_id:viewerId});
 if(error||!Array.isArray(data)||(!viewerId&&data.some(row=>row.example!==true)))return businessJson({error:'Could not load transporters.'},503);
 const items=data;
 return businessJson({items,next:items.length===pageSize&&!handle?items[items.length-1].handle:null});
}
