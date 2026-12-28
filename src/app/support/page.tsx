export const metadata={"title":"Staff workspace","description":"Open the support and platform work assigned to your current permissions.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';

import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import {NavigationLink} from '@/components/navigation-link';
import {redirect,notFound} from 'next/navigation';
import { CheckCircle2, Clock3, Headphones, Inbox, PauseCircle, PlayCircle, UserCheck } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { listSupportInbox } from '@/lib/support.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { Pagination } from '@/components/pagination';
import { StatusPill } from '@/components/status-pill';
import { SupportRefresh } from '@/components/support-refresh';
import {supportCategoryName} from '@/lib/support-policy.js';
import {teamQueuePath,teamConversationHref} from '@/lib/team-navigation.js';
import {supportRevisionTag} from '@/lib/support-polling.js';
import {selectedStaffRows,staffQueueTarget} from '@/lib/platform-admin/staff-work';

const views=[
  {id:'ASSIGNED',label:'Mine',icon:UserCheck,count:'assigned'},
  {id:'WAITING',label:'Waiting',icon:Clock3,count:'waiting'},
  {id:'CLOSED',label:'Closed',icon:CheckCircle2,count:'closed'}
] as const;

export default async function SupportInboxPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const user=await requireUser(['SUPPORT'],{allowLimited:true});
  if(!user.can_manage_support){if(user.can_manage_customers||user.can_manage_operations)redirect('/admin/operations');if(user.can_manage_trust)redirect('/admin/reviews');return <div className="page support-page"><PageHeader icon={Headphones} title={<Text message="Support"/>}/><p><Text message="Contact a platform administrator for staff access."/></p></div>;}
  const query=await searchParams;
  const requested=String(query.view||'ASSIGNED').toUpperCase();
  const view=views.some(item=>item.id===requested)?requested:'ASSIGNED';
  const focused=view==='WAITING'&&query.attention!==undefined;
  const target=focused?await staffQueueTarget(user.id,'SUPPORT',query.attention,15):null;
  const result:any=await listSupportInbox(user,view,{page:focused?target?.page??1:query.page,pageSize:15});
  // Poll the same full page the inbox endpoint signs, even in the focused view.
  const rows=focused?selectedStaffRows(result.items,target):result.items;
  const available=Boolean(result.agent?.available);
  const returnTo=teamQueuePath('support',user.role,{view,page:result.page});

  return <div className="page support-page">
    <SupportRefresh endpoint={`/api/support/updates?view=${view}&page=${result.page}`} initialRevision={supportRevisionTag(result)}/>
    <PageHeader icon={Headphones} title={<Text message="Support"/>}
      action={<Link href="/admin/attention" className="button secondary small"><Text message="Needs attention"/></Link>}/>
    <Flash error={query.error} success={query.success}/>
    <section className="support-agent-strip">
      <span className={`live-dot ${available?'':'off'}`} aria-hidden="true"/>
      <div><strong>{available?<Text message="Available"/>:<Text message="Paused"/>}</strong><small>{result.agent.open_count}<Text message=" assigned"/></small></div>
      <form action="/api/support/availability" method="post"><input type="hidden" name="returnTo" value={returnTo}/>{!available?<input type="hidden" name="available" value="on"/>:null}<Localized as="button" copy={['title']} className={`button ${available?'secondary':''}`} title={available?'Pause new assignments':'Take new conversations'}>{available?<><PauseCircle aria-hidden="true"/><Text message="Pause new chats"/></>:<><PlayCircle aria-hidden="true"/><Text message="Accept new chats"/></>}</Localized></form>
    </section>
    <Localized as="nav" copy={["aria-label"]} className="support-tabs" data-navigation-tabs="" aria-label="Support queue">
      {views.map(item=>{const Icon=item.icon;return <NavigationLink className={view===item.id?'active':''} href={`/support?view=${item.id}`} key={item.id} aria-current={view===item.id?'page':undefined}><Icon aria-hidden="true"/><Text message={item.label}/><strong>{result.counts[item.count]}</strong></NavigationLink>;})}
    </Localized>
    <section className="support-conversation-list">
      {rows.map((item:any)=><article key={item.id}>
        {item.status==='WAITING'?<div className="support-conversation-main">
          <span className="support-avatar">{item.customer_name.split(' ').slice(0,2).map((part:string)=>part[0]).join('')}</span>
          <span><strong>{item.customer_name}</strong><small>{item.customer_workspace_name}</small><small><Text message={supportCategoryName(item.category)}/> · <DisplayDate value={item.last_message_at} time/></small></span>
        </div>:<Link className="support-conversation-main" href={teamConversationHref('support',item.id,returnTo)}>
          <span className="support-avatar">{item.customer_name.split(' ').slice(0,2).map((part:string)=>part[0]).join('')}</span>
          <span><strong>{item.customer_name}</strong><small>{item.customer_workspace_name}</small><small><Text message={supportCategoryName(item.category)}/> · <DisplayDate value={item.last_message_at} time/></small></span>
        </Link>}
        <StatusPill status={item.status}/>
        {item.status==='WAITING'?(item.can_claim===true?<form action={`/api/support/conversations/${item.id}/claim`} method="post"><input type="hidden" name="returnTo" value={returnTo}/><button className="button small"><UserCheck aria-hidden="true"/><Text message="Take this chat"/></button></form>:null):<Link className="button secondary small" href={teamConversationHref('support',item.id,returnTo)}><Inbox aria-hidden="true"/><Text message="Open"/></Link>}
      </article>)}
    </section>
    {focused&&!rows.length?<p role="status"><Text message="This selection is no longer available in this workspace."/></p>:null}
    {!focused&&!result.items.length?<div className="empty-state"><Inbox aria-hidden="true"/><strong>{view==='WAITING'?<Text message="No customers waiting."/>:view==='CLOSED'?<Text message="No closed conversations yet."/>:<Text message="Your inbox is clear."/>}</strong><span>{view==='ASSIGNED'&&available?<Text message="New requests assign automatically when they arrive."/>:<Text message="Choose another queue."/>}</span></div>:null}
    {focused?<div><Link className="button secondary small" href={returnTo}><Inbox aria-hidden="true"/><Text message="Inbox"/></Link></div>:
     <Pagination path="/support" query={{view}} page={result.page} pageCount={result.pageCount} total={result.total}/>}
  </div>;
}
