import {directoryViewer} from '@/lib/directory-viewer';
import {businessJson} from '@/lib/business-workspaces/http';
import {logisticsProfileFailure,logisticsProfileParams} from '@/lib/logistics-public-profile/http';
import {LogisticsPublicProfileError,readLogisticsDirectory} from '@/lib/logistics-public-profile/server';

export const runtime='nodejs';

export async function GET(request:Request){
 try{
  const params=logisticsProfileParams(request,['q','after','handle','hideExamples','includeBasic','structured','services','vehicles','area','from','to']);
  if(params.has('includeBasic')&&params.get('includeBasic')!=='1')throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_INVALID_INPUT');
  const hide=params.get('hideExamples');
  if(hide!==null&&hide!=='1'&&hide!=='0')throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_INVALID_INPUT');
  const viewerId=await directoryViewer(request);
  const structured=params.has('structured');
  if(!structured&&['services','vehicles','area','from','to'].some(key=>params.has(key)))
   throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_INVALID_INPUT');
  return businessJson(await readLogisticsDirectory(viewerId,{query:params.get('q')??undefined,after:params.get('after')??undefined,
   structured,services:params.get('services')?.split(','),vehicles:params.get('vehicles')?.split(','),
   area:params.get('area')??undefined,from:params.get('from')??undefined,to:params.get('to')??undefined,
   handle:params.get('handle')??undefined,hideExamples:!!viewerId&&hide==='1',includeBasic:!!viewerId&&params.get('includeBasic')==='1'}));
 }catch(error){return logisticsProfileFailure(error);}
}
