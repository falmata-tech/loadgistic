import {publicPageMetadata} from '@/lib/seo.js';
import Link from 'next/link';
import type {Metadata} from 'next';
import {Text} from '@/components/localization';
import {PublicHeader} from '@/components/public-header';
import {privacyContact,privacySections} from '@/lib/privacy-copy.js';
import {BlockedProviders} from '@/components/content-safety';
import styles from './privacy.module.css';
type PrivacyProps={searchParams:Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({searchParams}:PrivacyProps):Promise<Metadata>{
 return publicPageMetadata({path:'/privacy',title:'Privacy',description:'How Loadgistic uses account, location, shipment and file data, and how to request account deletion.',query:await searchParams});
}
export default async function PrivacyPage({searchParams}:PrivacyProps){
 // A phone modal must stay mounted while its policy documents are read in the browser.
 const deletionPath=(await searchParams).via==='mobile-policy'?'/legal/delete-account':'/delete-account';
 return <><PublicHeader signUpHref="/signup"/><main className="public-app-page public-information-workspace">
 <header className="public-information-heading container"><h1><Text message="Privacy"/></h1><p><Text message="Loadgistic privacy information"/></p><p><Text message="Updated October 15, 2026"/></p></header>
 <div className={`container public-information-grid ${styles.policyGrid}`}>
  {privacySections.map(([title,body])=><section key={title}><h2><Text message={title}/></h2><p><Text message={body}/></p></section>)}
  <section><BlockedProviders/></section>
 </div>
 <aside className={`container public-information-note ${styles.contact}`}><div><strong><Text message="Privacy contact"/></strong><p><a href={`mailto:${privacyContact}`}>{privacyContact}</a></p><Link href={deletionPath} className="button secondary"><Text message="Delete account and data"/></Link></div></aside>
</main></>}
