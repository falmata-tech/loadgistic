import {transporterKind} from '../transporter-kind.js';
import {managedBusinessContext,mobileBusinessContext} from '../identity/business-context.js';
export function mobileBearer(header) {
  if (typeof header !== 'string' || header.length > 8192) return null;
  const match = header.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
  return match ? match[1] : null;
}
export function mobileAccountState(user, authId, { canJoin = false, canSignUp = false } = {}) {
  if (!user || user.id !== authId) return 'DENIED';
  if (['ADMIN', 'SUPPORT'].includes(user.platform_role || user.role)) return 'WEB_ONLY';
  if (user.active) {
    const personal=['SHIPPER','RECEIVER'].includes(user.role)&&(user.platform_role||user.role)===user.role&&!user.selected_business_workspace;
    return ['TRANSPORTER', 'DRIVER'].includes(user.role) || managedBusinessContext(user) || personal ? 'ACTIVE' : (canSignUp || user.business_workspace_eligible ? 'ONBOARDING' : 'DENIED');
  }
  if (canJoin) return 'JOIN_FLEET';
  if (canSignUp) return 'ONBOARDING';
  return 'DENIED';
}
export function mobileIdentity(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role,
    providerAccountName:user.provider_account_name || null,
    organizationName: user.organization_name || null,
    businessName: user.provider_business_name || null,
    operatingModel: user.provider_operating_model==='COMPANY_DRIVER'?'COMPANY_DRIVER':transporterKind(user.provider_operating_model),
    hideExamples:user.hide_examples===true,...mobileBusinessContext(user) };
}
