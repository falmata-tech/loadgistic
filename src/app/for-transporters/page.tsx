import type {Metadata} from 'next';
import {PublicHeader} from '@/components/public-header';
import {TransporterWorkspacePreview} from '@/components/transporter-workspace-preview';
import {getCurrentUser} from '@/lib/auth';
import {marketingMetadataCopy} from '@/lib/i18n/marketing-metadata';
import {publicPageMetadata} from '@/lib/seo.js';
import {transporterPreviewCopy} from '@/lib/transporter-preview';

export async function generateMetadata(): Promise<Metadata> {
  const copy = await marketingMetadataCopy(transporterPreviewCopy.title, transporterPreviewCopy.description);
  return publicPageMetadata({path:'/for-transporters', ...copy});
}

export default async function ForTransportersPage() {
  const user = await getCurrentUser();
  const workspaceHref = user && (user.role === 'TRANSPORTER' || user.role === 'DRIVER') ? '/app/home' : undefined;
  return <>
    <PublicHeader user={user}/>
    <main id="main" className="public-app-page public-information-workspace">
      <TransporterWorkspacePreview workspaceHref={workspaceHref}/>
    </main>
  </>;
}
