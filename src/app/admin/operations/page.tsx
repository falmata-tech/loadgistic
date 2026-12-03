export const metadata={"title":"Platform records","description":"Find and manage accounts, vehicles and operational records within your permissions.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {adminUsernames} from '@/lib/platform-admin/account';
import styles from '@/app/admin/admin-presentation.module.css';

import {listProviderTrackingAppeals} from '@/lib/provider-tracking.js';
import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Activity, Building2, Eye, Gauge, PackageSearch, Route, Search, Trash2, Truck, UserRoundCog, Users } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getAdminOperations, hasPlatformPermission, PLATFORM_PERMISSIONS } from '@/lib/platform-admin.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import { relativeTime } from '@/lib/ui';
import { Pagination } from '@/components/pagination';
import {adminOperationReturnPath} from '@/lib/admin-account-navigation.js';

const views=[
  {id:'USERS',label:'Accounts',icon:Users,permission:'CUSTOMERS'},
  {id:'WORKSPACES',label:'Workspaces',icon:Building2,permission:'CUSTOMERS'},
  {id:'TRUCKS',label:'Vehicles',icon:Truck,permission:'OPERATIONS'},
  {id:'DRIVERS',label:'Driver Access',icon:UserRoundCog,permission:'OPERATIONS'},
  {id:'TRACKING',label:'Tracking',icon:PackageSearch,permission:'OPERATIONS'},
  {id:'CAPACITY',label:'Capacity',icon:Gauge,permission:'OPERATIONS'},
  {id:'ROUTES',label:'Preferred route',icon:Route,permission:'OPERATIONS'},
] as const;

function workspaceTypeLabel(type:string){
  if(type==='ENTERPRISE_SHIPPER')return 'Shipper / broker workspace';
  if(type==='ENTERPRISE_RECEIVER')return 'Receiver workspace';
  if(type==='TRANSPORT_COMPANY')return 'Transport Provider';
  if(['SELF_MANAGED_DRIVER','OWNER_OPERATOR','INDEPENDENT_PROVIDER'].includes(type))return 'Transport Provider';
  return type.replaceAll('_',' ').toLowerCase();
}

function recordHref(view:string,record:any,returnTo=''){
  const params=new URLSearchParams();
  if(returnTo)params.set('returnTo',returnTo);
  if(record.record_kind)params.set('kind',record.record_kind);
  return `/admin/operations/${view.toLowerCase()}/${view==='USERS'&&record.username?'@'+record.username:record.id}${params.size?'?'+params:''}`;
}

