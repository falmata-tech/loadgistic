import Link from 'next/link';
import {Link2} from 'lucide-react';
import {PublicHeader} from '@/components/public-header';
import {Text} from '@/components/localization';
import {privatePageMetadata} from '@/lib/seo.js';

export const dynamic='force-dynamic';
export const metadata={...privatePageMetadata('Track a shipment','Open the private tracking link shared with you for this shipment.'),referrer:'no-referrer'};

// Older bookmarks and installed shortcuts can still lead here. Never infer a
// shipment from a cookie, a query parameter or a manually entered reference.
export default function TrackingPage(){
 return <><PublicHeader/><main className="public-app-page tracking-entry-workspace">
  <div className="tracking-entry-stage"><div className="container tracking-unlock-shell public-form-container">
   <section className="tracking-unlock-panel">
    <div className="tracking-unlock-icon"><Link2 aria-hidden="true"/></div>
    <h1 className="page-title"><Text message="Open your tracking link"/></h1>
    <p className="page-subtitle"><Text message="Ask the sender for a new tracking link and code."/></p>
    <Link href="/login?from=tracking" className="tracking-account-link"><Text message="Sign in to view your shipments"/></Link>
   </section>
  </div></div>
 </main></>;
}
