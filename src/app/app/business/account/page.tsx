export const metadata={"title":"Business account","description":"Manage your business profile, team, verification and transport collaboration permissions.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import businessStyles from '@/components/business-workspace.module.css';
import {Building2} from 'lucide-react';
import {PageHeader} from '@/components/page-header';
import {AccountSecurityControls} from '@/components/account-security-controls';
import {accountDeactivationBlockers} from '@/lib/identity/account-security';
import {createSupabaseServerClient} from '@/lib/supabase/server';
import {BusinessAccount} from '@/components/business-account';
import {Text} from '@/components/localization';
import {PracticeLink} from '@/components/practice-entry';
import {requireBusinessWorkspace} from '@/lib/identity/require-business';
import {businessWorkspaceService} from '@/lib/business-workspaces/application';
import {supabaseBusinessWorkspacePort} from '@/lib/business-workspaces/supabase';
export const dynamic='force-dynamic';
export default async function BusinessAccountPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const {user,workspace}=await requireBusinessWorkspace(),query=await searchParams;
 const client=await createSupabaseServerClient();
 const [auth,security,directory]=await Promise.all([
  client.auth.getUser(),
  accountDeactivationBlockers(user.id).then(blockers=>({available:true,blockers})).catch(()=>({available:false,blockers:[]})),
  businessWorkspaceService(supabaseBusinessWorkspacePort()).directory(user.id,workspace.id)
 ]);
 return <div className={`page ${businessStyles.accountPage}`}><PageHeader icon={Building2} title={<Text message="Account"/>} action={<PracticeLink/>}/>{query.access==='restricted'?<p role="status" className="alert"><Text message="Your team access does not include that page. Contact your workspace admin."/></p>:null}<BusinessAccount key={`${user.id}:${workspace.id}:${workspace.membershipRevision}`} initial={directory} initialPersonal={query.edit==='personal'} accountId={user.id} name={user.name} firstName={user.firstName||undefined} lastName={user.lastName||''} phone={user.phone} email={user.email} exampleAccount={user.exampleAccount} hideExamples={user.hide_examples}/><div className={businessStyles.securityCard} style={{marginTop:24}}><AccountSecurityControls {...security} pendingEmail={auth.data.user?.new_email||''}/></div></div>;
}
