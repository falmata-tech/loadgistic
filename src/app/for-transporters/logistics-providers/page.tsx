import type {Metadata} from 'next';
import Link from 'next/link';
import {Building2,ChevronRight,Search} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {Localized,Text} from '@/components/localization';
import {TransporterPublicViews} from '@/components/transporter-public-views';
import {getCurrentUser} from '@/lib/auth';
import {marketingMetadataCopy} from '@/lib/i18n/marketing-metadata';
import {marketingLanguagePath} from '@/lib/i18n/marketing-routing.js';
import {logisticsDirectoryFilters,logisticsDirectoryHref,logisticsDirectoryPath} from '@/lib/logistics-directory-links';
import {readLogisticsDirectory} from '@/lib/logistics-public-profile/server';
import {publicPageMetadata} from '@/lib/seo.js';
import styles from './directory.module.css';

const title='Find logistics providers';
const description='Find freight brokers, forwarders and logistics teams by name, username or published business phone. Explore their service areas and connect on Loadgistic.';
type Query=Promise<Record<string,string|string[]|undefined>>;

export async function generateMetadata({searchParams}:{searchParams:Query}):Promise<Metadata> {
  return publicPageMetadata({path:logisticsDirectoryPath,...await marketingMetadataCopy(title,description),query:await searchParams});
}

export default async function LogisticsDirectoryPage({searchParams}:{searchParams:Query}) {
  const [raw,user,copy]=await Promise.all([searchParams,getCurrentUser(),marketingMetadataCopy(title,description)]);
  const filters=logisticsDirectoryFilters(raw);
  const path=marketingLanguagePath(logisticsDirectoryPath,copy.locale);
  const hideExamples=filters.examples==='0'||(filters.examples!=='1'&&user?.hide_examples===true);
  const directory=await readLogisticsDirectory({query:filters.query,after:filters.after||undefined,hideExamples}).catch(()=>null);
  return <>
    <PublicHeader user={user}/>
    <main className="public-app-page public-information-workspace">
      <div className={styles.page}>
        <TransporterPublicViews directory/>
        <section className={styles.panel}>
          <header className={styles.heading}>
            <div><h1><Text message={title}/></h1></div>
            <Link className="button secondary small" href={logisticsDirectoryHref(path,{query:filters.query,examples:hideExamples?'1':'0'})}>
              <Text message={hideExamples?'Show example profiles':'Hide example profiles'}/>
            </Link>
          </header>
          <Localized as="form" copy={['aria-label']} action={path} aria-label={title} className={styles.search}>
            {filters.examples?<input name="examples" type="hidden" value={filters.examples}/>:null}
            <label htmlFor="public-logistics-search" className="sr-only"><Text message="Name, username or business phone"/></label>
            <Localized as="input" copy={['placeholder']} id="public-logistics-search" name="q" type="search"
              defaultValue={filters.query} placeholder="Name, @user or phone" maxLength={100} autoComplete="off"/>
            <button className="button" type="submit"><Search aria-hidden="true"/><Text message="Search"/></button>
          </Localized>
          {directory?.items.length?<ul className={styles.results}>{directory.items.map(provider=><li key={provider.handle}>
            <Link className={styles.record} href={logisticsDirectoryHref(logisticsDirectoryPath+'/'+provider.handle,filters)}>
              <span className={styles.icon}><Building2 aria-hidden="true"/></span>
              <div>
                <h2>{provider.name}</h2>
                <p>@{provider.handle}{provider.city?<> · {provider.city}</>:null}</p>
                {provider.coverage?<p>{provider.coverage}</p>:null}
              </div>
              <ChevronRight className={styles.chevron} aria-hidden="true"/>
            </Link>
          </li>)}</ul>:<div className={styles.empty}>
            <h2><Text message={directory?'No logistics providers found':'Logistics providers are temporarily unavailable'}/></h2>
            {!directory?<a className="button secondary small" href={logisticsDirectoryHref(path,{...filters,after:''})}><Text message="Try again"/></a>
            :filters.query?<Link className="button secondary small" href={logisticsDirectoryHref(path,{examples:filters.examples})}><Text message="Clear search"/></Link>:null}
          </div>}
          {directory&&(filters.after||directory.next)?<Localized as="nav" copy={['aria-label']} className={styles.paging} aria-label="Results pages">
            {filters.after?<Link className="button secondary small" href={logisticsDirectoryHref(path,{...filters,after:''})}><Text message="First page"/></Link>:null}
            {directory.next?<Link className="button secondary small" href={logisticsDirectoryHref(path,{...filters,after:directory.next})}><Text message="Next page"/><ChevronRight aria-hidden="true"/></Link>:null}
          </Localized>:null}
        </section>
      </div>
    </main>
  </>;
}
