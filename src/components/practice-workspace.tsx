'use client';

import {ExampleBadge} from '@/components/example-badge';
import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowLeft,BookOpen} from 'lucide-react';
import {confirmPracticePreference,practiceDeparture,practiceSections,type PracticeFact} from '@/lib/practice-workspace.js';
import {browserRequest} from '@/lib/browser-request';
import {useConfirmedVisibility} from '@/lib/use-discovery-example-visibility';
import { businessRequest } from './business-workspace-choice';
import {Localized,Text} from './localization';
import {PageHeader} from './page-header';
import {DisplayDate} from './display-date';
import styles from './practice-workspace.module.css';

const path='/api/mobile/account/practice';
async function readPreference(){
 const {response,data}=await browserRequest<{hidden:boolean}>(path,{cache:'no-store'},15000);
 if(!response.ok||typeof data?.hidden!=='boolean')throw Error('Practice preference unconfirmed');
 return data;
}

function FactValue({fact,now}:{fact:PracticeFact;now:number}){
 if(fact.percentage!==undefined)return <>{fact.percentage}%</>;
 if(fact.count!==undefined)return <>{fact.count}</>;
 if(fact.message)return <Text message={fact.message}/>;
 return <>{fact.name}{fact.radius!==undefined?<><br/><Text message="Within {radius} km" values={{radius:fact.radius}}/></>:null}
  {fact.departure?<><br/><DisplayDate value={practiceDeparture(now)} time timeZone="Africa/Addis_Ababa"/>{' EAT'}</>:null}</>;
}

export function PracticeWorkspace({profile,initialHidden,returnTo,now}:{profile:Parameters<typeof practiceSections>[0];initialHidden:boolean|null;returnTo:string;now:number}){
 const router=useRouter();
 const {value:hidden,confirm}=useConfirmedVisibility(initialHidden);
 const [sectionIndex,setSectionIndex]=React.useState(0),[busy,setBusy]=React.useState(false),[failed,setFailed]=React.useState(false);
 const flight=React.useRef(false);
 const sections=practiceSections(profile),section=sections[sectionIndex];
 async function update(next?:boolean){
  if(flight.current)return;
  flight.current=true;setBusy(true);setFailed(false);
  try{
   const saved=next===undefined?(await readPreference()).hidden:
    await confirmPracticePreference(next,()=>businessRequest(path,{hidden:next}),readPreference);
   confirm(saved);setSectionIndex(0);router.refresh();
  }catch{setFailed(true);}
  finally{flight.current=false;setBusy(false);}
 }
 return <div className={`page ${styles.workspace}`}>
  <Link className="button secondary small" href={returnTo}><ArrowLeft aria-hidden="true"/><Text message="Back to workspace"/></Link>
  <PageHeader icon={BookOpen} title={<Text message="Workspace tour"/>}/>
  {hidden===null?<div className={styles.notice}><p role="alert"><Text message="Could not load the tour. Try again."/></p><button className="button secondary" type="button" disabled={busy} onClick={()=>void update()}><Text message="Try again"/></button></div>:null}
  {hidden!==null?<div className={styles.notice} data-testid="practice-setting" aria-busy={busy}>
   <p role="status"><Text message={hidden?'Your tour is hidden.':'This tour is read-only.'}/></p>
   <button type="button" className="button secondary small" disabled={busy} onClick={()=>void update(!hidden)}><Text message={hidden?'Show tour':'Hide tour'}/></button>
  </div>:null}
  {failed&&hidden!==null?<p role="alert"><Text message="Could not save your preference. Try again."/></p>:null}
  {hidden===false&&section?<>
   {sections.length>1?<Localized as="nav" copy={['aria-label']} aria-label="Workspace tour" className={styles.sections}>{sections.map((item,index)=><button key={item.title} type="button" className="button secondary small" aria-pressed={sectionIndex===index} onClick={()=>setSectionIndex(index)}><Text message={item.title}/></button>)}</Localized>:null}
   <section aria-labelledby="practice-section-heading" data-testid="practice-records">
    <h2 id="practice-section-heading" className={styles.sectionTitle}><Text message={section.title}/></h2>
    <div className={styles.records}>{section.records.map(record=><article className={styles.record} key={record.title}>
     <h3><span>{record.title}</span>{section.title==='Saved lanes'?null:<ExampleBadge kind={record.events?'shipment':record.configuration?'vehicle':'profile'}/>}</h3>{record.configuration?<p><Text message={record.configuration}/></p>:null}
     <dl>{record.facts.map(fact=><div key={fact.label}><dt><Text message={fact.label}/></dt><dd><FactValue fact={fact} now={now}/></dd></div>)}</dl>
     {record.events?<ol className={styles.events}>{record.events.map(event=><li key={event}><Text message={event}/></li>)}</ol>:null}
    </article>)}</div>
   </section>
  </>:null}
 </div>;
}
