import {profileVehicleNumber} from '../../../../src/lib/vehicle-number.js';
// This runs before Router's query parser. Do not log incoming URLs: they may
// contain credentials even when rejected. No network or session mutation here.
const unavailable = '/link-unavailable';
const simpleRoutes = new Set(['/', '/account', '/account-details', '/account-settings', '/account-security',
  '/driver-photo', '/fleet', '/manage-capacity', '/shipments', '/network',
  '/regular-service', '/support', '/billing', '/documents', '/profile',
  '/featured', '/visitor-tracking', '/about', '/privacy', '/delete-account', '/review-access', '/workspaces', '/link-unavailable']);
const recordRoutes = new Set(['/shipment-detail', '/shipment-manage', '/visitor-shipment', '/support-chat']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeNativeLink(path: unknown, development = false): string {
  if (typeof path !== 'string' || path.length > 2048 || /[\u0000-\u0020\u007f\\]/.test(path)) return unavailable;
  if (!path) return '/';
  try {
    // Built-in decoding throws in bounded time instead of invoking the dependency's
    // recursive malformed-UTF8 recovery. Validate before URLSearchParams repairs it.
    decodeURIComponent(path);
    const relative = path.startsWith('/') && !path.startsWith('//');
    const url = new URL(path, 'https://loadgistic.com');
    if (url.username || url.password || url.hash && url.hash!=='#vehicle') return unavailable;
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
    // Only the link token is carried by a Tracking URL. The separate code is
    // entered in the screen; a link never grants access by itself.
    const trackingLink=route.match(/^\/track\/([A-Za-z0-9_-]{43})$/);
    if(trackingLink)return url.search?unavailable:`/visitor-tracking?linkToken=${trackingLink[1]}`;
    if (route === '/track') route = '/visitor-tracking';
    const sharedAlias=route==='/shared-capacity';
    const profileAlias=route.match(/^\/@([a-zA-Z0-9][a-zA-Z0-9_-]{1,63})$/);
    if(url.hash&&(!(route==='/transporter'||profileAlias)||!url.searchParams.has('vehicle')&&!url.searchParams.has('truck')))return unavailable;
    const entries = [...url.searchParams.entries()];
    if (entries.some(([key, value]) => /[\u0000-\u001f\u007f]/.test(key + value))) return unavailable;
    const params = new URLSearchParams();
    if(route==='/visitor-tracking'&&entries.length){
      if(entries.length!==1||entries[0][0]!=='linkToken'||!/^[A-Za-z0-9_-]{43}$/.test(entries[0][1]))return unavailable;
      params.set('linkToken',entries[0][1]);
    }else if(sharedAlias){
      if(entries.length)return unavailable;
      route='/';params.set('view','private');
    }else if(profileAlias||route==='/transporter'){
      if(new Set(entries.map(([key])=>key)).size!==entries.length)return unavailable;
      const handle=profileAlias?.[1]||url.searchParams.get('handle')||'';
      if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/.test(handle)||profileAlias&&url.searchParams.has('handle'))return unavailable;
      if(url.searchParams.has('truck')&&url.searchParams.has('vehicle'))return unavailable;
      route='/transporter';params.set('handle',handle);
      for(const [key,value] of entries){
        if(key==='handle'&&!profileAlias)continue;
        if(key==='truck'&&uuid.test(value))params.set(key,value);
        else if(key==='vehicle'&&profileVehicleNumber(value))params.set(key,profileVehicleNumber(value));
        else if(key==='example'&&value==='1')params.set(key,value);
        else if(key==='origin'&&['directory','capacity','tracking'].includes(value))params.set(key,value);
        else return unavailable;
      }
    } else if (recordRoutes.has(route)) {
      if (entries.length !== 1 || entries[0][0] !== 'id' || !uuid.test(entries[0][1])) return unavailable;
      params.set('id', entries[0][1]);
    } else if (route === '/' && entries.length) {
      if(new Set(entries.map(([key])=>key)).size!==entries.length)return unavailable;
      for(const [key,value]of entries){
        if(key==='q'&&value.length<=120)params.set('q',value);
        else if(key==='view'&&(value==='private'||value==='directory'))params.set('view',value);
        else if(key==='provider'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/.test(value))params.set('provider',value);
        else if(key==='truck'&&uuid.test(value))params.set('truck',value);
        else return unavailable;
      }
    } else if (!simpleRoutes.has(route) || entries.length) return unavailable;
    // Returning a relative path avoids custom-scheme extraction's extra decoding.
    return route + (params.size ? `?${params.toString()}` : '');
  } catch { return unavailable; }
}
