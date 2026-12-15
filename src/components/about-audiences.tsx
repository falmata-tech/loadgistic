'use client';
import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {ArrowRight,ClipboardCheck,Map,Network,Route,Search,ShieldCheck,Truck,Users} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {DisclosureSummary} from './disclosure-summary';
import {platformAbout} from '@/lib/platform-copy.js';
import styles from './about-audiences.module.css';

const icons=[Network,Truck];
const factIcons={search:Search,map:Map,users:Users,tracking:ClipboardCheck,shield:ShieldCheck,route:Route,truck:Truck,network:Network};
const flowIcons=[Search,Network,ClipboardCheck];
export function AboutAudiences(){
  const {t}=useTranslation(),[selected,setSelected]=React.useState(0),[transporter,setTransporter]=React.useState(1),tabs=React.useRef([] as (HTMLButtonElement|null)[]);
  const sectionIndex=selected===0?0:1;
  React.useEffect(()=>{
    try{
      const remembered=sessionStorage.getItem('loadgistic-about-audience');
      const index=platformAbout.audiences.findIndex(audience=>audience.id===remembered);
      if(index>=0){setSelected(index);if(index>0)setTransporter(index);}
    }catch{/* Storage can be disabled; audience selection still works. */}
  },[]);
  function selectAudience(index:number){
    setSelected(index);
    if(index>0)setTransporter(index);
    try{sessionStorage.setItem('loadgistic-about-audience',platformAbout.audiences[index].id);}catch{/* Keep in-memory selection. */}
  }
  function move(event:{key:string;preventDefault:()=>void},index:number){
    let next=index;
    if(event.key==='ArrowRight'||event.key==='ArrowLeft')next=1-index;
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=1;
    else return;
    event.preventDefault();selectAudience(next===0?0:transporter);tabs.current[next]?.focus();
  }
  return <div className={styles.about}>
    <header className={styles.introduction}>
      <div className={styles.story}><p className={styles.kicker}><Text message={platformAbout.kicker}/></p><h1><Text message={platformAbout.title}/></h1><p className={styles.lead}><Text message={platformAbout.body}/></p></div>
      <figure className={styles.visual}><Image src="/marketing/transport-partnerships-v2.webp" alt={t(platformAbout.visualAlt)} width={1200} height={800} sizes="(max-width: 720px) 100vw, 520px" priority/></figure>
      <ol className={styles.flow}>{platformAbout.flow.map((step,index)=>{const Icon=flowIcons[index];return <li key={step}><span className={styles.flowIcon}><Icon aria-hidden="true"/></span><span><Text message={step}/></span>{index<2&&<ArrowRight className={styles.flowArrow} aria-hidden="true"/>}</li>;})}</ol>
    </header>
    <div className={styles.tabs} role="tablist" aria-label={t('About Loadgistic')}>
      {platformAbout.sections.map((section,index)=>{const Icon=icons[index];return <button key={section.id} id={`about-tab-${section.id}`} type="button" role="tab" aria-selected={sectionIndex===index} aria-controls={`about-panel-${section.id}`} tabIndex={sectionIndex===index?0:-1} ref={(node:HTMLButtonElement|null)=>{tabs.current[index]=node;}} onKeyDown={(event:{key:string;preventDefault:()=>void})=>move(event,index)} onClick={()=>selectAudience(index===0?0:transporter)}><Icon aria-hidden="true"/><span><Text message={section.label}/></span></button>;})}
    </div>
    {platformAbout.sections.map((section,index)=>{
      const audience=platformAbout.audiences[index===0?0:transporter];
      return <section key={section.id} className={styles.panel} role="tabpanel" id={`about-panel-${section.id}`} aria-labelledby={`about-tab-${section.id}`} hidden={sectionIndex!==index} tabIndex={0}>
      {index===1?<div className={styles.roles} role="group" aria-label={t(platformAbout.transporterChoiceLabel)}>
        {platformAbout.audiences.slice(1).map((role,roleIndex)=><button key={role.id} type="button" aria-pressed={transporter===roleIndex+1} onClick={()=>selectAudience(roleIndex+1)}><Text message={role.label}/></button>)}
      </div>:null}
      <div className={styles.panelHeading}><div><h2><Text message={audience.heading}/></h2><p className={styles.summary}><Text message={audience.summary}/></p></div><Link className={`button ${styles.action}`} href={audience.href}><Text message={audience.action}/><ArrowRight aria-hidden="true"/></Link></div>
      <ul className={styles.facts}>{audience.facts.map(([title,body],factIndex)=>{const Icon=factIcons[audience.factIcons[factIndex] as keyof typeof factIcons]||Network;return <li key={title}><span className={styles.factIcon}><Icon aria-hidden="true"/></span><div><h3><Text message={title}/></h3><p><Text message={body}/></p></div></li>;})}</ul>
      <div key={audience.id} className={styles.details}>
        <details><DisclosureSummary><ShieldCheck aria-hidden="true"/><Text message={platformAbout.detailsTitle}/></DisclosureSummary><p><Text message={audience.details}/></p></details>
        <details><DisclosureSummary><Users aria-hidden="true"/><Text message={platformAbout.requirementsTitle}/></DisclosureSummary><p><Text message={audience.requirements}/></p></details>
      </div>
    </section>;})}
    <footer className={styles.legal}><Link href="/privacy"><Text message="Privacy"/></Link><Link href="/terms"><Text message="Terms"/></Link><Link href="/delete-account"><Text message="Account and data deletion"/></Link></footer>
  </div>;
}
