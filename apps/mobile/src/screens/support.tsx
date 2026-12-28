import {formatDeviceDate} from '../localization/device-date';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';

import { Link, Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { useForegroundRefresh } from '../hooks/foreground-refresh';
import { supportHistoryPage, supportTopic, supportTopics, type SupportList, type SupportSummary } from '../api/support';
import { Page, Title, Copy, Card, Field, Button, ErrorText, LoadingSkeleton } from '../components/ui';
import { Choices } from '../components/choices';
import { WorkspaceAction } from '../components/workspace-task';
import { useLanguage } from '../localization/provider';
import { supportTrackingContextInput } from '../../../../src/lib/support/tracking-context';
import {ApiError} from '../api/response';
export default function SupportScreen() {
 const account = useAccount();
 const {category,trackingSession,trackingShipment,trackingCase,page,new:start}=useLocalSearchParams<{category?:string;trackingSession?:string;trackingShipment?:string;trackingCase?:string;page?:string;new?:string}>();
 if (account.busy) return <Page><LoadingSkeleton layout="list" /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 const historyPage=Number(supportHistoryPage(page)??1);
 return <MemberSupport startNew={start==='1'} key={`${account.session.user.id}:${category||''}:${trackingSession||''}:${trackingShipment||''}:${trackingCase||''}:${historyPage}:${start==='1'}`}
   initialPage={historyPage} requestedCategory={category} trackingSession={trackingSession} trackingShipment={trackingShipment} trackingCase={trackingCase} />;
}
function ChatCard({ item, historyPage }: { item: SupportSummary; historyPage?:number }) {
 const {t,locale}=useLanguage();
 return <Card><Title>{t(supportTopic(item.category))}</Title><Copy>{item.preview}</Copy><Copy>{item.status === 'CLOSED' ? t('Ended') : item.agent ? t('Assigned to {agent}',{agent:item.agent}) : t('Waiting for an available support agent')}</Copy><Copy>{formatDeviceDate(item.updatedAt,locale)}</Copy><Link href={{ pathname: '/support-chat', params: { id: item.id,...(historyPage?{page:String(historyPage)}:{}) } }} style={{ paddingVertical: 12, color: '#155eef' }}>{item.status === 'CLOSED' ? t('View past chat') : t('Continue chat')}</Link></Card>;
}
function MemberSupport({initialPage=1,startNew,requestedCategory,trackingSession,trackingShipment,trackingCase}:{initialPage?:number;startNew?:boolean;requestedCategory?:string;trackingSession?:string;trackingShipment?:string;trackingCase?:string}) {
 const {t}=useLanguage();
 const initialCategory=requestedCategory==='GPS_SETUP'||requestedCategory==='LOAD_TRACKING'?requestedCategory:'ACCOUNT';
 const account = useAccount(), [page, setPage] = useState(initialPage), [starting, setStarting] = useState(startNew===true||initialCategory!=='ACCOUNT'), [category, setCategory] = useState(initialCategory), [body, setBody] = useState('');
 const [choosingTopic, setChoosingTopic] = useState(false);
 const [busy, setBusy] = useState(false), [error, setError] = useState(''),[needsRead,setNeedsRead]=useState(false), lock = useRef(false);
 const requestedTracking=trackingSession!==undefined||trackingShipment!==undefined||trackingCase!==undefined;
 const context=supportTrackingContextInput.safeParse({trackingSession,trackingShipment,trackingCase});
 const params=new URLSearchParams({page:String(page)});
 if(context.success){
  if(context.data.trackingSession)params.set('trackingSession',context.data.trackingSession);
  else if(context.data.trackingShipment)params.set('trackingShipment',context.data.trackingShipment);
  if(context.data.trackingCase)params.set('trackingCase',context.data.trackingCase);
 }
 const query = useAccountQuery<SupportList>(`/api/mobile/support?${params}`);
 const shipment=query.data?.trackingContext;
 const editing=starting&&!query.data?.open&&(!requestedTracking||Boolean(shipment));
 const cancel=useCallback(()=>{
  if(lock.current)return;
  setStarting(false);setChoosingTopic(false);
 },[]);
 useFocusEffect(useCallback(()=>{
  if(!editing||requestedTracking)return;
  const listener=BackHandler.addEventListener('hardwareBackPress',()=>{cancel();return true;});
  return ()=>listener.remove();
 },[editing,requestedTracking,cancel]));
 useForegroundRefresh(query.refresh, !!query.data?.open && !starting);
 async function start() { if (lock.current||needsRead||(requestedTracking&&(!context.success||!shipment))) return; lock.current = true; setBusy(true); setError('');
  try { const result = await account.request('/api/mobile/support', { category, body: body.trim(),...(shipment&&context.success?{trackingContext:context.data}:{}) }) as { id: string };
   if(!result||typeof result.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result.id))throw TypeError();
   setBody(''); setStarting(false); router.push({ pathname: '/support-chat', params: { id: result.id } }); }
  catch (error) {
   const uncertain=!(error instanceof ApiError)||[0,408,409].includes(error.status)||error.status>=500;
   if(uncertain)setNeedsRead(true);
   setError(uncertain?t('Refresh Support before trying again.'):error.message);
  }
  finally { lock.current = false; setBusy(false); }
 }
 async function refreshSupport(){
  if(lock.current)return;lock.current=true;setBusy(true);
  try{if(await query.reloadConfirmed()){setNeedsRead(false);setError('');}}
  finally{lock.current=false;setBusy(false);}
 }
 const refresh=<Button secondary message="Refresh Support" busy={query.loading||query.refreshing||busy} onPress={()=>{void refreshSupport();}}/>;
 const safety=<Copy message="Support never asks for passwords, PINs or sign-in codes."/>;
 const caseReference=shipment?.trackingCase?<Copy>{t('Support case reference')} · {shipment.trackingCase}</Copy>:null;
 if(query.data&&!query.data.open&&requestedTracking&&!shipment){
  return <Page key="support-unavailable">
   <Title message="Support"/>
   <ErrorText message={query.error||error}/>
   <Card><Copy message="This shipment is unavailable. Open Tracking to try again."/>
    <Button secondary message="Support home" onPress={()=>router.replace('/support')}/>
   </Card>
  </Page>;
 }
 if(starting&&!query.data?.open){
  return <Page key="support-start">
   <View style={{alignItems:'flex-start'}}><Button secondary compact message="Cancel" disabled={busy} onPress={cancel}/></View>
   <Title message="New chat"/>
   <ErrorText message={query.error||error}/>
   {caseReference}
   {query.data?<Card>
    {shipment?<><Title message="Linked shipment"/><Copy>{shipment.reference}</Copy></>:busy||needsRead?<Copy>{t(supportTopic(category))}</Copy>:<WorkspaceAction message="How can we help?" detail={t(supportTopic(category))} icon="help" onPress={()=>setChoosingTopic(value=>!value)}/>}
    {choosingTopic&&!shipment&&<Choices value={category} options={supportTopics.map(item=>({...item,label:t(item.label)}))} onChange={value=>{setCategory(value);setChoosingTopic(false);}} disabled={busy||needsRead}/>}
    <Field message="What do you need help with?" value={body} onChangeText={setBody} multiline maxLength={2000} editable={!busy&&!needsRead}/>
    <Button message="Send to support" busy={busy} disabled={!body.trim()||needsRead} onPress={()=>{void start();}}/>
   </Card>:query.loading?<LoadingSkeleton/>:null}
   {!!(query.error||error)&&refresh}
   {safety}
  </Page>;
 }
 return <Page key="support-home"><Title message="Support"/><Copy message="Help with your account, vehicles or shipments."/><ErrorText message={query.error||error}/>{refresh}
  {caseReference}
  {query.loading&&!query.data&&<LoadingSkeleton layout="list"/>}
  {query.data&&<>{query.data.open?<><ChatCard item={query.data.open}/><Copy message={shipment?"You already have an active chat. End it to start a separate request for this shipment.":"One active chat at a time. End it when you no longer need help."}/></>:<Button message="New chat" onPress={()=>setStarting(true)}/>}
   <Title message="Past chats"/>
   {!query.data.history.length&&<Copy message="No past chats yet."/>}
   {query.data.history.map(item=><ChatCard key={item.id} item={item} historyPage={query.data?.page}/>)}
   {query.data.pageCount>1&&<><Copy>{t('Page {page} of {pages}',{page:query.data.page,pages:query.data.pageCount})}</Copy><Button secondary message="Previous chats" disabled={page<=1||query.loading} onPress={()=>setPage(value=>value-1)}/><Button secondary message="Next chats" disabled={page>=query.data!.pageCount||query.loading} onPress={()=>setPage(value=>value+1)}/></>}
  </>}
  {safety}
 </Page>;
}
