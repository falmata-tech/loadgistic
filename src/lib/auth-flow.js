// Owner-selected email-only account access. Reenable only through a reviewed release.
export const MANAGED_GOOGLE_LOGIN_ENABLED = false;
export const MANAGED_EMAIL_ONLY_MESSAGE = 'Use your email to get a sign-in code.';

export const MANAGED_AUTH_ERROR = 'We could not sign you in. Check your details or try again.';
export const MANAGED_AUTH_UNAVAILABLE = 'Sign in is temporarily unavailable. Please try again shortly.';
export const MANAGED_AUTH_CODE_SENT = 'Check your email for a six-digit code.';

export function localFixturePasswordLoginEnabled(environment = process.env) {
  return environment.NODE_ENV !== 'production'
    && environment.ENABLE_LOCAL_FIXTURE_PASSWORD_LOGIN === 'true';
}

export function normalizeManagedAuthEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function isNumericEmailOtp(value) {
  return /^\d{6}$/.test(String(value || '').trim());
}

/**
 * @param {string} role
 * @param {{permissions?:{capacity?:boolean,tracking?:boolean}}|null|undefined} [workspace]
 */
export function managedWorkspaceDestination(role,workspace=null) {
  if(['SHIPPER','RECEIVER'].includes(role))return '/app/tracking';
  if(role==='CUSTOMER')return workspace&&!workspace.permissions?.capacity?(workspace.permissions?.tracking?'/app/business/tracking':'/app/business/account'):'/app/business/capacity';
  if(role==='ADMIN')return '/admin';
  return role === 'SUPPORT' ? '/support' : '/app/home';
}

/**
 * @param {string} role
 * @param {{permissions?:{capacity?:boolean,tracking?:boolean}}|null|undefined} workspace
 * @param {string} entry
 */
export function managedAccountLoginDestination(role,workspace=null,entry='') {
  if(entry==='support')return role==='ADMIN'?'/admin/support':role==='SUPPORT'?'/support':'/app/support';
  if(entry==='partner-invite'&&['CUSTOMER','SHIPPER','RECEIVER','TRANSPORTER','DRIVER'].includes(role))return '/partner-invite';
  if(role==='CUSTOMER'&&entry==='shared-capacity'&&workspace?.permissions?.capacity)return '/?view=private';
  if(entry==='tracking'&&(['SHIPPER','RECEIVER'].includes(role)||role==='CUSTOMER'&&workspace?.permissions?.tracking))return '/app/tracking';
  return managedWorkspaceDestination(role,workspace);
}

function localRequestOrigin(requestUrl,environment){
  if(environment.NODE_ENV==='production'||!requestUrl)return null;
  try{
    const url=new URL(requestUrl);
    return url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)?url.origin:null;
  }catch{return null;}
}

export function localAuthInboxUrl(environment=process.env){
  if(environment.NODE_ENV==='production')return null;
  try{
    const supabase=new URL(String(environment.NEXT_PUBLIC_SUPABASE_URL||''));
    if(supabase.protocol!=='http:'||!['127.0.0.1','localhost'].includes(supabase.hostname))return null;
    return 'http://127.0.0.1:55324';
  }catch{return null;}
}

export function managedAuthCallbackUrl({ environment = process.env, requestUrl = '' } = {}) {
  const configured = String(environment.APP_URL || '').trim();
  if (environment.NODE_ENV === 'production' && !configured) return null;
  try {
    const origin = new URL(localRequestOrigin(requestUrl,environment)||configured||requestUrl);
    if (!new Set(['http:', 'https:']).has(origin.protocol)) return null;
    if (origin.username || origin.password) return null;
    if (environment.NODE_ENV === 'production' && origin.protocol !== 'https:') return null;
    return new URL('/api/auth/callback', origin.origin).toString();
  } catch {
    return null;
  }
}
