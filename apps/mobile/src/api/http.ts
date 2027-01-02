import {trackingSessionApiPathAllowed} from '../../../../src/lib/mobile/tracking-session-path.js';
import { ApiError, readApiResponse } from './response';
import {identityImagePath,readIdentityImage} from './identity-image';
import { Platform } from 'react-native';
import { capacityUrl } from './public-capacity';
import {businessApiPathAllowed,businessApiArrayResponse} from '../../../../src/lib/mobile/business-api-path.js';
import {cargoPhotoApiPathAllowed} from './cargo-space-photo-path';
import {trackingActivityCommandSchema,trackingActivityScopeSchema} from '../../../../src/lib/tracking-sessions/contracts';
export { ApiError } from './response';
const configured = Platform.OS === 'web' && __DEV__ && typeof window !== 'undefined'
 ? window.location.origin
 : process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? (Platform.OS === 'android' ? 'http://10.0.2.2:3100' : 'http://127.0.0.1:3100') : 'https://loadgistic.com');
export const apiOrigin = new URL(capacityUrl(configured, '')).origin;
if (!__DEV__ && !apiOrigin.startsWith('https://')) throw new Error('HTTPS is required for installed releases');
export async function apiRequest(path: string, options: { token?: string; trackingGrant?:string;method?:'GET'|'POST'|'DELETE'; body?: unknown; signal?: AbortSignal } = {}): Promise<unknown> {
  const method=options.method||(options.body===undefined?'GET':'POST');
  if(options.trackingGrant){
   const activity=method==='POST'&&path==='/api/tracking/activity'?trackingActivityCommandSchema.safeParse(options.body):null;
   const guestActivity=activity?.success&&activity.data.action==='GUEST_OPEN';
   if(!/^[A-Za-z0-9._-]{1,4096}$/.test(options.trackingGrant)||options.token||!(guestActivity||method==='DELETE'&&path==='/api/tracking/access'||method==='GET'&&/^\/api\/tracking\/sessions\/[0-9a-f-]{36}$/i.test(path)))throw new Error('Invalid API path');
  }
  const trackingPath=trackingSessionApiPathAllowed(path,method),cargoPhotoPath=cargoPhotoApiPathAllowed(path,method);
  const pathname=path.split('?')[0];
  if(!options.token&&(pathname==='/api/tracking/phone-consent'||pathname.endsWith('/continuity')||
    trackingPath&&/[?&]terms=2(?:&|$)/.test(path)))throw new Error('Invalid API path');
  if((pathname==='/api/fleet-shifts'||/\/dispatch-groups(?:\/|$)/.test(pathname))&&(!options.token||!businessApiPathAllowed(path,method)))throw new Error('Invalid API path');
  if((pathname==='/api/tracking/stops'||pathname==='/api/tracking/handovers'||pathname==='/api/tracking/dispatch-access'||pathname==='/api/tracking/manifests'||pathname==='/api/vehicle-agreements')&&!options.token)throw new Error('Invalid API path');
  if(pathname==='/api/tracking/customer-access'&&(!options.token||method==='POST'&&!trackingActivityScopeSchema.safeParse(options.body).success))throw new Error('Invalid API path');
  const memberImage=Boolean(options.token)&&method==='GET'&&identityImagePath(path);
  const logisticsPath=method==='GET'&&pathname==='/api/public/logistics-directory'
    ||method==='GET'&&!options.token&&path==='/api/public/capacity/providers'
    ||Boolean(options.token)&&method==='GET'&&['/api/public/transporter-directory','/api/public/transporter-directory/contact'].includes(pathname)
    ||Boolean(options.token)&&(method==='GET'||method==='POST')&&pathname==='/api/public/logistics-directory/connection';
  if(options.method&&!trackingPath&&!cargoPhotoPath)throw new Error('Invalid API path');
  if ((!trackingPath&&!path.startsWith('/api/mobile/')&&!businessApiPathAllowed(path)&&!cargoPhotoPath&&!logisticsPath&&!memberImage) || path.includes('..')||/[\u0000-\u001f\u007f\\#]/.test(path)) throw new Error('Invalid API path');
  const multipart = options.body instanceof FormData;
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), multipart ? 60000 : 20000);
  const abort = () => controller.abort(); options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) controller.abort();
  try {
    const response = await fetch(`${apiOrigin}${path}`, { method, credentials: 'omit', redirect: 'error', signal: controller.signal,
      headers: { Accept: memberImage?'image/jpeg, image/png, image/webp, application/json':'application/json', ...(options.body === undefined || multipart ? {} : { 'Content-Type': 'application/json' }), ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),...(options.trackingGrant?{'x-loadgistic-tracking-grant':options.trackingGrant}:{}) },
      ...(options.body === undefined ? {} : { body: multipart ? options.body as FormData : JSON.stringify(options.body) }),
    });
    if(memberImage&&response.ok)return await readIdentityImage(response);
    return await readApiResponse(response,{allowArray:businessApiArrayResponse(path)});
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, controller.signal.aborted ? 'REQUEST_TIMEOUT' : 'CONNECTION_FAILED', controller.signal.aborted ? 'The request took too long. Please try again.' : 'Could not connect. Check your connection and try again.');
  } finally { clearTimeout(timeout); options.signal?.removeEventListener('abort', abort); }
}
