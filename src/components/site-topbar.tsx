'use client';
import {UserRound} from 'lucide-react';
import {Localized,Text} from './localization';
import {LanguagePicker} from './localization';
import {Logo} from './logo';
import {ChatAlerts} from './chat-alerts';
import {StaffAccount} from './staff-account';
import {PartnerInviteResume} from './partner-invite-resume';
import {accountHref,type SiteNavigationUser} from './site-navigation';

export function SiteTopbar({user,documentNavigation=false,signInFromCapacity=false,hideSignInAction=false}:{user:SiteNavigationUser|null;documentNavigation?:boolean;signInFromCapacity?:boolean;hideSignInAction?:boolean}){
 return <header className="public-header unified-site-header"><div className="container public-nav">
  <Logo href={['DRIVER','TRANSPORTER'].includes(user?.role||'')?'/app/home':'/'} documentNavigation={documentNavigation}/>
  {user&&(!['SUPPORT','ADMIN'].includes(user.role)||user.canManageSupport)?<ChatAlerts key={user.id} identity={user.id} allowHandoverAlerts={user.active===true&&['DRIVER','TRANSPORTER'].includes(user.role)} documentNavigation={documentNavigation}/>:null}
  <div className="public-header-language"><LanguagePicker/></div>
  {user||!hideSignInAction?<div className="public-session-compact" data-testid="public-session-action">
   {user?<StaffAccount name={user.accountName||user.name} username={user.username} exampleAccount={user.exampleAccount} href={accountHref(user)} ariaLabel="Account" documentNavigation={documentNavigation}/>
    :<Localized as={documentNavigation?'a':'link'} copy={["aria-label","title"]} className="button secondary public-login-action" href={signInFromCapacity?'/login?from=shared-capacity':'/login'} aria-label="Sign in" title="Sign in"><UserRound aria-hidden="true"/><span><Text message="Sign in"/></span></Localized>}
  </div>:null}
 </div>{user&&!['ADMIN','SUPPORT'].includes(user.role)&&<PartnerInviteResume/>}</header>;
}
