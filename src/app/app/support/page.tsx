export const metadata={"title":"Your support conversations","description":"Get help with your Loadgistic account and transport operations.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';
import {supportCategoryName} from '@/lib/support-policy.js';

import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BadgeCheck, CircleHelp, Headphones, History, MessageCircle, MessagesSquare, PackageSearch, Plus, Satellite, Truck, UserRound } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getOpenMemberSupportConversation, getSupportConversation, getSupportTrackingPreview, listMemberSupportConversations } from '@/lib/support.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { SupportThread } from '@/components/support-thread';
import { SupportWriteForm } from '@/components/support-write-form';
import { Pagination } from '@/components/pagination';
import { StatusPill } from '@/components/status-pill';
import { supportTrackingContextInput,supportTrackingPreview } from '@/lib/support/tracking-context';
import { memberSupportHref,memberSupportPage } from '@/lib/support-history.js';
import styles from './member-support.module.css';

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
  const contextInput=supportTrackingContextInput.safeParse({trackingSession:query.trackingSession,trackingShipment:query.trackingShipment,trackingCase:query.trackingCase});
  const requestedTracking=query.new==='1'&&(query.trackingSession!==undefined||query.trackingShipment!==undefined||query.trackingCase!==undefined);
  const preview=requestedTracking&&contextInput.success?supportTrackingPreview.safeParse(await getSupportTrackingPreview(user,contextInput.data)):null;
  const shipment=preview?.success?preview.data:null;
  const selectedCategory=categories.some(category=>category.value===query.category)?query.category:'ACCOUNT';
  let conversation:any=null;
  try {
    conversation=query.conversation?await getSupportConversation(user,query.conversation,{beforeMessageId:query.before}):null;
  } catch(error) {
    if(['NOT_FOUND','INVALID_SUPPORT_CURSOR'].includes(String((error as Error)?.message)))notFound();
    throw error;
  }
  const [result,open]=conversation?[null,null]:await Promise.all([
    listMemberSupportConversations(user,{page:query.page,pageSize:10,status:'CLOSED'}),
    getOpenMemberSupportConversation(user),
  ]);
  const viewingHistory=Boolean(query.conversation&&conversation?.status==='CLOSED');
  const page=memberSupportPage(String(result?.page||query.page||''));
  const wantsNew=query.new==='1';
  const showStart=wantsNew&&!open&&!conversation&&(!requestedTracking||Boolean(shipment));
  const action=conversation||showStart
    ? <Link className="button secondary icon-button-label" href={memberSupportHref({page})}><ArrowLeft aria-hidden="true"/><Text message="Support home"/></Link>
    : undefined;

  return <div className={`page support-page ${styles.member}`}>
    <PageHeader icon={Headphones} title={<Text message="Support"/>} subtitle={viewingHistory?<Text message="Past chat"/>:conversation?<Text message="Your conversation"/>:<Text message="Get help from Loadgistic."/>} action={action}/>
    <Flash error={query.error} success={viewingHistory?undefined:query.success}/>
    {requestedTracking&&!shipment&&<p className="alert error" role="alert"><Text message="This shipment is unavailable. Open Tracking to try again."/></p>}
    {shipment?.trackingCase&&<p className="permission-note"><Text message="Support case reference"/> · <code>{shipment.trackingCase}</code></p>}
    {conversation?<SupportThread conversation={conversation} user={user} canClose memberPage={page}/>:showStart?<SupportWriteForm className="form-card support-start-form" action="/api/support/conversations" checkHref={memberSupportHref({page})}>
      {page?<input type="hidden" name="page" value={page}/>:null}
      {shipment&&contextInput.success?<div className="support-tracking-context"><PackageSearch aria-hidden="true"/><div><small><Text message="Shipment & tracking"/></small><strong>{shipment.reference}</strong></div><input type="hidden" name="category" value="LOAD_TRACKING"/>{contextInput.data.trackingSession&&<input type="hidden" name="trackingSession" value={contextInput.data.trackingSession}/>} {contextInput.data.trackingShipment&&<input type="hidden" name="trackingShipment" value={contextInput.data.trackingShipment}/>} {shipment.trackingCase&&<input type="hidden" name="trackingCase" value={shipment.trackingCase}/>}</div>:<fieldset>
        <legend><span className="step-number">1</span><Text message="Choose a topic"/></legend>
        <div className="support-category-grid">{categories.map(category=>{const Icon=category.icon;return <label key={category.value}><input type="radio" name="category" value={category.value} defaultChecked={category.value===selectedCategory}/><span><Icon aria-hidden="true"/><strong><Text message={category.label}/></strong></span></label>;})}</div>
      </fieldset>}
      <div className="form-group"><label htmlFor="support-message">{!shipment&&<span className="step-number">2</span>}<Text message="What do you need?"/></label><Localized as="textarea" copy={["placeholder"]} id="support-message" name="body" maxLength={2000} rows={4} required placeholder="Describe the problem"/></div>
    </SupportWriteForm>:<section className="support-member-home">
      {open?<article className="support-active-chat"><div className="support-active-icon"><MessagesSquare aria-hidden="true"/></div><div><span className="meta"><Text message="Active chat"/></span><h2><Text message={supportCategoryName(open.category)}/></h2><p>{open.last_message_preview||<Text message="Waiting for the conversation to begin."/>}</p><small>{open.assigned_agent_name?<><Text message="Assigned to"/> {open.assigned_agent_name}</>:<Text message="Waiting for an available support agent"/>}</small></div><StatusPill status={open.status}/><Link className="button icon-button-label" href={memberSupportHref({conversation:open.id,page})}><MessageCircle aria-hidden="true"/><Text message="Continue chat"/></Link></article>:<article className="support-new-chat-card"><div className="support-active-icon"><Headphones aria-hidden="true"/></div><div><h2><Text message="How can we help?"/></h2><p><Text message="Choose one topic and send one clear message."/></p></div><Link className="button icon-button-label" href={memberSupportHref({start:true,page})}><Plus aria-hidden="true"/><Text message="New chat"/></Link></article>}
      {open?<p className="support-one-chat-note"><MessageCircle aria-hidden="true"/><Text message={shipment?"You already have an active chat. End it to start a separate request for this shipment.":"One active chat at a time. End it when the issue is finished."}/></p>:null}
    </section>}
    {!showStart&&result?.items.length?<section className="support-history"><h2 className="panel-heading"><History aria-hidden="true"/><Text message="Past chats"/></h2><div className="support-conversation-list member-support-list">{result.items.map((item:any)=><article key={item.id}><Link href={memberSupportHref({conversation:item.id,page})}><MessageCircle aria-hidden="true"/><span><strong><Text message={supportCategoryName(item.category)}/></strong><small>{item.last_message_preview||<Text message="No message preview"/>}</small><small><DisplayDate value={item.updated_at} time/> · {item.message_count} {item.message_count===1?<Text message="message"/>:<Text message="messages"/>}</small></span><StatusPill status={item.status}/></Link></article>)}</div></section>:null}
    {!showStart&&result&&result.pageCount>1?<Pagination path="/app/support" query={{}} page={result.page} pageCount={result.pageCount} total={result.total}/>:null}
    <p className="support-safety-note"><Headphones aria-hidden="true"/><Text message="Support never asks for passwords, PINs, or one-time codes."/></p>
  </div>;
}
