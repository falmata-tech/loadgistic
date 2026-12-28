export const metadata={"title":"Items needing attention","description":"Review platform issues that need a staff decision or follow-up.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';
import Link from 'next/link';
import {ArrowLeft,Bell,CheckCircle2,Clock3,FileCheck,Headphones,MailWarning,ShieldCheck} from 'lucide-react';
import {redirect} from 'next/navigation';
import {requireUser} from '@/lib/auth';
import {hasPlatformPermission} from '@/lib/platform-admin.js';
import {staffWorkExceptions,staffWorkHref} from '@/lib/platform-admin/staff-work';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import {continuityReviewRow} from '@/lib/tracking-sessions/continuity-view';
import {PageHeader} from '@/components/page-header';
import {Text} from '@/components/localization';
import {StatusPill} from '@/components/status-pill';

const labels={DOCUMENT:'Overdue document review',SUPPORT:'Support waiting for assignment',DELIVERY:'Tracking invitation failed',PRIVACY:'Deletion review due'};
const icons={DOCUMENT:FileCheck,SUPPORT:Headphones,DELIVERY:MailWarning,PRIVACY:ShieldCheck};

async function trackingAttention(actorId:string) {
 // The review queue orders pending decisions and holds before resolved cases.
 // Page one can establish whether work is open, but cannot give a total.
 try {
  const {data,error}=await createSupabaseAdminClient().rpc('tracking_continuity_review_queue',{
   actor_user_id:actorId,requested_page:1,
  });
  const rows=continuityReviewRow.array().max(20).safeParse(data);
  if(error||!rows.success)return 'UNAVAILABLE';
  if(rows.data.some(row=>row.reviewState==='NEEDS_REVIEW'))return 'NEEDS_REVIEW';
  if(rows.data.some(row=>row.reviewState==='ON_HOLD'))return 'ON_HOLD';
  return null;
 } catch {
  return 'UNAVAILABLE';
 }
}

export default async function StaffAttentionPage(){
 const user=await requireUser(['ADMIN','SUPPORT'],{allowLimited:true});
 if(!['TRUST','SUPPORT','OPERATIONS'].some(permission=>hasPlatformPermission(user,permission)))redirect('/support');
 const [items,tracking]=await Promise.all([
  staffWorkExceptions(user.id),
  hasPlatformPermission(user,'TRUST')?trackingAttention(user.id):null,
 ]);
 const home=user.role==='ADMIN'?{href:'/admin',label:'Dashboard'}:hasPlatformPermission(user,'SUPPORT')?{href:'/support',label:'Support'}:hasPlatformPermission(user,'OPERATIONS')?{href:'/admin/operations',label:'Operations'}:{href:'/admin/reviews',label:'Reviews'};
 return <div className="page stack">
  <PageHeader icon={Bell} title={<Text message="Needs attention"/>} action={<Link href={home.href} className="button secondary"><ArrowLeft aria-hidden="true"/><Text message={home.label}/></Link>}/>
  {items.length===0&&!tracking&&<div className="empty-state"><CheckCircle2 aria-hidden="true"/><strong><Text message="There are no urgent cases in your work areas."/></strong></div>}
  {tracking&&<article className="card staff-attention-case">
   <span className="staff-case-icon"><ShieldCheck aria-hidden="true"/></span>
   <div className="stack">
    <div><strong><Text message="Tracking interruption reviews"/></strong>{' '}
     {tracking!=='UNAVAILABLE'&&<span className="status orange"><Text message={tracking==='NEEDS_REVIEW'?'Needs review':'New work on hold'}/></span>}
    </div>
    {tracking==='UNAVAILABLE'&&<p role="alert"><Text message="Could not load tracking interruption reviews."/></p>}
    <div><Link className="button secondary small" href="/admin/reviews/tracking"><Text message="Open"/></Link></div>
   </div>
  </article>}
  {items.map(item=>{
   const href=staffWorkHref(item,user.role);
   const Icon=icons[item.kind];
   return <article key={item.kind+item.id} className="card staff-attention-case">
    <span className="staff-case-icon"><Icon aria-hidden="true"/></span><div className="stack">
    <div><strong><Text message={labels[item.kind]}/></strong> <StatusPill status={item.status}/></div>
    {(item.kind==='DOCUMENT'||item.kind==='DELIVERY')?<p>{item.label}</p>:null}
    <time className="meta staff-case-time" dateTime={item.due_at}><Clock3 aria-hidden="true"/><DisplayDate value={item.due_at} time timeZone="Africa/Addis_Ababa"/> EAT</time>
    <div><Link className="button secondary small" prefetch={false} href={href}><Text message="Open"/></Link></div>
    </div>
   </article>;
  })}
 </div>;
}
