import {useEffect,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import { Button, Copy, ErrorText, Field, palette, LoadingSkeleton } from './ui';
import {Choices} from './choices';
import {DocumentUploadView} from './document-upload-view';
import {DatePicker} from './date-picker';
import {FilePicker,PrivateFile,uploadBody,useFileSelection} from './private-file';
import {BusinessDocumentBadges} from './business-directory';
import {AppIcon} from './app-icon';
import {businessDocumentLabel,businessDocumentRequestState,businessDocumentRenewal,type BusinessDocumentRenewal,businessVerificationReview,parseBusinessDocumentHistory,parseBusinessDocuments} from '../../../../src/lib/business-directory/client-contract.js';
import type {BusinessDocumentsView,BusinessDocumentHistory} from '../../../../src/lib/business-directory/contracts';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {ApiError} from '../api/response';
import {SubmittedDocuments} from './submitted-documents';

export function BusinessDocuments({workspaceId,canManage,summary=false,verificationRequired=false,activation=false,onApproved}:{workspaceId:string;canManage:boolean;summary?:boolean;verificationRequired?:boolean;activation?:boolean;onApproved?:()=>unknown}){
 const account=useAccount(),{t,locale}=useLanguage(),query=useAccountQuery<unknown>(`/api/business-workspaces/${workspaceId}/documents?view=summary`);
 let data:BusinessDocumentsView|null=null,invalid='';try{if(query.data)data=parseBusinessDocuments(query.data,workspaceId,canManage);}catch{invalid=t('Could not load workspace details. Please try again.');}
 const [renewal,setRenewal]=useState<BusinessDocumentRenewal|null>(null);
 const required=verificationRequired||activation,review=required&&data?businessVerificationReview(data):null;
 const ready=Boolean(activation&&review?.approved&&!query.error&&!invalid&&!query.loading&&!query.refreshing);
 useEffect(()=>{if(ready)void onApproved?.();},[ready,onApproved]);
 return <View style={[styles.panel,activation&&styles.activation]}><ErrorText message={query.error||invalid}/>{query.loading&&!query.data&&<LoadingSkeleton layout="list"/>}
  {activation&&<Text accessibilityRole="header" style={styles.heading}>{t('Activate your dispatch network')}</Text>}
  {!!data&&!summary&&<View style={styles.identity}><Text style={styles.name}>{data.name}</Text><Text style={styles.handle}>@{data.handle}</Text></View>}
  {review?<View accessibilityLiveRegion="polite" style={styles.checklist}><Text accessibilityRole="header" style={styles.label}>{t('Required business documents')}</Text>{review.requirements.map(item=>{
   const proof=businessDocumentRenewal(data,item.type);
   return <View key={item.type} testID={`business-document-${item.type}`} style={styles.requirement}>
   <AppIcon name={item.label==='Approved'?'check':item.type==='IDENTITY'?'user':item.type==='BUSINESS_ADDRESS'?'pin':'document'} size={19} color={palette.blue}/>
   <View style={styles.requirementBody}><Text style={styles.label}>{t(businessDocumentLabel(item.type))}</Text><Text style={[styles.status,item.label==='Approved'&&styles.approved]}>{t(item.label)}</Text>{!!item.request?.note&&<Copy>{item.request.note}</Copy>}
    {proof&&<Text style={styles.status}>{t('Expires {date}.',{date:formatWeekdayDate(proof.expiresOn,locale)})}</Text>}
    {!!proof?.request&&<Text style={styles.status}>{t(proof.pending?'Renewal awaiting review':proof.request.status==='MORE_INFO'?'More information requested':'Renewal declined')}{proof.request.note?' · '+proof.request.note:''}</Text>}
    {proof&&!proof.pending&&!activation&&!summary&&<View style={{alignSelf:'flex-start',marginTop:4}}>
     <Button secondary message="Renew" disabled={query.refreshing} onPress={()=>setRenewal(proof)}/>
    </View>}
   </View>
  </View>})}</View>:data&&<BusinessDocumentBadges documents={data.documents}/>}
  {activation&&review&&!review.approved&&<Copy message="Submit all three business documents for review to activate your network."/>}
  {!activation&&!summary&&data&&canManage&&<><Copy message="Documents are private and reviewed by Loadgistic administrators."/>{!required&&<Copy message="Optional verification"/>}</>}
  {data&&canManage&&!summary&&<Submit key={`${account.session?.user.id}:${workspaceId}`} data={data} reload={query.reloadConfirmed} renewal={renewal} clearRenewal={()=>setRenewal(null)}/>}
  {!activation&&!summary&&data&&canManage&&<SubmittedDocuments subject={`${data.name} · @${data.handle}`}><BusinessHistory key={`${account.session?.user.id}:${workspaceId}`} workspaceId={workspaceId}/></SubmittedDocuments>}
  <Button secondary message={activation?'Check review status':'Refresh documents'} busy={query.loading||query.refreshing} onPress={()=>{void query.reload();}}/>
 </View>;
}
function BusinessHistory({workspaceId}:{workspaceId:string}){
 const account=useAccount(),{t}=useLanguage(),[page,setPage]=useState(1);
 const query=useAccountQuery<unknown>(`/api/business-workspaces/${workspaceId}/documents?view=history&page=${page}`);
 let data:BusinessDocumentHistory|null=null,error=query.error;
 try{if(query.data)data=parseBusinessDocumentHistory(query.data,workspaceId,page);}catch{error=t('Could not load workspace details. Please try again.');}
 return <>
  {(page>1||data?.hasNext)&&<View style={styles.pager}>
   <Button secondary message="Previous" disabled={page===1||query.loading} onPress={()=>setPage(page-1)}/>
   <Button secondary message="Next" disabled={!data?.hasNext||query.refreshing} onPress={()=>setPage(page+1)}/>
  </View>}
  <ErrorText message={error}/>
  {error?<Button secondary message="Try again" onPress={()=>{void query.reload();}}/>:null}
  {query.loading?<LoadingSkeleton layout="list"/>:data?.requests.length?data.requests.map(request=><View key={request.id} style={styles.history}>
   <Text style={styles.label}>{request.name}</Text>
   <Copy>{t(businessDocumentLabel(request.type))} · {t(businessDocumentRequestState(request))}</Copy>
   {!!request.note&&<Copy>{request.note}</Copy>}
   {request.hasFile&&<PrivateFile label={t('Open private document')} load={()=>account.request(`/api/mobile/verification/${request.id}`)}/>}
  </View>):data?<Copy message="No submitted documents"/>:null}
 </>;
}
function Submit({data,reload,renewal,clearRenewal}:{data:BusinessDocumentsView;reload:()=>Promise<boolean>;renewal:BusinessDocumentRenewal|null;clearRenewal:()=>void}){
 const account=useAccount(),{t,locale}=useLanguage(),selection=useFileSelection(),[open,setOpen]=useState(false),[type,setType]=useState(''),[name,setName]=useState(''),[expiry,setExpiry]=useState(''),[busy,setBusy]=useState(false),[readback,setReadback]=useState<''|'SAVED'|'UNKNOWN'>(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),lock=useRef(false);
 const allowed=data.subjects[0]?.allowedTypes||[];
 const [nameRequired,setNameRequired]=useState(false);
 const verificationType=renewal?.type||type;
 const title=renewal?t(businessDocumentLabel(verificationType)):name.trim();
 const validType=renewal?expiry>=renewal.min:allowed.some(candidate=>candidate===verificationType);
 const finishRenewal=()=>{if(renewal)clearRenewal();};
 const ownerNameMissing=verificationType==='IDENTITY'&&(!data.managerName?.trim()||nameRequired);
 function changeType(next:string){
  if(lock.current||next===type)return;
  setType(next);setName('');setExpiry('');selection.setFile(null);setError('');
 }
 async function submit(){if(lock.current||!readback&&(!selection.file||!validType||!title||ownerNameMissing))return;lock.current=true;setBusy(true);setError('');
  try{
   if(!readback){
    const result=await account.request(`/api/business-workspaces/${data.workspaceId}/documents`,uploadBody({verificationType,documentName:title,expiresOn:expiry,...(renewal?{renewingExpiresOn:renewal.expiresOn}:{})},selection.file!)) as {ok?:boolean};
    if(result?.ok!==true)throw TypeError();
    setReadback('SAVED');selection.setFile(null);
   }
   if(!await reload()){
    setError(t(readback==='UNKNOWN'?'Could not confirm submission. Refresh documents before trying again.':'Your change was saved. Reload to see the latest details.'));
    return;
   }
   setReadback('');setOpen(false);finishRenewal();
   if(readback==='UNKNOWN')setError(t('Could not confirm submission. Check your documents before sending it again.'));
   else{setName('');setType('');setExpiry('');setNotice(t('Document submitted for review.'));}
  }catch(problem){
   if(problem instanceof ApiError&&problem.code==='BUSINESS_MANAGER_NAME_REQUIRED'){
    setNameRequired(true);setError('');return;
   }
   const uncertain=!(problem instanceof ApiError)||[0,401,403,404,408,409,410].includes(problem.status)||problem.status>=500;
   if(uncertain&&!readback)setReadback('UNKNOWN');
   setError(uncertain?t('Could not confirm submission. Refresh documents before trying again.'):problem.message);
  }finally{lock.current=false;setBusy(false);}
 }
 function close(){
  if(lock.current)return;
  if(readback){setOpen(false);finishRenewal();return;}
  finishRenewal();
  setOpen(false);setType('');setName('');setExpiry('');selection.setFile(null);setError('');
 }
 if(!open&&!renewal)return <View style={{gap:12}}><ErrorText message={error}/>{!!notice&&<Copy>{notice}</Copy>}
  {allowed.length||readback?<Button message="Submit document" onPress={()=>{setOpen(true);setNotice('');}}/>:null}
 </View>;
 return <DocumentUploadView title={renewal?'Renew document':'Submit document'} subject={[data.name,data.handle?'@'+data.handle:''].filter(Boolean).join(' · ')} cancel="Cancel" busy={busy} onClose={close}>
  <ErrorText message={error}/>
  {readback?<Button secondary message={readback==='SAVED'?'Reload saved change':'Refresh documents'} busy={busy} onPress={()=>{void submit();}}/>:<>
   {renewal?<View style={{gap:6}}>
    <Text style={styles.label}>{t(businessDocumentLabel(renewal.type))}</Text>
    <Copy>{t('Current approval ends on {date} unless the renewal is approved sooner.',{date:formatWeekdayDate(renewal.expiresOn,locale)})}</Copy>
   </View>:<><Copy message="Document type"/><Choices value={type} options={allowed.map(id=>({id,label:t(businessDocumentLabel(id))}))} onChange={changeType} disabled={busy}/></>}
   {ownerNameMissing?<><Copy message="Add your first name in Account details before submitting your National ID."/><Button secondary message="Edit account details" disabled={busy} onPress={()=>{if(lock.current)return;close();setNameRequired(false);router.push('/account-details');}}/></>:<>
   {!renewal&&verificationType==='BUSINESS_LICENSE'&&<Copy message="Submit a business licence that covers the freight services you provide."/>}
   {!renewal&&<Field message="Document name" value={name} onChangeText={setName} maxLength={150} editable={!busy}/>}
   <DatePicker message={renewal?'New expiry date':'Expires on (optional)'} value={expiry} required={!!renewal} onChange={setExpiry} min={renewal?.min||new Date().toISOString().slice(0,10)} disabled={busy}/>
   <FilePicker key={verificationType} file={selection.file} onChange={selection.setFile} disabled={busy}/>
   <Button message="Send for review" busy={busy} disabled={!validType||!title||!selection.file} onPress={()=>{void submit();}}/>
   </>}
  </>}
 </DocumentUploadView>;
}
const styles=StyleSheet.create({panel:{gap:16},activation:{padding:16,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface},heading:{fontSize:17,fontWeight:'700',color:palette.ink},identity:{gap:3},name:{fontSize:15,lineHeight:21,fontWeight:'700',color:palette.ink},handle:{fontSize:13,lineHeight:19,color:palette.muted},checklist:{gap:4},requirement:{flexDirection:'row',gap:10,paddingVertical:10,borderBottomWidth:1,borderColor:palette.borderSoft},requirementBody:{flex:1,minWidth:0,gap:3},label:{fontSize:14,lineHeight:20,fontWeight:'600',color:palette.ink},status:{fontSize:13,lineHeight:18,color:palette.muted},approved:{fontWeight:'700',color:palette.blue},history:{gap:8,paddingVertical:12,borderTopWidth:1,borderColor:palette.border},pager:{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8}});
