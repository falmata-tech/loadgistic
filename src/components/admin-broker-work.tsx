import Link from 'next/link';
import {staffBrokerWork} from '@/lib/platform-admin/staff-work';
import {Text} from './localization';
import {StatusPill} from './status-pill';

export async function AdminBrokerWork({actorId,customerId}:{actorId:string;customerId:string}){
 const items=await staffBrokerWork(actorId,customerId);
 if(!items.length)return null;
 return <section className="card stack">
  <h2><Text message="Broker and shipper workspaces"/></h2>
  {items.map(item=><article key={item.id} className="broker-lane-row">
   <div><strong>{item.workspace_name} · {item.reference}</strong><p className="meta">{[item.transporter,item.shipment_code].filter(Boolean).join(' · ')}</p></div>
   <StatusPill status={item.state}/>
   {item.shipment_id?<Link className="button secondary small" href={'/admin/operations/tracking/'+item.shipment_id}><Text message="Open shipment"/></Link>:null}
  </article>)}
 </section>;
}
