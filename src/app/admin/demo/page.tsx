export const metadata={"title":"Managed examples","description":"Manage approved demonstration accounts and their authored scenarios.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {DisplayDate} from '@/components/display-date';
import Link from 'next/link';
import {Activity,Clock3,MapPinned,Radio,Truck} from 'lucide-react';
import {requireUser} from '@/lib/auth';
import {createSupabaseAdminClient} from '@/lib/supabase-adapter.js';
import {PageHeader} from '@/components/page-header';
import {Text} from '@/components/localization';

type Capacity = {scenario:string;paused:boolean;reason:string|null;lastUpdate:string|null;nextDue:string|null};
type Location = {source:'GPS'|'MOBILE';state:'OFF'|'RUNNING'|'REAL';reason:string;lastUpdate:string|null;nextDue:string|null};
type DemoStatus = {capacityEnabled:boolean;catalogVersion:number;lastDispatch:string|null;capacity:Capacity[];location:Location[]};

const reasons:Record<string,string>={
 AUTHORITY_CHANGED:'Account or driver access changed',
 STATE_DRIFT:'The saved state changed',
 HUMAN_TAKEOVER:'A person took over',
 RETRY_EXHAUSTED:'Retry limit reached',
 NOT_STARTED:'Waiting to start',
};

function Time({value}:{value:string|null}){
 return value?<time dateTime={value}><DisplayDate value={value} time seconds timeZone="Africa/Addis_Ababa"/> EAT</time>:<Text message="None recorded"/>;
}

function ScenarioName({scenario}:{scenario:string}){
 if(scenario==='independent-partial')return <Text message="Independent driver"/>;
 const fleet=/^fleet-(\d+)-partial$/.exec(scenario);
 return fleet?<><Text message="Fleet"/> {fleet[1]}</>:<>{scenario}</>;
}

function Timing({lastUpdate,nextDue}:{lastUpdate:string|null;nextDue:string|null}){
 return <dl className="demo-activity-times">
  <div><dt><Text message="Last successful update"/></dt><dd><Time value={lastUpdate}/></dd></div>
  <div><dt><Text message="Next due"/></dt><dd><Time value={nextDue}/></dd></div>
 </dl>;
}

export default async function AdminDemoPage(){
 const user=await requireUser(['ADMIN']);
 const {data,error}=await createSupabaseAdminClient().rpc('admin_demo_status',{actor_user_id:user.id});
 const status=error?null:data as DemoStatus|null;
 return <div className="page stack">
  <PageHeader icon={Activity} title={<Text message="Example activity"/>} action={<Link href="/admin" className="button secondary"><Text message="Platform overview"/></Link>}/>
  {!status?<p role="alert" className="flash error"><Text message="Example activity could not be loaded."/></p>:<>
   <section className="card demo-activity" aria-labelledby="demo-capacity-heading">
    <header><Truck aria-hidden="true"/><h2 id="demo-capacity-heading"><Text message="Example Capacity"/></h2><span className="status"><Text message={status.capacityEnabled?'Enabled':'Off'}/></span></header>
    <p className="meta"><Text message="Catalog version {version}" values={{version:status.catalogVersion}}/></p>
    <p className="demo-last-dispatch"><Clock3 aria-hidden="true"/><Text message="Last dispatch"/> · <Time value={status.lastDispatch}/></p>
    <div className="demo-activity-grid">{status.capacity.map(item=><article key={item.scenario}>
     <header><h3 title={item.scenario}><ScenarioName scenario={item.scenario}/></h3><span className="status"><Text message={item.paused?'Paused':status.capacityEnabled?'Enabled':'Off'}/></span></header>
     {item.reason&&<p><Text message={reasons[item.reason]||item.reason}/></p>}
     <Timing lastUpdate={item.lastUpdate} nextDue={item.nextDue}/>
    </article>)}</div>
   </section>
   <section className="card demo-activity" aria-labelledby="demo-location-heading">
    <header><MapPinned aria-hidden="true"/><h2 id="demo-location-heading"><Text message="Example location"/></h2></header>
    {status.location.length?<div className="demo-activity-grid">{status.location.map((item,index)=><article key={item.source+'-'+index}>
     <header><Radio aria-hidden="true"/><h3><Text message={item.source==='GPS'?'GPS':'Phone'}/></h3><span className="status"><Text message={item.state==='RUNNING'?'Running':item.state==='REAL'?'A person took over':'Off'}/></span></header>
     {item.state==='OFF'&&item.reason&&<p><Text message={reasons[item.reason]||item.reason}/></p>}
     <Timing lastUpdate={item.lastUpdate} nextDue={item.nextDue}/>
    </article>)}</div>:<p><Text message="No example location sources are configured."/></p>}
   </section>
   <p className="meta"><Text message="When enabled, hosted examples run between 9:00 AM and 11:00 AM EAT. A due update may wait for the next window."/></p>
   <a className="button secondary" href="https://github.com/falmata-tech/loadgistic/blob/main/docs/operations/DEMO-GPS-HOSTING.md"><Text message="Example operations guide"/></a>
  </>}
 </div>;
}
