import {businessActor,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import {directorySearch} from '@/lib/business-directory/domain.js';
import {supabaseBusinessDirectoryPort} from '@/lib/business-directory/supabase';
import {directoryFailure} from '@/lib/business-directory/http';
export const runtime='nodejs';
export async function GET(request:Request){
 try{
  const actorId=await businessActor(request);await businessLimit(actorId,'provider-directory',120);
  const query=new URL(request.url).searchParams;
  if([...query.keys()].some(key=>!['q','page','includeExample','includeBasic'].includes(key))||query.getAll('q').length>1||query.getAll('page').length>1||
     query.getAll('includeBasic').length>1||query.has('includeBasic')&&(query.get('includeBasic')!=='1'||query.get('includeExample')!=='1')||
     query.getAll('includeExample').length>1||query.has('includeExample')&&query.get('includeExample')!=='1')throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
  const input=directorySearch(query.get('q')||'',query.get('page')||'1');
  const result=await supabaseBusinessDirectoryPort().search(actorId,input.query,input.page,query.get('includeBasic')==='1');
  // Installed clients before the badge rollout reject unknown response fields.
  if(query.get('includeExample')==='1')return businessJson(result);
  return businessJson({...result,items:result.items.map(({example:_example,...item})=>item)});
 }catch(error){return directoryFailure(error);}
}
