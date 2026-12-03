import Link from 'next/link';
import {ArrowLeft,Bell,CheckCircle2,Clock3,FileCheck,Headphones,MailWarning,ShieldCheck} from 'lucide-react';
import {redirect} from 'next/navigation';
import {requireUser} from '@/lib/auth';
import {hasPlatformPermission} from '@/lib/platform-admin.js';
import {staffWorkExceptions} from '@/lib/platform-admin/staff-work';
import {PageHeader} from '@/components/page-header';
import {Text} from '@/components/localization';
import {StatusPill} from '@/components/status-pill';

const caseTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Addis_Ababa',dateStyle:'medium',timeStyle:'short'});
const labels={DOCUMENT:'Overdue document review',SUPPORT:'Support waiting for assignment',DELIVERY:'Tracking invitation failed',PRIVACY:'Deletion review due'};
const icons={DOCUMENT:FileCheck,SUPPORT:Headphones,DELIVERY:MailWarning,PRIVACY:ShieldCheck};
export default async function StaffAttentionPage(){
 const user=await requireUser(['ADMIN','SUPPORT'],{allowLimited:true});
 if(!['TRUST','SUPPORT','OPERATIONS'].some(permission=>hasPlatformPermission(user,permission)))redirect('/support');
 const items=await staffWorkExceptions(user.id);
 const home=user.role==='ADMIN'?{href:'/admin',label:'Dashboard'}:hasPlatformPermission(user,'SUPPORT')?{href:'/support',label:'Support'}:hasPlatformPermission(user,'OPERATIONS')?{href:'/admin/operations',label:'Operations'}:{href:'/admin/reviews',label:'Reviews'};
 return <div className="page stack">
  <PageHeader icon={Bell} title={<Text message="Needs attention"/>} action={<Link href={home.href} className="button secondary"><ArrowLeft aria-hidden="true"/><Text message={home.label}/></Link>}/>
  {items.length===0&&<div className="empty-state"><CheckCircle2 aria-hidden="true"/><strong><Text message="There are no urgent cases in your work areas."/></strong></div>}
  {items.map(item=>{
   const href=item.kind==='DOCUMENT'?'/admin/reviews?tab=documents&status=PENDING&q='+encodeURIComponent(item.label)
    :item.kind==='SUPPORT'?(user.role==='ADMIN'?'/admin/support?view=WAITING':'/support?view=WAITING')
    :item.kind==='DELIVERY'?'/admin/operations/tracking/'+item.related_id
    :'/admin/privacy#case-'+item.id;
   const Icon=icons[item.kind];
   return <article key={item.kind+item.id} className="card staff-attention-case">
    <span className="staff-case-icon"><Icon aria-hidden="true"/></span><div className="stack">
    <div><strong><Text message={labels[item.kind]}/></strong> <StatusPill status={item.status}/></div>
    {(item.kind==='DOCUMENT'||item.kind==='DELIVERY')?<p>{item.label}</p>:null}
    <time className="meta staff-case-time" dateTime={item.due_at}><Clock3 aria-hidden="true"/>{caseTime.format(new Date(item.due_at))} EAT</time>
    <div><Link className="button secondary small" href={href}><Text message="Open"/></Link></div>
    </div>
   </article>;
  })}
 </div>;
}
