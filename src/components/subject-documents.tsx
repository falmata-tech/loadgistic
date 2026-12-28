import {RecordTaskDialog} from './record-task-dialog';
import {History} from 'lucide-react';
import {DisplayDate} from '@/components/display-date';
import Link from 'next/link';
import {Text} from './localization';
import {VerificationBadges,type VerificationBadge} from './verification-badges';
import {VerificationForm} from './verification-form';
import {StatusPill} from './status-pill';
import {WorkspaceTaskDialog} from './workspace-task-dialog';
export type DocumentCenter={subjects:Array<{subject_type:string;subject_id:string;name:string;type:string;allowed_types:string[];pending_count?:number;vehicles?:Array<{id:string;label:string}>;badges?:VerificationBadge[]}>;requests:Array<{id:string;subject_type:string;subject_id:string;document_name:string;status:string;submitted_at:string;review_note?:string}>};

export function SubjectDocuments({accountId,center,kind,id,returnTo,readOnly=false}:{accountId:string;center:DocumentCenter;kind:string;id:string;returnTo:string;readOnly?:boolean}){
 const subject=center.subjects.find(item=>item.subject_type===kind&&item.subject_id===id);
 if(!subject)return null;
 const history=center.requests.filter(item=>item.subject_type===kind&&item.subject_id===id);
 // Imported approvals can exist without a submission in the member's history.
 const hasEvidence=Boolean(subject.pending_count||subject.badges?.some(badge=>badge.verified||badge.expired||badge.reviewedAt));
 if(readOnly)return <div className="stack" data-subject-kind={subject.subject_type}>
  <VerificationBadges badges={subject.badges} rows/>
  {subject.pending_count?<p className="meta"><Text message="Documents in review"/> · {subject.pending_count}</p>:null}
  {subject.allowed_types.length?<WorkspaceTaskDialog title="Submit document" triggerLabel="Submit document"><VerificationForm key={accountId} accountId={accountId} subjects={[subject]} initialTruckId={kind==='VEHICLE'?id:undefined} returnTo={returnTo} embedded/></WorkspaceTaskDialog>:null}
  {history.length?<RecordTaskDialog title="Submitted documents" reference={subject.name} icon={<History aria-hidden="true"/>}><div className="stack">{history.slice(0,10).map(item=><div className="request-history-row" key={item.id}><strong>{item.document_name}</strong><StatusPill status={item.status}/><p className="meta"><DisplayDate value={item.submitted_at} time/></p>{item.review_note?<p>{item.review_note}</p>:null}<a href={`/api/files/verification/${item.id}`} target="_blank" rel="noreferrer"><Text message="Open document"/></a></div>)}</div>{history.length>10?<Link href="/app/verification?view=history"><Text message="View all"/></Link>:null}</RecordTaskDialog>:hasEvidence?null:<p className="meta"><Text message="No verification requests submitted yet."/></p>}
 </div>;
 return <div className="stack" data-subject-kind={subject.subject_type}><VerificationBadges badges={subject.badges}/>
  <VerificationForm key={accountId} accountId={accountId} subjects={[subject]} initialTruckId={kind==='VEHICLE'?id:undefined} returnTo={returnTo}/>
  <RecordTaskDialog title="Submitted documents" reference={subject.name} icon={<History aria-hidden="true"/>}><div className="stack">
   {history.slice(0,10).map(item=><div className="request-history-row" key={item.id}><strong>{item.document_name}</strong><StatusPill status={item.status}/><p className="meta"><DisplayDate value={item.submitted_at} time/></p>{item.review_note?<p>{item.review_note}</p>:null}<a href={`/api/files/verification/${item.id}`} target="_blank" rel="noreferrer"><Text message="Open document"/></a></div>)}
   {!history.length?<p className="meta"><Text message="No verification requests submitted yet."/></p>:null}
   {history.length>10?<Link href="/app/verification?view=history"><Text message="View all"/></Link>:null}
  </div></RecordTaskDialog>
 </div>;
}
