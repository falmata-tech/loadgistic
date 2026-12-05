import {publicPageMetadata} from '@/lib/seo.js';
import Link from 'next/link';
import {AndroidInstallLinks,AppInstall} from '@/components/app-install';
import {PublicHeader} from '@/components/public-header';
import {Text} from '@/components/localization';

export const metadata=publicPageMetadata({path:'/install',title:'Loadgistic on your phone',description:'Keep your transport network close. Use Loadgistic on your phone to update vehicle capacity, coordinate with partners and follow agreed shipments.'});

export default function InstallPage(){
 return <><PublicHeader/><main className="public-app-page public-information-workspace app-install-workspace">
  <AppInstall/>
  <AndroidInstallLinks/>
  <div className="container app-install-page"><Link className="button secondary" href="/"><Text message="Home"/></Link></div>
 </main></>;
}
