export const metadata={"title":"Your document reviews","description":"Submit and manage document reviews for your account, drivers and vehicles.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {customerLinkGuide} from '@/lib/tracking-sessions/customer-links';
import {DisplayDate} from '@/components/display-date';

import Link from 'next/link';
import {Localized,Text} from '@/components/localization';
import { requireUser } from '@/lib/auth';
import { getVerificationCenter, listMyVerificationHistory } from '@/lib/verification.js';
import { paginateResults } from '@/lib/pagination.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import { VerificationBadges } from '@/components/verification-badges';
import { VerificationForm } from '@/components/verification-form';
import { BadgeCheck } from 'lucide-react';
import { Pagination } from '@/components/pagination';
import {verificationWorkspaceLocation,verificationWorkspacePath} from '@/lib/workspace-form-navigation.js';
import styles from './verification-workspace.module.css';

const verificationLabels:Record<string,string>={
  IDENTITY:'National ID',
  BUSINESS_LICENSE:'Business license',
  BUSINESS_ADDRESS:'Business address',
  DRIVER_IDENTITY:'Driver license',
  VEHICLE_OWNERSHIP:'Vehicle ownership',
  VEHICLE_AUTHORIZATION:'Permission to use vehicle',
  VEHICLE_OPERATING_LICENSE:'Vehicle operating licence'
};
function subjectTypeLabel(value:string){
 if(value==='Transport Provider')return 'Transporter';
 if(value==='Truck')return 'Vehicle';
 return value.replace(/^Company driver\b/,'Fleet driver');
}
function SubjectType({value}:{value:string}){
 const [label,...details]=subjectTypeLabel(value).split(' · ');
 return <><Text message={label}/>{details.length?' · '+details.join(' · '):''}</>;
}

const views=[
  {id:'status',label:'Badge status'},
  {id:'submit',label:'Submit document'},
  {id:'history',label:'Request history'},
] as const;
const path='/app/verification';

export default async function VerificationPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const user=await requireUser(['SHIPPER','RECEIVER','TRANSPORTER','DRIVER']);
  const query=await searchParams;
  const location=verificationWorkspaceLocation(query);
  const activeView=location.view;
  const requestResult=activeView==='history'?await listMyVerificationHistory(user,{page:location.requestPage,pageSize:10}):null;
  const center=activeView==='history'?null:await getVerificationCenter(user);
  const allSubjects=center?.subjects||[];
  const subjectResult=activeView==='status'?paginateResults(allSubjects,{page:location.subjectPage,pageSize:10}):null;
  const subjects=location.truck?allSubjects.filter((subject:any)=>subject.subject_type==='VEHICLE'&&subject.subject_id===location.truck):allSubjects;
  const unavailableTruck=activeView==='submit'&&Boolean(query.truck)&&(!location.truck||!subjects.length);
  const formSubjects=activeView==='submit'&&!unavailableTruck?subjects.map((subject:any)=>({
    subject_type:String(subject.subject_type),
    subject_id:String(subject.subject_id),
    name:String(subject.name),
    type:subjectTypeLabel(String(subject.type)),
    pending_count:Number(subject.pending_count)||0,
    allowed_types:[...subject.allowed_types].map(String),
    vehicles:(subject.vehicles||[]).map((vehicle:any)=>({id:String(vehicle.id),label:String(vehicle.label)}))
  })):null;
  const viewQuery={subjectPage:location.subjectPage,requestPage:location.requestPage};
  return <div className="page">
    <PageHeader icon={BadgeCheck} title={<Text message="Verification"/>}/>
    <Localized as="nav" copy={['aria-label']} className={styles.navigation} aria-label="Verification">
      {views.map(item=><Link key={item.id} href={verificationWorkspacePath({...viewQuery,view:item.id,truck:item.id==='submit'?location.truck:undefined})}
        aria-current={item.id===activeView?'page':undefined}><Text message={item.label}/></Link>)}
    </Localized>
    <Flash error={query.error} success={query.success}/>
    {activeView!=='history'&&user.provider_operating_model==='FLEET_TRANSPORTER'&&<p className="meta"><Text message={customerLinkGuide.fleetDocuments}/></p>}
    {activeView!=='history'&&user.provider_operating_model==='OWNER_OPERATOR'&&<p className="meta"><Text message={customerLinkGuide.soloVehicle}/></p>}
    {activeView!=='history'&&user.provider_operating_model==='SELF_MANAGED_DRIVER'&&<p className="meta"><Text message={customerLinkGuide.selfManaged}/></p>}
    {unavailableTruck?<p className="alert error" role="alert"><Text message="Vehicle unavailable"/></p>:null}
    {subjectResult?<section className="card">
      <div className="section-heading-icon"><BadgeCheck aria-hidden="true"/><div><h2><Text message="Badge status"/></h2><p className="meta"><Text message="Open any badge for its scope, review date, and expiry details."/></p></div></div>
      {subjectResult.items.length?<div className="verification-subject-list">{subjectResult.items.map((subject:any)=><div key={`${subject.subject_type}:${subject.subject_id}`}><div><strong>{subject.name}</strong><div className="meta"><SubjectType value={String(subject.type)}/></div></div><VerificationBadges badges={subject.badges}/></div>)}</div>:
        <p className="meta"><Text message="No eligible profiles or vehicles are available for document submission."/></p>}
      <Pagination path={path} query={{requestPage:location.requestPage}} page={subjectResult.page} pageCount={subjectResult.pageCount} total={subjectResult.total} pageParam="subjectPage"/>
    </section>:null}
    {formSubjects?<div className={styles.task}>
      <VerificationForm key={user.id} accountId={user.id} subjects={formSubjects} initialTruckId={location.truck}
        returnTo={verificationWorkspacePath({...viewQuery,view:'submit',truck:location.truck})}/>
    </div>:null}
    {requestResult?<section className="card verification-history"><h2><Text message="Request history"/></h2>
      <div className="stack">{requestResult.items.map((request:any)=><div className="request-history-row" key={request.id}><div><strong>{request.document_name}</strong><div className="meta"><Text message={verificationLabels[request.verification_type]||request.verification_type.replaceAll('_',' ')}/> · <DisplayDate value={request.submitted_at} time/>{request.expires_on?<> · <Text message="Expires "/><DisplayDate value={request.expires_on}/></>:null}</div></div><StatusPill status={request.status}/>{request.review_note?<p>{request.review_note}</p>:null}<a href={`/api/files/verification/${request.id}`} target="_blank"><Text message="Open document"/></a></div>)}
        {!requestResult.items.length?<p className="muted"><Text message="No verification requests submitted yet."/></p>:null}
      </div>
      <Pagination path={path} query={{view:'history',subjectPage:location.subjectPage}} page={requestResult.page} pageCount={requestResult.pageCount} total={requestResult.total} pageParam="requestPage"/>
    </section>:null}
  </div>;
}
