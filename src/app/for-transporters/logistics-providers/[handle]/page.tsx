import type {Metadata} from 'next';
import Link from 'next/link';
import {cache} from 'react';
import {notFound} from 'next/navigation';
import {cookies} from 'next/headers';
import {ArrowLeft,Building2,MapPin,Network,Phone,Route} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {PublicLogisticsConnect} from '@/components/public-logistics-connect';
import {Text} from '@/components/localization';
import {TransporterPublicViews} from '@/components/transporter-public-views';
import {getCurrentUser} from '@/lib/auth';
import {LOCALE_COOKIE,supportedLocale} from '@/lib/i18n/core.js';
import {providerWorkspaceCapabilities} from '@/lib/provider-workspace.js';
import {marketingLanguagePath} from '@/lib/i18n/marketing-routing.js';
import {logisticsDirectoryFilters,logisticsDirectoryHandle,logisticsDirectoryHref,logisticsDirectoryPath} from '@/lib/logistics-directory-links';
import {publicLogisticsConnection,readLogisticsDirectory} from '@/lib/logistics-public-profile/server';
import {networkLoginHref,networkProviderIntent} from '@/lib/network-return-intent.js';
import {privatePageMetadata,publicPageMetadata} from '@/lib/seo.js';
import styles from '../directory.module.css';

type RouteProps={params:Promise<{handle:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
const readProfile=cache(async(handle:string)=>{
  if(!logisticsDirectoryHandle.test(handle))return null;
  const directory=await readLogisticsDirectory({handle});
  return directory.items[0]??null;
});

export async function generateMetadata({params}:RouteProps):Promise<Metadata> {
  const {handle}=await params;
  const profile=await readProfile(handle).catch(()=>null);
  if(!profile||profile.example)return privatePageMetadata('Logistics provider');
  return publicPageMetadata({path:logisticsDirectoryPath+'/'+profile.handle,title:profile.name,
    description:profile.bio||profile.coverage||'Logistics provider profile on Loadgistic.'});
}

export default async function LogisticsProviderPage({params,searchParams}:RouteProps) {
  const [{handle},raw,user,locale]=await Promise.all([params,searchParams,getCurrentUser(),cookies().then(store=>supportedLocale(store.get(LOCALE_COOKIE)?.value))]);
  const result=await readProfile(handle).then(profile=>({profile,failed:false})).catch(()=>({profile:null,failed:true}));
  if(!result.profile&&!result.failed)notFound();
  const {profile}=result;
  const path=marketingLanguagePath(logisticsDirectoryPath,locale);
  const back=logisticsDirectoryHref(path,logisticsDirectoryFilters(raw));
  const intent=profile?networkProviderIntent(profile.handle):'';
  const available=user&&profile&&providerWorkspaceCapabilities(user).ownsProviderAccount
    ? await publicLogisticsConnection(user.id,profile.handle,false).catch(()=>null):null;
  const connect=profile&&!user?networkLoginHref(intent,'partner-discovery'):'';
  return <>
    <PublicHeader user={user}/>
    <main className="public-app-page public-information-workspace">
      <div className={styles.page}>
        <TransporterPublicViews directory/>
        <Link className={styles.back} href={back}><ArrowLeft aria-hidden="true"/><Text message="Back to results"/></Link>
        {profile?<article className={styles.panel}>
          <header className={styles.profileHeading}>
            <span className={styles.icon}><Building2 aria-hidden="true"/></span>
            <div>
              <h1>{profile.name}</h1>
              <p>@{profile.handle}{profile.example?<> · <Text message="Example profile"/></>:null}</p>
              {profile.city?<p className={styles.fact}><MapPin aria-hidden="true"/>{profile.city}</p>:null}
            </div>
          </header>
          {profile.bio?<section className={styles.profileSection}><h2><Text message="About the business"/></h2><p>{profile.bio}</p></section>:null}
          {profile.coverage?<section className={styles.profileSection}><h2 className={styles.fact}><Route aria-hidden="true"/><Text message="Service areas and routes"/></h2><p>{profile.coverage}</p></section>:null}
          {profile.phone?<section className={styles.profileSection}><h2 className={styles.fact}><Phone aria-hidden="true"/><Text message="Business phone"/></h2>
            <p><a href={'tel:'+profile.phone.replace(/[^+0-9]/g,'')}>{profile.phone}</a></p>
          </section>:null}
          {connect||available?.canRequest||available?.status?<footer className={styles.profileActions}>
            {connect?<Link href={connect} className="button"><Network aria-hidden="true"/><Text message="Add to Network"/></Link>
              :available?<PublicLogisticsConnect handle={profile.handle} initialStatus={available.status}/>:null}
          </footer>:null}
        </article>:<div className={styles.panel}>
          <div className={styles.empty}><h1><Text message="This profile is temporarily unavailable"/></h1>
            <a className="button secondary small" href={logisticsDirectoryHref(logisticsDirectoryPath+'/'+handle,logisticsDirectoryFilters(raw))}><Text message="Try again"/></a>
          </div>
        </div>}
      </div>
    </main>
  </>;
}
