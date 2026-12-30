import {OfferingSummary} from '@/components/logistics-choices';
import {ExampleBadge} from '@/components/example-badge';
import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {cookies} from 'next/headers';
import {ArrowLeft,Building2,MapPin,Network,Phone,Route} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {PublicLogisticsConnect} from '@/components/public-logistics-connect';
import {Text} from '@/components/localization';
import {getCurrentUser} from '@/lib/auth';
import {LOCALE_COOKIE,supportedLocale} from '@/lib/i18n/core.js';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {marketingLanguagePath} from '@/lib/i18n/marketing-routing.js';
import {logisticsDirectoryFilters,logisticsDirectoryHandle,logisticsDirectoryHref,logisticsDirectoryPath} from '@/lib/logistics-directory-links';
import {LogisticsPublicProfileError,publicLogisticsConnection,readLogisticsDirectory} from '@/lib/logistics-public-profile/server';
import {networkLoginHref,networkProviderIntent} from '@/lib/network-return-intent.js';
import {knownAccountResults,knownProfileHref} from '@/lib/known-account-links.js';
import {privatePageMetadata} from '@/lib/seo.js';
import styles from '../directory.module.css';

type RouteProps={params:Promise<{handle:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
async function readProfile(handle:string,viewerId:string|null){
  if(!logisticsDirectoryHandle.test(handle))return null;
  const directory=await readLogisticsDirectory(viewerId,{handle,includeBasic:!!viewerId,structured:true});
  return directory.items[0]??null;
}

export const metadata:Metadata=privatePageMetadata('Logistics provider');

export default async function LogisticsProviderPage({params,searchParams}:RouteProps) {
  const [{handle},raw,user,locale]=await Promise.all([params,searchParams,getCurrentUser(),cookies().then(store=>supportedLocale(store.get(LOCALE_COOKIE)?.value))]);
  const result=await readProfile(handle,user?.id??null).then(profile=>({profile,failed:false})).catch(()=>({profile:null,failed:true}));
  if(!result.profile&&!result.failed&&(user||!logisticsDirectoryHandle.test(handle)))notFound();
  const {profile}=result;
  const path=marketingLanguagePath(logisticsDirectoryPath,locale);
  const lookup=user&&['DRIVER','TRANSPORTER'].includes(user.role)?knownAccountResults({knownPage:raw.knownPage,knownQuery:raw.knownQuery}):null;
  const filters=logisticsDirectoryFilters(raw,{preview:!user});
  const back=lookup??logisticsDirectoryHref(path,filters);
  const retry=(lookup&&knownProfileHref(handle,Number(raw.knownPage),raw.knownQuery))??logisticsDirectoryHref(path+'/'+handle,filters);
  // Anonymous directory results are examples. Never resume an example
  // connection after login. A direct link can be looked up again by a member.
  const intent=profile?'':networkProviderIntent(handle);
  // An ineligible account has no request action. A failed read
  // needs a fresh status check before offering a new connection.
  let connectionFailed=false;
  const available=user&&profile&&providerWorkspaceCapabilities(user).ownsProviderAccount
    ? await publicLogisticsConnection(user.id,profile.handle,false).catch((error:unknown)=>{
        connectionFailed=!(error instanceof LogisticsPublicProfileError)||error.code==='LOGISTICS_PROFILE_UNAVAILABLE';
        return null;
      }):null;
  const connect=!user?networkLoginHref(intent,'partner-discovery'):'';
  return <>
    <PublicHeader signUpHref="/signup" user={user} hideSignInAction={!user&&!profile&&!result.failed}/>
    <main id="main" className="public-app-page public-information-workspace">
      <div className={`${styles.page} ${styles.detailPage}`}>
        <Link className={styles.back} href={back}><ArrowLeft aria-hidden="true"/><Text message="Back to results"/></Link>
        {profile?<article className={styles.panel}>
          <header className={styles.profileHeading}>
            <span className={styles.icon}><Building2 aria-hidden="true"/></span>
            <div>
              <h1>{profile.name}</h1>
              <p className={styles.identity}><span>@{profile.handle}</span>{profile.example?<ExampleBadge/>:null}</p>
              {profile.city?<p className={styles.fact}><MapPin aria-hidden="true"/>{profile.city}</p>:null}
            </div>
          </header>
          {connectionFailed?<footer className={styles.profileActions}>
            <p role="status" className="meta"><Text message="Could not load connections. Try again."/></p>
            <a className="button secondary small" href={retry}><Text message="Refresh"/></a>
          </footer>:connect||available?.canRequest||available?.status?<footer className={styles.profileActions}>
            {connect?<Link href={connect} className="button"><Network aria-hidden="true"/><Text message="Add to Network"/></Link>
              :available?<PublicLogisticsConnect handle={profile.handle} initialStatus={available.status}/>:null}
          </footer>:available?<footer className={styles.profileActions}><span className={styles.fact}><Network aria-hidden="true"/><Text message="You can’t send a connection request to this team."/></span></footer>:null}
          {profile.bio?<section className={styles.profileSection}><h2><Text message="About the business"/></h2><p>{profile.bio}</p></section>:null}
          <div className={styles.profileSection}><OfferingSummary value={profile}/></div>
          {profile.coverage?<section className={styles.profileSection}><h2 className={styles.fact}><Route aria-hidden="true"/><Text message="Coverage notes"/></h2><p>{profile.coverage}</p></section>:null}
          {!profile.example&&profile.phone?<section className={styles.profileSection}><h2 className={styles.fact}><Phone aria-hidden="true"/><Text message="Business phone"/></h2>
            <p><a href={'tel:'+profile.phone.replace(/[^+0-9]/g,'')}>{profile.phone}</a></p>
          </section>:null}
        </article>:!result.failed?<div className={styles.panel}>
          <div className={styles.empty}>
            <h1><Text message="Sign in to view this profile."/></h1>
            <Link href={connect} className="button"><Text message="Sign in"/></Link>
          </div>
        </div>:<div className={styles.panel}>
          <div className={styles.empty}><h1><Text message="This profile is temporarily unavailable"/></h1>
            <a className="button secondary small" href={retry}><Text message="Try again"/></a>
          </div>
        </div>}
      </div>
    </main>
  </>;
}
