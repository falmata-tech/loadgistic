export const metadata={"title":"Record details","description":"Review the selected platform record and its permitted management actions.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import React from 'react';
import {transporterKind,transporterKindLabel} from '@/lib/transporter-kind.js';
import {DisplayDate} from '@/components/display-date';
import styles from '@/app/admin/admin-presentation.module.css';

import {listProviderTrackingAppeals} from '@/lib/provider-tracking.js';
import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import {getTrackingRecovery,adminTrackingLocation} from '@/lib/lifecycle.js';
import {TrackingRecoveryControls} from '@/components/lifecycle-controls';
import {TrackingLocationMap} from '@/components/tracking-location-map';
import {trackingMapData} from '@/components/tracking-map-data';
import {TrackingProofLink} from '@/components/tracking-proof-link';
import {DemoTrackingLabel} from '@/components/demo-tracking-label';
import {isDemoTrackingShipment} from '@/lib/demo-tracking-identity.js';
import {notFound,redirect} from 'next/navigation';
import {ArrowLeft,Building2,CalendarClock,ExternalLink,Gauge,PackageSearch,Route,Save,Truck,UserRoundCog} from 'lucide-react';
import {requireUser} from '@/lib/auth';
import {getAdminOperationRecord,hasPlatformPermission,PLATFORM_PERMISSIONS} from '@/lib/platform-admin.js';
import {PageHeader} from '@/components/page-header';
import {Flash} from '@/components/flash';
import {StatusPill} from '@/components/status-pill';
import {displayStatus} from '@/lib/ui';
import {WorkspaceTaskDialog} from '@/components/workspace-task-dialog';
import {AdminRecordDocuments} from '@/components/admin-record-documents';
import {adminUsernames,getAdminAccountOverview,getAdminRecordDocuments} from '@/lib/platform-admin/account';
import {adminAccountPageKeys,adminAccountPagePattern,adminAccountReturnPath,adminOperationListReturnPath,adminRelatedRecordReturnPath,trackingReviewReturnPath} from '@/lib/admin-account-navigation.js';
import {AdminBrokerWork} from '@/components/admin-broker-work';
import {RecordTaskDialog} from '@/components/record-task-dialog';
import trackingStyles from '@/components/admin-tracking-detail.module.css';
import {AdminAccountOverviewView} from '@/components/admin-account-overview';

const views:Record<string,{label:string;permission:keyof typeof PLATFORM_PERMISSIONS;icon:any}>={
  USERS:{label:'Accounts',permission:'CUSTOMERS',icon:UserRoundCog},
  WORKSPACES:{label:'Workspaces',permission:'CUSTOMERS',icon:Building2},
  TRUCKS:{label:'Vehicles',permission:'OPERATIONS',icon:Truck},
  DRIVERS:{label:'Driver Access',permission:'OPERATIONS',icon:UserRoundCog},
  TRACKING:{label:'Tracking list',permission:'OPERATIONS',icon:PackageSearch},
  CAPACITY:{label:'Capacity',permission:'OPERATIONS',icon:Gauge},
  ROUTES:{label:'Preferred routes',permission:'OPERATIONS',icon:Route},
};

function text(value:any,fallback='Not recorded'){return value===null||value===undefined||value===''?fallback:String(value);}
function date(value:any){return value?<DisplayDate value={value} time/>:<Text message="Not recorded"/>;}
function titleFor(record:any){
  if(record.view==='USERS')return record.name;
  if(record.view==='WORKSPACES')return record.name;
  if(record.view==='TRUCKS')return `${record.platform_number} · ${record.make} ${record.model}`;
  if(record.view==='DRIVERS')return record.name;
  if(record.view==='TRACKING')return <><Text message="Tracking"/> · {record.code}</>;
  if(record.view==='CAPACITY')return <>{record.platform_number} · <Text message={displayStatus(record.status)}/></>;
  if(record.view==='ROUTES')return record.owner_name;
  return record.owner_name;
}
function statusFor(record:any){
  if(record.view==='ROUTES')return record.geometry==='RADIUS'?'SERVICE_AREA':'ROUTE';
  return record.operational_status
    ||record.capacity_status
    ||record.status
    ||(typeof record.active==='boolean'?(record.active?'ACTIVE':'SUSPENDED'):record.record_kind||'RECORDED');
}

function factsFor(record:any){
  if(record.view==='USERS')return [['Email',record.email],['Phone',record.phone],['Role',displayStatus(record.role)],['Workspace',record.workspace_name],['Created',date(record.created_at)]];
  if(record.view==='WORKSPACES')return [['Type',transporterKind(record.type)||record.type==='TRANSPORT_COMPANY'||record.type==='INDEPENDENT_PROVIDER'?transporterKindLabel(record.type==='TRANSPORT_COMPANY'?'FLEET_TRANSPORTER':record.type):record.type==='ENTERPRISE_SHIPPER'?'Business workspace':record.type==='ENTERPRISE_RECEIVER'?'Receiver workspace':displayStatus(record.type)],['City',record.city],['Username',record.handle?`@${record.handle}`:null],['Users',record.user_count],['Active vehicles',record.active_truck_count],['All vehicles',record.truck_count],['Tracking sessions',record.tracking_count]];
  if(record.view==='TRUCKS')return [['Owner',record.owner_name],['Cargo configuration',record.cargo_configuration],['Plate',record.plate],['Assigned Driver',record.driver_name],['Capacity',displayStatus(record.capacity_status)],['Visibility',record.capacity_visibility==='PRIVATE_NETWORK'?'Private capacity':displayStatus(record.capacity_visibility)],['Reported area',record.location_area],['Capacity updated',date(record.capacity_updated_at)],['Location updated',date(record.location_updated_at)]];
  if(record.view==='DRIVERS')return [['Email',record.email],['Phone',record.phone],['Fleet transporter',record.owner_name],['Assigned vehicle',record.platform_number],['Capacity updates',record.can_manage_capacity?'Allowed':'Not allowed'],['Tracking updates',record.can_manage_tracking?'Allowed':'Not allowed']];
  if(record.view==='TRACKING')return [['Cargo',record.cargo_summary],['Route',`${record.origin} → ${record.destination}`],['Transporter',record.provider_name],['Vehicle',record.platform_number],['Driver',record.driver_name],['Tracking mode',record.tracking_mode==='LOCATION_AND_STATUS'?'Location and status updates':record.tracking_mode==='STATUS_ONLY'?'Status only':displayStatus(record.tracking_mode)],['Expected pickup',record.expected_pickup_date&&<DisplayDate value={record.expected_pickup_date}/>],['Expected delivery',record.expected_delivery_date&&<DisplayDate value={record.expected_delivery_date}/>],['Updated',date(record.updated_at)]];
  if(record.view==='CAPACITY')return [['Transporter',record.owner_name],['Vehicle',`${record.platform_number} · ${record.make} ${record.model}`],['Visibility',record.visibility==='PRIVATE_NETWORK'?'Dispatch workflow':record.visibility==='PUBLIC_MARKET'?'Example Network':displayStatus(record.visibility)],['Coverage',record.availability_geometry==='ROUTE'?<Text message="Current route"/>:record.availability_geometry==='RADIUS'?<Text message="Area"/>:null],['Reported area',record.location_area],['Capacity updated',date(record.updated_at)],['Location updated',date(record.location_updated_at)]];
  if(record.view==='ROUTES')return [['Transporter',record.owner_name],['Type',record.geometry==='RADIUS'?'Preferred area':'Preferred route'],['Geometry',record.geometry==='RADIUS'?'Area':'Route'],['Service',record.geometry==='RADIUS'?<Text message="Area around {place}" values={{place:record.origin}}/>:`${record.origin} → ${record.destination}`],['Added',date(record.created_at)]];
  return [];
}

function RecordActions({record,returnTo,removeReturnTo,actorId,actorIsAdmin=false}:{record:any;returnTo:string;removeReturnTo?:string;actorId:string;actorIsAdmin?:boolean}){
  if(record.view==='WORKSPACES')return <WorkspaceTaskDialog title="Edit account name" triggerLabel="Edit account name"><form className="stack" action={`/api/admin/workspaces/${record.id}/details`} method="post"><input type="hidden" name="kind" value={record.record_kind}/><input type="hidden" name="previous_name" value={record.name}/><input type="hidden" name="returnTo" value={returnTo}/><label><Text message="Account name"/><input name="name" defaultValue={record.name} minLength={2} maxLength={120} required/></label><label><Text message="Reason"/><textarea name="reason" minLength={5} maxLength={500} required/></label><button className="button secondary"><Text message="Save account name"/></button></form></WorkspaceTaskDialog>;
  if(record.view==='USERS'&&record.id!==actorId&&!actorIsAdmin&&['ADMIN','SUPPORT'].includes(record.role))return <span className="meta"><Text message="Read-only"/></span>;
  if(record.view==='USERS')return <>{actorIsAdmin&&record.role==='SUPPORT'?<Link className="button secondary small" href="/admin/support?tab=team"><Text message="Platform team"/></Link>:null}<WorkspaceTaskDialog title={record.active?'Suspend account':'Restore account'} triggerLabel={record.id===actorId?'Current account':record.active?'Suspend account':'Restore account'} disabled={record.id===actorId} variant={record.active?'danger':'default'}><form action={`/api/admin/records/user/${record.id}`} method="post"><input type="hidden" name="returnTo" value={returnTo}/>{!record.active?<input type="hidden" name="active" value="on"/>:null}<Localized as="button" copy={['title']} className={`button ${record.active?'danger':'success'}`} disabled={record.id===actorId} title={record.id===actorId?'Administrators cannot suspend their own account.':undefined}>{record.id===actorId?<Text message="Current account"/>:record.active?<Text message="Suspend account"/>:<Text message="Restore account"/>}</Localized></form></WorkspaceTaskDialog></>;
  if(record.view==='TRUCKS')return <WorkspaceTaskDialog title={record.active?'Deactivate vehicle':'Reactivate vehicle'} triggerLabel={record.active?'Deactivate vehicle':'Reactivate vehicle'} variant={record.active?'danger':'default'}><form action={`/api/admin/records/vehicle/${record.id}`} method="post"><input type="hidden" name="returnTo" value={returnTo}/>{!record.active?<input type="hidden" name="active" value="on"/>:null}<button className={`button ${record.active?'danger':'success'}`}>{record.active?<Text message="Deactivate vehicle"/>:<Text message="Reactivate vehicle"/>}</button></form></WorkspaceTaskDialog>;
  if(record.view==='DRIVERS')return <div className={styles.recordActions}><WorkspaceTaskDialog title="Driver permissions" triggerLabel="Edit permissions"><form action={`/api/admin/records/driver_permissions/${record.id}`} method="post" className="admin-record-permissions"><input type="hidden" name="returnTo" value={returnTo}/><label><input name="canManageCapacity" type="checkbox" defaultChecked={Boolean(record.can_manage_capacity)}/><Text message="Capacity updates"/></label><label><input name="canManageTracking" type="checkbox" defaultChecked={Boolean(record.can_manage_tracking)}/><Text message="Tracking updates"/></label><button className="button"><Save aria-hidden="true"/><Text message="Save permissions"/></button></form></WorkspaceTaskDialog><WorkspaceTaskDialog title={record.active?'Suspend Driver':'Restore Driver'} triggerLabel={record.active?'Suspend Driver':'Restore Driver'} variant={record.active?'danger':'default'}><form action={`/api/admin/records/driver/${record.id}`} method="post"><input type="hidden" name="returnTo" value={returnTo}/>{!record.active?<input type="hidden" name="active" value="on"/>:null}<button className={`button ${record.active?'danger':'success'}`}>{record.active?<Text message="Suspend Driver"/>:<Text message="Restore Driver"/>}</button></form></WorkspaceTaskDialog></div>;
  if(record.view==='CAPACITY'&&record.status!=='OFF_DUTY')return <WorkspaceTaskDialog title="Set Off Duty" triggerLabel="Set Off Duty" variant="danger"><form action={`/api/admin/records/capacity/${record.id}`} method="post"><input type="hidden" name="returnTo" value={returnTo}/><button className="button danger" name="command" value="OFF_DUTY"><Text message="Set Off Duty"/></button></form></WorkspaceTaskDialog>;
  if(record.view==='ROUTES')return <WorkspaceTaskDialog title="Remove preferred route" triggerLabel="Remove preferred route" variant="danger"><form action={`/api/admin/records/${String(record.record_kind).toLowerCase()}/${record.id}`} method="post"><input type="hidden" name="returnTo" value={removeReturnTo||'/admin/operations?view=ROUTES'}/><button className="button danger" name="command" value="REMOVE"><Text message="Remove preferred route"/></button></form></WorkspaceTaskDialog>;
  return null;
}

export default async function AdminOperationRecordPage({params,searchParams}:{params:Promise<{view:string;id:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser(['ADMIN','SUPPORT'],{allowLimited:true});
  const {view:rawView,id:rawSubject}=await params;
  // Next encodes a leading @ in dynamic route parameters.
  const subject=rawSubject.replace(/^%40/i,'@');let id=subject;const query=await searchParams;const view=rawView.toUpperCase();const config=views[view];
  if(!config)notFound();
  if(!hasPlatformPermission(user,PLATFORM_PERMISSIONS[config.permission]))redirect('/admin/operations');
  if(view==='USERS'){
    const isUsername=/^@[a-z0-9][a-z0-9_-]{1,63}$/i.test(subject);
    if(!isUsername&&!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(subject))notFound();
    let identity=isUsername?(await adminUsernames(user.id,{username:subject}))[0]:undefined;
    if(isUsername&&!identity)notFound();
    id=identity?.user_id||subject;
    const account=await getAdminAccountOverview(user,id,{providerKey:query.provider,businessPage:query.businessPage,truckPage:query.truckPage,trackingPage:query.trackingPage,documentPage:query.documentPage,supportPage:query.supportPage,devicePage:query.devicePage}).catch((error:unknown)=>{if(error instanceof Error&&error.message==='ACCOUNT_PROVIDER_NOT_RELATED')notFound();throw error;});
    if(!account)notFound();
    const businessPerson=['CUSTOMER','SHIPPER','RECEIVER'].includes(account.account.role);
    if(!businessPerson&&!identity)identity=(await adminUsernames(user.id,{ids:[id]}))[0];
    const canonicalSubject=!businessPerson&&identity?.username_chosen?'@'+identity.username:id;
    if(subject!==canonicalSubject){
      const kept=new URLSearchParams();
      if(query.task&&adminAccountReturnPath('/admin/operations/users/'+subject+'?'+new URLSearchParams({task:query.task})))kept.set('task',query.task);
      if(query.provider&&adminAccountReturnPath('/admin/operations/users/'+subject+'?'+new URLSearchParams({provider:query.provider})))kept.set('provider',query.provider);
      for(const key of adminAccountPageKeys){
        const page=query[key];if(page&&adminAccountPagePattern.test(page))kept.set(key,page);
      }
      const list=adminOperationListReturnPath(query.returnTo,'USERS');if(list)kept.set('returnTo',list);
      redirect('/admin/operations/users/'+canonicalSubject+(kept.size?'?'+kept:''));
    }
    const driverIds=account.fleet.items.flatMap(truck=>truck.driver?[truck.driver.id]:[]);
    const aliases=driverIds.length?await adminUsernames(user.id,{ids:driverIds}):[];
    const userPaths=Object.fromEntries([...(identity&&!businessPerson&&identity.username_chosen?[identity]:[]),...aliases.filter(person=>person.username_chosen)].map(person=>[person.user_id,person.username]));
    const listReturn=adminOperationListReturnPath(query.returnTo,'USERS');
    const returnTo=listReturn||'/admin/operations/users/'+canonicalSubject;
    const accountActions=RecordActions({record:{...account.account,view:'USERS'},returnTo,actorId:user.id,actorIsAdmin:account.actorIsAdmin});
    const businessWork=account.account.role==='CUSTOMER'&&hasPlatformPermission(user,'OPERATIONS')?await AdminBrokerWork({actorId:user.id,customerId:id}):null;
    return <div className={"page admin-operation-record-page "+styles.workspace}><Flash error={query.error} success={query.success}/><AdminAccountOverviewView usernames={userPaths} data={account} actions={accountActions} task={query.task} backHref={listReturn||'/admin/operations?view=USERS'} businessWork={businessWork}/></div>;
  }
  const record:any=await getAdminOperationRecord(user,view,id,query.kind||'');
  if(!record)notFound();
  const Icon=config.icon,accountReturn=adminAccountReturnPath(query.returnTo),inventoryReturn=adminOperationListReturnPath(query.returnTo,view);
  const recordPath=`/admin/operations/${view.toLowerCase()}/${record.id}`;
  const relatedOrigin=adminRelatedRecordReturnPath(query.returnTo);
  const relatedReturn=relatedOrigin?.split('?')[0]===recordPath?null:relatedOrigin;
  const reviewReturn=view==='TRACKING'&&query.returnTo&&hasPlatformPermission(user,'TRUST')?trackingReviewReturnPath(query.returnTo):null;
  const listHref=reviewReturn||accountReturn||inventoryReturn||relatedReturn||`/admin/operations?view=${view}`;
  const returningToAppeals=new URLSearchParams(inventoryReturn?.split('?')[1]).get('panel')==='appeals';
  const recordReturn=reviewReturn||accountReturn||inventoryReturn||relatedReturn;
  const detailParams=new URLSearchParams();if(record.record_kind)detailParams.set('kind',record.record_kind);if(recordReturn)detailParams.set('returnTo',recordReturn);
  const events=Array.isArray(record.events)?record.events:[];
  // The bounded Driver projection joins exactly its employing organization.
  const ownerKind=record.owner_kind||(view==='DRIVERS'?'ORGANIZATION':'');
  const canOpenWorkspaces=hasPlatformPermission(user,PLATFORM_PERMISSIONS.CUSTOMERS);
  const recovery=view==='TRACKING'?await getTrackingRecovery(user,id):null;
  const appeals=view==='TRACKING'?await listProviderTrackingAppeals(user,id):[];
  const reviewCase=reviewReturn&&typeof query.reviewCase==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.reviewCase)?query.reviewCase:null;
  const trackingMap=reviewCase?await adminTrackingLocation(user,id,reviewCase):view==='TRACKING'?await adminTrackingLocation(user,id):null;
  const documents=view==='TRUCKS'||view==='WORKSPACES'?await getAdminRecordDocuments(user,view,id,record.record_kind||'',query.documentPage):null;
  if(documents&&documents.page>1)detailParams.set('documentPage',String(documents.page));
  const returnTo=recordPath+(detailParams.size?'?'+detailParams:'');
  function relatedHref(path:string){
    const origin=accountReturn||relatedReturn||(inventoryReturn?returnTo:null);
    if(!origin)return path;
    if(path.split('?')[0]===origin.split('?')[0])return origin;
    return path+(path.includes('?')?'&':'?')+new URLSearchParams({returnTo:origin});
  }
  const backAction=<Link className="button secondary small" href={listHref}><ArrowLeft aria-hidden="true"/><Text message={reviewReturn?'Tracking interruption reviews':accountReturn?'Account':relatedReturn?'Back':returningToAppeals?'Unloading appeals':config.label}/></Link>;
  const actions=RecordActions({record,returnTo,removeReturnTo:listHref,actorId:user.id});
  const management=view==='TRACKING'&&recovery?.actions?.length?<aside className="admin-operation-actions"><h2><Text message="Management"/></h2><TrackingRecoveryControls context={recovery} returnTo={returnTo} allowOperationsDateEdit/></aside>:null;
  const recordDetails=<><section className="admin-operation-record-card">
      {view!=='TRACKING'?<header><div><h2><Text message="Record details"/></h2></div><StatusPill status={statusFor(record)}/></header>:null}
      {actions?<div className={styles.recordActions}>{actions}</div>:null}
      <dl>{factsFor(record).map(([label,value])=><div key={label}><dt><Text message={label}/></dt><dd>{['Role','Type','Capacity','Visibility','Tracking mode','Capacity updates','Tracking updates','Geometry'].includes(label)?<Text message={text(value)}/>:React.isValidElement(value)?value:value===null||value===undefined||value===''?<Text message="Not recorded"/>:text(value)}</dd></div>)}</dl>
      <div className="admin-record-links">
        {record.provider_handle?<a className="button secondary" href={`/@${record.provider_handle}`}><ExternalLink aria-hidden="true"/><Text message="Transporter profile"/></a>:null}
        {record.vehicle_id&&view!=='TRUCKS'?<Link className="button secondary" href={relatedHref(`/admin/operations/trucks/${record.vehicle_id}`)}><Truck aria-hidden="true"/><Text message="Open vehicle"/></Link>:null}
        {record.workspace_id&&canOpenWorkspaces?<Link className="button secondary" href={relatedHref(`/admin/operations/workspaces/${record.workspace_id}?kind=${record.workspace_kind}`)}><Building2 aria-hidden="true"/><Text message="Open workspace"/></Link>:null}
        {record.owner_id&&canOpenWorkspaces?<Link className="button secondary" href={relatedHref(`/admin/operations/workspaces/${record.owner_id}?kind=${ownerKind}`)}><Building2 aria-hidden="true"/><Text message="Open owner"/></Link>:null}
      </div>
    </section></>;
  if(view==='TRACKING'){
    const openAppeals=appeals.filter((appeal:any)=>appeal.status==='OPEN');
    const reviewAppeal=(appeal:any)=><WorkspaceTaskDialog key={appeal.id} title="Review unloading appeal" triggerLabel="Review appeal"><form action={`/api/admin/tracking-appeals/${appeal.id}`} method="post" className="stack"><input type="hidden" name="returnTo" value={returnTo}/><p>{appeal.reason}</p><label><Text message="Investigation note"/><textarea name="note" minLength={5} maxLength={1000} required/></label><label><Text message="Decision"/><select name="decision" required defaultValue=""><option value="" disabled><Text message="Choose a decision"/></option><option value="APPROVED"><Text message="Approve handover after investigation"/></option><option value="RELEASED"><Text message="Release driver and close tracking"/></option><option value="DISMISSED"><Text message="Keep tracking active"/></option></select></label><button className="button"><Text message="Save decision"/></button></form></WorkspaceTaskDialog>;
    return <div className={"page admin-operation-record-page "+styles.workspace+' '+trackingStyles.page}>
      <PageHeader icon={Icon} title={titleFor(record)} action={backAction}/>
      {isDemoTrackingShipment(id)?<DemoTrackingLabel/>:null}<Flash error={query.error} success={query.success}/>
      <Localized as="section" copy={['aria-label']} className={trackingStyles.overview} aria-label="Tracking">
        <div className={trackingStyles.identity}><StatusPill status={statusFor(record)}/><span>{record.platform_number} · {record.driver_name}</span></div><p className={trackingStyles.cargo}>{record.cargo_summary}</p>
        {openAppeals.length?<div className={trackingStyles.urgent}><strong><Text message="Unloading appeals"/> · {openAppeals.length}</strong>{openAppeals.map(reviewAppeal)}</div>:null}
        <div className={trackingStyles.tasks}>
          <RecordTaskDialog title="Record details" reference={record.code} icon={<PackageSearch aria-hidden="true"/>}>{recordDetails}{management}</RecordTaskDialog>
          <RecordTaskDialog title="Status timeline" reference={record.code} icon={<CalendarClock aria-hidden="true"/>}><section className="admin-operation-timeline">{events.length?<ol>{events.map((event:any)=><li key={event.id}><span/><div><strong><Text message={displayStatus(event.status)}/></strong>{isDemoTrackingShipment(id)?<DemoTrackingLabel kind="event"/>:null}<p>{event.note||<Text message="Status updated"/>}</p><small>{date(event.created_at)}</small>{event.has_proof?<TrackingProofLink shipmentId={id} eventId={event.id} captureVerification={event.proof_capture_verification}/>:null}</div></li>)}</ol>:<div className="empty-state"><Text message="No status events recorded."/></div>}</section></RecordTaskDialog>
          {appeals.length?<RecordTaskDialog title="Unloading appeals" reference={record.code}><section className="card">{appeals.map((appeal:any)=><article key={appeal.id}><p>{appeal.reason}</p><span className="status"><Text message={appeal.status}/></span>{appeal.status==='OPEN'?reviewAppeal(appeal):<p>{appeal.resolution_note}</p>}</article>)}</section></RecordTaskDialog>:null}
        </div>
      </Localized>
      {reviewCase&&<p className="meta"><Text message={trackingMap?'Last GPS area at review request':'No GPS area is available for this review.'}/></p>}
      {trackingMap?<div className={trackingStyles.map}><TrackingLocationMap shipment={trackingMapData(trackingMap)} showProgress={false} compact/></div>:null}
    </div>;
  }
  return <div className={"page admin-operation-record-page "+styles.workspace}>
    <PageHeader icon={Icon} title={titleFor(record)} action={backAction}/>
    {view==='TRACKING'&&isDemoTrackingShipment(id)?<DemoTrackingLabel/>:null}
    <Flash error={query.error} success={query.success}/>
    {recordDetails}
    {documents?<AdminRecordDocuments data={documents} title={view==='TRUCKS'?'Vehicle documents':'Workspace documents'} path={`/admin/operations/${view.toLowerCase()}/${id}`} query={{kind:record.record_kind||undefined,returnTo:recordReturn||undefined}} returnTo={returnTo}/>:null}

  </div>;
}
