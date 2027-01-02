export const metadata={"title":"Platform records","description":"Find and manage accounts, vehicles and operational records within your permissions.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {WorkspaceTaskDialog} from '@/components/workspace-task-dialog';
import {WorkspaceFilterForm} from '@/components/workspace-filter-form';
import {adminUsernames} from '@/lib/platform-admin/account';
import styles from '@/app/admin/admin-presentation.module.css';

import {listProviderTrackingAppeals} from '@/lib/provider-tracking.js';
import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import {NavigationLink} from '@/components/navigation-link';
import {transporterKind,transporterKindLabel} from '@/lib/transporter-kind.js';
import { redirect } from 'next/navigation';
import { Activity, Ellipsis, ArrowLeft, Building2, Eye, Gauge, PackageSearch, Route, Search, Trash2, Truck, UserRoundCog, Users } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getAdminOperations, hasPlatformPermission, PLATFORM_PERMISSIONS } from '@/lib/platform-admin.js';
import { PageHeader } from '@/components/page-header';
import { Flash } from '@/components/flash';
import { StatusPill } from '@/components/status-pill';
import { displayStatus } from '@/lib/ui';
import { DisplayDate } from '@/components/display-date';
import { Pagination } from '@/components/pagination';
import {adminOperationReturnPath} from '@/lib/admin-account-navigation.js';

const views=[
  {id:'USERS',label:'Accounts',searchLabel:'Search Accounts',placeholder:'Name, email or @username',count:'users',icon:Users,permission:'CUSTOMERS'},
  {id:'WORKSPACES',label:'Organizations and transporter profiles',searchLabel:'Search organizations and profiles',placeholder:'Name or city',count:'workspaces',icon:Building2,permission:'CUSTOMERS'},
  {id:'TRUCKS',label:'Vehicles',searchLabel:'Search Vehicles',placeholder:'Vehicle number or plate',count:'trucks',icon:Truck,permission:'OPERATIONS'},
  {id:'DRIVERS',label:'Driver Access',searchLabel:'Search Driver Access',placeholder:'Driver or vehicle number',count:'drivers',icon:UserRoundCog,permission:'OPERATIONS'},
  {id:'TRACKING',label:'Tracking',searchLabel:'Search Tracking',placeholder:'Shipment code or route',count:'tracking',icon:PackageSearch,permission:'OPERATIONS'},
  {id:'CAPACITY',label:'Capacity',searchLabel:'Search Capacity',placeholder:'Vehicle or transporter',count:'board_capacity',icon:Gauge,permission:'OPERATIONS'},
  {id:'ROUTES',label:'Preferred route',searchLabel:'Search preferred routes',placeholder:'City or transporter',count:'routes',icon:Route,permission:'OPERATIONS'},
] as const;

function isBusinessAccount(role:string) {
  return ['CUSTOMER','SHIPPER','RECEIVER'].includes(role);
}

function accountRoleLabel(role:string) {
  if(isBusinessAccount(role))return 'Business account';
  if(role==='TRANSPORTER')return 'Transporter';
  if(role==='DRIVER')return 'Driver';
  if(role==='SUPPORT')return 'Team member';
  if(role==='ADMIN')return 'Administrator';
  return 'Account';
}

