
import { getCurrentUser } from '@/lib/auth';
import { PublicMobileNav } from './public-mobile-nav';
import {SiteTopbar,type HeaderActions} from './site-topbar';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {workspaceUsername} from '@/lib/account-username.js';
import type {SiteNavigationUser} from './site-navigation';

type PublicHeaderProps=HeaderActions & {
  user?:Awaited<ReturnType<typeof getCurrentUser>>;
  androidTesting?:boolean;
};

export async function PublicHeader({user:providedUser,documentNavigation=false,signUpHref,
  signInFromCapacity=false,hideSignInAction=false,androidTesting=false}:PublicHeaderProps={}) {
  const user = providedUser===undefined?await getCurrentUser():providedUser;
  const capabilities=user?providerWorkspaceCapabilities(user):null;
  const navUser:SiteNavigationUser|null=user?{
    id:user.id,role:user.role,platformRole:user.platform_role||user.role,name:user.name,username:workspaceUsername(user),active:user.active,exampleAccount:user.exampleAccount===true,
    accountName:user.selected_business_workspace?.name||user.provider_account_name||user.organization_name||user.provider_business_name||user.name,
    canManageFleet:capabilities?.canManageFleet,drivesTruck:capabilities?.drivesTruck,
    usernameChosen:user.username_chosen,
    hasDriverTasks:capabilities?.ownsProviderAccount||user.can_manage_tracking||
      Boolean(capabilities?.drivesTruck&&capabilities.currentDriverId===user.id&&capabilities.currentDrivenVehicleId),
    partnerWorkspaceId:user.selected_business_workspace?.permissions.team&&user.selected_business_workspace.kind!=='RECEIVER'?user.selected_business_workspace.id:undefined,
    capacityAllowed:user.selected_business_workspace?.permissions.capacity,
    trackingAllowed:user.selected_business_workspace?.permissions.tracking,
    canManageSupport:user.can_manage_support,
    canManageCustomers:user.can_manage_customers,canManageOperations:user.can_manage_operations,canManageTrust:user.can_manage_trust
  }:null;
  return (
    <>
      <SiteTopbar user={navUser} documentNavigation={documentNavigation} signUpHref={signUpHref} signInFromCapacity={signInFromCapacity} hideSignInAction={hideSignInAction}/>
      <PublicMobileNav user={navUser} documentNavigation={documentNavigation} androidTesting={androidTesting}/>
    </>
  );
}
