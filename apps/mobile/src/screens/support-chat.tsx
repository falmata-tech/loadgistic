import {formatDeviceDate} from '../localization/device-date';
import { AppLink } from '../components/app-link';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useAccount } from '../session/provider';
import {ApiError} from '../api/response';
import { useAccountQuery } from '../hooks/account-query';
import { useLanguage } from '../localization/provider';
import { useForegroundRefresh } from '../hooks/foreground-refresh';
import { type SupportThread, supportHistoryPage, supportTopic } from '../api/support';
import { Page, Title, Copy, Card, Field, Button, ErrorText, palette, LoadingSkeleton } from '../components/ui';
import {useChatReadReceipts} from '../hooks/chat-read-receipts';
import {ChatMessageReceipt} from '../components/chat-message-receipt';
import { FilePicker, PrivateFile, uploadBody, useFileSelection } from '../components/private-file';
import { statusLabel } from '../api/tracking';
import {ConfirmationButton} from '../components/confirmation-button';
export default function SupportChatScreen() {
 const account = useAccount(), params = useLocalSearchParams<{ id: string; page?:string }>();
 if (account.busy) return <Page><LoadingSkeleton layout="detail" /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 const historyPage=supportHistoryPage(params.page);
 if (typeof params.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(params.id)) return <Page><Title message={"Chat unavailable"}/><SupportBack historyPage={historyPage}/></Page>;
 return <MemberThread key={`${account.session.user.id}:${params.id}`} id={params.id} historyPage={historyPage} />;
}
function SupportBack({historyPage}:{historyPage?:string}){
 return <AppLink href={historyPage?{pathname:'/support',params:{page:historyPage}}:'/support'} style={{minHeight:44,paddingVertical:12,color:palette.bluePressed}} message={historyPage?'Back to past chats':'Support home'}/>;
}
function MemberThread({ id,historyPage }: { id: string;historyPage?:string }) {
 const {t,locale}=useLanguage();
 const account = useAccount(), [before, setBefore] = useState(''), [body, setBody] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''),[readback,setReadback]=useState<''|'SAVED'|'UNKNOWN'>('');
 const file = useFileSelection(), lock = useRef(false), path = `/api/mobile/support/${id}`;
 const query = useAccountQuery<SupportThread>(path + (before ? `?before=${encodeURIComponent(before)}` : ''));
 const request=account.request;
 const readRequest=useCallback((body?:unknown)=>request(path+'/read',body),[request,path]);
 const receipts=useChatReadReceipts('SUPPORT:'+id,readRequest,!!query.data,query.data?.messages.map(message=>message.sequence)||[]);
 const closed = query.data?.status === 'CLOSED';
 useForegroundRefresh(query.refresh, !!query.data && !closed && !before && !busy);
 function clearDraft(){setBody('');file.setFile(null);}
 async function refreshChat(){
  if(lock.current)return;
  if(await query.reloadConfirmed()){
   if(readback==='SAVED')clearDraft();
   setReadback('');setError(readback==='UNKNOWN'?t('Could not confirm the update. Check the chat before trying again.'):'');
  }
 }
 async function submit(end = false) { if (lock.current||readback) return; lock.current = true; setBusy(true); setError('');
  try { const command = end ? { action: 'END', confirm: true } : { action: 'SEND', body: body.trim() };
   const result=await account.request(path, !end && file.file ? uploadBody(command, file.file) : command) as {ok?:boolean};
   if(result?.ok!==true)throw TypeError();
   if(await query.reloadConfirmed())clearDraft();
   else{setReadback('SAVED');setError(t('Your change was saved. Reload to see the latest details.'));}
  } catch (error) {
   if(!(error instanceof ApiError)||[0,408,409].includes(error.status)||error.status>=500){
    setReadback('UNKNOWN');setError(t('Could not confirm this change. Refresh before retrying.'));
   }else setError(error.message);
  }
  finally { lock.current = false; setBusy(false); }
 }
 if(receipts.denied)return <Page><ErrorText message={t("This chat is not available to you.")}/><SupportBack historyPage={historyPage}/></Page>;
 return <KeyboardAvoidingView style={styles.thread} behavior={Platform.OS==='ios'?'padding':undefined}>
 <Page {...receipts.pageProps}><SupportBack historyPage={historyPage}/><View onLayout={receipts.presenceLayout}><Title>{query.data ? t(supportTopic(query.data.category)) : t('Your chat')}</Title>{receipts.state?.teamJoined&&<Copy message="Team member joined"/>}</View><ErrorText message={query.error} />
  <View style={styles.actions}>
   <View style={styles.action}><Button secondary compact message="Refresh chat" busy={query.loading||query.refreshing} disabled={busy} onPress={() => { void refreshChat(); }} /></View>
   {query.data&&!closed&&!before?<View style={styles.action}><ConfirmationButton compact message="End chat" title="End chat" detail="End this chat? Your conversation will remain in Past chats." cancel="Keep chatting" confirm="Confirm end chat" disabled={busy||!!readback} onConfirm={()=>{void submit(true);}}/></View>:null}
  </View>
  {!!before&&<Button message="Latest messages" disabled={busy} onPress={()=>setBefore('')}/>}
  {query.loading&&!query.data&&<LoadingSkeleton/>}
  {query.data && <>{closed?<Card><Title message="Conversation closed"/>{query.data.closeResult?.endedBy&&<Copy>{t(query.data.closeResult.endedBy==='MEMBER'?'Closed by the customer':'Closed by Loadgistic Support')}{query.data.closeResult.endedAt&&` · ${formatDeviceDate(query.data.closeResult.endedAt,locale)}`}</Copy>}{!!query.data.closeResult?.resolution&&<Copy>{query.data.closeResult.resolution}</Copy>}</Card>:<Copy>{query.data.agent ? t('Assigned to {agent}',{agent:query.data.agent}) : t('Waiting for an available support agent. You can leave a message or end this chat.')}</Copy>}
  {query.data.trackingContext&&<Card><Title message="Linked shipment"/><Copy>{query.data.trackingContext.reference} · {t(query.data.trackingContext.status==='PENDING_PROVIDER'?'Waiting for the transporter':statusLabel(query.data.trackingContext.status))}</Copy>{!!query.data.trackingContext.trackingCase&&<Copy>{t('Support case reference')} · {query.data.trackingContext.trackingCase}</Copy>}</Card>}
  {query.data.hasOlder && <Button secondary message="Older messages" disabled={query.loading || busy || !!readback} onPress={() => setBefore(query.data!.nextBefore)} />}
  {query.data.messages.map(item => <View key={item.id} onLayout={receipts.messageLayout(item.sequence)} style={{ padding: 14, gap: 8, borderRadius: 14, backgroundColor: item.mine ? '#eaf1ff' : '#f2f5f7', marginLeft: item.mine ? 20 : 0, marginRight: item.mine ? 0 : 20 }}><Text style={{ color: palette.ink, fontWeight: '700' }}>{item.mine ? t('You') : t('Loadgistic Support')}</Text><Text selectable style={{ color: palette.ink, lineHeight: 23 }}>{item.body}</Text>{item.attachment && <PrivateFile label={t('Open {name}',{name:item.attachment.name || t('attachment')})} load={() => account.request(`${path}/attachments/${item.attachment!.id}`)} />}<Copy>{formatDeviceDate(item.createdAt,locale)}</Copy>{item.mine&&<ChatMessageReceipt state={receipts.state} sequence={item.sequence}/>}</View>)}
  {closed?<AppLink href="/support" style={{paddingVertical:12,color:palette.blue}} message="Return to Support to start a new chat"/>:null}
  </>}</Page>
  {query.data&&!closed&&!before?<View style={styles.composer} testID="support-chat-composer">
   <ErrorText message={error}/>
   <Field message="Message" value={body} onChangeText={setBody} multiline maxLength={2000} editable={!busy&&!readback} style={styles.message}/>
   <View style={styles.actions}>
    <View style={styles.action}><FilePicker compact file={file.file} onChange={file.setFile} disabled={busy||!!readback}/></View>
    <View style={styles.action}><Button message="Send message" compact busy={busy} disabled={!body.trim()||!!readback} onPress={()=>{void submit();}}/></View>
   </View>
  </View>:null}
 </KeyboardAvoidingView>;
}

const styles=StyleSheet.create({
 thread:{flex:1,minHeight:0,backgroundColor:palette.canvas},
 composer:{gap:6,paddingHorizontal:12,paddingVertical:8,borderTopWidth:1,borderColor:palette.borderSoft,backgroundColor:palette.surface},
 message:{minHeight:48,maxHeight:92,paddingVertical:7,textAlignVertical:'top'},
 actions:{flexDirection:'row',flexWrap:'wrap',gap:6,alignItems:'center'},
 action:{flex:1,minWidth:112},
});