function workspaceTypeLabel(type:string){
  if(type==='ENTERPRISE_SHIPPER')return 'Business workspace';
  if(type==='ENTERPRISE_RECEIVER')return 'Receiver workspace';
  if(type==='TRANSPORT_COMPANY')return transporterKindLabel('FLEET_TRANSPORTER');
  if(transporterKind(type)||type==='INDEPENDENT_PROVIDER')return transporterKindLabel(type);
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
  const activeView=allowedViews.find(item=>item.id===requested)??allowedViews[0];
  const view=activeView.id;
  const trackingQuery=new URLSearchParams({view:'TRACKING',...(query.q?{q:query.q}:{}),...(query.page?{page:query.page}:{})});
  const trackingReturn=adminOperationReturnPath(`/admin/operations?${trackingQuery}`)||'/admin/operations?view=TRACKING';
  if(view==='TRACKING'&&query.panel==='appeals'){
    const appeals=await listProviderTrackingAppeals(user);
    const appealsReturn=trackingReturn+'&panel=appeals';
    return <div className={"page admin-operations "+styles.workspace}>
      <PageHeader title={<Text message="Unloading appeals"/>} action={<Link className="button secondary" href={trackingReturn}><ArrowLeft aria-hidden="true"/><Text message="Tracking"/></Link>}/>
      <Flash error={query.error} success={query.success}/>
      {appeals.length?<div className="admin-record-list">{appeals.map((appeal:any)=><article key={appeal.id}><div><strong>{appeal.code}</strong><p>{appeal.reason}</p></div><Link className="button secondary small" href={recordHref('TRACKING',{id:appeal.shipment_id},appealsReturn)}><Text message="Review shipment"/></Link></article>)}</div>:<p className="empty-state"><Text message="No open unloading appeals."/></p>}
    </div>;
  }
  const data:any=await getAdminOperations(user,query.q||'',{...query,view});
  let records:any[]=data.items;
  if(view==='USERS'){
    const aliases=await adminUsernames(user.id,{ids:records.map(record=>record.id)});
    const byId=new Map(aliases.map(row=>[row.user_id,row]));
    records=records.map(record=>({...record,username:!isBusinessAccount(record.role)&&byId.get(record.id)?.username_chosen?byId.get(record.id)?.username:undefined}));
  }
  const returnTo=adminOperationReturnPath(`/admin/operations?${new URLSearchParams({view,...(query.q?{q:query.q}:{}),page:String(data.pagination.page)})}`)||`/admin/operations?view=${view}`;

  const navigation=<Localized as="nav" copy={["aria-label"]} className="admin-view-tabs" aria-label="Platform record type">
    {allowedViews.map(item=>{
      const Icon=item.icon;
      return <NavigationLink key={item.id} className={view===item.id?'active':''}
        aria-current={view===item.id?'page':undefined}
        href={`/admin/operations?view=${item.id}${query.q?`&q=${encodeURIComponent(query.q)}`:''}`}>
        <Icon aria-hidden="true"/><span className={styles.tabLabel}><Text message={item.id==='WORKSPACES'?'Workspaces':item.label}/></span>
      </NavigationLink>;
    })}
  </Localized>;
  return <div className={"page admin-operations "+styles.workspace}>
    <PageHeader
      title={<Text message={view==='USERS'||view==='WORKSPACES'||requested===view?activeView.label:'Platform Records'}/>}
      action={<WorkspaceTaskDialog key={view} title="Platform Records" triggerLabel="More" variant="overview" icon={<Ellipsis aria-hidden="true"/>}>
        <div className={styles.mobileRecords}>{navigation}</div>
        <div className={styles.recordActions}>
          {view==='TRACKING'?<Link className="button secondary small" href={returnTo+'&panel=appeals'}><Text message="Unloading appeals"/></Link>:null}
          {hasPlatformPermission(user,'OPERATIONS')?<Link href="/admin/attention" className="button secondary small"><Text message="Needs attention"/></Link>:null}
          {user.role==='ADMIN'&&view==='TRUCKS'?<Link href="/admin/devices" className="button secondary small"><Text message="GPS devices"/></Link>:null}
          {user.role==='ADMIN'&&view==='USERS'?<Link href="/admin/privacy" className="button secondary small"><Text message="Account deletion requests"/></Link>:null}
        </div>
        <section className={"stats compact-admin-stats "+styles.compactCounts}>
          {allowedViews.map(({id,label,count})=><div className="stat" key={id}>
            <span className="meta"><Text message={id==='USERS'?'Users':id==='CAPACITY'?'Empty or Partial vehicles':label}/></span>
            <strong>{data.counts[count]}</strong>
          </div>)}
        </section>
      </WorkspaceTaskDialog>}
    />
    <Flash error={query.error} success={query.success}/>
    <div className={styles.desktopRecords} data-navigation-tabs="">{navigation}</div>
    <WorkspaceFilterForm key={JSON.stringify([view,query.q])} action="/admin/operations" className={`board-filter-bar ${styles.recordSearch}`}>
      <input type="hidden" name="view" value={view}/>
      <div className="form-group"><label htmlFor="operations-search"><Search aria-hidden="true"/><Text message={activeView.searchLabel}/></label><Localized as="input" copy={["placeholder"]} id="operations-search" name="q" defaultValue={query.q||''} placeholder={activeView.placeholder}/></div>
      <button className="button icon-button-label"><Search aria-hidden="true"/><span><Text message="Search"/></span></button>
      {data.query?<Link href={`/admin/operations?view=${view}`} className="button secondary"><Text message="Clear"/></Link>:null}
    </WorkspaceFilterForm>

    <section className="admin-record-section">
      <div className="admin-record-list">
        {view==='USERS'?records.map(record=><article key={record.id}>
          <div>
            <strong>{record.name}</strong>
            {record.username?<small>@{record.username}</small>:null}
            {record.matched_business_handle?<small><Text message="Workspace username"/> · {record.matched_business_name} · @{record.matched_business_handle}</small>:null}
            <span>{record.email} · {record.phone||<Text message="Phone not added"/>}</span>
            <small>
              {record.workspace_name&&record.workspace_name!=='Loadgistic'&&record.workspace_name!==record.matched_business_name?<>{record.workspace_name} · </>:null}
              <Text message={accountRoleLabel(record.role)}/>
              {record.matched_business_handle?<> · <Text message="Owner"/></>:null}
            </small>
          </div>
          <StatusPill status={record.active?'ACTIVE':'SUSPENDED'}/>
          <div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div>
        </article>):null}
        {view==='WORKSPACES'?records.map(record=><article key={`${record.record_kind}-${record.id}`}>
          <div>
            <strong>{record.name}</strong>
            <span><Text message={workspaceTypeLabel(record.type)}/> · {record.city||<Text message="Location unavailable"/>}</span>
            <small><Text message="Users"/> {record.user_count} · <Text message="Active vehicles"/> {record.truck_count} · <Text message="Tracking"/> {record.tracking_count}</small>
          </div>
          <div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div>
        </article>):null}
        {view==='TRUCKS'?records.map(record=><article key={record.id}><div><strong>{record.platform_number} · {record.make} {record.model}</strong><span>{record.owner_name} · {record.cargo_configuration}<Text message=" · plate "/>{record.plate||<Text message="Not recorded"/>}</span><small>{record.capacity_status?<><Text message={displayStatus(record.capacity_status)}/> · {record.location_area||<Text message="Location unavailable"/>}{record.capacity_updated_at?<> · <DisplayDate value={record.capacity_updated_at} time/></>:null}</>:<Text message="No capacity update"/>}</small></div><StatusPill status={record.active?'ACTIVE':'INACTIVE'}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='DRIVERS'?records.map(record=><article key={record.id}><div><strong>{record.name}</strong><span>{record.owner_name} · {record.platform_number||<Text message="No assigned vehicle"/>}</span><small>{record.can_manage_capacity?<Text message="Capacity updates"/>:null}{record.can_manage_capacity&&record.can_manage_tracking?' · ':null}{record.can_manage_tracking?<Text message="Tracking updates"/>:null}{!record.can_manage_capacity&&!record.can_manage_tracking?<Text message="Duty control only"/>:null}</small></div><StatusPill status={record.active?'ACTIVE':'SUSPENDED'}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='TRACKING'?records.map(record=><article key={record.id}><div><strong>{record.code} · {record.cargo_summary}</strong><span>{record.origin} → {record.destination}</span><small>{record.provider_name} · {record.platform_number}<Text message=" · Driver "/>{record.driver_name}<Text message=" · updated "/><DisplayDate value={record.updated_at} time/></small></div><StatusPill status={record.operational_status}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><PackageSearch aria-hidden="true"/><Text message="Open Tracking"/></Link>{record.provider_handle?<a className="button secondary small" href={`/@${record.provider_handle}`}><Building2 aria-hidden="true"/><Text message="Transporter"/></a>:null}</div></article>):null}
        {view==='CAPACITY'?records.map(record=><article key={record.id}><div><strong>{record.platform_number} · {record.make} {record.model}</strong><span>{record.owner_name} · {record.location_area||<Text message="Location unavailable"/>}</span><small>{record.status==='PARTIAL'?<Text message="Partial space"/>:record.status==='EMPTY'?<Text message="Empty vehicle"/>:<Text message={displayStatus(record.status)}/>} · <Text message={record.visibility==='PRIVATE_NETWORK'?'Dispatch workflow':record.visibility==='PUBLIC_MARKET'?'Example Network':displayStatus(record.visibility)}/><Text message=" · updated "/><DisplayDate value={record.updated_at} time/></small></div><StatusPill status={record.status}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
        {view==='ROUTES'?records.map(record=><article key={`${record.record_kind}-${record.id}`}><div><strong>{record.owner_name}</strong><span>{record.geometry==='RADIUS'?<Text message="Area around {place}" values={{place:record.origin}}/>:`${record.origin} → ${record.destination}`}</span><small>{record.geometry==='RADIUS'?<Text message="Preferred area"/>:<Text message="Preferred route"/>}<Text message=" · added "/><DisplayDate value={record.created_at} time/></small></div><StatusPill status={record.geometry==='RADIUS'?'SERVICE_AREA':'ROUTE'}/><div className={styles.rowActions}><Link className="button secondary small" href={recordHref(view,record,returnTo)}><Eye aria-hidden="true"/><Text message="Open"/></Link></div></article>):null}
      </div>
      {!records.length?<div className="empty-state"><Text message="No records match this search."/></div>:null}
      <Pagination path="/admin/operations" query={{q:query.q,view}} page={data.pagination.page} pageCount={data.pagination.pageCount} total={data.pagination.total}/>
    </section>

  </div>;
}
