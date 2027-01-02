import {resolveMapTileConfig} from '../map-tiles.js';

// An invalid member disables the entire deployment's embed policy. No request
// header, referrer, partner profile or URL parameter contributes an origin.
export function trackingFrameOrigins(env=process.env){
 const raw=env.LOADGISTIC_TRACKING_EMBED_ORIGINS;
 if(typeof raw!=='string'||!raw||raw.length>4096)return [];
 const origins=raw.split(',').map(value=>value.trim());
 if(origins.length>32)return [];
 for(const origin of origins){
  if(!/^https?:\/\/[a-z0-9.-]+(:[0-9]+)?$/.test(origin))return [];
  try{
   const url=new URL(origin);
   if(url.origin!==origin||url.hostname.endsWith('.')||url.hostname.includes('..'))return [];
   const loopback=['localhost','127.0.0.1'].includes(url.hostname);
   if(loopback? !['development','test'].includes(env.NODE_ENV):url.protocol!=='https:')return [];
  }catch{return [];}
 }
 return [...new Set(origins)];
}
export function trackingFramePolicy(env,nonce){
 const parents=trackingFrameOrigins(env);
 if(!parents.length||!/^[a-zA-Z0-9+/=]{22,64}$/.test(nonce))return null;
 const tiles=resolveMapTileConfig(env).origin;
 return [
  "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-src 'none'", "worker-src 'none'",
  "form-action 'none'", "connect-src 'self'", "font-src 'self'", "manifest-src 'none'",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: "+tiles,
  "script-src 'self' 'nonce-"+nonce+"'"+(env.NODE_ENV==='development'?" 'unsafe-eval'":''),
  'frame-ancestors '+parents.join(' ')
 ].join('; ');
}
export function allowedTrackingFrameRequest(request,operation,env){
 if(!trackingFrameOrigins(env).length||request.headers.get('x-loadgistic-tracking-widget')!=='1'
   ||request.headers.get('sec-fetch-site')!=='same-origin'||request.headers.has('authorization')
   ||request.headers.has('x-loadgistic-tracking-grant')||new URL(request.url).search)return false;
 if(operation==='ACCESS')return request.method==='POST'&&!request.headers.has('x-loadgistic-tracking-browser-grant');
 if(!request.headers.has('x-loadgistic-tracking-browser-grant'))return false;
 return operation==='ACTIVITY'&&request.method==='POST'||operation==='DETAIL'&&request.method==='GET'||operation==='LOGOUT'&&request.method==='DELETE';
}
