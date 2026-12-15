import {DisplayDate} from '@/components/display-date';
import styles from '@/app/admin/admin-presentation.module.css';
import {WorkspaceTaskDialog} from '@/components/workspace-task-dialog';
import {businessDocumentLabel} from '@/lib/business-directory/client-contract.js';
import {DisclosureSummary} from '@/components/disclosure-summary';

import {Text,Localized} from '@/components/localization';
import {reviewQueuePath,reviewQueueStatus} from '@/lib/review-navigation.js';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BadgeCheck, Check, ExternalLink, HelpCircle, Search, ShieldAlert, Star, X } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { hasPlatformPermission, PLATFORM_PERMISSIONS } from '@/lib/workspace.js';
import { listVerificationRequests } from '@/lib/verification.js';
import { listProviderReviewModeration } from '@/lib/provider-tracking.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import {ProviderAuthorityReview} from '@/components/provider-authority-review';
import { Pagination } from '@/components/pagination';

const tabs=[
  {id:'documents',label:'Documents',icon:BadgeCheck,permission:'TRUST'},
  {id:'ratings',label:'Ratings',icon:Star,permission:'TRUST'},
] as const;
const documentSubjects:Record<string,string>={BUSINESS_WORKSPACE:'Business workspace',ORGANIZATION:'Transport Provider',PROVIDER_PROFILE:'Transport Provider',DRIVER:'Driver',VEHICLE:'Vehicle'};
const documentTypes:Record<string,string>={IDENTITY:'National ID',BUSINESS_LICENSE:'Business license',BUSINESS_ADDRESS:'Business address',DRIVER_IDENTITY:'Driver license',VEHICLE_OWNERSHIP:'Vehicle ownership',VEHICLE_AUTHORIZATION:'Permission to use vehicle',VEHICLE_OPERATING_LICENSE:'Vehicle operating licence'};
export default async function AdminReviewsPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser(['ADMIN','SUPPORT'],{allowLimited:true});
  const query=await searchParams;
  const allowedTabs=tabs.filter(item=>hasPlatformPermission(user,PLATFORM_PERMISSIONS[item.permission]));
  if(!allowedTabs.length)redirect('/support');
  const requested=String(query.tab||'documents').toLowerCase();
  const tab=allowedTabs.some(item=>item.id===requested)?requested:allowedTabs[0].id;
  const status=reviewQueueStatus(tab,query.status);
  const options={q:query.q,status,page:query.page,pageSize:12};
  const result:any=tab==='documents'
      ? await listVerificationRequests(user,options)
      : await listProviderReviewModeration(user,['PENDING','UPHELD','REMOVED'].includes(status)?status:'PENDING',{page:query.page,pageSize:12});
  const rows:any[]=result.items;
  const returnTo=reviewQueuePath(tab,{q:query.q,status,page:result.page});

  return <div className={"page admin-review-center "+styles.workspace}>
    <PageHeader title={<Text message="Review Center"/>}/>
    <Flash error={query.error} success={query.success}/>
    <Link href="/admin/attention" className="button secondary"><Text message="Needs attention"/></Link>
    <Link href="/admin/reviews/content" className="button secondary"><Text message="Content reports"/></Link>
    <Link href="/admin/reviews/tracking" className="button secondary"><Text message="Tracking interruption reviews"/></Link>
    <Localized as="nav" copy={["aria-label"]} className="admin-view-tabs" aria-label="Review queue">
      {allowedTabs.map(item=>{const Icon=item.icon;return <Link key={item.id} className={tab===item.id?'active':''} href={`/admin/reviews?tab=${item.id}`}><Icon aria-hidden="true"/><Text message={item.label}/></Link>;})}
    </Localized>
    <form className="board-filter-bar queue-filter-bar" method="get">
      <input type="hidden" name="tab" value={tab}/>
      {tab!=='ratings'?<div className="form-group"><label htmlFor="review-search"><Search aria-hidden="true"/><Text message="Search documents"/></label><Localized as="input" copy={["placeholder"]} id="review-search" name="q" maxLength={120} defaultValue={query.q||''} placeholder="Name, account, document, or reference"/></div>:null}
      <div className="form-group"><label htmlFor="review-status"><Text message="Status"/></label><select id="review-status" name="status" defaultValue={status}>{tab==='ratings'?<><option value="PENDING"><Text message="Pending disputes"/></option><option value="UPHELD"><Text message="Upheld"/></option><option value="REMOVED"><Text message="Removed"/></option></>:<><option value="ALL"><Text message="All statuses"/></option><option value="PENDING"><Text message="Pending"/></option><option value="MORE_INFO"><Text message="More information"/></option><option value="APPROVED"><Text message="Approved"/></option><option value="REJECTED"><Text message="Rejected"/></option></>}</select></div>
      <button className="button icon-button-label"><Search aria-hidden="true"/><Text message="Apply"/></button>
    </form>
    <div className="admin-review-list">
      {tab==='documents'?rows.map(request=><article className={`admin-review-row ${styles.reviewRow}`} key={request.id}><header><span><strong>{request.document_name}</strong><small>{request.submitter_name} · <Text message={documentSubjects[request.subject_type]||'Document'}/> · <Text message={request.subject_type==='BUSINESS_WORKSPACE'?businessDocumentLabel(request.verification_type):documentTypes[request.verification_type]||'Document'}/></small></span><StatusPill status={request.status}/></header><div className="admin-review-body">{request.subject_type==='BUSINESS_WORKSPACE'&&request.verification_type==='BUSINESS_LICENSE'?<p className="meta"><Text message={request.logistics_registration===true?'Confirm this licence covers the freight services the business provides. Record the basis for approval.':request.logistics_registration===false?'For freight brokers, verify that the licence authorizes freight brokerage and record the basis for approval.':'Business licence review guidance is unavailable. Refresh and try again.'}/></p>:null}<p className="meta">{request.original_name} · <DisplayDate value={request.submitted_at} time/>{request.expires_on?<> · <Text message="Expires "/><DisplayDate value={request.expires_on}/></>:null}</p>{request.related_vehicle_id?<div className={styles.relatedReference}>{hasPlatformPermission(user,PLATFORM_PERMISSIONS.OPERATIONS)?<Link className="button secondary small" href={`/admin/operations/trucks/${request.related_vehicle_id}`}><Text message="Related vehicle"/></Link>:null}<details className={styles.reference}><DisclosureSummary><Text message="Record reference"/></DisclosureSummary><code>{request.related_vehicle_id}</code></details></div>:null}<a className="button secondary icon-button-label" href={`/api/files/verification/${request.id}`} target="_blank"><ExternalLink aria-hidden="true"/><Text message="Open private document"/></a>{!['APPROVED','REJECTED'].includes(request.status)?<WorkspaceTaskDialog title="Review document" triggerLabel="Review document"><form action={`/api/admin/verifications/${request.id}`} method="post" className="verification-review-actions"><input type="hidden" name="returnTo" value={returnTo}/><p className="meta">{request.document_name} · <Text message={documentSubjects[request.subject_type]||'Document'}/>{request.expires_on?<> · <Text message="Expires "/><DisplayDate value={request.expires_on}/></>:null}</p><div className="form-group"><label htmlFor={`verification-note-${request.id}`}><Text message="Review note"/></label><Localized as="input" copy={["placeholder"]} id={`verification-note-${request.id}`} name="note" maxLength={500} placeholder="Reason or next step"/><small className="meta"><Text message="Explain what is missing or why the document is rejected."/></small></div><button className="button success" name="status" value="APPROVED"><Check aria-hidden="true"/><Text message="Approve"/></button><button className="button secondary" name="status" value="MORE_INFO"><HelpCircle aria-hidden="true"/><Text message="Request more information"/></button><button className="button danger" name="status" value="REJECTED"><X aria-hidden="true"/><Text message="Reject"/></button></form></WorkspaceTaskDialog>:request.review_note?<p>{request.review_note}</p>:null}{request.authority_context?<WorkspaceTaskDialog title="Vehicle relationship" triggerLabel="Vehicle relationship"><ProviderAuthorityReview requestId={request.id} context={request.authority_context} returnTo={returnTo} sourceExpiresOn={request.expires_on}/></WorkspaceTaskDialog>:null}</div></article>):null}
      {tab==='ratings'?rows.map(review=><article className={`admin-review-row ${styles.reviewRow}`} key={review.id}><header><span><strong>{review.rating}<Text message=" of 5 · "/>{review.subject_name}</strong><small>{review.shipment_code} · {review.reviewer_name}</small></span><StatusPill status={review.status}/></header><div className="admin-review-body"><div className="rating-investigation-note"><ShieldAlert aria-hidden="true"/><div><p><strong><Text message="Customer review"/></strong></p><p>{review.note||<Text message="No written comment."/>}</p><p><strong><Text message="Transporter dispute"/></strong></p><p>{review.dispute_reason}</p></div></div><div className="button-row"><Link className="button secondary" href={`/admin/operations?view=TRACKING&q=${encodeURIComponent(review.shipment_code)}`}><Text message="Find Tracking session"/></Link><Link className="button secondary" href={`/admin/operations?view=WORKSPACES&q=${encodeURIComponent(review.subject_name)}`}><Text message="Investigate transporter"/></Link></div>{review.status==='PENDING'?<WorkspaceTaskDialog title="Review rating" triggerLabel="Review rating"><form action={`/api/admin/ratings/${review.id}`} method="post" className="verification-review-actions"><input type="hidden" name="returnTo" value={returnTo}/><div className="form-group"><label htmlFor={`rating-note-${review.id}`}><Text message="Decision note"/></label><textarea id={`rating-note-${review.id}`} name="reviewNote" required/></div><button className="button success" name="status" value="UPHELD"><Check aria-hidden="true"/><Text message="Uphold review"/></button><button className="button danger" name="status" value="REMOVED"><X aria-hidden="true"/><Text message="Remove review"/></button></form></WorkspaceTaskDialog>:<p>{review.review_note}</p>}</div></article>):null}
      {!rows.length?<div className="empty-state"><Text message="No records match this queue."/></div>:null}
    </div>
    <Pagination path="/admin/reviews" query={{tab,q:query.q,status}} page={result.page} pageCount={result.pageCount} total={result.total}/>
  </div>;
}
