import {BusinessHttpError,businessFailure,businessJson} from '../business-workspaces/http';
import {LogisticsPublicProfileError} from './server';

const failures={
 LOGISTICS_PROFILE_INVALID_INPUT:[400,'Check the profile details and try again.'],
 LOGISTICS_PROFILE_FORBIDDEN:[403,'This account cannot take that action.'],
 LOGISTICS_PROFILE_INELIGIBLE:[409,'Choose your business city and complete business verification before publishing.'],
 LOGISTICS_PROFILE_REVISION_CONFLICT:[409,'This profile changed. Refresh before saving.'],
 LOGISTICS_PROFILE_NOT_FOUND:[404,'This profile is no longer available.'],
 LOGISTICS_PROFILE_UNAVAILABLE:[503,'The logistics team directory is temporarily unavailable. Try again.']
} as const;

export function logisticsProfileFailure(error:unknown){
 if(error instanceof BusinessHttpError)return businessFailure(error);
 const code=error instanceof LogisticsPublicProfileError?error.code:'LOGISTICS_PROFILE_UNAVAILABLE';
 const [status,message]=failures[code];
 return businessJson({error:{code,message}},status);
}

export function logisticsProfileParams(request:Request,allowed:string[]){
 const params=new URL(request.url).searchParams;
 for(const key of params.keys())if(!allowed.includes(key)||params.getAll(key).length!==1)
  throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_INVALID_INPUT');
 if(params.has('structured')&&params.get('structured')!=='1')throw new LogisticsPublicProfileError('LOGISTICS_PROFILE_INVALID_INPUT');
 return params;
}
