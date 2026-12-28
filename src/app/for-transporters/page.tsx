import type {Metadata} from 'next';
import {PublicHeader} from '@/components/public-header';
import {TransporterWorkspacePreview} from '@/components/transporter-workspace-preview';
import {redirect} from 'next/navigation';
import {managedWorkspaceDestination} from '@/lib/auth-flow.js';
import {getCurrentUser} from '@/lib/auth';
import {marketingMetadataCopy} from '@/lib/i18n/marketing-metadata';
import {publicPageMetadata} from '@/lib/seo.js';
import {previewRole,transporterPreviewCopy} from '@/lib/transporter-preview';

export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}): Promise<Metadata> {
  const query=await searchParams;
  const partners=(Array.isArray(query.view)?query.view[0]:query.view)==='partners';
  const solo=previewRole(Array.isArray(query.role)?query.role[0]:query.role)!=='fleet';
  const copy=await marketingMetadataCopy(
    partners?'Manage partners':solo?transporterPreviewCopy.driverHeadline:transporterPreviewCopy.title,
    solo?transporterPreviewCopy.driverIntroduction:transporterPreviewCopy.description
  );
  return publicPageMetadata({path:'/for-transporters',...copy,query,privateView:partners});
}

export default async function ForTransportersPage() {
  const user = await getCurrentUser({allowLimited:true});
  // A shared preview link must never look like a member's own roster.
  if(user)redirect(managedWorkspaceDestination(user.role,user.selected_business_workspace));
  return <>
    <PublicHeader signUpHref="/signup" user={user}/>
    <main id="main" className="public-app-page public-information-workspace transporter-map-page">
      <TransporterWorkspacePreview/>
    </main>
  </>;
}
