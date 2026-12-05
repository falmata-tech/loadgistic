export const metadata={"title":"Your support conversations","description":"Get help with your Loadgistic account and transport operations.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';
import {supportCategoryName} from '@/lib/support-policy.js';

import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BadgeCheck, CircleHelp, Headphones, History, MessageCircle, MessagesSquare, PackageSearch, Plus, Satellite, Send, Truck, UserRound } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getOpenMemberSupportConversation, getSupportConversation, listMemberSupportConversations } from '@/lib/support.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { SupportThread } from '@/components/support-thread';
import { Pagination } from '@/components/pagination';
import { StatusPill } from '@/components/status-pill';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';
import { trackingSessionId } from '@/lib/tracking-sessions/contracts';
import { sessionContinuityCase } from '@/lib/tracking-sessions/continuity-view';

const categories=[
  {value:'ACCOUNT',label:'Account',icon:UserRound},
  {value:'VERIFICATION',label:'Verification',icon:BadgeCheck},
  {value:'LOAD_TRACKING',label:'Shipment & tracking',icon:PackageSearch},
  {value:'CAPACITY',label:'Capacity',icon:Truck},
  {value:'GPS_SETUP',label:'GPS device setup',icon:Satellite},
  {value:'OTHER',label:'Other',icon:CircleHelp}
];


export default async function MemberSupportPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const user=await requireUser(['TRANSPORTER','DRIVER','CUSTOMER','SHIPPER','RECEIVER'],{allowLimited:true});
  const query=await searchParams;
  const sessionId=trackingSessionId.safeParse(query.trackingSession);
  const caseId=trackingSessionId.safeParse(query.trackingCase);
  let caseReference='';
  if(sessionId.success&&caseId.success){
    const {data}=await createSupabaseAdminClient().rpc('tracking_continuity_session_case',{
      actor_user_id:user.id,target_session_id:sessionId.data,
    });
    const review=sessionContinuityCase.safeParse(data);
    if(review.success&&review.data.id===caseId.data)caseReference=review.data.id;
  }
  const selectedCategory=categories.some(category=>category.value===query.category)?query.category:'ACCOUNT';
  const result:any=await listMemberSupportConversations(user,{page:query.page,pageSize:10,status:'CLOSED'});
  const open:any=await getOpenMemberSupportConversation(user);
  let conversation:any=null;
  try {
    conversation=query.conversation?await getSupportConversation(user,query.conversation,{beforeMessageId:query.before}):null;
  } catch(error) {
    if(['NOT_FOUND','INVALID_SUPPORT_CURSOR'].includes(String((error as Error)?.message)))notFound();
    throw error;
  }
  const viewingHistory=Boolean(query.conversation&&conversation?.status==='CLOSED');
  const wantsNew=query.new==='1';
  const showStart=wantsNew&&!open&&!conversation;
  const action=conversation||showStart
    ? <Link className="button secondary icon-button-label" href="/app/support"><ArrowLeft aria-hidden="true"/><Text message="Support home"/></Link>
    : undefined;

  return <div className="page support-page">
    <PageHeader icon={Headphones} title={<Text message="Support"/>} subtitle={viewingHistory?'Past chat':conversation?'Your conversation':'Get help from Loadgistic.'} action={action}/>
    <Flash error={query.error} success={query.success}/>
    {caseReference&&<p className="permission-note"><Text message="Support case reference"/> · <code>{caseReference}</code></p>}
    {conversation?<SupportThread conversation={conversation} user={user} canClose/>:showStart?<form className="form-card support-start-form" action="/api/support/conversations" method="post">
      <fieldset>
        <legend><span className="step-number">1</span><Text message="Choose a topic"/></legend>
        <div className="support-category-grid">{categories.map(category=>{const Icon=category.icon;return <label key={category.value}><input type="radio" name="category" value={category.value} defaultChecked={category.value===selectedCategory}/><span><Icon aria-hidden="true"/><strong><Text message={category.label}/></strong></span></label>;})}</div>
      </fieldset>
      <div className="form-group"><label htmlFor="support-message"><span className="step-number">2</span><Send aria-hidden="true"/><Text message="What do you need?"/></label><Localized as="textarea" copy={["placeholder"]} id="support-message" name="body" maxLength={2000} rows={5} required placeholder="Describe the problem" defaultValue={caseReference?`Tracking interruption ${caseReference}\n`:undefined}/></div>
      <button className="button icon-button-label"><Send aria-hidden="true"/><Text message="Send to support"/></button>
    </form>:<section className="support-member-home">
      {open?<article className="support-active-chat"><div className="support-active-icon"><MessagesSquare aria-hidden="true"/></div><div><span className="meta"><Text message="Active chat"/></span><h2><Text message={supportCategoryName(open.category)}/></h2><p>{open.last_message_preview||'Waiting for the conversation to begin.'}</p><small>{open.assigned_agent_name?<><Text message="Assigned to"/> {open.assigned_agent_name}</>:<Text message="Waiting for an available support agent"/>}</small></div><StatusPill status={open.status}/><Link className="button icon-button-label" href={`/app/support?conversation=${open.id}`}><MessageCircle aria-hidden="true"/><Text message="Continue chat"/></Link></article>:<article className="support-new-chat-card"><div className="support-active-icon"><Headphones aria-hidden="true"/></div><div><h2><Text message="How can we help?"/></h2><p><Text message="Choose one topic and send one clear message."/></p></div><Link className="button icon-button-label" href="/app/support?new=1"><Plus aria-hidden="true"/><Text message="New chat"/></Link></article>}
      {open?<p className="support-one-chat-note"><MessageCircle aria-hidden="true"/><Text message="One active chat at a time. End it when the issue is finished."/></p>:null}
    </section>}
    {!conversation&&!showStart&&result.items.length?<section className="support-history"><h2 className="panel-heading"><History aria-hidden="true"/><Text message="Past chats"/></h2><div className="support-conversation-list member-support-list">{result.items.map((item:any)=><article key={item.id}><Link href={`/app/support?conversation=${item.id}`}><MessageCircle aria-hidden="true"/><span><strong><Text message={supportCategoryName(item.category)}/></strong><small>{item.last_message_preview||'No message preview'}</small><small><DisplayDate value={item.updated_at} time/> · {item.message_count} {item.message_count===1?<Text message="message"/>:<Text message="messages"/>}</small></span><StatusPill status={item.status}/></Link></article>)}</div></section>:null}
    {!conversation&&!showStart&&result.pageCount>1?<Pagination path="/app/support" query={{}} page={result.page} pageCount={result.pageCount} total={result.total}/>:null}
    <p className="support-safety-note"><Headphones aria-hidden="true"/><Text message="Support never asks for passwords, PINs, or one-time codes."/></p>
  </div>;
}
