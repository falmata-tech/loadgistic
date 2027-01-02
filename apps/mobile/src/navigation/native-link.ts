import {networkAuthContinuation,networkPartnersIntent,networkReturnIntent,networkWorkspaceHref} from '../../../../src/lib/network-return-intent.js';
import {partnerInviteFromFragment,partnerInvitePath} from '../../../../src/lib/partner-invite.js';
import {profileVehicleNumber} from '../../../../src/lib/vehicle-number.js';
import {initialPrivateCapacityFilters,privateCapacityLinkFields} from '../api/discovery.ts';
import {customerAppLinkHref,customerAppLinkTask,customerLinkUuid} from './customer-app-link.ts';
import {logisticsHandle} from '../api/logistics-directory.ts';
import {criteriaKeys,logisticsDirectoryFilters,logisticsDirectoryPath} from '../../../../src/lib/logistics-directory-links.ts';
import {isExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';
import {isMarketingAttribution} from '../../../../src/lib/marketing-attribution.js';
import {marketingLocalePage} from '../../../../src/lib/i18n/marketing-routing.js';
// This runs before Router's query parser. Do not log incoming URLs: they may
// contain credentials even when rejected. No network or session mutation here.
const unavailable = '/link-unavailable';
const simpleRoutes = new Set(['/', '/account', '/account-details', '/account-settings', '/account-security',
  '/driver-photo', '/fleet', '/manage-capacity', '/shipments', '/network',
  '/regular-service', '/support', '/billing', '/documents', '/profile',
  '/visitor-tracking', '/about', '/privacy', '/delete-account', '/review-access', '/workspaces', '/practice', '/link-unavailable']);
const recordRoutes = new Set(['/shipment-detail', '/shipment-manage', '/visitor-shipment', '/support-chat']);
const uuid=customerLinkUuid;
const workspaceAliases=new Map([
 ['/app/business/tracking','/business-tracking'],['/app/business/account','/business-account'],
 ['/app/provider-shipments','/shipments'],['/app/verification','/documents'],['/app/fleet','/fleet'],['/app/home/vehicles','/fleet']
]);
const recordAliases=new Map([
 ['/app/business/tracking','/business-shipment'],['/app/provider-shipments','/shipment-detail'],['/app/fleet','/fleet']
]);

function customerWebsiteLink(route:string,params:URLSearchParams){
 if(route==='/app/home')return params.size?unavailable:'/account';
 if(route==='/app/practice'){
  const from=params.get('from');
  if(params.size>1||(params.size===1&&!['dispatch','driver','fleet','tracking'].includes(from||'')))return unavailable;
  return customerAppLinkHref('/account','/practice');
 }
 if(route==='/app/support'){
  if(!params.size)return customerAppLinkHref('/account','/support');
  if(params.has('conversation')){
   if(params.getAll('conversation').length!==1||[...params.keys()].some(key=>key!=='conversation'&&key!=='page'))return unavailable;
   const chat=new URLSearchParams({id:params.get('conversation')!});
   for(const page of params.getAll('page'))chat.append('page',page);
   return customerAppLinkHref('/account','/support-chat?'+chat);
  }
  if(!params.has('category'))return customerAppLinkHref('/account','/support?'+params);
  if(params.size===2&&params.get('new')==='1'&&params.get('category')==='GPS_SETUP')return customerAppLinkHref('/account','/support?category=GPS_SETUP');
  if(params.getAll('new').length===1&&params.get('new')==='1'&&params.get('category')==='LOAD_TRACKING'){
   params.delete('new');return customerAppLinkHref('/account','/support?'+params);
  }
  return unavailable;
 }
 const alias=workspaceAliases.get(route);
 if(alias)return customerAppLinkHref('/account',alias+(params.size?'?'+params:''));
 const lastSlash=route.lastIndexOf('/'),parent=route.slice(0,lastSlash),id=route.slice(lastSlash+1);
 if(parent==='/app/tracking'){
  if(!uuid.test(id))return unavailable;
  if(params.size){
   const workspace=params.get('fromDispatch'),vehicleId=params.get('vehicleId');
   if(!workspace||!vehicleId||params.size!==(params.has('dispatchGroup')?3:2))return unavailable;
   const context=new URLSearchParams({id,workspace,vehicleId});
   if(params.has('dispatchGroup'))context.set('dispatchGroup',params.get('dispatchGroup')!);
   return customerAppLinkHref('/account','/business-tracking-task?'+context);
  }
  return customerAppLinkHref('/account','/tracking-update?'+new URLSearchParams({sessionId:id}));
 }
 const record=recordAliases.get(parent);
 if(!record)return '';
 if(!uuid.test(id)||params.has('id'))return unavailable;
 // This return hint belongs to an existing Home navigation stack.
 // A shared URL may open cold, with another driver or with the fleet owner.
 if(record==='/shipment-detail'&&params.getAll('from').length===1&&params.get('from')==='driver-home')params.delete('from');
 params.set('id',id);
 return customerAppLinkHref('/account',record+'?'+params);
}

export function normalizeNativeLink(path: unknown, development = false): string {
  if (typeof path !== 'string' || path.length > 2048 || /[\u0000-\u0020\u007f\\]/.test(path)) return unavailable;
  if (!path) return '/';
  try {
    // Built-in decoding throws in bounded time instead of invoking the dependency's
    // recursive malformed-UTF8 recovery. Validate before URLSearchParams repairs it.
    decodeURIComponent(path);
    const inputPath=path.split(/[?#]/,1)[0];
    if(/%(?:2f|5c|25)/i.test(inputPath)||/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(inputPath))return unavailable;
    const relative = path.startsWith('/') && !path.startsWith('//');
    const url = new URL(path, 'https://loadgistic.com');
    if (url.username || url.password) return unavailable;
    if (development && url.protocol === 'exp+loadgistic:' && url.hostname === 'expo-development-client') {
      if (url.hash || url.port || (url.pathname && url.pathname !== '/') || [...url.searchParams.keys()].join() !== 'url') return unavailable;
      const metro = new URL(url.searchParams.get('url') || '');
      return metro.protocol === 'http:' && ['127.0.0.1', 'localhost', '10.0.2.2'].includes(metro.hostname)
        && /^808[1-9]$/.test(metro.port) && !metro.username && !metro.password && !metro.search && !metro.hash
        && metro.pathname === '/' ? '/' : unavailable;
    }
    let route: string;
    if (relative) route = url.pathname;
    else if (url.protocol === 'loadgistic:' && !url.port) route = url.host ? `/${url.host}${url.pathname}` : url.pathname;
    else if (url.protocol === 'https:' && ['loadgistic.com', 'www.loadgistic.com'].includes(url.hostname) && !url.port) route = url.pathname;
    else return unavailable;
    route = route.replace(/\/$/, '') || '/';
    // Retired bookmarks return to the main workspace without accepting data.
    if(/^\/(?:browse\/(?:am|om|so)\/)?featured$/.test(route))return url.search||url.hash?unavailable:'/';
    const marketing=marketingLocalePage(route);
    // Use the matching in-app surface without changing the person's saved
    // language. The install page remains a website-only destination.
    if(marketing&&['/','/about','/for-transporters',logisticsDirectoryPath].includes(marketing.path))route=marketing.path;
    // Strip campaign fields on public HTTPS links only. Authentication,
    // invitations, private records and customer links retain strict parsing.
    if((relative||url.protocol==='https:')&&['/','/about','/privacy','/for-transporters',logisticsDirectoryPath].includes(route)){
      for(const key of [...url.searchParams.keys()]){
        if(isMarketingAttribution(key))url.searchParams.delete(key);
      }
    }
    if(route===partnerInvitePath){
     const token=partnerInviteFromFragment(url.hash);
     if(url.search)return unavailable;
     return token?`${partnerInvitePath}?invite=${token}`:url.hash?unavailable:partnerInvitePath;
    }
    if(url.hash&&url.hash!=='#vehicle')return unavailable;
    // Only the link token is carried by a Tracking URL. The separate code is
    // entered in the screen; a link never grants access by itself.
    const trackingLink=route.match(/^\/track\/([A-Za-z0-9_-]{43})$/);
    if(trackingLink)return url.search||url.hash?unavailable:`/visitor-tracking?linkToken=${trackingLink[1]}`;
    // A bare legacy page can only explain how to get a new link. No lookup by ID.
    if(route==='/track')return url.search||url.hash?unavailable:'/visitor-tracking';
    const sharedAlias=route==='/shared-capacity'||route==='/app/business/capacity';
    const profileAlias=route.match(/^\/(?:@|%40|(?:app\/)?providers\/|companies\/)([a-z0-9][a-z0-9_-]{1,63})$/i);
    if(url.hash&&(!(route==='/transporter'||profileAlias)||!url.searchParams.has('vehicle')&&!url.searchParams.has('truck')))return unavailable;
    const entries = [...url.searchParams.entries()];
    if (entries.some(([key, value]) => /[\u0000-\u001f\u007f]/.test(key + value))) return unavailable;
    const website=customerWebsiteLink(route,new URLSearchParams(entries));
    if(website)return website;
    if((route==='/account'||route==='/workspaces')&&url.searchParams.get('from')==='app-link'){
      if(entries.length!==2||!entries.some(([key])=>key==='continue'))return unavailable;
      return customerAppLinkHref(route,url.searchParams.get('continue'));
    }
    const params = new URLSearchParams();
    const logisticsProfile=/^\/for-transporters\/logistics-providers\/([^/]+)$/.exec(route);
    const previewRoles=url.searchParams.getAll('role');
    if(logisticsProfile||route==='/logistics-provider'||route==='/for-transporters'||route===logisticsDirectoryPath){
      if(previewRoles.length&&(previewRoles.length>1||!['fleet','owner','driver'].includes(previewRoles[0])))return unavailable;
    }
    if(logisticsProfile||route==='/logistics-provider'){
      const handle=logisticsProfile?.[1]||url.searchParams.get('handle');
      if(!logisticsHandle(handle))return unavailable;
      if(!logisticsProfile&&url.searchParams.getAll('handle').length!==1)return unavailable;
      route='/logistics-provider';params.set('handle',handle);
      if(previewRoles.length)params.set('role',previewRoles[0]);
      const filters=entries.filter(([key])=>key!=='role'&&(logisticsProfile||key!=='handle'));
      // A shared known-account link opens the same profile. Web lookup
      // history is irrelevant in a new app session and must not be replayed.
      const known=logisticsProfile&&filters.some(([key])=>key==='knownPage');
      if(known){
        if(filters.some(([key])=>!['knownPage','knownQuery'].includes(key))||
          new Set(filters.map(([key])=>key)).size!==filters.length||
          !/^[1-9]\d{0,3}$/.test(url.searchParams.get('knownPage')||'')||
          (url.searchParams.get('knownQuery')||'').length>120)return unavailable;
      }else if(!copyLogisticsFilters(filters,params))return unavailable;
    }else if(route==='/for-transporters'||route===logisticsDirectoryPath){
      const views=url.searchParams.getAll('view');
      if(views.length&&(route===logisticsDirectoryPath||views.length>1||!['workspace','partners','directory'].includes(views[0])))return unavailable;
      const filters=entries.filter(([key])=>key!=='view'&&key!=='role');
      const legacyDirectory=views[0]==='partners'&&!previewRoles.length&&filters.length>0;
      const view=route===logisticsDirectoryPath||legacyDirectory?'directory':views[0]||(filters.length?'directory':'');
      route='/for-transporters';if(view)params.set('view',view);
      if(previewRoles.length)params.set('role',previewRoles[0]);
      if(!copyLogisticsFilters(filters,params))return unavailable;
    }else if(route==='/visitor-tracking'&&entries.length){
      if(entries.length!==1||entries[0][0]!=='linkToken'||!/^[A-Za-z0-9_-]{43}$/.test(entries[0][1]))return unavailable;
      params.set('linkToken',entries[0][1]);
    }else if(sharedAlias){
      if(entries.length)return unavailable;
      route='/';params.set('view','private');
    }else if(route==='/app/network'||route==='/network'||route==='/directory'){
      // The active workspace decides whether this opens business partners or provider sharing.
      if(entries.length===1&&entries[0][0]==='q'&&entries[0][1].length<=120){
        params.set('q',entries[0][1]);
      }else if(route!=='/directory'&&entries.length===1&&url.searchParams.get('start')==='broker'){
        params.set('partners','find');
      }else if(entries.length&&route!=='/directory'){
        if(entries.every(([key])=>['partners','partnerQuery','workspace'].includes(key))){
          const target=networkPartnersIntent('private',url.searchParams.get('partners')||'connections',url.searchParams.get('partnerQuery'),url.searchParams.get('workspace'));
          if(!target)return unavailable;
          for(const [key,value] of new URLSearchParams(target.slice(2)))if(key!=='view')params.set(key,value);
        }else if(entries.every(([key])=>['view','vehicle'].includes(key))&&url.searchParams.get('view')==='vehicles'){
          const vehicle=url.searchParams.get('vehicle');
          if(vehicle&&!uuid.test(vehicle)&&!profileVehicleNumber(vehicle))return unavailable;
          params.set('view','vehicles');if(vehicle)params.set('vehicle',profileVehicleNumber(vehicle)||vehicle.toLowerCase());
        }else return unavailable;
      }else if(entries.length){
        return unavailable;
      }
      if(route==='/app/network')route='/network';
    }else if(route==='/login'){
      route='/account';
      const from=url.searchParams.get('from'),target=networkReturnIntent(url.searchParams.get('continue'));
      if(entries.length){
        if(new Set(entries.map(([key])=>key)).size!==entries.length||entries.some(([key])=>key!=='from'&&key!=='continue'))return unavailable;
        if(from==='shared-capacity')params.set('from','capacity');
        else if(from&&['workspaces','tracking','support','partner-invite','partner-discovery'].includes(from))params.set('from',from);
        else return unavailable;
        if(url.searchParams.has('continue')){
          const continuation=networkAuthContinuation('EXISTING',from,target);
          if(!continuation)return unavailable;
          params.set('continue',continuation);
        }
      }
    }else if(route==='/signup'){
      if(entries.length){
        const keys=entries.map(([key])=>key),audience=url.searchParams.get('audience');
        if(new Set(keys).size!==keys.length||keys.some(key=>!['audience','from','continue'].includes(key))||!['BUSINESS','PROVIDER'].includes(audience||''))return unavailable;
        params.set('setup',audience==='BUSINESS'?'business':'provider');
        if(keys.length>1){
          const target=networkAuthContinuation(audience,url.searchParams.get('from'),url.searchParams.get('continue'));
          if(!target)return unavailable;
          params.set('from','capacity');params.set('continue',target);
        }
      }
    }else if(route==='/workspaces'&&entries.length){
      const keys=entries.map(([key])=>key),start=url.searchParams.get('start');
      if(new Set(keys).size!==keys.length||keys.some(key=>key!=='start'&&key!=='continue')||start!==null&&start!=='business')return unavailable;
      const target=networkReturnIntent(url.searchParams.get('continue'));
      if(url.searchParams.has('continue')&&!target)return unavailable;
      return networkWorkspaceHref(target,start==='business');
    }else if(route==='/join-fleet'){
      if(entries.length)return unavailable;
      route='/account';
    }else if(profileAlias||route==='/transporter'){
      if(new Set(entries.map(([key])=>key)).size!==entries.length)return unavailable;
      const handle=profileAlias?.[1]||url.searchParams.get('handle')||'';
      if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/.test(handle)||profileAlias&&url.searchParams.has('handle'))return unavailable;
      if(url.searchParams.has('truck')&&url.searchParams.has('vehicle'))return unavailable;
      route='/transporter';params.set('handle',handle.toLowerCase());
      for(const [key,value] of entries){
        if(key==='handle'&&!profileAlias)continue;
        if(key==='truck'&&uuid.test(value))params.set(key,value);
        else if(key==='vehicle'&&profileVehicleNumber(value))params.set(key,profileVehicleNumber(value));
        else if(key==='example'&&value==='1')continue;
        else if(key==='from'&&!url.searchParams.has('origin')&&['dispatch','partners'].includes(value))params.set('origin',value==='dispatch'?'capacity':'partners');
        else if(key==='origin'&&['directory','capacity','tracking','partners'].includes(value))params.set(key,value);
        else return unavailable;
      }
      if(url.searchParams.get('example')==='1'){params.delete('truck');params.delete('vehicle');}
    } else if(route==='/business-tracking'){
      route='/business-tracking';
      if(entries.length){
        const fields=entries.map(([key])=>key);
        if(new Set(fields).size!==fields.length||fields.includes('dispatchGroup')&&(fields.includes('connection')||fields.includes('shiftId')))return unavailable;
        const keys=fields.filter(key=>key!=='dispatchGroup').sort().join(',');
        if(!['connection,workspace','report,route,vehicleId,workspace','route,vehicle,vehicleId,workspace','report,vehicleId,workspace','vehicle,vehicleId,workspace','shiftId,vehicle,vehicleId,workspace'].includes(keys))return unavailable;
        for(const [key,value] of entries){
          if(key==='vehicle'){const number=profileVehicleNumber(value);if(!number)return unavailable;params.set(key,number);}
          else{if(!uuid.test(value))return unavailable;params.set(key,value.toLowerCase());}
        }
      }
    } else if(route==='/business-account'){
      return customerAppLinkHref('/account',route+(entries.length?'?'+url.searchParams:''));
    } else if(route==='/fleet'&&entries.length){
      return customerAppLinkTask(route+'?'+url.searchParams)||unavailable;
    } else if (recordRoutes.has(route)) {
      if (entries.length !== 1 || entries[0][0] !== 'id' || !uuid.test(entries[0][1])) return unavailable;
      params.set('id', entries[0][1]);
    } else if (route === '/' && entries.length) {
      if(new Set(entries.map(([key])=>key)).size!==entries.length)return unavailable;
      const view=url.searchParams.get('view');
      const exampleGroup=url.searchParams.get('exampleGroup');
      if(exampleGroup!==null&&(!exampleGroup||!isExampleDispatchGroup(exampleGroup)||
       !['private','example'].includes(view||'')||entries.some(([key])=>['workspace','dispatchGroup','partners','partnerQuery'].includes(key))))return unavailable;
      const privateMap=view==='private'||Boolean(exampleGroup);
      if(privateMap&&entries.some(([key])=>privateCapacityLinkFields.has(key))){
        // Screen and incoming link validate the same predicates. Permissions are checked on every read.
        initialPrivateCapacityFilters(Object.fromEntries(entries),true);
      }
      for(const [key,value]of entries){
        if(key==='q'&&value.length<=120)params.set('q',value);
        else if(key==='exampleGroup'&&exampleGroup)params.set(key,exampleGroup);
        else if(key==='view'&&value==='partners'&&entries.length===1)params.set('view',value);
        else if(key==='view'&&['private','directory','example'].includes(value))params.set('view',value);
        else if(key==='workspace'&&url.searchParams.get('view')==='private'&&uuid.test(value))params.set(key,value.toLowerCase());
        else if(key==='partners'&&url.searchParams.get('view')==='private'&&['connections','find'].includes(value))params.set(key,value);
        else if(key==='partnerQuery'&&url.searchParams.get('view')==='private'&&url.searchParams.get('partners')==='find'&&value.length<=120)params.set(key,value);
        else if(privateMap&&!value&&['provider','truck','vehicle'].includes(key))continue;
        else if(key==='provider'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/.test(value))params.set('provider',value);
        else if(key==='truck'&&uuid.test(value)&&!url.searchParams.get('vehicle'))params.set('truck',value);
        else if(key==='vehicle'&&profileVehicleNumber(value)&&!url.searchParams.get('truck'))params.set('vehicle',profileVehicleNumber(value));
        else if(privateMap&&privateCapacityLinkFields.has(key)){if(value)params.set(key,value);}
        else return unavailable;
      }
    } else if (!simpleRoutes.has(route) || entries.length) return unavailable;
    // Returning a relative path avoids custom-scheme extraction's extra decoding.
    return route + (params.size ? `?${params.toString()}` : '');
  } catch { return unavailable; }
}

function copyLogisticsFilters(entries:[string,string][],target:URLSearchParams){
 for(const [key,value] of entries){
  if(target.has(key)||!(key==='q'&&value.length<=100||key==='after'&&logisticsHandle(value)||key==='examples'&&(value==='0'||value==='1')||criteriaKeys.some(field=>field===key)))return false;
  target.set(key,value);
 }
 return !logisticsDirectoryFilters(Object.fromEntries(entries)).invalid;
}
