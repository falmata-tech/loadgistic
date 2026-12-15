import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';

export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const after=params.get('after')||'',handle=params.get('handle')||'';
 const headers={'Cache-Control':'private, no-store'};
 if(['after','handle'].some(key=>params.getAll(key).length>1)||[after,handle].some(value=>value&&!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(value)))
  return Response.json({error:'Invalid transporter handle.'},{status:400,headers});
 const pageSize=12;
 const {data,error}=await createSupabaseAdminClient().rpc('transporter_directory_page',{after_handle:after,only_handle:handle,page_size:pageSize});
 if(error)return Response.json({error:'Could not load transporters.'},{status:503,headers});
 const items=data||[];
 return Response.json({items,next:items.length===pageSize&&!handle?items[items.length-1].handle:null},{headers});
}
