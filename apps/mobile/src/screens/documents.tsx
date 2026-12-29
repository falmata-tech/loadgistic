import {customerLinkGuide} from '../../../../src/lib/tracking-sessions/customer-links';
import {formatWeekdayDate,shiftDate,todayDate} from '../../../../src/lib/date-calendar.js';
import {DatePicker} from '../components/date-picker';
import {useLanguage} from '../localization/provider';
import {documentSubjects,type DocumentScope} from '../navigation/document-scope';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAccount } from '../session/provider';
import {ApiError} from '../api/response';
import { useAccountQuery } from '../hooks/account-query';
import { Page, Title, Copy, Card, Field, Button, ErrorText, LoadingSkeleton } from '../components/ui';
import { Choices } from '../components/choices';
import { DocumentUploadView } from '../components/document-upload-view';
import { FilePicker, PrivateFile, uploadBody, useFileSelection } from '../components/private-file';
import {SubmittedDocuments} from '../components/submitted-documents';
const labels: Record<string, string> = { IDENTITY: 'National ID', BUSINESS_LICENSE: 'Business license', BUSINESS_ADDRESS: 'Business address', DRIVER_IDENTITY: 'Driver license', VEHICLE_OWNERSHIP: 'Vehicle ownership', VEHICLE_OPERATING_LICENSE:'Vehicle operating licence', VEHICLE_AUTHORIZATION: 'Permission to use vehicle', VEHICLE_AUTHORITY: 'Ownership or permission to use', TRUCK_AUTHORIZATION: 'Permission to use vehicle' };
type Subject = { id: string; kind: string; name: string; allowedTypes: string[]; pending: number; vehicles: { id: string; label: string }[]; badges: { type: string; verified: boolean; expired: boolean; expiresOn: string | null; vehicleLabel: string }[] };
type Request = { id: string; subjectId: string; subjectKind: string; name: string; type: string; status: string; submittedAt: string; expiresOn: string | null; note: string };
type Center = { subjects: Subject[]; requests: Request[] };
export default function Documents({embedded=false,scope}:{embedded?:boolean;scope?:DocumentScope}={}) {
 const {t,locale}=useLanguage();
 const account = useAccount(), query = useAccountQuery<Center>('/api/mobile/verification');
 const subjects=documentSubjects(query.data?.subjects||[],scope);
 if (account.busy) return <Page embedded={embedded}><LoadingSkeleton layout="list" /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 const actorId=account.session.user.id;
 const focused=embedded&&scope?.kind==='ENTITY';
 const refresh=!query.loading&&<Button secondary compact={focused} message="Refresh documents" busy={query.refreshing} onPress={() => {void query.reload();}}/>;
 return <Page embedded={embedded}>{!embedded&&<><Title message="Your documents"/><Copy message="Submit documents for review. Each review belongs to the workspace, driver or vehicle shown below."/></>}
  <ErrorText message={query.error}/>{!focused&&refresh}
  {query.loading&&!query.data&&<LoadingSkeleton layout="list"/>}
  {subjects.map(subject => <Card key={`${actorId}:${subject.kind}:${subject.id}`}>{!focused&&<><Title>{scope?.kind==='ACCOUNT'&&scope.includeDriver&&subject.kind==='PROVIDER_PROFILE'&&account.session!.user.role==='DRIVER'?account.session!.user.name:subject.name}</Title><Copy>{t(scope?.kind==='ACCOUNT'&&scope.includeDriver&&subject.kind==='PROVIDER_PROFILE'&&account.session!.user.role==='DRIVER'?'Driver':subject.kind === 'ORGANIZATION' ? 'Workspace' : subject.kind === 'VEHICLE' ? 'Vehicle' : subject.kind === 'DRIVER' ? 'Driver' : 'Transporter')}</Copy></>}
   {subject.kind==='ORGANIZATION'?<Copy>{t(customerLinkGuide.fleetDocuments)}</Copy>:
    subject.kind==='PROVIDER_PROFILE'?<Copy message="Profile verification is optional. Reviewed documents help partners assess your profile."/>:
    subject.kind==='VEHICLE'?account.session?.user.operatingModel!=='SELF_MANAGED_DRIVER'&&<Copy>{t(account.session?.user.operatingModel==='OWNER_OPERATOR'?customerLinkGuide.soloVehicle:customerLinkGuide.vehicle)}</Copy>:
    <Copy message="Profile verification is optional. Reviewed documents help partners assess your profile."/>}
   {subject.badges.map((badge, index) => <Copy key={badge.type + index}>{t(labels[badge.type] || badge.type)}{badge.vehicleLabel ? ` · ${badge.vehicleLabel}` : ''}: {t(badge.verified ? 'Loadgistic reviewed' : badge.expired ? 'Expired' : 'Not reviewed')}{badge.expiresOn ? ' · '+t('Expires {date}.',{date:formatWeekdayDate(badge.expiresOn,locale)}) : ''}</Copy>)}
   <Submit subject={subject} reload={query.reloadConfirmed} />
   <SubmittedDocuments subject={subject.name}>{query.data?.requests.filter(item => item.subjectId === subject.id && item.subjectKind === subject.kind).map(item => <View key={item.id} style={{ gap: 6, paddingVertical: 12 }}><Copy>{item.name || t(labels[item.type])} · {t(item.status === 'PENDING' ? 'Awaiting review' : item.status === 'APPROVED' ? 'Reviewed' : 'Not approved')}</Copy>{!!item.note && <Copy>{item.note}</Copy>}<PrivateFile label={t('Open {name}',{name:item.name||t(labels[item.type]||item.type)})} load={() => account.request(`/api/mobile/verification/${item.id}`)} /></View>)}{!query.data?.requests.some(item=>item.subjectId===subject.id&&item.subjectKind===subject.kind)&&<Copy message="No submitted documents"/>}</SubmittedDocuments>
  </Card>)}{query.data && !subjects.length && <Copy message={"No document profiles are available for this account yet."}/>}
  {focused&&refresh}
 </Page>;
}
function Submit({ subject, reload }: { subject: Subject; reload: () => Promise<boolean> }) {
 const {t}=useLanguage();
 const account = useAccount(), selection = useFileSelection();
 const [open, setOpen] = useState(false), [type, setType] = useState(''), [name, setName] = useState(''), [vehicle, setVehicle] = useState(''), [expiry, setExpiry] = useState('');
 const minimumDate=shiftDate(todayDate(new Date(),'Africa/Addis_Ababa'),1);
 const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''),[readback,setReadback]=useState<''|'SAVED'|'UNKNOWN'>('');
 const lock = useRef(false);
 const requiresVehicle=type==='VEHICLE_AUTHORIZATION'||type==='VEHICLE_OPERATING_LICENSE';
 const acceptsExpiry=['ORGANIZATION','PROVIDER_PROFILE'].includes(subject.kind)&&['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'].includes(type);
 const relatedVehicle=requiresVehicle?(subject.kind==='VEHICLE'?subject.id:subject.vehicles.find(item=>item.id===vehicle)?.id||''):'';
 const canSubmit=Boolean(selection.file)&&subject.allowedTypes.includes(type)&&(!requiresVehicle||Boolean(expiry&&relatedVehicle));
 async function checkSubmission(result:'SAVED'|'UNKNOWN'){
  if(await reload()){
   if(result==='SAVED'){resetDraft();setMessage('Document submitted for review.');}
   else{
    // A fresh list does not identify which submission created a record. Keep
    // the draft and return to that list for the member to check before retrying.
    setOpen(false);setReadback('');setError(t('Could not confirm submission. Check your documents before sending it again.'));
   }
  }else setError(result==='SAVED'?'Your change was saved. Reload to see the latest details.':'Could not confirm submission. Refresh documents before trying again.');
 }
 async function submit() {
  if(lock.current||!readback&&!canSubmit)return;
  lock.current=true;setBusy(true);setError('');setMessage('');
  try {
   if(readback){await checkSubmission(readback);return;}
   const result=await account.request('/api/mobile/verification', uploadBody({ subjectId: subject.id, subjectType: subject.kind, verificationType: type, documentName: name.trim() || labels[type], relatedVehicleId:relatedVehicle, expiresOn:requiresVehicle||acceptsExpiry?expiry.trim():'' }, selection.file!)) as {ok?:boolean};
   if(result?.ok!==true)throw Error();
   setReadback('SAVED');await checkSubmission('SAVED');
  } catch (problem) {
   if(!(problem instanceof ApiError)||[0,408,409].includes(problem.status)||problem.status>=500){
    setReadback('UNKNOWN');setError('Could not confirm submission. Refresh documents before trying again.');
   }else setError(problem.message);
  }
  finally { lock.current = false; setBusy(false); }
 }
 function clearAttachment() {
  setError('');
  setName('');
  setExpiry('');
  selection.setFile(null);
 }
 function changeType(next:string){
  if(lock.current||next===type)return;
  setType(next);
  setVehicle('');
  clearAttachment();
 }
 function changeVehicle(next:string){
  if(lock.current||next===vehicle)return;
  setVehicle(next);
  clearAttachment();
 }
 function resetDraft() {
  setOpen(false);
  setType('');
  setVehicle('');
  setReadback('');
  clearAttachment();
 }
 function close() {if(lock.current)return;if(readback)setOpen(false);else resetDraft();}
 if(!open)return <><ErrorText message={error}/>{!!message&&<Copy>{t(message)}</Copy>}{(subject.allowedTypes.length>0||!!readback)&&<Button message="Submit document" onPress={()=>setOpen(true)}/>}</>;
 return <DocumentUploadView title="Submit document" subject={subject.name} cancel="Cancel submission" busy={busy} onClose={close}>
  <ErrorText message={error}/>{readback?<Button secondary message="Refresh documents" busy={busy} onPress={()=>void submit()}/>:<><Copy message="Document type"/><Choices value={type} options={subject.allowedTypes.map(id => ({ id, label: t(labels[id] || id) }))} onChange={changeType} disabled={busy} /><Field message="Document name (optional)" value={name} onChangeText={setName} maxLength={150} editable={!busy} />
  {acceptsExpiry&&<DatePicker message="Expires on (optional)" value={expiry} onChange={setExpiry} min={minimumDate} timeZone="Africa/Addis_Ababa" disabled={busy}/>}
  {requiresVehicle&&<>{subject.kind !== 'VEHICLE' && <><Copy message={type==='VEHICLE_OPERATING_LICENSE'?'Vehicle covered by this licence':'Vehicle covered by this permission'}/><Choices value={relatedVehicle} options={subject.vehicles.map(item => ({ id: item.id, label: item.label }))} onChange={changeVehicle} disabled={busy} /></>}<DatePicker message={type==='VEHICLE_OPERATING_LICENSE'?'Licence expires':'Permission expires'} value={expiry} onChange={setExpiry} min={minimumDate} timeZone="Africa/Addis_Ababa" required disabled={busy} /></>}
  <FilePicker key={`${type}:${relatedVehicle}`} file={selection.file} onChange={selection.setFile} disabled={busy} /><Button message="Send for review" busy={busy} disabled={!canSubmit} onPress={() => { void submit(); }} /></>}
 </DocumentUploadView>;
}
