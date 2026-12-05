import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DisplayDate } from '@/components/display-date';
import { PageHeader } from '@/components/page-header';
import { Text } from '@/components/localization';
import { TrackingContinuityReview } from '@/components/tracking-continuity-review';
import { requireUser } from '@/lib/auth';
import { hasPlatformPermission } from '@/lib/platform-admin.js';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';
import { continuityReviewRow } from '@/lib/tracking-sessions/continuity-view';
import styles from '@/app/admin/admin-presentation.module.css';

export const metadata = { title: 'Tracking interruption reviews', robots: { index: false, follow: false } };

const stateLabels = {
  NEEDS_REVIEW: 'Needs review', DISMISSED: 'Dismissed', ON_HOLD: 'New work on hold', RESTORED: 'Access restored',
};

export default async function TrackingContinuityReviewPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser(['ADMIN', 'SUPPORT'], { allowLimited: true });
  if (!hasPlatformPermission(user, 'TRUST')) redirect('/support');
  const { page: rawPage } = await searchParams;
  const page = rawPage && /^[1-9]\d{0,3}$/.test(rawPage) ? Number(rawPage) : 1;
  const { data, error } = await createSupabaseAdminClient().rpc('tracking_continuity_review_queue', {
    actor_user_id: user.id, requested_page: page,
  });
  const rows = continuityReviewRow.array().max(20).safeParse(data);

  return <section className="page stack">
    <PageHeader title={<Text message="Tracking interruption reviews" />}
      action={<Link className="button secondary" href="/admin/reviews"><Text message="Review Center" /></Link>} />
    {error || !rows.success ? <p role="alert"><Text message="Could not load tracking interruption reviews." /></p> : <>
      {rows.data.length === 0 && <p className="empty-state"><Text message="No tracking interruption reviews on this page." /></p>}
      {rows.data.map(row => <article className={`admin-review-row ${styles.reviewRow} ${styles.continuityReview}`} key={`${row.id}:${row.reviewState}`}>
        <header>
          <h2>{row.reference}</h2>
          <span className={row.reviewState === 'ON_HOLD' || row.reviewState === 'NEEDS_REVIEW' ? 'status orange' : 'status'}>
            <Text message={stateLabels[row.reviewState]} />
          </span>
        </header>
        <div className="admin-review-body">
          <p>{row.reportingWindowMinutes} <Text message="minutes without a GPS update" /></p>
          <dl>
            {row.vehicleNumber && <div><dt><Text message="Vehicle number" /></dt><dd>{row.vehicleNumber}</dd></div>}
            <div><dt><Text message="Reporting deadline" /></dt><dd><DisplayDate value={row.deadlineAt} time /></dd></div>
            {row.recoveredAt && <div><dt><Text message="GPS reporting resumed" /></dt><dd><DisplayDate value={row.recoveredAt} time /></dd></div>}
          </dl>
          {row.reviewReason && <p>{row.reviewReason}</p>}
          <small><Text message="Support case reference" /> · <code>{row.id}</code></small>
          <TrackingContinuityReview caseId={row.id} state={row.reviewState} />
        </div>
      </article>)}
      <div className="actions">
        {page > 1 && <Link className="button secondary" href={`/admin/reviews/tracking?page=${page - 1}`}><Text message="Previous" /></Link>}
        {rows.data.length === 20 && <Link className="button secondary" href={`/admin/reviews/tracking?page=${page + 1}`}><Text message="Next" /></Link>}
      </div>
    </>}
  </section>;
}