export default async function AdminOperationsPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const user=await requireUser(['ADMIN','SUPPORT'],{allowLimited:true});
  const query=await searchParams;
  const allowedViews=views.filter(item=>hasPlatformPermission(user,PLATFORM_PERMISSIONS[item.permission]));
  if(!allowedViews.length)redirect('/support');
  const requested=String(query.view||'USERS').toUpperCase();
  const view=allowedViews.some(item=>item.id===requested)?requested:allowedViews[0].id;
  const data:any=await getAdminOperations(user,query.q||'',{...query,view});
  let records:any[]=data.items;
  if(view==='USERS'){
    const aliases=await adminUsernames(user.id,{ids:records.map(record=>record.id)});
    const byId=new Map(aliases.map(row=>[row.user_id,row]));
    records=records.map(record=>({...record,username:!['CUSTOMER','SHIPPER','RECEIVER'].includes(record.role)&&byId.get(record.id)?.username_chosen?byId.get(record.id)?.username:undefined}));
  }
  const appeals=view==='TRACKING'?await listProviderTrackingAppeals(user):[];
  const returnTo=adminOperationReturnPath(`/admin/operations?${new URLSearchParams({view,...(query.q?{q:query.q}:{}),page:String(data.pagination.page)})}`)||`/admin/operations?view=${view}`;

  return <div className={"page admin-operations "+styles.workspace}>
    <PageHeader title={<Text message={view==='USERS'?'Accounts':view==='WORKSPACES'?'Workspaces':'Platform Records'}/>}/>
    {hasPlatformPermission(user,'OPERATIONS')?<Link href="/admin/attention" className="button secondary small"><Text message="Needs attention"/></Link>:null}
    {user.role==='ADMIN'&&view==='TRUCKS'?<Link href="/admin/devices" className="button secondary small"><Text message="GPS devices"/></Link>:null}
    <Flash error={query.error} success={query.success}/>
    {user.role==='ADMIN'&&view==='USERS'?<Link href="/admin/privacy" className="button secondary"><Text message="Account deletion requests"/></Link>:null}
    <section className={"stats compact-admin-stats "+styles.compactCounts}>
      <div className="stat"><span className="meta"><Text message="Provider workspaces"/></span><strong>{data.counts.workspaces}</strong></div>
      <div className="stat"><span className="meta"><Text message="Users"/></span><strong>{data.counts.users}</strong></div>
      <div className="stat"><span className="meta"><Text message="Vehicles"/></span><strong>{data.counts.trucks}</strong></div>
      <div className="stat"><span className="meta"><Text message="Tracking"/></span><strong>{data.counts.tracking}</strong></div>
      <div className="stat"><span className="meta"><Text message="Empty or Partial vehicles"/></span><strong>{data.counts.board_capacity}</strong></div>
    </section>
    <Localized as="nav" copy={["aria-label"]} className="admin-view-tabs" aria-label="Platform record type">
      {allowedViews.filter(item=>item.id!=='WORKSPACES').map(item=>{const Icon=item.icon;return <Link key={item.id} className={view===item.id?'active':''} href={`/admin/operations?view=${item.id}${query.q?`&q=${encodeURIComponent(query.q)}`:''}`}><Icon aria-hidden="true"/>{item.label}</Link>;})}
    </Localized>

    {view==='TRACKING'&&appeals.length?<section className="card"><h2><Text message="Unloading appeals"/></h2>{appeals.length?appeals.map((appeal:any)=><article key={appeal.id}><strong>{appeal.code}</strong><p>{appeal.reason}</p><Link className="button secondary small" href={`/admin/operations/tracking/${appeal.shipment_id}`}><Text message="Review shipment"/></Link></article>):<p className="meta"><Text message="No open unloading appeals."/></p>}</section>:null}
    <form className="board-filter-bar" method="get">
      <input type="hidden" name="view" value={view}/>
      <div className="form-group"><label htmlFor="operations-search"><Search aria-hidden="true"/><Text message="Search "/>{views.find(item=>item.id===view)?.label}</label><Localized as="input" copy={["placeholder"]} id="operations-search" name="q" defaultValue={query.q||''} placeholder="Name, account, vehicle number, or shipment code"/></div>
      <button className="button icon-button-label"><Search aria-hidden="true"/><Text message="Search"/></button>
      {data.query?<Link href={`/admin/operations?view=${view}`} className="button secondary"><Text message="Clear"/></Link>:null}
    </form>

    <section className="admin-record-section">
      <div className="admin-record-list">
        {view==='USERS'?records.map(record=><article key={record.id}><div><strong>{record.name}</strong>{record.username?<small>@{record.username}</small>:null}{record.matched_business_handle?<small><Text message="Workspace username"/> · {record.matched_business_name} · @{record.matched_business_handle}</small>:null}<span>{record.email} · {record.phone||'Phone not added'}</span><small>{record.workspace_name} · {<Text message={record.role==='TRANSPORTER'?'Transport Provider':record.role==='DRIVER'?'Driver':record.role==='SUPPORT'?'Team member':record.role==='ADMIN'?'Administrator':'Account'}/>}</small></div><StatusPill status={record.active?'ACTIVE':'SUSPENDED'}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='WORKSPACES'?records.map(record=><article key={`${record.record_kind}-${record.id}`}><div><strong>{record.name}</strong><span><Text message={workspaceTypeLabel(record.type)}/> · {record.city||'Location not added'}</span><small>{record.user_count}<Text message=" users · "/>{record.truck_count}<Text message=" active vehicles · "/>{record.tracking_count}<Text message=" Tracking sessions"/></small></div><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='TRUCKS'?records.map(record=><article key={record.id}><div><strong>{record.platform_number} · {record.make} {record.model}</strong><span>{record.owner_name} · {record.cargo_configuration}<Text message=" · plate "/>{record.plate||'not recorded'}</span><small>{record.capacity_status?`${record.capacity_status.replaceAll('_',' ')} · ${record.location_area||'Area not updated'} · ${relativeTime(record.capacity_updated_at)}`:<Text message="No capacity update"/>}</small></div><StatusPill status={record.active?'ACTIVE':'INACTIVE'}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='DRIVERS'?records.map(record=><article key={record.id}><div><strong>{record.name}</strong><span>{record.owner_name} · {record.platform_number||'No assigned vehicle'}</span><small>{[record.can_manage_capacity?'Capacity updates':null,record.can_manage_tracking?'Tracking updates':null].filter(Boolean).join(' · ')||'Duty control only'}</small></div><StatusPill status={record.active?'ACTIVE':'SUSPENDED'}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='TRACKING'?records.map(record=><article key={record.id}><div><strong>{record.code} · {record.cargo_summary}</strong><span>{record.origin} → {record.destination}</span><small>{record.provider_name} · {record.platform_number}<Text message=" · Driver "/>{record.driver_name}<Text message=" · updated "/>{relativeTime(record.updated_at)}</small></div><StatusPill status={record.operational_status}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record)}><PackageSearch aria-hidden="true"/><Text message="Open Tracking"/></Link>{record.provider_handle?<a className="button secondary small" href={`/@${record.provider_handle}`}><Building2 aria-hidden="true"/><Text message="Transporter"/></a>:null}</div></article>):null}
        {view==='CAPACITY'?records.map(record=><article key={record.id}><div><strong>{record.platform_number} · {record.make} {record.model}</strong><span>{record.owner_name} · {record.location_area||'Area not updated'}</span><small>{record.status==='PARTIAL'?<Text message="Partial space"/>:record.status==='EMPTY'?<Text message="Empty vehicle"/>:record.status==='OFF_DUTY'?<Text message="Off Duty"/>:record.status.replaceAll('_',' ')} · {record.visibility.replaceAll('_',' ')}<Text message=" · updated "/>{relativeTime(record.updated_at)}</small></div><StatusPill status={record.status}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='ROUTES'?records.map(record=><article key={`${record.record_kind}-${record.id}`}><div><strong>{record.owner_name}</strong><span>{record.geometry==='RADIUS'?`Area around ${record.origin}`:`${record.origin} → ${record.destination}`}</span><small>{record.geometry==='RADIUS'?<Text message="Preferred area"/>:<Text message="Preferred route"/>}<Text message=" · added "/>{relativeTime(record.created_at)}</small></div><StatusPill status={record.geometry==='RADIUS'?'SERVICE_AREA':'ROUTE'}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
      </div>
      {!records.length?<div className="empty-state"><Text message="No "/>{views.find(item=>item.id===view)?.label.toLowerCase()}<Text message=" match this search."/></div>:null}
      <Pagination path="/admin/operations" query={{q:query.q,view}} page={data.pagination.page} pageCount={data.pagination.pageCount} total={data.pagination.total}/>
    </section>

  </div>;
}
