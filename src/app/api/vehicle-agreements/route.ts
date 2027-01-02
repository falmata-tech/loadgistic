import {z} from 'zod';
import {AccountDirectoryError,partnerScope} from '@/lib/account-directory';
import {businessActor,businessBody,businessFailure,businessJson,businessLimit} from '@/lib/business-workspaces/http';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import {agreementChange,agreementList} from '@/lib/vehicle-agreements';

export const runtime='nodejs';

function failure(code:string){
 if(code==='AGREEMENT_GPS_DISABLED'||code==='AGREEMENT_GPS_REQUIRED')return businessJson({error:{code,message:code==='AGREEMENT_GPS_DISABLED'?'Work-hour checks unavailable':'Check the vehicle’s reporting source and try again.'}},409);
 const invalid=code==='DIRECTORY_INVALID_INPUT',denied=code==='DIRECTORY_FORBIDDEN';
 const conflict=code==='DIRECTORY_REVISION_CONFLICT'||code==='AGREEMENT_CONFLICT';
 return businessJson({error:{
  code:invalid||denied||conflict?code:'AGREEMENTS_UNAVAILABLE',
  message:invalid?'Check the information and try again.':denied?'You cannot manage this agreement.':
   conflict?'Vehicle unavailable. Check current shipments and agreements.':'Could not load agreements. Try again.'
 }},invalid?400:denied?403:conflict?409:503);
}

async function agreements(request:Request){
 try{
  const actor=await businessActor(request),reading=request.method==='GET';
  await businessLimit(actor,reading?'agreement-list':'agreement-change',reading?90:20);
  const params=new URL(request.url).searchParams;
  const workspace=partnerScope(params,['connectionId','page']);
  const connection=z.string().uuid().safeParse(params.get('connectionId')),page=params.get('page')??'1';
  if(!connection.success||!/^[1-9]\d{0,3}$/.test(page))return failure('DIRECTORY_INVALID_INPUT');
  const change=reading?null:agreementChange.safeParse(await businessBody(request));
  if(change&&!change.success)return failure('DIRECTORY_INVALID_INPUT');
  const enabled=process.env.LOADGISTIC_TRACKING_CONTINUITY_ENABLED==='true';
  if(!enabled&&change?.data&&'gps' in change.data&&change.data.gps)return failure('AGREEMENT_GPS_DISABLED');
  const {data,error}=await createSupabaseAdminClient().rpc('manage_vehicle_agreements_v2',{
   actor_user_id:actor,requested_workspace_id:workspace?.id??null,required_membership_revision:workspace?.membershipRevision??null,
   partner_id:connection.data,gps_enabled:enabled,requested_page:Number(page),command:change?.data??{}
  });
  if(error)return failure(error.message);
  const result=agreementList.safeParse(data);
  if(!result.success||result.data.page!==Math.min(Number(page),result.data.pageCount))return failure('AGREEMENTS_UNAVAILABLE');
  return businessJson(result.data);
 }catch(error){
  return error instanceof AccountDirectoryError?failure(error.code):businessFailure(error);
 }
}

export const GET=agreements;
export const POST=agreements;
