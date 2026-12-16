import {businessJson} from '@/lib/business-workspaces/http';
import {logisticsProfileFailure,logisticsProfileParams} from '@/lib/logistics-public-profile/http';
import {LogisticsPublicProfileError,readLogisticsDirectory} from '@/lib/logistics-public-profile/server';

export const runtime='nodejs';

export async function GET(request:Request){
 try{
  const params=logisticsProfileParams(request,['q','after','handle','hideExamples']);
  const hide=params.get('hideExamples');
  if(hide!==null&&hide!=='1'&&hide!=='0')throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_INVALID_INPUT');
  return businessJson(await readLogisticsDirectory({query:params.get('q')??undefined,after:params.get('after')??undefined,
   handle:params.get('handle')??undefined,hideExamples:hide==='1'}));
 }catch(error){return logisticsProfileFailure(error);}
}
