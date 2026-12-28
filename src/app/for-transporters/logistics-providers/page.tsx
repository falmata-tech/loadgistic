import {LogisticsFilterButton} from '@/components/logistics-choices';
import {ExampleBadge} from '@/components/example-badge';
import type {Metadata} from 'next';
import React from 'react';
import {NavigationLink} from '@/components/navigation-link';
import {WorkspaceFilterForm} from '@/components/workspace-filter-form';
import {SurfaceSkeleton} from '@/components/loading-state';
import {ArrowLeft,Building2,ChevronRight,MapPin,Search,X} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {Localized,Text} from '@/components/localization';
import {TransporterPreviewHeader} from '@/components/transporter-public-views';
import {getCurrentUser} from '@/lib/auth';
import {redirect} from 'next/navigation';
import {managedWorkspaceDestination} from '@/lib/auth-flow.js';
import {marketingMetadataCopy} from '@/lib/i18n/marketing-metadata';
import {marketingLanguagePath} from '@/lib/i18n/marketing-routing.js';
import {transporterPreviewCopy} from '@/lib/transporter-preview';
import {directoryCriteria,logisticsDirectoryFilters,logisticsDirectoryHref,logisticsDirectoryPath} from '@/lib/logistics-directory-links';
import {readLogisticsDirectory} from '@/lib/logistics-public-profile/server';
import {publicPageMetadata} from '@/lib/seo.js';
import styles from './directory.module.css';

const title='Discover logistics providers';
const description=transporterPreviewCopy.directoryIntroduction;
type Query=Promise<Record<string,string|string[]|undefined>>;

export async function generateMetadata({searchParams}:{searchParams:Query}):Promise<Metadata> {
  return publicPageMetadata({path:logisticsDirectoryPath,...await marketingMetadataCopy(title,description),query:await searchParams});
}

export default async function LogisticsDirectoryPage({searchParams}:{searchParams:Query}) {
  const [raw,user,copy]=await Promise.all([searchParams,getCurrentUser(),marketingMetadataCopy(title,description)]);
  if(user&&user.role!=='TRANSPORTER'&&user.role!=='DRIVER'){
    redirect(managedWorkspaceDestination(user.role,user.selected_business_workspace));
  }
  const filters=logisticsDirectoryFilters(raw,{preview:!user});
  const path=marketingLanguagePath(logisticsDirectoryPath,copy.locale);
  const hideExamples=!!user&&(filters.examples==='0'||user.hide_examples===true);
  return <>
    <PublicHeader signUpHref="/signup" user={user}/>
    <main id="main" className={`public-app-page public-information-workspace${user?'':' transporter-map-page'}`}>
      <div className={user?styles.page:styles.visitorPage} data-member-directory={user?true:undefined}>
        {user?<div className={styles.memberTools}>
          <NavigationLink className={styles.back} href="/app/network">
            <ArrowLeft aria-hidden="true"/><Text message="Manage partners"/>
          </NavigationLink>
          <NavigationLink href="/app/network?partners=find" className={styles.lookup}>
            <Text message="Find a known account"/><ChevronRight aria-hidden="true"/>
          </NavigationLink>
        </div>:<TransporterPreviewHeader view="directory" role={filters.previewRole}/>}
        <section className={styles.panel}>
          {user&&<header className={styles.heading}>
            <h1><Text message={title}/></h1>
          </header>}
          <WorkspaceFilterForm action={path} label={title} className={styles.search} results={
            <React.Suspense key={JSON.stringify([user?.id,hideExamples,filters])}
              fallback={<SurfaceSkeleton kind="records" label="Loading content" compact/>}>
              <DirectoryResults userId={user?.id??null} hideExamples={hideExamples} path={path} filters={filters}/>
            </React.Suspense>
          }>
            {filters.previewRole?<input name="role" type="hidden" value={filters.previewRole}/>:null}
            {filters.examples?<input name="examples" type="hidden" value={filters.examples}/>:null}
            <label htmlFor="public-logistics-search" className="sr-only"><Text message={user?'Name, username, city, route, service or business phone':'Name, username, city, route or service'}/></label>
            <div className={styles.field}>
              <Localized as="input" copy={['placeholder']} id="public-logistics-search" name="q" type="search"
                key={filters.query} defaultValue={filters.query} placeholder={user?'Name or city':'Name, city or service'} maxLength={100} autoComplete="off"/>
              {filters.query&&<NavigationLink className={styles.clear} href={logisticsDirectoryHref(path,{...filters,query:'',after:''})}>
                <X aria-hidden="true"/><span className="sr-only"><Text message="Clear search"/></span>
              </NavigationLink>}
            </div>
            <button className="button" type="submit"><Search aria-hidden="true"/><span><Text message="Search"/></span></button>
            <LogisticsFilterButton key={JSON.stringify(filters)} initial={filters.selection}/>
          </WorkspaceFilterForm>
        </section>
      </div>
    </main>
  </>;
}

async function DirectoryResults({userId,hideExamples,path,filters}:{
  userId:string|null;hideExamples:boolean;path:string;filters:ReturnType<typeof logisticsDirectoryFilters>;
}){
  if(filters.invalid)return <div className={styles.empty}><h2><Text message="Check your filters."/></h2>
    <NavigationLink className="button secondary" href={logisticsDirectoryHref(path,{...filters,selection:undefined,after:''})}><Text message="Clear filters"/></NavigationLink>
  </div>;
  const directory=await readLogisticsDirectory(userId,{structured:true,...directoryCriteria(filters.selection),query:filters.query,after:filters.after||undefined,hideExamples,includeBasic:!!userId}).catch(()=>null);
  return <>
    {directory?.items.length?<ul className={styles.results}>{directory.items.map(provider=><li key={provider.handle}>
      <NavigationLink className={styles.record} href={logisticsDirectoryHref(logisticsDirectoryPath+'/'+provider.handle,filters)}>
        <span className={styles.icon}><Building2 aria-hidden="true"/></span>
        <div>
          <h2>{provider.name}</h2>
          <p className={styles.identity}>
            <span>@{provider.handle}</span>
            {provider.example?<ExampleBadge/>:null}
            {provider.city?<span className={styles.city}><MapPin aria-hidden="true"/>{provider.city}</span>:null}
          </p>
          {provider.services?.length?<p className={styles.services}>{provider.services.map((item,index)=><React.Fragment key={item}>{index?' · ':''}<Text message={item}/></React.Fragment>)}</p>:null}
          {provider.coverage?<p className={styles.coverage}>{provider.coverage}</p>:null}
        </div>
        <ChevronRight className={styles.chevron} aria-hidden="true"/>
      </NavigationLink>
    </li>)}</ul>:<div className={styles.empty}>
      <h2><Text message={directory?'No logistics providers found':'Logistics providers are temporarily unavailable'}/></h2>
      {!directory?<NavigationLink className="button secondary small" href={logisticsDirectoryHref(path,{...filters,after:''})}><Text message="Try again"/></NavigationLink>
      :null}
    </div>}
    {directory&&(filters.after||directory.next)?<Localized as="nav" copy={['aria-label']} className={styles.paging} aria-label="Results pages">
      {filters.after?<NavigationLink className="button secondary small" href={logisticsDirectoryHref(path,{...filters,after:''})}><Text message="First page"/></NavigationLink>:null}
      {directory.next?<NavigationLink className="button secondary small" href={logisticsDirectoryHref(path,{...filters,after:directory.next})}><Text message="Next page"/><ChevronRight aria-hidden="true"/></NavigationLink>:null}
    </Localized>:null}
  </>;
}
