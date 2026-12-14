export const metadata={"title":"Location devices","description":"Review managed location sources and supported tracker connections.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';
import styles from '@/app/admin/admin-presentation.module.css';
import Link from 'next/link';
import {Satellite,ArrowLeft,Plus} from 'lucide-react';
import {requireUser} from '@/lib/auth';
import {PageHeader} from '@/components/page-header';
import {Text,Localized} from '@/components/localization';
import {AdminDeviceProvision} from '@/components/admin-device-provision';
import {DisclosureSummary} from '@/components/disclosure-summary';
import {Pagination} from '@/components/pagination';
import {WorkspaceTaskDialog} from '@/components/workspace-task-dialog';
import {getAdminDemoFixtureChoices,getAdminProviderDevices,searchAdminTransportProviders} from '@/lib/telematics.js';
import {readSyntheticGatewayDevice} from '@/lib/telematics-gateway-registration.js';
import {gpsDeviceDisplayLabel} from '@/lib/demo-admin-spare.js';
export default async function AdminDevices({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const user=await requireUser(['ADMIN']),query=await searchParams;
 const path='/admin/devices';
 const searchTerm=String(query.q||'').trim().slice(0,80);
 const requestedPage=/^[1-9][0-9]{0,4}$/.test(query.page||'')?Number(query.page):1;
 const selectedKind:'ORGANIZATION'|'PROVIDER_PROFILE'|null=query.kind==='ORGANIZATION'||query.kind==='PROVIDER_PROFILE'?query.kind:null;
 const selected=query.owner&&selectedKind?await getAdminProviderDevices(user,query.owner,selectedKind,Number(query.devicePage)||1):null;
 const data=!selected&&searchTerm?await searchAdminTransportProviders(user,searchTerm,requestedPage,8):null;
 const providerPage=searchTerm?(data?.pagination.page||requestedPage):1;
 const providerQuery=new URLSearchParams(searchTerm?{q:searchTerm}:{});
 if(providerPage>1)providerQuery.set('page',String(providerPage));
 const resultsHref=path+(providerQuery.size?'?'+providerQuery:'');
 const selectedOwner=selected&&selectedKind?{id:selected.owner.id,name:selected.owner.name,kind:selectedKind}:null;
 const fixtureChoices=selectedOwner&&process.env.TELEMATICS_DEMO_GATEWAY_ID?await getAdminDemoFixtureChoices(user,selectedOwner.id,selectedOwner.kind):[];
 const demoFixtures=await Promise.all(fixtureChoices.map(async fixture=>({imei:fixture.imei,label:fixture.label,linked:fixture.linked,
  ready:!fixture.linked&&(fixture.registration==='CREATE'||await readSyntheticGatewayDevice(process.env.TELEMATICS_DEMO_GATEWAY_ID!,fixture.imei).then(()=>true).catch(()=>false))})));
 const ownerPath=(id:string,kind:string,devicePage?:number)=>{
  const params=new URLSearchParams(providerQuery);
  params.set('owner',id);
  params.set('kind',kind);
  if(devicePage)params.set('devicePage',String(devicePage));
  return path+'?'+params;
 };
 const returnTo=selected?resultsHref:'/admin/operations?view=TRUCKS';
 return <div className="page">
  <PageHeader icon={Satellite} title={<Text message="Fleet GPS devices"/>}
   action={<Link href={returnTo} className="button secondary small"><ArrowLeft size={16} aria-hidden="true"/><Text message={selected?'Transport providers':'Vehicles'}/></Link>}/>
  {!selected?<form method="get" className="board-filter-bar"><label><Text message="Find transport provider"/><input name="q" maxLength={80} defaultValue={searchTerm}/></label><button className="button secondary"><Text message="Search"/></button></form>:null}
  {selected?<Localized as="section" copy={['aria-label']} className="stack" aria-label="GPS devices"><h2 style={{fontSize:'1.2rem',lineHeight:1.3,margin:0}}>{selected.owner.name}</h2>
   <WorkspaceTaskDialog title="Add GPS device" triggerLabel="Add GPS device" triggerClassName="button" icon={<Plus aria-hidden="true"/>}><AdminDeviceProvision owners={selectedOwner?[selectedOwner]:[]} selectedOwnerId={selected.owner.id} gatewayId={process.env.TELEMATICS_DEFAULT_GATEWAY_ID===process.env.TELEMATICS_DEMO_GATEWAY_ID?'':process.env.TELEMATICS_DEFAULT_GATEWAY_ID||''} demoGatewayId={process.env.TELEMATICS_DEMO_GATEWAY_ID||''} demoFixtures={demoFixtures} syntheticOnlyLocal={process.env.TELEMATICS_LOCAL_SYNTHETIC_ONLY==='true'} query={searchTerm} providerPage={providerPage}/></WorkspaceTaskDialog>
   {selected.items.length?<div className="form-grid">{selected.items.map(device=>{
    const label=gpsDeviceDisplayLabel(device);
    return <details className="card" key={device.id}>
     <DisclosureSummary className={styles.deviceDisclosure}>
      <span>
       <strong>{label}</strong>{device.synthetic&&!label.toLowerCase().includes('demo')?<span className="meta"> · <Text message="Example GPS device"/></span>:null}
       <span className={`meta ${styles.deviceAssignment}`}>{device.assignedVehicleLabel?<><Text message="Assigned vehicle"/>: {device.assignedVehicleLabel}</>:<Text message="Not assigned to a vehicle"/>}</span>
      </span>
     </DisclosureSummary>
     <p className="meta">{device.last_seen_at?<><Text message="Last report"/>: <time dateTime={device.last_seen_at}><DisplayDate value={device.last_seen_at} time/></time></>:<Text message="No GPS report yet."/>}</p>
    </details>;
   })}</div>:<p><Text message="No GPS devices linked to this provider yet."/></p>}
   <p className="meta"><Text message="The provider assigns devices to vehicles in Fleet."/></p>
   {selected.pageCount>1?<Localized as="nav" copy={['aria-label']} aria-label="Device pages"><span>{selected.page} / {selected.pageCount}</span>{selected.page>1?<Link className="button secondary small" href={ownerPath(selected.owner.id,selectedKind!,selected.page-1)}><Text message="Previous"/></Link>:null}{selected.page<selected.pageCount?<Link className="button secondary small" href={ownerPath(selected.owner.id,selectedKind!,selected.page+1)}><Text message="Next"/></Link>:null}</Localized>:null}</Localized>:null}
  {!selected&&!data?<p className="meta"><Text message="Search by provider name to add or review GPS devices."/></p>:null}
  {data?<>{data.items.length?<Localized as="nav" copy={['aria-label']} className="form-grid" aria-label="Transport providers">{data.items.map(owner=><Link key={owner.id} href={ownerPath(owner.id,owner.record_kind)} className="button secondary small">{owner.name}</Link>)}</Localized>:<p className="meta"><Text message="No transport providers found."/></p>}
   <Pagination path={path} query={{q:searchTerm}} page={data.pagination.page} pageCount={data.pagination.pageCount} total={data.pagination.total}/></>:null}
 </div>;
}
