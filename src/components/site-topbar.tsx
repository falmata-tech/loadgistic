'use client';
import {UserRound} from 'lucide-react';
import {Localized,Text} from './localization';
import {LanguagePicker} from './localization';
import {Logo} from './logo';
import {ChatAlerts} from './chat-alerts';
import {StaffAccount} from './staff-account';
import {PartnerInviteResume} from './partner-invite-resume';
import {accountHref,type SiteNavigationUser} from './site-navigation';

// Only general and workspace pages offer account creation. An invitation,
// a tracking code or an account form keeps its own continuation.
export type HeaderActions={
 documentNavigation?:boolean;
 signUpHref?:'/signup'|'/signup?audience=BUSINESS';
 signInFromCapacity?:boolean;
 hideSignInAction?:boolean;
};

export function SiteTopbar({user,documentNavigation=false,signUpHref,signInFromCapacity=false,
 hideSignInAction=false}:HeaderActions & {user:SiteNavigationUser|null}){
 const taskWorkspace=!user?.active||['ADMIN','SUPPORT'].includes(user.platformRole||user.role)?undefined:
  user.role==='CUSTOMER'?user.partnerWorkspaceId:
  (user.role==='TRANSPORTER'||user.role==='DRIVER'&&user.hasDriverTasks)&&user.usernameChosen!==false?null:undefined;
 return <header className="public-header unified-site-header"><div className="container public-nav">
  <Logo href={['DRIVER','TRANSPORTER'].includes(user?.role||'')?'/app/home':'/'} documentNavigation={documentNavigation}/>
  {user&&(!['SUPPORT','ADMIN'].includes(user.role)||user.canManageSupport)?<ChatAlerts key={user.id} identity={user.id} taskWorkspace={taskWorkspace} allowHandoverAlerts={user.active===true&&['DRIVER','TRANSPORTER'].includes(user.role)} documentNavigation={documentNavigation}/>:null}
  <div className="public-header-language"><LanguagePicker/></div>
  {user||!hideSignInAction?<div className="public-session-compact" data-testid="public-session-action" data-guest-actions={!user&&signUpHref?true:undefined}>
   {user?<StaffAccount name={user.accountName||user.name} username={user.username} exampleAccount={user.exampleAccount} href={accountHref(user)} ariaLabel="Account" documentNavigation={documentNavigation}/>
    :<Localized as={documentNavigation?'a':'link'} copy={["aria-label","title"]} className="button secondary public-login-action" href={signInFromCapacity?'/login?from=shared-capacity':'/login'} aria-label="Sign in" title="Sign in"><UserRound aria-hidden="true"/><span><Text message="Sign in"/></span></Localized>}
   {!user&&signUpHref&&<Localized as={documentNavigation?'a':'link'} copy={['aria-label']} className="button public-signup-action" href={signUpHref} aria-label="Sign up"><Text message="Sign up"/></Localized>}
  </div>:null}
 </div>{user&&!['ADMIN','SUPPORT'].includes(user.role)&&<PartnerInviteResume/>}</header>;
}
