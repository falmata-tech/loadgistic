import {publicPageMetadata} from '@/lib/seo.js';
import Link from 'next/link';
import {ArrowLeft,CheckCircle2,Smartphone} from 'lucide-react';
import {AppInstall,GooglePlayLink} from '@/components/app-install';
import {PublicHeader} from '@/components/public-header';
import {Text} from '@/components/localization';
import {androidTestingEmailPattern,androidTestingView} from '@/lib/android-testing.js';
import styles from '@/components/app-install.module.css';

type InstallQuery={view?:string|string[];status?:string|string[]};

export async function generateMetadata({searchParams}:{searchParams:Promise<InstallQuery>}){
 const {view,status}=await searchParams;
 return view===androidTestingView
  ?publicPageMetadata({path:'/install',title:'Join the Loadgistic Android beta',description:'Join the Loadgistic Android beta or use Loadgistic in your browser to discover transporters, coordinate dispatch and follow shipments.',query:{view,status}})
  :publicPageMetadata({path:'/install',title:'Install Loadgistic',description:'Install Loadgistic from your browser or request an invitation to the Android beta on Google Play.'});
}

const requestErrors={
 invalid:'Enter a valid Gmail address.',
 busy:'Please wait a little before trying again.',
 unavailable:'Testing requests are unavailable right now. Please try again later.'
};

function AndroidTestingRequest({status}:{status?:string|string[]}){
 const received=status==='received';
 const error=status==='invalid'||status==='busy'||status==='unavailable'?requestErrors[status]:'';
 return <section className={`public-information-heading container app-install-page ${styles.testingCard}`} aria-labelledby="android-testing-title">
  <div className={styles.testingHeader}>
   <span className={styles.testingIcon}><Smartphone aria-hidden="true" size={23}/></span>
   <h1 id="android-testing-title"><Text message="Join the Loadgistic Android beta"/></h1>
  </div>
  {received?<p className={styles.received} role="status"><CheckCircle2 aria-hidden="true" size={20}/><Text message="Thanks for applying. If you’re selected, we’ll email you a Google Play invitation."/></p>:<>
   <p className={styles.testingIntro}><Text message="We’re inviting up to 100 testers to try Loadgistic on Android. Help us refine vehicle updates, dispatch and shipment tracking before public release."/></p>
   <form className={styles.requestForm} method="post" action="/api/android-testing/request">
    <div className={styles.field}>
     <label htmlFor="android-testing-email"><Text message="Gmail address"/></label>
     <input id="android-testing-email" type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} inputMode="email"
      required maxLength={254} pattern={androidTestingEmailPattern} aria-invalid={status==='invalid'||undefined}
      aria-describedby={status==='invalid'?'android-testing-help android-testing-error':'android-testing-help'}/>
     <p id="android-testing-help"><Text message="Use the Gmail address you sign in to Google Play with. If you’re selected, we’ll send the invitation there."/></p>
    </div>
    {error&&<p id="android-testing-error" className={styles.requestError} role="alert"><Text message={error}/></p>}
    <button type="submit" className="button"><Text message="Request a beta invitation"/></button>
   </form></>}
  <div className={styles.browserOption}>
   <p><Text message="Discover transporters, manage vehicles and partners, coordinate dispatch and follow shipments in your web browser today."/></p>
   <Link className="button secondary" href="/"><Text message="Continue in browser"/></Link>
  </div>
  <Link className={styles.installBack} href="/install"><ArrowLeft aria-hidden="true" size={17}/><Text message="Install from your browser"/></Link>
 </section>;
}

export default async function InstallPage({searchParams}:{searchParams:Promise<InstallQuery>}){
 const {view,status}=await searchParams;
 const androidTesting=view===androidTestingView;
 return <><PublicHeader androidTesting={androidTesting}/><main className="public-app-page public-information-workspace app-install-workspace">
  {androidTesting?<AndroidTestingRequest status={status}/>:<>
   <AppInstall/>
   <div className={`container app-install-page ${styles.installOptions}`}>
    <GooglePlayLink/>
    <Link className="button secondary" href="/"><Text message="Home"/></Link>
   </div>
  </>}
 </main></>;
}
