export const metadata={"title":"Your workspace","description":"Your secure Loadgistic workspace for transport collaboration.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};
import { requireUser } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { redirect } from 'next/navigation';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(undefined,{allowLimited:true});
  if(user.role==='SUPPORT')redirect('/support');
  const capabilities=providerWorkspaceCapabilities(user);
  const safeUser = {
    id: user.id,
    name: user.name, username:!['CUSTOMER','SHIPPER','RECEIVER'].includes(user.role)?user.username:undefined,username_chosen:user.username_chosen,
    exampleAccount:user.exampleAccount,
    role: user.role, platform_role:user.platform_role, provider_account_name:user.provider_account_name,
    active: user.active,
    selected_business_workspace:user.selected_business_workspace,
    business_workspaces:user.business_workspaces,
    owns_provider_account: capabilities.ownsProviderAccount,
    can_manage_fleet: capabilities.canManageFleet,
    drives_truck: capabilities.drivesTruck,
    organization_name: user.organization_name,
    provider_business_name: user.provider_business_name,
    driver_kind:user.driver_kind,
    provider_operating_model:user.provider_operating_model,
    can_browse_load_board:Boolean(user.can_browse_load_board),
    can_contact_businesses:Boolean(user.can_contact_businesses),
    can_negotiate_loads:Boolean(user.can_negotiate_loads),
    can_manage_capacity:Boolean(user.can_manage_capacity),
  };
  return <AppShell user={safeUser}>{children}</AppShell>;
}
