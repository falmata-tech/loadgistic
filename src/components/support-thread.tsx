import {DisplayDate} from '@/components/display-date';

import {supportCategoryName} from '@/lib/support-policy.js';
import {Localized,Text} from '@/components/localization';
import Link from 'next/link';
import { CheckCircle2, ExternalLink, Headphones, PackageSearch, Paperclip, Send, UserRound } from 'lucide-react';
import { StatusPill } from './status-pill';
import { SupportAutoScroll, SupportRefresh } from './support-refresh';
import {SupportHistoryNav} from './support-history-nav';
import {ChatReadReceipts,ChatMessageSeen,ChatTeamJoined} from './chat-read-receipts';
import {WorkspaceTaskDialog} from './workspace-task-dialog';
import {memberSupportHref,memberSupportPage} from '@/lib/support-history.js';
import {SupportWriteForm} from '@/components/support-write-form';

export function SupportThread({ conversation, user, canClose=false,returnTo,memberPage }:{
  conversation:any;
  user:any;
  canClose?:boolean;
  returnTo?:string;
  memberPage?:string;
}) {
  const open=conversation.status!=='CLOSED';
  const messageContainerId=`support-messages-${conversation.id}`;
  const team=user.role==='SUPPORT'||user.role==='ADMIN';
  const page=memberSupportPage(memberPage);
  const context=team&&returnTo?`?${new URLSearchParams({returnTo})}`:!team&&page?`?${new URLSearchParams({page})}`:'';
  const threadHref=team?`/support/${conversation.id}${context}`:memberSupportHref({conversation:conversation.id,page});
  const tracking=conversation.trackingContext;
  const closeResult=conversation.closeResult;
  return <ChatReadReceipts endpoint={`/api/support/conversations/${conversation.id}/read`} chatKey={`SUPPORT:${conversation.id}`}><Localized as="section" copy={["aria-label"]} className="support-thread" aria-label="Support conversation">
    <SupportRefresh endpoint={`/api/support/updates?conversation=${conversation.id}`} enabled={open&&!conversation.history_before}/>
    <SupportAutoScroll containerId={messageContainerId} lastMessageId={conversation.messages.at(-1)?.id} atStart={Boolean(conversation.history_before)}/>
    <header className="support-thread-header" data-chat-presence>
      <div className="section-heading-icon"><Headphones aria-hidden="true"/><div><h2><Text message={supportCategoryName(conversation.category)}/></h2>{(open||conversation.assigned_agent_name)&&<p className="meta">{conversation.assigned_agent_name?<><Text message="Assigned to"/> {conversation.assigned_agent_name}</>:<Text message="Waiting for the next available agent"/>}</p>}</div></div>
      {open&&<StatusPill status={conversation.status}/>}
      <ChatTeamJoined/>
    </header>
    {tracking&&<section className="support-tracking-context"><PackageSearch aria-hidden="true"/><div><small><Text message="Linked shipment"/></small><strong>{tracking.reference}</strong>{tracking.trackingCase&&<small><Text message="Support case reference"/> · <code>{tracking.trackingCase}</code></small>}</div>{tracking.status==='PENDING_PROVIDER'?<span className="status"><Text message="Waiting for provider"/></span>:<StatusPill status={tracking.status}/>} {team&&tracking.operationsShipmentId&&<Link className="button secondary small" href={`/admin/operations/tracking/${tracking.operationsShipmentId}`}><ExternalLink aria-hidden="true"/><Text message="Open shipment record"/></Link>}</section>}
    {!open&&<section className="support-closed-note support-close-result" role="status"><CheckCircle2 aria-hidden="true"/><div><strong><Text message="Conversation closed"/></strong>{closeResult?.endedBy&&<small><Text message={closeResult.endedBy==='MEMBER'?"Closed by the customer":"Closed by Loadgistic Support"}/>{closeResult.endedAt&&<> · <DisplayDate value={closeResult.endedAt} time/></>}</small>}{closeResult?.resolution&&<p>{closeResult.resolution}</p>}</div>{!team&&<Link className="button secondary small" href="/app/support?new=1"><Text message="New chat"/></Link>}</section>}
    <SupportHistoryNav conversation={conversation} basePath={threadHref}/>
    <div className="support-messages" id={messageContainerId} aria-live="polite">
      {conversation.messages.map((message:any)=>{
        const mine=message.sender_user_id===user.id;
        const fromCustomer=message.sender_role!=='SUPPORT'&&message.sender_role!=='ADMIN';
        return <article className={`support-message ${mine?'mine':''}`} key={message.id} data-chat-sequence={message.sequence}>
          <div className="support-message-sender">{fromCustomer?<UserRound aria-hidden="true"/>:<Headphones aria-hidden="true"/>}<strong>{mine?<Text message="You"/>:fromCustomer?conversation.customer_name:<Text message="Loadgistic Support"/>}</strong></div>
          <p>{message.body}</p>
          {message.attachment_id?<a className="support-attachment" href={`/api/support/conversations/${conversation.id}/attachments/${message.attachment_id}`}><Paperclip aria-hidden="true"/>{message.attachment_name}</a>:null}
          <time dateTime={message.created_at}><DisplayDate value={message.created_at} time/></time>
          {mine?<ChatMessageSeen sequence={message.sequence}/>:null}
        </article>;
      })}
    </div>
    {open?<SupportWriteForm className="support-composer" attachment action={`/api/support/conversations/${conversation.id}/messages${context}`} checkHref={threadHref} sequence={conversation.history_before?null:Math.max(0,...conversation.messages.map((message:{sequence:number})=>Number(message.sequence)||0))}>
      <label htmlFor="support-reply"><Send aria-hidden="true"/><Text message="Message"/></label>
      <Localized as="textarea" copy={["placeholder"]} id="support-reply" name="body" maxLength={2000} rows={3} required placeholder="Type your message"/>
      <label className="support-file-field"><Paperclip aria-hidden="true"/><span><Text message="Attachment "/><small><Text message="(optional JPG, PNG, WebP or PDF, up to 4 MB)"/></small></span><input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf"/></label>
    </SupportWriteForm>:null}
    {canClose&&open?<div className="support-close-action">{team?<WorkspaceTaskDialog title="Close conversation" triggerLabel="Close conversation" icon={<CheckCircle2 aria-hidden="true"/>}><form className="stack" action={`/api/support/conversations/${conversation.id}/close${context}`} method="post"><div className="form-group"><label htmlFor="support-closing-note"><Text message="Closing note for the customer"/></label><Localized as="textarea" id="support-closing-note" name="resolution" maxLength={500} required rows={4} copy={['placeholder']} placeholder="Summarize the outcome or next step"/></div><button className="button"><Text message="Send note and close"/></button></form></WorkspaceTaskDialog>:<form action={`/api/support/conversations/${conversation.id}/close${context}`} method="post"><button className="button secondary small"><CheckCircle2 aria-hidden="true"/><Text message="End chat"/></button></form>}</div>:null}
  </Localized></ChatReadReceipts>;
}
